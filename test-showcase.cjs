const { chromium } = require("@playwright/test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { spawn } = require("node:child_process"),
  { once } = require("node:events");
const base = "http://127.0.0.1:14281";
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nh-ui-"));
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
    const demo = base + "/showcase/";
    const page = await b.newPage({
      viewport: { width: 1366, height: 890 },
      reducedMotion: "reduce",
    });
    const errors = [],
      requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 140));
    });
    page.on("request", (r) => {
      if (/\/(api|socket\.io)\//.test(r.url()) || r.method() !== "GET")
        requests.push(r.url().split("?")[0]);
    });
    page.on("websocket", (ws) => requests.push(ws.url()));
    page.on("response", (r) => {
      if (r.status() >= 400)
        errors.push(r.status() + " " + r.url().slice(0, 120));
    });
    page.setDefaultTimeout(12000);
    const landing = await page.goto(demo);
    assert.equal(landing.status(), 200, "showcase entry must be served");
    assert.match(landing.headers()["x-robots-tag"] || "", /noindex/);
    const heading = page.locator(".motto h1");
    await heading.waitFor();
    assert.equal((await heading.textContent()).trim(), "من المالك مباشرة");
    await page.locator("[data-unit]").first().waitFor();
    assert((await page.locator("[data-unit]").count()) >= 3);
    const local = async (path) => {
      await page.goto(demo + "#" + path);
      await page.waitForURL(demo + "#" + path);
    };
    const role = async (key) => {
      await local("/page/login");
      await page.locator('[data-role="' + key + '"]').click();
      await page.locator(".office").waitFor();
    };
    const shot = async (name) => {
      if (process.env.SHOWCASE_CAPTURE) {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: path.resolve(
            process.env.SHOWCASE_CAPTURE,
            "Nour-House-" + name + ".jpg",
          ),
          quality: 91,
        });
      }
    };
    assert((await page.locator(".presentationBar").boundingBox()).height < 55);
    await page
      .locator(".sky img")
      .first()
      .evaluate((img) => img.decode());
    await shot("Client-Hero");
    await local("/page/login");
    await page.locator(".rolePicker").waitFor();
    await shot("Client-Accounts");
    await role("admin");
    await page.locator('.office[data-admin="true"]').waitFor();
    await shot("Client-Admin");
    assert.equal(await page.locator('.office[data-admin="true"]').count(), 1);
    for (const path of [
      "queue",
      "people",
      "deals",
      "services",
      "finance",
      "audit",
    ]) {
      await local("/page/" + path);
      await page.locator('[data-section="' + path + '"]').waitFor();
    }
    await local("/page/queue?id=NH-108");
    const file = await page
      .locator('a[href*="/showcase/docs/"]')
      .first()
      .getAttribute("href");
    assert.ok((await page.request.get(base + file)).ok());
    await page
      .locator(".reviewSheet select[name=verdict]")
      .first()
      .selectOption("approved");
    await page
      .getByRole("button", { name: "تسجيل القرار", exact: true })
      .first()
      .click();
    await page.locator(".toast").first().waitFor({ timeout: 4000 });
    assert.equal(
      (await page.locator(".toast").first().textContent()).trim(),
      "تم تسجيل القرار",
    );
    await page.reload();
    await page.locator('[data-section="queue"]').waitFor();
    await role("buyer");
    assert.equal(await page.locator('.office[data-admin="true"]').count(), 0);
    await local("/property/NH-108");
    await page.locator(".galleryStrip").waitFor();
    await role("staff");
    await role("owner");
    await page.setViewportSize({ width: 390, height: 844 });
    await local("/");
    await heading.waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    );
    await page
      .locator(".sky img")
      .first()
      .evaluate((img) => img.decode());
    await shot("Client-Mobile");
    await page
      .locator('article[data-unit] a[href*="property/"]')
      .first()
      .click();
    await page.waitForURL(/showcase\/#\/property\//);
    await page.locator(".galleryStrip").waitFor();
    assert.equal(await page.locator(".galleryStrip button").count(), 5);
    await page.goBack();
    await heading.waitFor();
    await page.getByRole("button", { name: "إعادة ضبط العرض" }).click();
    await page.getByRole("button", { name: "تأكيد البدء من جديد" }).click();
    await page.waitForURL(demo);
    await page.getByText("اختار حساب", { exact: true }).waitFor();
    await local("/property/NH-108");
    await page.getByText(/العقار غير متاح حاليًا/).waitFor();
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log(
      "PASS showcase CTA, gallery, four roles, dashboard sections, session reload, no production API or socket",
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
