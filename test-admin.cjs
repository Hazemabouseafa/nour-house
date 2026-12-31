const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const c = await b.newContext({ viewport: { width: 1440, height: 950 } });
    const state = async () => (await c.request.get(base + "/api/state")).json();
    assert.equal((await state()).demo, true);
    assert.ok(
      (
        await c.request.post(base + "/api/demo", {
          headers: { origin: base },
          data: { role: "admin" },
        })
      ).ok(),
    );
    const p = await c.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
    p.setDefaultTimeout(20000);
    async function check(label) {
      await p.evaluate(() => document.fonts.ready);
      for (const width of [1440, 390, 320, 768, 1024]) {
        await p.setViewportSize({ width, height: width === 1440 ? 950 : 844 });
        await p.waitForTimeout(150);
        const w = await p.evaluate(() => document.documentElement.scrollWidth);
        if (w > width)
          console.log(
            "overflow",
            label,
            width,
            w,
            await p.evaluate(() =>
              [...document.querySelectorAll(".desk *")]
                .filter((x) => x.getBoundingClientRect().left < -2)
                .slice(0, 4)
                .map((x) => x.className),
            ),
          );
        if (width === 1440 || width === 390)
          await p.screenshot({
            path: "../Admin-" + label + "-" + width + ".png",
          });
      }
      await p.setViewportSize({ width: 1440, height: 950 });
      console.log("checked", label);
    }
    await p.goto(base + "/page/home");
    await p.locator(".quickAdmin").waitFor();
    await check("home");
    await p.keyboard.press("Control+k");
    assert(
      await p
        .locator(".officebar input")
        .evaluate((el) => document.activeElement === el),
    );
    await p.locator(".quickAdmin a").first().click();
    await p.locator(".ledger.linkedRow").first().waitFor();
    await check("queue");
    await p.locator(".ledger.linkedRow").first().click();
    await p.locator(".reviewSheet").waitFor();
    await check("review");
    await p.locator("a.backlink").first().click();
    await p.waitForURL("**/*status=pending*");
    await p.goto(base + "/page/audit");
    await p.locator(".auditLine").first().waitFor();
    await check("audit");
    await p.goto(base + "/page/content");
    await p.locator(".miniHero").waitFor();
    await check("content");
    await p.locator(".studioBar .sectionTabs button").nth(1).click();
    await check("categories");
    await p.locator(".studioBar .sectionTabs button").nth(2).click();
    await check("featured");
    if (process.env.NOUR_ISOLATED_ADMIN_TEST === "1") {
      const before = await state();
      assert.equal(before.content.revision || 0, 0);
      await p.locator(".featureLine .shift button").nth(1).click();
      await p.locator(".studioBar .sectionTabs button").nth(1).click();
      await p.locator(".typeLine .shift button").nth(1).click();
      await p.locator(".studioBar .sectionTabs button").first().click();
      await p.locator(".studioFields input").first().fill("بيت جديد للبيع");
      await p.locator("[name=coverFile]").setInputFiles("public/0.webp");
      await p.locator(".studioBar .sectionTabs button").nth(3).click();
      await check("intake");
      await p.locator("input[name=requests]").uncheck();
      await p.locator(".studioBar .primary").click();
      await p.waitForURL("**/*saved=1*");
      const next = await state();
      assert.equal(next.content.hero.title, "بيت جديد للبيع");
      assert.equal(next.content.revision, 1);
      assert.equal(next.content.intake.requests, false);
      assert.equal(next.content.intake.listings, true);
      assert.equal(next.content.categories[0].name, "شقة");
      assert.notEqual(next.content.order[0], before.content.order[0]);
      const v = await b.newPage();
      await v.goto(base);
      await v.locator("h1").filter({ hasText: "بيت جديد للبيع" }).waitFor();
      await v.waitForFunction(
        () => document.querySelector(".terrace img").naturalWidth > 0,
      );
      assert.equal(
        await v.locator(".terrace img").getAttribute("src"),
        next.content.hero.image,
      );
      await v.goto(base + "/property/NH-102");
      await v
        .getByRole("button", { name: "طلبات التواصل متوقفة مؤقتًا" })
        .waitFor();
      console.log("PASS admin publish, order, photo and visitor view");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
