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
    const sample = s.people.find((x) => x.email === "demo5@nour.example");
    assert.match(sample.phone, /^01[0-9]{9}$/);
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    await p.goto(base + "/page/people");
    await p.getByLabel("بحث في القائمة").fill(sample.phone);
    const row = p.locator(".ledger.linkedRow").filter({ hasText: sample.phone });
    await row.click();
    await p.locator(".userFacts").getByText(sample.phone).waitFor();
    await p.getByLabel("نسخ رقم الموبايل").click();
    assert.equal(
      await p.evaluate(() => navigator.clipboard.readText()),
      sample.phone,
    );
    await p.locator(".toast").waitFor({ state: "hidden" });
    for (const width of [1440, 390, 320]) {
      await p.setViewportSize({ width, height: 1100 });
      await p.waitForTimeout(250);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await p.screenshot({ path: "../User-profile-" + width + ".png" });
    }
    console.log("PASS admin search, detail, copy, responsive");
  } finally {
    await b.close();
  }
})();
