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

    const errors = [];
    for (const role of ["buyer", "owner", "staff", "admin"]) {
      const p = await login(role);
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(base + "/page/home");
      await p.locator(".sidelinks").waitFor();
      let docs = 0,
        reads = 0;
      p.on("request", (r) => {
        if (r.resourceType() === "document") docs++;
        if (r.url().endsWith("/api/state")) reads++;
      });
      for (const key of [
        role === "owner" ? "mine" : role === "buyer" ? "profile" : "queue",
        "deals",
        "finance",
        "notes",
        "home",
      ]) {
        await p.locator('.sidelinks a[href="/page/' + key + '"]').click();
        await p.waitForURL("**/page/" + key);
        await p
          .locator(
            key === "home" ? ".sidelinks" : '[data-section="' + key + '"]',
          )
          .waitFor();
      }
      console.log(role, docs, reads);
      assert.equal(docs, 0);
      if (role === "buyer") {
        const state = await (await p.request.get(base + "/api/state")).json();

        const act = async (page, data) => {
          const res = await page.request.post(base + "/api/action", {
            headers: { origin: base },
            data,
          });
          assert(res.ok(), await res.text());
        };
        const owner = await login("owner");
        let deal = state.deals[0];
        if (!deal) {
          const version = state.fee.version;
          await act(p, {
            action: "request",
            id: state.units[0].id,
            version,
            accept: true,
          });
          deal = (await (await p.request.get(base + "/api/state")).json())
            .deals[0];
          const id = deal.id;
          await act(owner, { action: "consent", id, version, accept: true });
          const admin = await login("admin"),
            worker = await login("staff");
          await act(admin, {
            action: "assign",
            id,
            target: (
              await (await worker.request.get(base + "/api/state")).json()
            ).me.id,
          });
          await admin.context().close();
          await worker.context().close();
          await act(p, {
            action: "message",
            id,
            text: "مساء الخير، هل العقار متاح للمعاينة؟",
          });
          await act(owner, {
            action: "message",
            id,
            text: "أهلاً بحضرتك، متاح خلال الأسبوع بعد العصر. أي يوم يناسبك؟",
          });
        }

        assert(deal, "need active deal");
        await p.locator('.sidelinks a[href="/page/deals"]').click();
        await p.locator(".jump-chat").first().click();
        await p.waitForURL("**/page/chat?**");
        const input = p.locator(".writeMessage textarea");
        await input.fill("هل يناسبك يوم الخميس للمعاينة؟");
        await input.press("Enter");
        await p
          .locator(".bubble")
          .getByText("هل يناسبك يوم الخميس للمعاينة؟")
          .last()
          .waitFor();
        await p.locator(".chatHeading button").click();
        await p.locator(".visitForm input").waitFor();
        await p.locator(".appointment summary").click();
        await p.locator(".toast").waitFor({ state: "hidden" });
        for (const width of [1440, 390, 320]) {
          await p.setViewportSize({ width, height: 940 });
          if (width === 390)
            await p
              .locator(".office .nh-toggle:visible")
              .first()
              .click({ timeout: 1500 })
              .catch(() => {});
          await p.evaluate(() => window.scrollTo(0, 0));
          await p.waitForTimeout(260);
          await p.screenshot({ path: "../Chat-" + width + ".png" });
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
          );
        }
        assert.equal(docs, 0);
        console.log("PASS chat");
        await owner.context().close();
      }
      await p.context().close();
    }
    const p = await b.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    await p.goto(base);
    await p
      .waitForResponse((r) => r.url().endsWith("/api/state"), { timeout: 2500 })
      .catch(() => {});
    let docs = 0,
      reads = 0;
    p.on("request", (r) => {
      if (r.resourceType() === "document") docs++;
      if (r.url().endsWith("/api/state")) reads++;
    });
    await p
      .locator(".estate a[href='/page/list']")
      .first()
      .evaluate((a) => a.click());
    await p.locator(".cover").first().waitFor();
    await p.locator('select[aria-label="ترتيب"]').selectOption("asc");
    await p.waitForURL("**sort=asc**");
    await p.locator(".cover").first().click();
    await p.locator(".details .unitInfo").waitFor();
    await p.goBack();
    await p.locator(".cover").first().waitFor();
    assert.equal(
      await p.locator('select[aria-label="ترتيب"]').inputValue(),
      "asc",
    );
    await p.locator(".innerHead a[href='/page/favorites']").click();
    await p.waitForURL("**/page/favorites");
    await p.locator(".innerHead a[href='/']").click();
    await p.locator(".estate").waitFor();
    console.log("public", docs, reads, errors);
    assert.equal(docs, 0);
    assert.deepEqual(errors, []);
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
