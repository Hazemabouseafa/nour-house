const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const base = "http://127.0.0.1:4280";
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const c = await b.newContext({ viewport: { width: 1440, height: 960 } });
    assert.equal(
      (await (await c.request.get(base + "/api/state")).json()).demo,
      true,
    );
    await c.request.post(base + "/api/demo", {
      headers: { origin: base },
      data: { role: "admin" },
    });
    const p = await c.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "/page/home");
    await p.waitForSelector(".pipeline");
    let docs = 0,
      reads = 0;
    p.on("request", (r) => {
      if (r.resourceType() === "document") docs++;
      if (r.url().endsWith("/api/state")) reads++;
    });
    const times = [];
    for (const key of [
      "queue",
      "people",
      "deals",
      "finance",
      "audit",
      "content",
      "home",
    ]) {
      const start = Date.now();
      await p.locator('.sidelinks a[href="/page/' + key + '"]').click();
      await p.waitForSelector(
        key === "home" ? ".pipeline" : '[data-section="' + key + '"]',
      );
      times.push(Date.now() - start);
    }
    console.log({ docs, reads, times, errors });
    assert.equal(docs, 0);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
