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
    const sale =
      s.deals.find((d) => d.sale && d.agent && d.messages.length) ||
      s.deals.find((d) => d.sale && d.agent);
    const views = {
      listings: ".reviewSheet",
      requests: ".dealEntry",
      chats: ".conversation",
      services: ".serviceDetail",
      sales: ".balances",
      fees: ".balances",
      collected: ".chosenPayment",
    };
    let docs = 0;
    p.on("request", (r) => {
      if (r.resourceType() === "document") docs++;
    });
    for (const id of [sale.owner, sale.buyer, sale.agent, s.me.id]) {
      const person = s.people.find((x) => x.id === id);
      await p.goto(base + "/page/people?id=" + id);
      await p.locator(".personActivity").waitFor();
      for (const tab of Object.keys(views)) {
        const link = p.locator('[data-activity="' + tab + '"]');
        if (!(await link.count())) continue;
        await link.click();
        await p
          .locator('[data-activity="' + tab + '"][aria-current]')
          .waitFor();
        const records = p.locator(".activityRecord");
        const count = Number(await link.locator("b").innerText());
        assert.equal(await records.count(), Math.min(6, count));
        if (!count) continue;
        if (count > 6) {
          await p.locator(".personActivity footer a").last().click();
          await p.waitForURL("**part=2**");
          await p.locator(".personActivity footer a").first().click();
          await p.waitForURL("**part=1**");
        }

        if (tab === "fees" && id === sale.buyer) {
          for (const width of [1440, 390, 320]) {
            await p.setViewportSize({ width, height: 1100 });
            await p.waitForTimeout(200);
            await p.screenshot({ path: "../Activity-" + width + ".png" });
            assert(
              await p.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
            );
          }
          await p.setViewportSize({ width: 1440, height: 1100 });
        }
        const dest = new URL(await records.first().getAttribute("href"), base);
        await records.first().click();
        await p.locator(views[tab]).first().waitFor();
        assert.equal(
          new URL(p.url()).searchParams.get("id"),
          dest.searchParams.get("id"),
        );
        await p.locator(".profileReturn").click();
        await p
          .locator('[data-activity="' + tab + '"][aria-current]')
          .waitFor();
        assert.equal(new URL(p.url()).searchParams.get("id"), id);
        console.log(person.role, tab, count);
      }
    }
    assert.equal(docs, 4);
    assert.deepEqual(errors, []);
    console.log("PASS profile drilldown");
  } finally {
    await b.close();
  }
})();
