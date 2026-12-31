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
    const pub = "public/";
    const id = Date.now().toString(36),
      title = "شقة اختبار بالمهندسين " + id.replace(/[0-9]/g, "x");
    let last;
    try {
      async function page() {
        let p = await b.newPage({ viewport: { width: 1280, height: 900 } });
        p.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 180)));
        p.on("response", async (r) => {
          if (r.status() >= 400)
            console.log("FAIL", r.url(), (await r.text()).slice(0, 160));
        });
        p.setDefaultTimeout(24000);
        return (last = p);
      }
      const click = (p, t) => {
        last = p;
        return p.getByRole("button", { name: t, exact: true }).first().click();
      };
      const fill = (p, k, v) => p.locator('[name="' + k + '"]').fill(v);
      const goto = async (p, s) => {
        last = p;
        await p.goto(base + "/page/" + s);
        await p.locator(".inside").waitFor();
      };
      const upload = (p, k, f) =>
        p
          .locator("input[name=" + k + "]")
          .first()
          .setInputFiles(pub + f);
      async function register(role, name) {
        const p = await page();
        await goto(p, "register");
        await fill(p, "name", name);
        await fill(p, "email", role + id + "@test.example");
        await fill(p, "password", "Localonly-" + id);
        await p.selectOption("[name=role]", role);
        await click(p, "إنشاء الحساب");
        await p.waitForURL("**/page/home");
        if (role === "owner") await click(p, "إضافة عقار");
        else {
          await p.goto(base + "/property/NH-101");
          await click(p, "طلب تواصل أو معاينة");
        }
        await fill(p, "phone", "01012345678");
        await p
          .locator("input[name=id]")
          .nth(0)
          .setInputFiles(pub + "192.png");
        await p
          .locator("input[name=id]")
          .nth(1)
          .setInputFiles(pub + "512.png");
        await p.locator("input[type=checkbox]").check();
        await click(p, "إرسال للتحقق");
        if (role === "owner") await p.locator("[name=title]").waitFor();
        else await p.getByText(/استلمنا المستندات/).waitFor();
        console.log("submitted ID", role);
        return p;
      }
      const reset = await page();
      const email = "recover" + id + "@test.example";
      const originHeaders = { origin: base };
      const client = await b.newContext();
      assert(
        (
          await client.request.post(base + "/api/auth/sign-up/email", {
            headers: originHeaders,
            data: {
              name: "اختبار استعادة الحساب",
              email,
              password: "Localonly-" + id,
            },
          })
        ).ok(),
      );
      await goto(reset, "login");
      await click(reset, "نسيت كلمة المرور؟");
      await fill(reset, "email", email);
      await click(reset, "إرسال رابط الاستعادة");
      await reset.getByText(/لو البريد مسجّل/).waitFor();
      const token = fs.readFileSync(
        path.join(tmp, ".private/qa3/mail-token"),
        "utf8",
      );
      await reset.goto(base + "/page/login#reset=" + encodeURIComponent(token));
      await reset.locator("[name=confirm]").waitFor();
      await fill(reset, "password", "Changed-" + id);
      await fill(reset, "confirm", "Changed-" + id);
      await click(reset, "حفظ كلمة المرور");
      await reset.waitForURL("**/page/login?updated=1");
      assert(
        (
          await client.request.post(base + "/api/auth/sign-in/email", {
            headers: originHeaders,
            data: { email, password: "Changed-" + id },
          })
        ).ok(),
      );
      await client.close();
      await reset.close();
      console.log("PASS password recovery UI");
      const a = await page();
      await goto(a, "login");
      await click(a, "مدير");
      await a.waitForURL("**/page/home");
      await goto(a, "notes");
      const audience = a.getByRole("combobox", { name: "مستلم الإشعار" });
      assert.equal(await audience.inputValue(), "");
      assert.equal(
        await audience.evaluate((el) => el.validity.valueMissing),
        true,
      );
      await goto(a, "content");
      await click(a, "فئات العقارات");
      await upload(a, "image0", "0.webp");
      await click(a, "نشر التغييرات");
      await a.getByText("تم نشر التغييرات", { exact: true }).first().waitFor();
      await a.goto(base);
      await a.waitForSelector(".categoryRail img");
      assert.match(
        await a.locator(".categoryRail img").first().getAttribute("src"),
        /api\/photo/,
      );
      console.log("CMS passed");
      let ownerName = "سليم محمد أحمد حسن " + id,
        buyerName = "هدى علي سعيد مصطفى " + id;
      const o = await register("owner", ownerName);
      for (let [k, v] of Object.entries({
        title,
        price: "2500000",
        rooms: "2",
        size: "120",
      }))
        await fill(o, k, v);
      for (let [k, v] of Object.entries({
        gov: "الجيزة",
        city: "الجيزة",
        region: "المهندسين",
        kind: "شقة",
      }))
        await o.selectOption("[name=" + k + "]", v);
      await upload(o, "images", "1.webp");
      await upload(o, "docs", "2.webp");
      await upload(o, "chain", "3.webp");
      await click(o, "إرسال للمراجعة");
      await o.waitForURL("**/page/mine");
      const buyer = await register("buyer", buyerName);
      const state = async (p) =>
        (await p.request.get(base + "/api/state")).json();
      assert.equal(
        (await state(buyer)).units.some((x) => x.title === title),
        false,
      );

      for (const name of [ownerName, buyerName]) {
        await goto(a, "people");
        await a.locator(".ledger.linkedRow").filter({ hasText: name }).click();
        let r = a.locator("section.block").filter({ hasText: name });
        await r.locator("[name=verdict]").selectOption("approved");
        await r.locator("[name=confirmed]").check();
        await r.getByText("تسجيل القرار").click();
        await a.waitForFunction(
          async (name) =>
            (await (await fetch("/api/state")).json()).people.some(
              (x) => x.name === name && x.review === "approved",
            ),
          name,
        );
      }
      await goto(a, "queue");
      await a.locator(".ledger.linkedRow").filter({ hasText: title }).click();
      const row = a.locator("section.block").filter({ hasText: title });
      await row.locator("[name=verdict]").selectOption("approved");
      await row.getByText("تسجيل القرار").click();
      await assert.doesNotReject(async () => {
        for (let i = 0; i < 25; i++) {
          if ((await state(buyer)).units.some((x) => x.title === title)) return;
          await a.waitForTimeout(200);
        }
        throw Error("publication timeout");
      });
      const unit = (await state(buyer)).units.find((x) => x.title === title);
      assert.equal(unit.sellerCompletion, 100);
      assert.ok(!unit.docs && !unit.chain);
      console.log("review passed");
      await buyer.route(
        "**/api/state",
        async (r) => {
          await new Promise((f) => setTimeout(f, 2200));
          await r.continue();
        },
        { times: 1 },
      );
      await buyer.goto(base + "/property/" + unit.id);
      await click(buyer, "طلب تواصل أو معاينة");
      await buyer.locator("[name=commission]").check();
      await click(buyer, "إرسال الطلب");
      await buyer.waitForURL("**/page/deals");
      await goto(a, "deals");
      const t = a.locator("section.block").filter({ hasText: title });
      await t.locator("select").selectOption({ label: "سارة نور هاوس" });
      await t.getByText("تعيين", { exact: true }).click();
      await a.waitForFunction(
        async (title) =>
          (await (await fetch("/api/state")).json()).deals.some(
            (x) => x.title === title && x.agent,
          ),
        title,
      );
      await goto(o, "deals");
      await click(o, "مراجعة شروط المحادثة");
      await o.locator("[name=commission]").check();
      await click(o, "موافقة ومتابعة");
      await click(o, "فتح المحادثة");
      await click(buyer, "فتح المحادثة");
      await fill(buyer, "text", "ممكن نتفق على موعد؟");
      await click(buyer, "إرسال");
      await o.locator(".thread").getByText("ممكن نتفق على موعد؟").waitFor();
      console.log("chat passed");
    } catch (e) {
      console.error(
        e.message.slice(0, 600),
        new URL(last.url()).pathname,
        (await last.locator("body").innerText()).slice(-450),
      );
      process.exitCode = 1;
    }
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
