const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict"),
  base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launchPersistentContext("", {
    channel: "msedge",
    viewport: { width: 1500, height: 1000 },
  });
  try {
    const c = b;
    const p = await c.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(20000);
    const state = async () => (await c.request.get(base + "/api/state")).json();
    assert.equal((await state()).demo, true);
    await p.goto(base);
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    const dev = await c.newCDPSession(p);
    const manifest = await dev.send("Page.getAppManifest");
    assert.equal(JSON.parse(manifest.data).display, "standalone");
    const result = await dev.send("Page.getInstallabilityErrors");
    console.log("installability", result);
    assert.deepEqual(result.installabilityErrors, []);
    console.log("install prompt", await p.evaluate(() => !!window.nourInstall));
    await p.goto(base + "/page/install");
    await p.locator(".installPage").waitFor();
    await p.screenshot({ path: "../Install-app.png" });
    await c.setOffline(true);
    await p.goto(base + "/page/deals");
    await p.getByText("الاتصال بالإنترنت انقطع").waitFor();
    await p.screenshot({ path: "../Install-offline.png" });
    await c.setOffline(false);
    await p.getByText("إعادة المحاولة").click();
    await p.waitForSelector("main");
    console.log("offline recovery passed");
    assert.ok(
      (
        await c.request.post(base + "/api/demo", {
          headers: { origin: base },
          data: { role: "admin" },
        })
      ).ok(),
    );
    await p.goto(base + "/page/home");
    await p.locator(".ticket").first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    const before = await state(),
      d = before.deals.find((d) => !d.closed && !d.agent);
    assert.equal(
      await p.locator(".ticket").count(),
      before.deals.filter((d) => !d.closed).length,
    );
    for (const width of [1500, 390, 320, 768, 1024, 1280]) {
      await p.setViewportSize({ width, height: width === 1500 ? 1000 : 844 });
      await p.waitForTimeout(180);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      if (width === 390) {
        await p.locator(".pipeToggle").click();
        await p.locator(".pipeControls select").waitFor();
        await p.locator(".pipeToggle").click();
        await p.locator(".lanePick button").last().click();
        assert(await p.locator(".lane").last().isVisible());
        await p.locator(".lanePick button").first().click();
      }
      if ([1500, 390].includes(width))
        await p.screenshot({ path: "../Sales-" + width + ".png" });
    }
    await p.setViewportSize({ width: 1500, height: 1000 });
    await p.locator(".officebar .nh-toggle").click();
    await p.waitForTimeout(450);
    await p.screenshot({ path: "../Sales-day.png" });
    await p.locator(".pipeControls input").fill(String(d.no));
    assert.equal(await p.locator(".ticket").count(), 1);
    if (process.env.NOUR_ISOLATED_ADMIN_TEST === "1") {
      const employee = before.agents.find((x) => x.id !== before.me.id);
      await p.locator("form.agentBar select").selectOption(employee.id);
      await p.locator("form.agentBar button").click();
      await p.locator(".lane:nth-child(2) .ticket").waitFor();
      await p.reload();
      await p.locator(".ticket").first().waitFor();
      assert.equal(
        (await state()).deals.find((t) => t.id === d.id).agent,
        employee.id,
      );
      console.log("assignment persisted");
    }
    await p.locator(".workTabs a").last().click();
    await p.locator(".reports").waitFor();
    await p.locator(".workTabs a").nth(1).click();
    await p.locator(".dataGrid").waitFor();
    const keys = await p.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (k) =>
            (await (await caches.open(k)).keys()).map(
              (r) => new URL(r.url).pathname,
            ),
          ),
        )
      ).flat(),
    );
    console.log("cached", keys);
    assert(
      keys.every((k) =>
        [
          "/192.png",
          "/512.png",
          "/offline.html",
          "/manifest.webmanifest",
          "/identity.css",
          "/nour-house-light.png",
          "/theme.js",
          "/fonts/plex-arabic-400.woff2",
          "/fonts/alexandria-arabic-wght.woff2",
        ].includes(k),
      ),
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
