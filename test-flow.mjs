import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { config } from "./server/config.mjs";

const env = {
  ...process.env,
  NODE_ENV: "test",
  NOUR_DEMO: "1",
  NOUR_TEST: "1",
};
const { origin } = config(env);
assert.equal(origin, "http://127.0.0.1:14281");
const temp = await mkdtemp(join(tmpdir(), "nour-qa-"));
let child;
async function boot() {
  child = spawn(process.execPath, [resolve("server/demo.mjs")], {
    cwd: temp,
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("QA boot timeout")), 120000);
    child.once("error", fail);
    child.once("exit", () => {
      clearTimeout(timer);
      fail(Error("QA server stopped"));
    });
    child.stdout.on("data", (b) => {
      if (b.toString().includes("NOUR HOUSE " + origin)) {
        clearTimeout(timer);
        ok();
      }
    });
  });
  const r = await fetch(origin + "/healthz");
  assert.equal(r.status, 200);
}
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const ended = once(child, "exit");
    child.kill();
    await ended;
  }
}
function agent() {
  let cookie = "";
  return async (path, body, deny = false) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(origin + "/api/" + path, {
      headers: {
        cookie,
        origin,
        "content-type": raw ? "image/png" : "application/json",
      },
      method: body ? "POST" : "GET",
      body: raw ? body : body ? JSON.stringify(body) : undefined,
    });
    const cookies = r.headers.getSetCookie();
    if (cookies.length) cookie = cookies.map((c) => c.split(";")[0]).join("; ");
    const value = r.headers.get("content-type")?.includes("json")
      ? await r.json()
      : await r.arrayBuffer();
    if (deny) {
      assert.ok(
        [400, 401, 403, 404, 422].includes(r.status),
        path + " " + body?.action + " " + r.status,
      );
      return;
    }
    assert.ok(
      r.ok,
      path +
        " " +
        (body?.action || "") +
        " " +
        r.status +
        " " +
        (value?.error || value?.message || ""),
    );
    if (path === "state") {
      assert.match(r.headers.get("cache-control"), /no-store/);
      assert.equal(r.headers.get("x-content-type-options"), "nosniff");
      assert.equal(r.headers.get("x-frame-options"), "DENY");
    }
    return value;
  };
}
const buyer = agent(),
  owner = agent(),
  admin = agent(),
  staff = agent(),
  anon = agent();
