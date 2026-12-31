const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const site = process.env.NOUR_TEST_SITE || "http://127.0.0.1:4280";
assert.equal(new URL(site).hostname, "127.0.0.1");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    errors = [];
  try {
    const c = await b.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    const res = await c.request.get(site + "/api/state");
    const state = await res.json();
    assert.equal(state.demo, true);
    assert(
      !Object.entries(state.company).some(([k, v]) => k !== "revision" && v),
      "Use a fresh isolated demo",
    );
    assert.ok(
      (
        await c.request.post(site + "/api/demo", {
          data: { role: "admin" },
          headers: { origin: site },
        })
      ).ok(),
    );
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    const fits = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
        p.url() + " overflow",
      );
    await p.goto(site + "/page/home");
    await p
      .getByRole("button", { name: "إضافة عقار", exact: true })
      .first()
      .click();
    await p.locator("select[name=ownerId]").waitFor();
    assert.ok((await p.locator("select[name=ownerId] option").count()) > 1);
    await fits();
    console.log("OK mobile admin listing with eligible sellers");
    await p.goto(site + "/page/company");
    await p.locator(".companyEditor").waitFor();
    const values = {
      name: "شركة الاختبار",
      phone: "0212345678",
      whatsapp: "01012345678",
      email: "test@example.org",
      hours: "يوميًا",
      address: "القاهرة",
      location: "https://maps.google.com/",
      instagram: "https://www.instagram.com/example/",
    };
    for (const [k, v] of Object.entries(values))
      await p.locator(".companyEditor input[name=" + k + "]").fill(v);
    await fits();
    const saved = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().endsWith("/api/action") &&
          r.request().postDataJSON()?.action === "company",
      ),
      p.getByRole("button", { name: "حفظ بيانات الشركة" }).click(),
    ]);
    assert.equal(saved[0].status(), 200);
    await p.locator('.companyEditor a[href="/page/contact"]').waitFor();
    const visitor = await b.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    const tab = await visitor.newPage();
    tab.on("pageerror", (e) => errors.push(e.message));
    for (const path of ["/page/contact", "/"]) {
      await tab.goto(site + path);
      await tab.locator(".companyDetails").waitFor({ timeout: 10000 });
      assert.equal(
        await tab
          .locator('.companyDetails a[href^="https://wa.me/"]')
          .first()
          .getAttribute("href"),
        "https://wa.me/201012345678",
      );
      assert.equal(
        await tab
          .locator('.companyDetails a[href^="mailto:"]')
          .first()
          .getAttribute("href"),
        "mailto:test@example.org",
      );
      assert(
        await tab.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
      );
    }
    console.log(
      "OK saved contact information served to visitors on homepage and contact page",
    );
    for (const k of Object.keys(values))
      await p.locator(".companyEditor input[name=" + k + "]").fill("");
    await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().endsWith("/api/action") &&
          r.request().postDataJSON()?.action === "company",
      ),
      p.getByRole("button", { name: "حفظ بيانات الشركة" }).click(),
    ]);
    await tab.reload();
    await tab.waitForLoadState("networkidle");
    assert.equal(await tab.locator(".companyDetails").count(), 0);
    assert.deepEqual(errors, []);
    console.log("OK empty contact information hidden");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
