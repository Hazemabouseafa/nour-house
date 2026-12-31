const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const site = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    errors = [];
  try {
    for (const role of ["public", "owner", "buyer", "staff", "admin"]) {
      const c = await b.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: "reduce",
      });
      await c.addInitScript(() => {
        Object.defineProperty(navigator, "standalone", { value: true });
      });
      assert.equal(
        (await (await c.request.get(site + "/api/state")).json()).demo,
        true,
      );
      if (role !== "public")
        assert(
          (
            await c.request.post(site + "/api/demo", {
              data: { role },
              headers: { origin: site },
            })
          ).ok(),
        );
      const p = await c.newPage();
      p.setDefaultTimeout(11000);
      p.on("pageerror", (e) => errors.push(e.message));
      const q = (sel) => p.locator(sel).first();
      async function check() {
        await p.waitForSelector(".appTabs:visible");
        await p.evaluate(() => document.fonts.ready);
        const result = await p.evaluate(() => {
          const nav = [...document.querySelectorAll(".appTabs")].filter(
            (x) => x.offsetWidth,
          );
          const tabs = nav[0].querySelectorAll("a");
          const b = nav[0].getBoundingClientRect();
          return {
            count: nav.length,
            links: tabs.length,
            current: nav[0].querySelectorAll("[aria-current=page]").length,
            ok: [...tabs].every((el) => {
              const a = el.getBoundingClientRect();
              return (
                a.width >= 44 &&
                a.height >= 44 &&
                el.contains(
                  document.elementFromPoint(a.left + a.width / 2, a.top + 12),
                )
              );
            }),
            edge: Math.abs(innerHeight - b.bottom) < 2,
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
          };
        });
        assert.deepEqual(
          result,
          {
            count: 1,
            links: 5,
            current: 1,
            ok: true,
            edge: true,
            overflow: false,
          },
          role + ":" + JSON.stringify(result),
        );
      }
      await p.goto(site + (role === "public" ? "/" : "/page/home"));
      await p.waitForSelector(role === "public" ? ".estate" : ".office");
      await check();
      const go = async (href) => {
        await q('.appTabs:visible a[href="' + href + '"]').tap();
        await p.waitForURL(site + href);
      };
      if (role === "public") {
        await go("/page/list");
        await q(".showFilters").tap();
        await p.waitForSelector("#property-filters:visible");
        await q(".showFilters").tap();
        await q(".listing .name").tap();
        await p.waitForSelector(".unitActions");
        assert(
          await q(".unitActions .primary").evaluate(
            (a) =>
              a.getBoundingClientRect().bottom <= innerHeight &&
              a.clientHeight >= 44,
          ),
        );
        await q(".crumb button").tap();
        await p.waitForSelector("#results .listing");
        await check();
        await go("/page/favorites");
        await check();
      } else {
        await go("/page/sections");
        await p.waitForSelector(".allSections");
        await check();
        assert.equal(await q(".allSections .installNour").count(), 0);
        assert.equal(
          await q('.allSections [href="/page/permissions"]').count(),
          role === "admin" ? 1 : 0,
        );
        await q(".phoneBack").tap();
        await p.waitForSelector(".office[data-panel=home]");
        await q(".phoneSearch").tap();
        await p.waitForSelector(".officebar input:visible");
        await q(".officebar input").fill("شقة");
        await q(".officebar input").press("Enter");
        await p.waitForSelector(".desk .results");
        await check();
        await go("/page/deals");
        await p.waitForSelector("[data-section=deals]");
        await check();
        if (role === "owner") {
          await go("/page/mine");
          await p.waitForSelector(".ownedUnit");
          for (const w of [320, 390, 430, 768]) {
            await p.setViewportSize({ width: w, height: 844 });
            await check();
            assert(
              await p
                .locator(".ownedUnit .ownerLink")
                .evaluateAll(
                  (a) =>
                    a.length > 0 &&
                    a.every(
                      (x) =>
                        x.clientWidth >= 106 &&
                        x.clientHeight >= 44 &&
                        x.clientHeight <= 80,
                    ),
                ),
              "Seller actions must wrap as words",
            );
          }
        }
        if (role === "admin") {
          await go("/page/queue");
          await p.waitForSelector(".ledger.linkedRow");
          await p.setViewportSize({ width: 320, height: 640 });
          await check();
          assert(await q(".ledger.linkedRow .ledgerValue").isVisible());
          assert(
            await q(".ledgerTabs").evaluate(
              (el) => el.scrollWidth <= el.clientWidth + 1,
            ),
          );
          await p.goto(site + "/page/permissions");
          await p.waitForSelector(".grantList input");
          assert(
            await q(".grantList input").evaluate((el) => el.clientWidth > 180),
          );
          await check();
          await go("/page/finance");
          await p.waitForSelector(".serviceReport");
          await check();
          assert(
            await q(".serviceReport tbody tr").evaluate(
              (el) =>
                el.scrollWidth <= el.clientWidth + 1 &&
                el.querySelectorAll("td").length === 3,
            ),
          );
          const { deals } = await (
            await c.request.get(site + "/api/state")
          ).json();
          const conversation = deals.find((x) => x.ready && !x.closed);
          assert(conversation);
          await p.setViewportSize({ width: 390, height: 844 });
          await p.goto(site + "/page/chat?id=" + conversation.id);
          await p.waitForSelector(".writeMessage textarea");
          await check();
          assert(
            await q(".writeMessage textarea").evaluate(
              (el) => el.getBoundingClientRect().bottom < innerHeight - 65,
            ),
            "Composer should start in view",
          );
          await q(".writeMessage textarea").tap();
          await p.evaluate(() => {
            Object.defineProperty(visualViewport, "height", {
              configurable: true,
              value: 465,
            });
            visualViewport.dispatchEvent(new Event("resize"));
          });
          await p.waitForSelector("html[data-keyboard]");
          assert.equal(await p.locator(".appTabs:visible").count(), 0);
          await p.evaluate(() => {
            Reflect.deleteProperty(visualViewport, "height");
            visualViewport.dispatchEvent(new Event("resize"));
          });
          await p.waitForSelector("html:not([data-keyboard])");
          await check();
          await q(".chatHeading button").tap();
          await p.waitForSelector(".appointment[open] input");
        }
      }
      console.log("PASS standalone tabs, controls and navigation", role);
      await c.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