async function signup(call, role, name) {
  const credentials = {
    email: randomUUID() + "@nour.example",
    password: randomUUID(),
  };
  await call("auth/sign-up/email", { ...credentials, name });
  await call("action", { action: "init", role });
  const me = (await call("state")).me;
  assert.equal(me.role, role);
  await call("auth/sign-out", {});
  assert.equal((await call("state")).me, null);
  await call("auth/sign-in/email", credentials);
  assert.equal((await call("state")).me.id, me.id);
  return me.id;
}
async function upload(call, file, kind = "document") {
  return (await call("upload/" + kind, await readFile("public/" + file))).id;
}
try {
  await boot();
  const recovery = agent(),
    email = randomUUID() + "@test.example",
    password = randomUUID();
  await recovery("auth/sign-up/email", {
    email,
    password,
    name: "حساب اختبار الاستعادة",
  });
  await recovery("auth/request-password-reset", { email });
  const token = await readFile(join(temp, ".private/qa3/mail-token"), "utf8");
  const newPassword = randomUUID();
  await recovery("auth/reset-password", { token, newPassword });
  await recovery("auth/reset-password", { token, newPassword }, true);
  await recovery("auth/sign-in/email", { email, password: newPassword });
  console.log("PASS single-use password recovery");
  await admin("demo", { role: "admin" });
  await staff("demo", { role: "staff" });
  const name = "محمود علي حسن عادل",
    customer = "أحمد علي محمد سعيد";
  const seller = await signup(owner, "owner", name),
    client = await signup(buyer, "buyer", customer);
  console.log("PASS fresh registration, logout, login and roles");
  const before = (await buyer("state")).units[0];
  const tick = Date.now(),
    times = [];
  await Promise.all(
    Array.from({ length: 24 }, async () => {
      const start = Date.now();
      await buyer("action", { action: "view", id: before.id });
      times.push(Date.now() - start);
    }),
  );
  assert.equal(
    (await buyer("state")).units.find((p) => p.id === before.id).views,
    before.views + 24,
  );
  console.log(
    "PASS 24 simultaneous views, total ms",
    Date.now() - tick,
    "p95 ms",
    times.sort((a, b) => a - b)[22],
  );
  const profile = {
    action: "profile",
    name,
    phone: "01000000000",
    capacity: "مالك",
    consent: true,
    docs: [await upload(owner, "192.png"), await upload(owner, "512.png")],
  };
  await owner("action", { ...profile, consent: false }, true);
  await owner("action", profile);
  const identity = {
    action: "identity",
    target: seller,
    verdict: "approved",
    confirmed: true,
  };
  await admin("action", {
    ...identity,
    verdict: "more",
    reason: "صورة غير واضحة",
  });
  assert.equal((await owner("state")).me.review, "more");
  await owner("action", {
    ...profile,
    docs: [await upload(owner, "0.webp"), profile.docs[1]],
  });
  const images = [];
  for (let i = 0; i < 5; i++)
    images.push(await upload(owner, i + ".webp", "photo"));
  const listing = {
    action: "unit",
    data: {
      title: "شقة اختبار بالزمالك",
      gov: "القاهرة",
      city: "القاهرة",
      region: "الزمالك",
      kind: "شقة",
      size: 120,
      price: 2100000,
      rooms: 3,
      description: "بيانات اختبار وهمية",
    },
    images,
    docs: [await upload(owner, "5.webp")],
    chain: [await upload(owner, "6.webp")],
  };
  await owner("action", { ...listing, chain: [] }, true);
  await owner("action", listing);
  const unit = (await owner("state")).mine[0].id;
  const review = { action: "review", id: unit, verdict: "approved" };
  await admin("action", review, true);
  await admin("action", identity);
  await admin("action", {
    ...review,
    verdict: "rejected",
    reason: "راجع وصف الإعلان",
  });
  await owner("action", { ...listing, id: unit });
  await admin("file/" + listing.docs[0]);
  await buyer("file/" + listing.docs[0], null, true);
  await anon("photo/" + images[0], null, true);
  await admin("action", review);
  const published = (await anon("state")).units.find((p) => p.id === unit);
  assert.equal(published.verified, true);
  assert.equal(published.sellerCompletion, 100);
  assert.equal(published.docs, undefined);
  assert.equal(published.images.length, 5);
  for (const image of images) await anon("photo/" + image);
  console.log(
    "PASS identity resubmission, contract, chain, review, publication, five photos",
  );
  const version = (await buyer("state")).fee.version;
  const request = { action: "request", id: unit, accept: true, version };
  await buyer("action", request, true);
  await buyer("action", {
    ...profile,
    name: customer,
    capacity: "مشتري",
    phone: "01100000000",
    docs: [await upload(buyer, "192.png"), await upload(buyer, "512.png")],
  });
  await admin("action", { ...identity, target: client });
  await buyer("action", { ...request, accept: false }, true);
  await buyer("action", request);
  await buyer("action", request, true);
  const id = (await buyer("state")).deals[0].id;
  const deal = async (call) =>
    (await call("state")).deals.find((d) => d.id === id);
  await admin("action", {
    action: "assign",
    id,
    target: (await staff("state")).me.id,
  });
  const message = { action: "message", id, text: "هل يمكن المعاينة غدًا؟" };
  await buyer("action", message, true);
  await owner("action", { action: "consent", id, accept: true, version });
  await buyer("action", message);
  assert.equal((await deal(owner)).messages[0].text, message.text);
  await owner("action", {
    action: "visit",
    id,
    date: new Date(Date.now() + 86400000).toISOString(),
  });
  for (const phase of ["معاينة مؤكدة", "تفاوض", "محجوزة"])
    await staff("action", { action: "phase", id, phase });
  console.log(
    "PASS bilateral consent, assignment, chat, appointment, negotiation, reservation",
  );
  const sale = { action: "sale", id, amount: 2000001 };
  const pay = {
    action: "pay",
    id,
    amount: 5000,
    side: "owner",
    receipt: randomUUID(),
  };
  await admin("action", pay, true);
  await staff("action", sale);
  await staff("action", sale, true);
  assert.ok(!(await anon("state")).units.some((p) => p.id === unit));
  await Promise.all([admin("action", pay), admin("action", pay)]);
  assert.equal((await deal(admin)).paid, 5000);
  await admin("action", { ...pay, receipt: randomUUID(), amount: 5000.01 });
  await admin("action", {
    ...pay,
    side: "buyer",
    receipt: randomUUID(),
    amount: 10000,
  });
  await admin("action", { ...pay, receipt: randomUUID(), amount: 0.01 }, true);
  const ledger = await deal(admin);
  assert.equal(ledger.payments.length, 3);
  assert.equal(ledger.commission, 10000.01);
  assert.equal(ledger.buyerCommission, 10000);
  assert.equal(
    ledger.commission - ledger.paid + ledger.buyerCommission - ledger.buyerPaid,
    0,
  );
  assert.equal((await deal(owner)).payments.length, 2);
  assert.equal((await deal(buyer)).payments.length, 1);
  console.log(
    "PASS sale, concurrent receipt retry, full settlement of both shares, zero balance",
  );
} finally {
  await stop();
  await rm(temp, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 250,
  });
}
