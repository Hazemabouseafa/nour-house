import { seed } from "./server/training-listings.mjs";
import assert from "node:assert/strict";
import { initial, project, apply, fee } from "./server/domain.mjs";
import { populate } from "./server/training.mjs";
process.env.NOUR_DEMO = "1";
const s = initial("owner", seed);
s.people = ["buyer", "owner", "admin", "staff"].map((role) => ({
  id: role,
  name: role,
  role,
  review: "approved",
  sample: true,
  saved: [],
}));
const [buyer, owner, admin, staff] = s.people;
const files = new Set();
await populate(s, async (id, bytes) => {
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  files.add(id);
});
assert.equal(files.size, s.files.length);
const visible = project(s, null);
assert.equal(visible.units.length, 10);
assert(!JSON.stringify(visible).includes(s.files[0].id));
const board = project(s, admin),
  sales = board.deals.filter((d) => d.sale);
assert.equal(sales.length, 4);
const total = (k) => sales.reduce((v, d) => v + d[k], 0);
console.log({
  units: s.units.length,
  people: s.people.length,
  files: files.size,
  active: s.deals.filter((x) => !x.closed).length,
  ready: board.deals.filter((d) => d.ready && !d.closed).length,
  sales: total("sale"),
  fee: total("commission") + total("buyerCommission"),
  paid: total("paid") + total("buyerPaid"),
  flags: s.flags.length,
});
for (const d of sales)
  assert.equal(d.sale / 100, d.commission + d.buyerCommission);
const id = s.deals.find((x) => x.no === 1014).id;
apply(s, admin, { action: "assign", id, target: staff.id });
assert(project(s, buyer).deals.find((x) => x.id === id).ready);
const pending = s.deals.find((d) => d.no === 1012);
assert.throws(() =>
  apply(s, buyer, { action: "message", id: pending.id, text: "اختبار" }),
);
apply(s, owner, {
  action: "consent",
  id: pending.id,
  accept: true,
  version: fee.version,
});
apply(s, buyer, { action: "message", id: pending.id, text: "اختبار" });
assert.equal(
  project(s, staff).deals.find((x) => x.id === pending.id).messages.length,
  1,
);
apply(s, admin, { action: "review", id: "NH-108", verdict: "approved" });
assert(project(s, null).units.some((x) => x.id === "NH-108"));
const p = s.people.find((x) => x.review === "pending");
apply(s, admin, {
  action: "identity",
  target: p.id,
  confirmed: true,
  verdict: "approved",
});
apply(s, staff, {
  action: "pay",
  id: sales.find((d) => d.no === 1002).id,
  side: "owner",
  amount: 30000,
});
console.log("Training workflows passed");

const { seedTrainingServices } = await import("./server/training.mjs");
for (const u of [owner, buyer, admin]) u.email = u.role + "@nour.example";
seedTrainingServices(s);
assert.equal(s.services.length, 18);
const before = JSON.stringify(s.services);
seedTrainingServices(s);
assert.equal(JSON.stringify(s.services), before);
assert.equal(project(s, staff).services.length, 0);
assert.equal(project(s, null).services.length, 0);
for (const kind of ["legal", "photo"]) {
  const samples = s.services.filter((x) => x.kind === kind);
  assert.equal(new Set(samples.map((x) => x.status)).size, 8);
}
for (const [client, kind] of [
  [owner, "photo"],
  [owner, "legal"],
  [buyer, "legal"],
]) {
  const samples = project(s, client).services.filter((x) => x.kind === kind);
  const pending = samples.find((x) => x.status === "pending");
  apply(s, admin, {
    id: pending.id,
    action: "quoteService",
    amount: 1400,
    scope: "تفاصيل عرض السعر التجريبي",
  });
  apply(s, client, {
    id: pending.id,
    action: "acceptService",
    accept: true,
    amount: 1400,
  });
  assert.equal(
    project(s, client).services.find((x) => x.id === pending.id).status,
    "accepted",
  );
  const quoted = samples.find((x) => x.status === "quoted");
  apply(s, client, { id: quoted.id, action: "declineService" });
  assert.equal(
    project(s, client).services.find((x) => x.id === quoted.id).status,
    "declined",
  );
}
console.log(
  "PASS 18 demo services, 8 stages, role visibility, idempotence, quote, accept and decline",
);
