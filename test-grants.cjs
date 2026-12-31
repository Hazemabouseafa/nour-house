const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { spawn } = require("node:child_process"),
  { once } = require("node:events");
const base = "http://127.0.0.1:14281";
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nh-permissions-"));
  fs.cpSync("dist", path.join(tmp, "dist"), { recursive: true });
  const server = spawn(process.execPath, [path.resolve("server/demo.mjs")], {
    env: { ...process.env, NODE_ENV: "test", NOUR_TEST: "1" },
    cwd: tmp,
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  let b;
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(Error("service timeout")), 180000);
      server.once("exit", () => {
        clearTimeout(t);
        fail(Error("isolated service exited"));
      });
      server.stdout.on("data", (c) => {
        if (c.toString().includes("NOUR HOUSE " + base)) {
          clearTimeout(t);
          ok();
        }
      });
    });
    b = await chromium.launch({ channel: "msedge" });
    async function login(role) {
      const c = await b.newContext({ viewport: { width: 1440, height: 960 } });
      assert(
        (
          await c.request.post(base + "/api/demo", {
            headers: { origin: base },
            data: { role },
          })
        ).ok(),
      );
      const p = await c.newPage();
      p.on("pageerror", (e) =>
        console.log("page error", e.message.slice(0, 130)),
      );
      return p;
    }
    const a = await login("admin"),
      buyer = await login("buyer");
    const state = async (p) =>
      (await p.request.get(base + "/api/state")).json();
    await a.goto(base + "/page/home");
    await a.locator('.sidelinks a[href="/page/permissions"]').click();
    await a.locator(".grantRow").first().waitFor();
    await a.evaluate(() => document.fonts.ready);
    await a.screenshot({ path: "../Users-list.png" });
    await a.locator(".grantList input").fill("buyer@nour.example");
    await a.locator(".grantRow").click();
    await a.locator('.grantGrid [name="flags"]').check();
    await a.locator('.grantGrid [name="queue"]').check();
    await a.screenshot({ path: "../User-rights.png" });
    for (const width of [390, 320, 768, 1440]) {
      await a.setViewportSize({ width, height: 920 });
      assert.equal(
        await a.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      if (width === 390)
        await a.screenshot({
          path: "../User-rights-mobile.png",
          fullPage: true,
        });
    }
    const save = async () => {
      await a.locator(".grantConfirm input").check();
      await a.locator(".grantSave .primary").click();
      await a
        .locator(".grantSave span")
        .filter({ hasText: "تم الحفظ" })
        .waitFor();
    };
    await save();
    const user = await state(buyer);
    assert.equal(user.me.role, "buyer");
    assert(user.queue.length > 0);
    assert.equal(user.people.length, 0);
    await buyer.goto(base + "/page/home");
    const queue = buyer.locator('.sidelinks a[href="/page/queue"]');
    await queue.click();
    await buyer.locator(".ledger.linkedRow").first().waitFor();
    assert.equal(
      await buyer.locator('.sidelinks a[href="/page/permissions"]').count(),
      0,
    );
    await a.locator(".grantHeader button").click();
    await save();
    await buyer
      .getByText("الصلاحية المطلوبة غير متاحة لحسابك.")
      .waitFor({ timeout: 40000 });
    assert.equal((await state(buyer)).queue.length, 0);
    assert.equal(
      (await state(a)).audit.filter((x) => x.action === "permissions").length,
      2,
    );
    console.log(
      "PASS grant/revoke, live refresh, data visibility, audit, responsive",
    );
  } finally {
    await b?.close();
    if (server.exitCode === null) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
    fs.rmSync(tmp, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 250,
    });
  }
})();
