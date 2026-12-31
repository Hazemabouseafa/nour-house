const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const site = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  const errors = [];
  try {
    const page = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(site);
    await page.waitForSelector(".categoryRail.looping");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1250);
    const q = (s) => page.locator(s).first();
    const check = async () => {
      const stats = await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        return {
          w: innerWidth,
          gap: rect(".member").left,
          right: rect(".signature").right,
          overflow: document.documentElement.scrollWidth - innerWidth,
          logoGap: rect(".signature").left - rect(".member").right,
          searchGap: rect(".quick").top - rect(".motto").bottom,
        };
      });
      console.log(
        "layout",
        stats.w,
        stats.overflow,
        stats.logoGap,
        stats.searchGap,
      );
      assert(
        stats.overflow === 0 &&
          stats.gap >= 0 &&
          stats.right <= stats.w &&
          stats.logoGap > 0 &&
          stats.searchGap >= 0,
      );
    };
    await check();
    await q(".sunPath").tap();
    await page.waitForSelector("html[data-theme=light] .morning .ready");
    await q(".nh-toggle").tap();
    await page.waitForSelector("html[data-theme=dark]");
    await q(".toCollection").tap();
    await page.waitForFunction(
      () =>
        document.querySelector(".categoryShow").getBoundingClientRect().top < 3,
    );
    await page.waitForTimeout(600);
    const center = () =>
      page.evaluate(() => {
        const a = document
          .querySelector(".categoryRail")
          .getBoundingClientRect();
        return document
          .elementFromPoint(innerWidth / 2, a.top + a.height * 0.5)
          .closest("a")
          ?.innerText.trim();
      });
    const before = await center();
    await q(".railTools button").tap();
    const cdp = await page.context().newCDPSession(page);
    const area = await q(".categoryRail").boundingBox();
    const x = area.width * 0.75,
      y = area.y + area.height / 2;
    const touch = (type, tx, ty) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: tx, y: ty }],
      });
    await touch("touchStart", x, y);
    for (let i = 1; i <= 9; i++) {
      await touch("touchMove", x - 23 * i, y + 1);
      await page.waitForTimeout(22);
    }
    await touch("touchEnd");
    await page.waitForTimeout(850);
    const after = await center();
    assert(before && after && before !== after);
    assert.equal(new URL(page.url()).pathname, "/");
    console.log("swipe", before, after);
    const expected = await page.evaluate(() => {
      const box = document
        .querySelector(".categoryRail")
        .getBoundingClientRect();
      return document
        .elementFromPoint(innerWidth / 2, box.top + box.height / 2)
        .closest("a").href;
    });
    await page.touchscreen.tap(195, y);
    await page.waitForURL(expected);
    await page.goBack();
    await page.waitForSelector(".categoryRail.looping");
    await page.waitForTimeout(650);
    assert.equal(await center(), after);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(650);
    await q(".quick select").selectOption({ label: "القاهرة" });
    await page.locator(".quick select").nth(1).selectOption({ label: "شقة" });
    await q(".quick button").tap();
    await page.waitForURL("**/page/list?**");
    assert.equal(new URL(page.url()).searchParams.get("kind"), "شقة");
    assert.equal(new URL(page.url()).searchParams.get("gov"), "القاهرة");
    await page.goBack();
    await page.waitForSelector(".quick");
    assert.equal(await q(".quick select").inputValue(), "القاهرة");
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [430, 932],
      [768, 1024],
      [844, 390],
      [1024, 768],
      [1280, 720],
      [1536, 960],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(280);
      await check();
      await page.waitForSelector(".categoryRail.looping");
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForSelector(".categoryRail:not(.looping)");
    await page.waitForTimeout(330);
    assert.equal(
      await q(".sky").evaluate((el) => getComputedStyle(el).transform),
      "none",
    );
    assert.equal(
      await q(".categoryRail a").evaluate(
        (el) => getComputedStyle(el).transform,
      ),
      "none",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS gallery, touch, back state, search, reduced motion, theme and viewport changes",
    );
  } finally {
    await b.close();
  }
})();
