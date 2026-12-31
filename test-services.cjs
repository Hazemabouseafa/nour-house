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

    const admin = await login("admin"),
      owner = await login("owner"),
      buyer = await login("buyer");
    for (const p of [owner, buyer, admin]) p.setDefaultTimeout(20000);
    const go = async (p, path) => {
      await p.goto(base + "/page/" + path);
      await p.locator(".office").waitFor();
    };
    const click = (p, name) =>
      p.getByRole("button", { name, exact: true }).click();
    await go(owner, "home");
    await owner.locator(".sidelinks a[href='/page/services']").click();
    await owner.locator(".serviceChoices").waitFor();
    await owner.evaluate(() => document.fonts.ready);
    await owner.screenshot({ path: "../Nour-services.png" });
    await owner.locator(".serviceChoices a[href*=photo]").click();
    await owner.locator(".serviceDetail select").selectOption("new");
    await owner.fill("input[name=title]", "شقة بحديقة في الشيخ زايد");
    await owner.fill(
      "textarea[name=brief]",
      "ثلاث غرف وصالة، يفضل التصوير صباحًا",
    );
    await click(owner, "طلب عرض سعر");
    await owner.locator(".serviceRow").click();
    await go(admin, "services");
    await admin.locator(".serviceRow").click();
    await admin.fill("input[name=amount]", "1250");
    await admin.fill(
      "textarea[name=scope]",
      "جلسة تصوير لمدة ساعة وتسليم خمس صور خلال يومين",
    );
    await click(admin, "إرسال عرض السعر");
    await admin
      .getByText("بانتظار الموافقة", { exact: true })
      .first()
      .waitFor();
    await owner.locator(".serviceOffer").waitFor();
    await owner.setViewportSize({ width: 390, height: 990 });
    await owner.waitForTimeout(500);
    await owner.locator(".toast").waitFor({ state: "hidden" });
    assert(
      await owner.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await owner.screenshot({ path: "../Nour-photo-offer.png" });
    await owner.locator(".terms input").check();
    await click(owner, "قبول عرض السعر");
    await click(admin, "بدء التنفيذ");
    await admin.fill("textarea[name=result]", "تم تسليم الصور لصاحب الطلب");
    await click(admin, "تأكيد إتمام الخدمة");
    await owner.locator(".servicePhase").filter({ hasText: "مكتمل" }).waitFor();
    console.log(
      "PASS photo request, admin quote, realtime consent, start, complete",
    );

    await admin.locator(".serviceDetail .profileName").first().click();
    await admin.locator('[data-activity="services"]').click();
    await admin.locator(".activityRecord").first().click();
    await admin.locator(".profileReturn").waitFor();
    async function pay(amount) {
      await admin.fill(".servicePayments input[name=amount]", String(amount));
      await admin.locator(".servicePayments input[type=checkbox]").check();
      await click(admin, "تسجيل تحصيل الخدمة");
    }
    await pay(500);
    await owner.locator(".serviceReceipt").first().waitFor();
    assert.equal(await owner.locator(".servicePayments form").count(), 0);
    await admin.locator(".profileReturn").click();
    await admin.locator('[data-activity="services"][aria-current]').waitFor();
    assert.match(
      await admin.locator(".activityRecord").first().innerText(),
      /750/,
    );
    await go(admin, "finance");
    const photo = admin.locator('tr[data-kind="photo"] td');
    assert.match(await photo.nth(1).innerText(), /500/);
    assert.match(await photo.nth(2).innerText(), /750/);
    assert.doesNotMatch(
      await admin.locator(".balances").innerText(),
      /500|750/,
    );
    await admin.locator(".serviceReport .serviceRow").first().click();
    await pay(750);
    await owner.getByText("تم السداد بالكامل").waitFor();
    await admin.locator(".servicePayments form").waitFor({ state: "detached" });
    await go(admin, "home?mode=reports");
    await admin.locator(".serviceReport").waitFor();
    assert.match(await photo.nth(1).innerText(), /1,250/);
    console.log(
      "PASS profile service link, partial and final receipts, user balance, reports and separate commissions",
    );
    await go(buyer, "services");
    assert.equal(await buyer.locator(".serviceRow").count(), 0);
    await buyer.locator(".serviceChoices a[href*=legal]").click();
    await buyer.locator(".serviceDetail select").selectOption({ index: 1 });
    await buyer.fill("textarea[name=brief]", "طلب مراجعة تسلسل الملكية");
    await click(buyer, "طلب عرض سعر");
    await buyer.locator(".serviceRow").click();
    await go(admin, "services");
    await admin
      .locator(".serviceRow")
      .filter({ hasText: "محامي نور هاوس" })
      .click();
    await admin.fill("input[name=amount]", "950");
    await admin.fill("textarea[name=scope]", "مراجعة عقد البيع خلال يومين");
    await click(admin, "إرسال عرض السعر");
    await click(buyer, "رفض العرض");
    await admin
      .locator(".servicePhase")
      .filter({ hasText: "رُفض العرض" })
      .waitFor();
    console.log("PASS legal request, quote, refusal, isolation");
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
