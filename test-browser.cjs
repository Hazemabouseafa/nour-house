const { chromium } = require("@playwright/test");
const base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    for (let width of [1440, 390]) {
      let p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 940 },
      });
      p.setDefaultTimeout(7500);
      p.on("pageerror", (e) => console.log("err", e.message.slice(0, 130)));
      p.on("console", (m) => {
        if (m.type() === "error") console.log(m.text().slice(0, 100));
      });
      await p.goto(base);
      await p.waitForTimeout(2000);
      console.log(
        width,
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelectorAll("dialog,.switcher").length,
        ]),
      );
      const toggle = p.locator(".railTools button");
      const transform = () =>
        p
          .locator(".categoryRail a")
          .first()
          .evaluate((el) => el.style.transform);
      await toggle.click();
      await p.waitForTimeout(120);
      const still = await transform();
      await p.waitForTimeout(220);
      require("node:assert/strict").equal(await transform(), still);
      await toggle.click();
      await p.locator(".categoryRail").hover();
      await p.waitForTimeout(3500);
      require("node:assert/strict").equal(await transform(), still);
      await p.locator(".railProgress").hover();
      await p.waitForFunction(
        (prev) =>
          document.querySelector(".categoryRail a").style.transform !== prev,
        still,
      );
      await p.emulateMedia({ reducedMotion: "reduce" });
      await toggle.waitFor({ state: "hidden" });
      require("node:assert/strict").equal(await transform(), "");
      await p.emulateMedia({ reducedMotion: "no-preference" });
      await toggle.click();
      await p.locator(".categoryRail a").first().click();
      await p.waitForURL("**/page/list**");
      await p.locator("article").first().waitFor();
      console.log(p.url(), await p.locator("article").count());
      if (width === 390) await p.locator(".showFilters").click();
      await p.fill(".filters input[type=search]", "nh-١٠٢");
      await p.click(".filters .primary");
      await p.waitForURL((url) => url.searchParams.get("q") === "nh-١٠٢");
      await p.locator(".cover").first().click();
      await p.locator(".details").waitFor();
      await p.getByText("طلب تواصل أو معاينة", { exact: true }).click();
      await p.locator("input[type=password]").waitFor();
      await p.locator(".passEntry button").click();
      await p.locator("#account-pass[type=text]").waitFor();
      console.log("login", p.url());
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
