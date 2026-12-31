const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    for (const [width, height, touch] of [
      [1440, 960, false],
      [390, 844, true],
    ]) {
      const errors = [];
      const p = await b.newPage({
        viewport: { width, height },
        isMobile: touch,
        hasTouch: touch,
      });
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(e.message));
      const q = (s) => p.locator(s).first();
      const click = (el) => (touch ? el.tap() : el.click());
      const scrollTo = async (selector) =>
        p.evaluate(
          (sel) =>
            document
              .querySelector(sel)
              .scrollIntoView({ block: "center", behavior: "instant" }),
          selector,
        );
      const swipe = async (el) => {
        const r = await el.boundingBox(),
          x = r.x + r.width * 0.74,
          y = r.y + r.height * 0.53;
        if (!touch) {
          await p.mouse.move(x, y);
          await p.mouse.down();
          await p.mouse.move(x - r.width * 0.51, y, { steps: 9 });
          await p.mouse.up();
          return;
        }
        const cdp = await p.context().newCDPSession(p);
        const dispatch = (type, xx) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchEnd" ? [] : [{ x: xx, y }],
          });
        await dispatch("touchStart", x);
        for (let i = 1; i <= 8; i++)
          await dispatch("touchMove", x - i * r.width * 0.065);
        await dispatch("touchEnd");
        await cdp.detach();
      };
      await p.goto(base);
      await q(".categoryRail.looping").waitFor();
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(800);
      const initial = await q(".proof").getAttribute("src");
      await scrollTo(".print");
      await p.waitForFunction(
        () =>
          getComputedStyle(document.querySelector(".shutterA")).opacity === "0",
      );
      await p.waitForTimeout(320);
      const spot = await p.evaluate(() => scrollY);
      console.log("first frame", width, initial, spot);
      await swipe(q(".cover"));
      const frame = async (i) =>
        p.waitForFunction(
          (n) =>
            document.querySelector(".frameNumber")?.textContent.trim() ===
            n + " / 5",
          i,
        );
      await frame(2);
      assert.notEqual(await q(".proof").getAttribute("src"), initial);
      await click(q(".advance"));
      await frame(3);
      await click(q(".retreat"));
      await frame(2);
      const second = await q(".proof").getAttribute("src");
      await click(q(".cover"));
      await q(".unitGallery").waitFor();
      await click(q(".crumb button"));
      await q(".print").waitFor();
      await frame(2);
      assert.equal(await q(".proof").getAttribute("src"), second);
      await p.waitForTimeout(450);
      assert(
        Math.abs((await p.evaluate(() => scrollY)) - spot) < 3,
        "previous position",
      );
      await click(q(".pin button"));
      await q('.pin button[aria-pressed="true"]').waitFor();
      await click(q(".propertyCopy button"));
      await click(p.locator(".propertyCopy button").nth(1));
      await click(p.locator(".tray button").last());
      await q(".compare").waitFor();
      await p.goBack();
      await q(".tray").waitFor();
      await click(q(".tray button"));
      console.log("PASS photos, back, save, compare", width);
      assert.equal(
        await p.locator(".neighbourhoods,.studioSection").count(),
        0,
      );
      await scrollTo(".homeEnd");
      for (const path of ["areas", "services"]) {
        await click(q('.homeEnd a[href="/page/' + path + '"]'));
        await p.waitForURL("**/page/" + path);
        await p.locator('main[data-page="' + path + '"]').waitFor();
        await p.goBack();
        await q(".homeEnd").waitFor();
      }
      console.log(
        "PASS simplified homepage with directory and service navigation",
        width,
      );
      await p.emulateMedia({ reducedMotion: "reduce" });
      await scrollTo(".print");
      await q(".cover").focus();
      await p.keyboard.press("ArrowLeft");
      await frame(3);
      assert.equal(await q(".incoming").count(), 0);
      await p.keyboard.press("ArrowRight");
      await frame(2);
      for (const w of touch
        ? [320, 360, 390, 412, 600, 690, 740, 768, 834, 1024]
        : [1021, 1200, 1440, 1920]) {
        await p.setViewportSize({ width: w, height });
        await p.waitForTimeout(110);
        const stats = await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          ...Array.from(
            document.querySelectorAll(".listing,.cardFacts,.print,.endLead"),
          ).map((el) => el.scrollWidth - el.clientWidth),
        ]);
        assert(Math.max(...stats) < 2, JSON.stringify([w, stats]));
      }
      assert.deepEqual(errors, []);
      console.log("PASS keyboard, reduced motion and layouts", width);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
