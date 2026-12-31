const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
(async () => {
  const base = "http://127.0.0.1:4280";
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const c = await b.newContext({
      viewport: { width: 1440, height: 1100 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    assert.equal(
      (await (await c.request.get(base + "/api/state")).json()).demo,
      true,
    );
    assert(
      (
        await c.request.post(base + "/api/demo", {
          headers: { origin: base },
          data: { role: "admin" },
        })
      ).ok(),
    );
    const s = await (await c.request.get(base + "/api/state")).json();

    const p = await c.newPage();
    p.setDefaultTimeout(8500);

    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const wait = () => p.waitForTimeout(320);
    const y = () => p.evaluate(() => scrollY);
    async function visit(locator, method, extra) {
      await locator.evaluate((a) =>
        a.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await wait();
      const before = await y(),
        origin = p.url();
      let docs = 0;
      const request = (r) => {
        if (r.resourceType() === "document") docs++;
      };
      p.on("request", request);
      await locator.click();
      await p.locator(".originBack").waitFor();
      if (extra) await extra();
      if (method === "browser") await p.goBack();
      else await p.locator(".originBack").click();
      await p.waitForURL(origin);
      await locator.waitFor();
      await wait();
      const after = await y();
      console.log("return", method, origin.split("/page/")[1], before, after);
      assert.equal(docs, 0);
      p.off("request", request);
      assert(Math.abs(before - after) <= 2);
    }
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 710 });
      await p.goto(base + "/page/queue");
      const search = p.locator(".findrow input").first();
      await search.fill("NH-");
      await p.locator(".ledgerTabs button").nth(2).click();
      await visit(
        p.locator(".ledger .profileName").last(),
        "button",
        async () => {
          await p.locator('[data-activity="requests"]').click();
          await p.locator('[data-activity="requests"][aria-current]').waitFor();
          if (await p.locator(".activityRecord").count()) {
            await p.locator(".activityRecord").first().click();
            await p.locator(".profileReturn").click();
            await p
              .locator('[data-activity="requests"][aria-current]')
              .waitFor();
          }
        },
      );
      assert.equal(await search.inputValue(), "NH-");
      assert.equal(
        await p
          .locator(".ledgerTabs button")
          .nth(2)
          .getAttribute("aria-pressed"),
        "true",
      );
      await p.goto(base + "/page/deals?status=active");
      await p.locator(".findrow input").fill("10");
      await visit(p.locator(".partyLinks .profileName").last(), "browser");
      assert.equal(await p.locator(".findrow input").inputValue(), "10");
      await p.goto(base + "/page/home?view=stock&sort=price&dir=down&page=2");
      await visit(p.locator(".opRow .profileName").last(), "button");
      await p.goto(base + "/page/home");
      if (width === 390) await p.locator(".pipeToggle").click();
      await p.locator(".pipeControls input").fill("10");
      await p.locator(".pipeControls button[aria-pressed]").first().click();
      await visit(
        p.locator(".ticket:visible .buyer .profileName").last(),
        "button",
      );
      assert.equal(await p.locator(".pipeControls input").inputValue(), "10");
      assert.equal(
        await p
          .locator(".pipeControls button[aria-pressed]")
          .first()
          .getAttribute("aria-pressed"),
        "true",
      );
    }

    const deal = s.deals
      .filter((d) => d.messages.length)
      .sort((a, b) => b.messages.length - a.messages.length)[0];
    await p.goto(base + "/page/chat?id=" + deal.id);
    const thread = p.locator(".thread");
    await thread.waitFor();
    await wait();
    const sender = thread.locator(".profileName").first();
    await sender.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await wait();
    const offset = await thread.evaluate((el) => el.scrollTop);
    await visit(sender, "button");
    const restored = await thread.evaluate((el) => el.scrollTop);
    console.log(
      "thread",
      offset,
      restored,
      await thread.evaluate((el) => el.scrollHeight - el.clientHeight),
    );
    assert(Math.abs(restored - offset) <= 2);
    await p.goto(base + "/page/finance");
    await visit(p.locator(".partyLinks .profileName").last(), "button");
    await p.goto(base + "/page/permissions");
    await p.locator(".grantList input").fill("demo");
    await visit(p.locator(".grantRow .profileName").last(), "button");
    assert.equal(await p.locator(".grantList input").inputValue(), "demo");
    await p.goto(base + "/page/people?id=" + s.me.id);
    await p.locator(".userFacts").waitFor();
    assert.equal(await p.locator(".originBack").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS back controls, local filters, activity navigation and direct links",
    );
  } finally {
    await b.close();
  }
})();
