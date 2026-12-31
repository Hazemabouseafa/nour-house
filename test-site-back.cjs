const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
(async () => {
  const base = "http://127.0.0.1:4280";
  const browser = await chromium.launch({ channel: "msedge" });
  let checks = 0;
  const errors = [];
  try {
    for (const role of ["public", "buyer", "owner", "staff", "admin"]) {
      const c = await browser.newContext({
        viewport: {
          width: role === "owner" || role === "buyer" ? 390 : 1440,
          height: 730,
        },
      });
      assert.equal(
        (await (await c.request.get(base + "/api/state")).json()).demo,
        true,
      );
      if (role !== "public")
        assert(
          (
            await c.request.post(base + "/api/demo", {
              headers: { origin: base },
              data: { role },
            })
          ).ok(),
        );
      const p = await c.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(e.message));
      const el = (selector) => p.locator(selector);
      const wait = () => p.waitForTimeout(350);
      const y = () => p.evaluate(() => scrollY);
      async function back(label, target, ready, btn) {
        const path = p.url();
        await target.waitFor();
        await target.evaluate((a) =>
          a.scrollIntoView({ block: "center", behavior: "instant" }),
        );
        await wait();
        const before = await y();
        let docs = 0;
        const count = (r) => {
          if (r.resourceType() === "document") docs++;
        };
        p.on("request", count);
        await target.click();
        await el(ready).first().waitFor();
        if (btn) {
          const mobile =
            btn === ".visitBack" && ["buyer", "owner"].includes(role);
          const link = el(mobile ? ".phoneBack" : btn).first();
          assert(await link.isVisible(), "Missing back control on " + label);
          await link.click();
        } else await p.goBack();
        await p.waitForURL(path);
        await target.waitFor();
        await wait();
        const after = await y();
        console.log(role, label, before, after, docs);
        assert.equal(docs, 0);
        assert(Math.abs(before - after) < 3);
        p.off("request", count);
        checks++;
      }
      if (role === "public") {
        await p.goto(base + "/page/list?sort=asc");
        await el(".filters input[type=search]").fill("NH-");
        await el(".extraFilters").click();
        await el(".layoutPick button").last().click();
        await el(".propertyCopy button[aria-pressed]").first().click();
        await el(".propertyCopy button[aria-pressed]").nth(1).click();
        await back(
          "listing",
          el(".cover").last(),
          ".unitGallery",
          ".crumb button",
        );
        assert.equal(
          await el(".filters input[type=search]").inputValue(),
          "NH-",
        );
        assert.equal(
          await el(".extraFilters").getAttribute("aria-expanded"),
          "true",
        );
        assert.equal(
          await el(".layoutPick button").last().getAttribute("aria-pressed"),
          "true",
        );
        await back("compare", el(".tray button").last(), ".compare");
        assert.equal(
          await el(".propertyCopy button[aria-pressed=true]").count(),
          2,
        );
        await el(".cover").first().click();
        await el(".galleryStage button").last().click();
        const image = await el(".galleryStage img").getAttribute("src");
        await back(
          "gallery",
          el(".unitActions .primary"),
          "input[type=email]",
          ".crumb button",
        );
        assert.equal(await el(".galleryStage img").getAttribute("src"), image);
        await p.goto(base + "/page/areas");
        await el(".inside input[type=search]").fill("القاهرة");
        await back(
          "directory",
          el(".directory a").first(),
          "#results",
          ".visitBack",
        );
        assert.equal(
          await el(".inside input[type=search]").inputValue(),
          "القاهرة",
        );
        await p.goto(base);
        await el(".quick select").first().selectOption({ index: 1 });
        const choice = await el(".quick select").first().inputValue();
        await back(
          "homepage",
          el(".cards .cover").last(),
          ".unitGallery",
          ".crumb button",
        );
        assert.equal(await el(".quick select").first().inputValue(), choice);
      } else {
        if (role === "buyer") {
          await p.goto(base + "/page/favorites");
          await el(".showFilters").click();
          await el(".extraFilters").click();
          await back(
            "favorites",
            el(".cover").last(),
            ".unitGallery",
            ".crumb button",
          );
          assert.equal(await el(".filters").getAttribute("data-open"), "true");
        }
        if (role === "owner") {
          await p.goto(base + "/page/mine");
          await back(
            "edit",
            el(".jump-edit").last(),
            '[data-section="edit"]',
            ".visitBack",
          );
        }
        if (role === "staff" || role === "admin") {
          await p.goto(base + "/page/queue");
          await el(".findrow input").fill("NH-");
          await back(
            "queue",
            el(".ledger .recordPrimary").last(),
            ".reviewSheet",
            ".originBack",
          );
          assert.equal(await el(".findrow input").inputValue(), "NH-");
        }
        await p.goto(base + "/page/deals?status=active");
        await el(".findrow input").fill("10");
        await back(
          "chat",
          el(".jump-chat").last(),
          ".conversation",
          ".visitBack",
        );
        assert.equal(await el(".findrow input").inputValue(), "10");
        await p.goto(base + "/page/home?view=requests");
        await back(
          "operations",
          el(".opRow .recordPrimary").last(),
          ".office .account",
          ".visitBack",
        );
      }
      await c.close();
    }
    assert.deepEqual(errors, []);
    console.log("PASS", checks);
  } finally {
    await browser.close();
  }
})();
