import { seed } from "./training-listings.mjs";
import { describe, it, expect, beforeEach } from "vitest";
import { apply, project, initial, blocked, fee } from "./domain.mjs";
let s, p, owner, buyer, admin, other, staff;
beforeEach(() => {
  s = initial("owner", seed);
  s.people = ["owner", "buyer", "admin", "buyer", "staff"].map((role, i) => ({
    role,
    id: i === 3 ? "other" : role,
    name: role,
    review: "approved",
    docs: ["secret", "back"],
    saved: [],
  }));
  [owner, buyer, admin, other, staff] = s.people;
  p = s.units[0];
  p.docs = ["private-file"];
  p.chain = ["private-chain"];
});
const request = () => {
  apply(s, buyer, {
    action: "request",
    id: p.id,
    accept: true,
    version: fee.version,
  });
  return s.deals[0].id;
};
const start = () => {
  let id = request();
  apply(s, admin, { action: "assign", target: staff.id, id });
  apply(s, owner, {
    action: "consent",
    id,
    accept: true,
    version: fee.version,
  });
  return id;
};
describe("Nour House", () => {
  it("keeps documents separate", () => {
    for (const u of [null, other, buyer])
      expect(JSON.stringify(project(s, u))).not.toContain("private-file");
    expect(project(s, owner).mine[0].docs).toContain("private-file");
  });
  it("does not approve all listings on identity approval", () => {
    p.review = "pending";
    apply(s, admin, {
      action: "identity",
      target: "owner",
      verdict: "approved",
      confirmed: true,
    });
    expect(project(s, null).units.length).toBe(6);
  });
  it("preserves published version until approval", () => {
    apply(s, owner, {
      action: "unit",
      id: p.id,
      data: { ...p, price: 900000 },
    });
    expect(project(s, null).units[0].price).toBe(6800000);
    expect(() =>
      apply(s, owner, { action: "review", verdict: "approved", id: p.id }),
    ).toThrow();
    apply(s, admin, { action: "review", verdict: "approved", id: p.id });
    expect(project(s, null).units[0].price).toBe(900000);
  });
  it("enforces verification and assignment", () => {
    buyer.review = "pending";
    expect(request).toThrow();
    buyer.review = "approved";
    const id = request();
    expect(request).toThrow();
    expect(() =>
      apply(s, buyer, { action: "message", id, text: "أهلا" }),
    ).toThrow();
    expect(() =>
      apply(s, buyer, { action: "assign", id, target: staff.id }),
    ).toThrow();
    owner.review = "paused";
    expect(() =>
      apply(s, admin, { action: "assign", id, target: staff.id }),
    ).toThrow();
  });
  it("limits chat and logs blocked texts", () => {
    const id = start();
    for (const text of [
      "٠١٠ ١٢٣٤ ٥٦٧٨",
      "https://example.com",
      "foo@site.eg",
      "١٢ شارع ٩",
    ])
      expect(blocked(text)).toBe(true);
    apply(s, buyer, { action: "message", id, text: "foo@site.eg" });
    expect(s.flags).toHaveLength(1);
    expect(s.deals[0].messages).toHaveLength(0);
    apply(s, buyer, { action: "message", id, text: "ممكن معاينة بكرة؟" });
    expect(project(s, staff).deals[0].messages).toHaveLength(1);
    expect(project(s, other).deals).toHaveLength(0);
    expect(() =>
      apply(s, other, { action: "message", id, text: "رسالة" }),
    ).toThrow();
  });
  it("records a sale once and caps collections", () => {
    const id = start(),
      sale = { action: "sale", id, amount: 2000000 };
    expect(() => apply(s, owner, sale)).toThrow();
    apply(s, staff, sale);
    expect(() => apply(s, admin, sale)).toThrow();
    expect(s.deals[0].commission).toBe(10000);
    expect(s.deals[0].buyerCommission).toBe(10000);
    apply(s, admin, { action: "pay", side: "buyer", id, amount: 10000 });
    expect(() =>
      apply(s, admin, { action: "pay", side: "buyer", id, amount: 1 }),
    ).toThrow();
    expect(project(s, owner).deals[0].buyerPaid).toBeUndefined();
    expect(project(s, buyer).deals[0].buyerPaid).toBe(10000);
    apply(s, admin, { action: "pay", side: "owner", id, amount: 5000 });
    expect(s.deals[0].commission - s.deals[0].paid).toBe(5000);
    expect(() =>
      apply(s, staff, { action: "pay", side: "owner", id, amount: 5001 }),
    ).toThrow();
    expect(project(s, buyer).deals[0].commission).toBeUndefined();
    expect(project(s, null).units.some((t) => t.id === p.id)).toBe(false);
  });
});

it("requires bilateral acceptance even on direct access", () => {
  expect(() => apply(s, buyer, { action: "request", id: p.id })).toThrow();
  const id = request();
  apply(s, admin, { action: "assign", id, target: staff.id });
  expect(() =>
    apply(s, buyer, {
      action: "consent",
      id,
      accept: true,
      version: fee.version,
    }),
  ).toThrow();
  expect(() => apply(s, staff, { action: "sale", id, amount: 900 })).toThrow();
  expect(() =>
    apply(s, buyer, { action: "message", id, text: "مرحبا" }),
  ).toThrow();
  expect(project(s, owner).deals[0].ready).toBe(false);
  apply(s, owner, {
    action: "consent",
    id,
    accept: true,
    version: fee.version,
  });
  expect(project(s, buyer).deals[0].ready).toBe(true);
  expect(JSON.stringify(project(s, null))).not.toContain("private-chain");
});
it("requires ownership chain and ID separately", () => {
  p.id = "production-listing";
  delete p.chain;
  expect(() =>
    apply(s, owner, { action: "unit", id: p.id, data: p }),
  ).toThrow();
  expect(() =>
    apply(s, admin, { action: "review", id: p.id, verdict: "approved" }),
  ).toThrow();
  delete owner.docs;
  expect(() =>
    apply(s, owner, { action: "unit", id: p.id, data: p }),
  ).toThrow();
});

it("deduplicates repeated collections and keeps both ledgers separate", () => {
  const id = start();
  apply(s, staff, { action: "sale", id, amount: 1000001 });
  const pay = {
    action: "pay",
    id,
    receipt: "7a54a12e-9abc-4d66-b111-9fd76a3c6f41",
    amount: 80,
    side: "buyer",
  };
  apply(s, admin, pay);
  apply(s, admin, pay);
  expect(s.deals[0].buyerPaid).toBe(80);
  expect(s.deals[0].commission + s.deals[0].buyerCommission).toBe(10000.01);
  expect(project(s, owner).deals[0].payments).toHaveLength(0);
  expect(project(s, buyer).deals[0].payments).toHaveLength(1);
  expect(() => apply(s, admin, { ...pay, amount: 120 })).toThrow();
});
it("requires the actual parties and recorded fee version for chat", () => {
  const id = start();
  s.deals[0].ownerConsent.version = "outdated";
  expect(() =>
    apply(s, buyer, { action: "message", id, text: "مرحبا" }),
  ).toThrow();
});
it("keeps negotiation status when reassigning a case", () => {
  const id = start();
  apply(s, staff, { action: "phase", id, phase: "تفاوض" });
  apply(s, admin, { action: "assign", id, target: admin.id });
  expect(s.deals[0].phase).toBe("تفاوض");
});
it("allows five ordered photos, keeps changes private and checks ownership", () => {
  const original = p.images[0];
  const ids = ["one", "two", "three", "four", "five", "six"];
  s.files.push(
    ...ids.map((id) => ({ id, kind: "photo", by: owner.id })),
    { id: "foreign", kind: "photo", by: other.id },
    { id: "contract", kind: "document", by: owner.id },
  );
  const edit = (images) =>
    apply(s, owner, { action: "unit", id: p.id, data: { ...p }, images });
  for (const invalid of [
    [],
    ids,
    ["one", "one"],
    ["foreign"],
    ["contract"],
    ["/api/photo/foreign"],
    ["/4.webp"],
  ])
    expect(() => edit(invalid)).toThrow();
  edit(["one", original, "two", "three", "four"]);
  expect(project(s, null).units[0].images).toEqual([original]);
  expect(p.draft.images).toHaveLength(5);
  edit(["/api/photo/two", original, "five"]);
  apply(s, admin, { action: "review", verdict: "approved", id: p.id });
  expect(project(s, null).units[0].images).toEqual([
    "/api/photo/two",
    original,
    "/api/photo/five",
  ]);
});

it("closes competing requests on sale and never charges the other buyer", () => {
  const id = start();
  apply(s, other, {
    action: "request",
    id: p.id,
    accept: true,
    version: fee.version,
  });
  const second = s.deals[0];
  apply(s, staff, { action: "sale", id, amount: 2000001 });
  expect(second.closed).toBeTruthy();
  expect(second.sale).toBeUndefined();
  expect(second.buyerCommission).toBeUndefined();
  expect(() =>
    apply(s, admin, { action: "pay", id: second.id, amount: 1, side: "buyer" }),
  ).toThrow();
  expect(() =>
    apply(s, admin, { action: "sale", id: second.id, amount: 2000001 }),
  ).toThrow();
});
it("rejects fractional piastres and conflicting receipt retries", () => {
  const id = start();
  apply(s, staff, { action: "sale", id, amount: 1000000 });
  const pay = {
    action: "pay",
    id,
    side: "owner",
    receipt: "fa56f443-a255-4b34-a935-97d5a6bf95df",
    amount: 0.01,
  };
  expect(() => apply(s, staff, { ...pay, amount: 0.001 })).toThrow();
  apply(s, staff, pay);
  expect(() => apply(s, staff, { ...pay, amount: 0.02 })).toThrow();
  expect(s.deals[0].paid).toBe(0.01);
});

it("releases a reservation after the last negotiation closes", () => {
  const id = start();
  apply(s, staff, { action: "phase", phase: "محجوزة", id });
  apply(s, staff, { action: "close", id });
  expect(p.status).toBe("متاحة");
});
it("keeps a reservation while another inquiry is being negotiated", () => {
  const id = start();
  apply(s, staff, { action: "phase", phase: "محجوزة", id });
  apply(s, other, {
    action: "request",
    id: p.id,
    accept: true,
    version: fee.version,
  });
  const second = s.deals[0].id;
  apply(s, admin, { action: "assign", id: second, target: staff.id });
  apply(s, owner, {
    action: "consent",
    id: second,
    accept: true,
    version: fee.version,
  });
  apply(s, staff, { action: "phase", phase: "تفاوض", id: second });
  expect(p.status).toBe("محجوزة");
  apply(s, staff, { action: "close", id });
  expect(p.status).toBe("تحت التفاوض");
});
it("does not confirm elapsed appointments", () => {
  const id = start();
  s.deals[0].date = new Date(Date.now() - 86400000).toISOString();
  expect(() =>
    apply(s, staff, { action: "phase", phase: "معاينة مؤكدة", id }),
  ).toThrow();
});
it("keeps commitment to the exact terms for odd pound sale prices", () => {
  const id = start();
  apply(s, staff, { action: "sale", id, amount: 2000001 });
  expect(s.deals[0]).toMatchObject({
    commission: 10000.01,
    buyerCommission: 10000,
  });
});
it("pauses new listings and requests without interrupting open chats", () => {
  const id = start();
  s.content = { intake: { listings: false, requests: false } };
  expect(() => apply(s, owner, { action: "unit" })).toThrow(/متوقف/);
  expect(() =>
    apply(s, other, {
      action: "request",
      id: p.id,
      accept: true,
      version: fee.version,
    }),
  ).toThrow(/متوقف/);
  apply(s, buyer, { action: "message", id, text: "متى المعاينة؟" });
  expect(s.deals[0].messages).toHaveLength(1);
});

it("grants and revokes specific capabilities without changing the customer role", () => {
  const save = {
    action: "permissions",
    target: buyer.id,
    permissions: ["queue", "flags"],
    revision: 0,
  };
  apply(s, admin, save);
  expect(buyer.role).toBe("buyer");
  expect(project(s, buyer).queue.length).toBeGreaterThan(0);
  expect(project(s, buyer).people).toHaveLength(0);
  expect(() =>
    apply(s, buyer, {
      action: "identity",
      target: owner.id,
      confirmed: true,
      verdict: "approved",
    }),
  ).toThrow();
  expect(() => apply(s, admin, save)).toThrow();
  apply(s, admin, { ...save, permissions: [], revision: 1 });
  expect(project(s, buyer).queue).toHaveLength(0);
  expect(() =>
    apply(s, buyer, { action: "review", id: p.id, verdict: "approved" }),
  ).toThrow();
  expect(s.audit.at(-1)).toMatchObject({
    action: "permissions",
    ref: buyer.id,
    permissions: [],
  });
});
it("keeps administration exclusive and enforces staff limits", () => {
  const save = {
    action: "permissions",
    target: staff.id,
    permissions: ["identity"],
    revision: 0,
  };
  expect(() => apply(s, staff, save)).toThrow();
  expect(() => apply(s, admin, { ...save, target: admin.id })).toThrow();
  expect(() => apply(s, admin, { ...save, permissions: ["admin"] })).toThrow();
  expect(() =>
    apply(s, admin, { ...save, target: owner.id, permissions: ["sale"] }),
  ).toThrow();
  const id = start();
  apply(s, admin, save);
  expect(project(s, staff).queue).toHaveLength(0);
  expect(project(s, staff).people.length).toBeGreaterThan(0);
  expect(() =>
    apply(s, staff, { action: "sale", id, amount: 2000000 }),
  ).toThrow();
  apply(s, admin, { action: "sale", id, amount: 2000000 });
  expect(() =>
    apply(s, staff, { action: "pay", id, side: "buyer", amount: 5000 }),
  ).toThrow();
});

it("shows registered contact data to the admin and keeps identity history out of other accounts", () => {
  Object.assign(owner, {
    phone: "01000001234",
    capacity: "مالك",
    email: "owner@example.test",
    consent: "2026-01-01T00:00:00Z",
  });
  const record = project(s, admin).people.find((x) => x.id === owner.id);
  expect(record).toMatchObject({
    phone: owner.phone,
    consent: owner.consent,
    email: owner.email,
    completion: expect.any(Number),
  });
  expect(record).not.toHaveProperty("saved");
  for (const viewer of [null, buyer, { ...staff, permissions: [] }]) {
    expect(project(s, viewer).people).toEqual([]);
  }
  expect(
    project(s, staff).people.find((x) => x.id === owner.id),
  ).not.toHaveProperty("consent");
});
import { activityFor } from "../src/activity";
it("isolates activity by participant and separates the two commission shares", () => {
  const sale = {
    id: "sold",
    owner: owner.id,
    buyer: buyer.id,
    agent: staff.id,
    sale: 1000001,
    commission: 5000.01,
    buyerCommission: 5000,
    paid: 1000,
    buyerPaid: 2000,
    messages: [{ text: "hello" }],
    payments: [{ by: admin.id, side: "owner", amount: 1000 }],
    closed: "today",
  };
  s.deals = [sale, { owner: owner.id, buyer: other.id, messages: [] }];
  p.review = "deleted";
  const state = project(s, admin);
  expect(activityFor(state, buyer.id).fees[0].amounts.balance).toBe(3000);
  expect(activityFor(state, owner.id).fees[0].amounts.balance).toBe(4000.01);
  expect(activityFor(state, staff.id).fees[0].amounts.balance).toBe(7000.01);
  expect(activityFor(state, other.id).sales).toHaveLength(0);
  expect(activityFor(state, owner.id).requests).toHaveLength(2);
  expect(activityFor(state, owner.id).chats).toHaveLength(1);
  expect(activityFor(state, admin.id).collected).toHaveLength(1);
  expect(activityFor(state, owner.id).listings.some((x) => x.id === p.id)).toBe(
    true,
  );
  expect(project(s, buyer).archivedListings).toEqual([]);
  expect(project(s, buyer).deals[0].messages).toEqual([]);
});

describe("Nour House services", () => {
  const requestService = (user, kind, unit = p.id) =>
    apply(s, user, {
      action: "requestService",
      unit,
      kind,
      brief: "تفاصيل الطلب",
      title: "عقار قبل الإعلان",
    });
  it("isolates buyer and seller legal requests, blocks duplicates and foreign properties", () => {
    requestService(owner, "legal");
    requestService(buyer, "legal");
    expect(project(s, admin).services).toHaveLength(2);
    expect(project(s, buyer).services).toHaveLength(1);
    expect(project(s, staff).services).toHaveLength(0);
    expect(project(s, null).services).toHaveLength(0);
    expect(() => requestService(buyer, "legal")).toThrow();
    expect(() => requestService(buyer, "photo")).toThrow();
    expect(() =>
      requestService({ ...owner, id: "another" }, "photo"),
    ).toThrow();
    expect(() => requestService(buyer, "legal", "new")).toThrow();
    requestService(owner, "photo", "new");
    expect(s.services[0].unit).toBeNull();
  });
  it("requires exact approval before starting and never changes the sale ledger", () => {
    requestService(owner, "photo");
    const id = s.services[0].id,
      quote = {
        id,
        action: "quoteService",
        scope: "جلسة تصوير",
        amount: 1250.5,
      };
    expect(() => apply(s, staff, quote)).toThrow();
    expect(() => apply(s, admin, { ...quote, amount: -1 })).toThrow();
    apply(s, admin, quote);
    expect(() => apply(s, admin, quote)).toThrow();
    expect(() => apply(s, admin, { action: "startService", id })).toThrow();
    const ok = { action: "acceptService", id, accept: true, amount: 1250.5 };
    expect(() => apply(s, buyer, ok)).toThrow();
    expect(() => apply(s, owner, { ...ok, amount: 1 })).toThrow();
    expect(() => apply(s, owner, { ...ok, accept: false })).toThrow();
    apply(s, owner, ok);
    apply(s, admin, { action: "startService", id });
    apply(s, admin, {
      action: "completeService",
      id,
      result: "تم تسليم الصور",
    });
    expect(s.services[0].status).toBe("done");
    expect(s.deals).toHaveLength(0);
    expect(s.notes.some((x) => x.to === owner.id && x.service === id)).toBe(
      true,
    );
  });
  it("keeps refused or cancelled offers closed", () => {
    requestService(buyer, "legal");
    const id = s.services[0].id;
    apply(s, admin, {
      id,
      action: "quoteService",
      amount: 700,
      scope: "مراجعة العقد",
    });
    apply(s, buyer, { action: "declineService", id });
    expect(() => apply(s, admin, { action: "startService", id })).toThrow();
    requestService(buyer, "legal");
    apply(s, buyer, { action: "declineService", id: s.services[0].id });
    expect(s.services[0].status).toBe("cancelled");
    requestService(owner, "photo");
    apply(s, admin, {
      id: s.services[0].id,
      action: "rejectService",
      reason: "خارج النطاق",
    });
    expect(s.services[0].status).toBe("rejected");
  });
});

import { serviceTotals, totals } from "../src/finance";
import { randomUUID } from "node:crypto";
describe("service receipts", () => {
  function fixture() {
    apply(s, owner, {
      action: "requestService",
      kind: "photo",
      unit: p.id,
      brief: "جلسة تصوير",
    });
    const r = s.services[0];
    apply(s, admin, {
      action: "quoteService",
      id: r.id,
      scope: "جلسة صباحية",
      amount: 1000.05,
    });
    return r;
  }
  function collect(r, amount = 100.01) {
    return {
      action: "collectService",
      id: r.id,
      amount,
      receipt: randomUUID(),
      version: r.payments?.length || 0,
    };
  }
  const accept = (r) =>
    apply(s, owner, {
      action: "acceptService",
      id: r.id,
      accept: true,
      amount: r.amount,
    });
  it("requires acceptance, excludes quotes and enforces admin access", () => {
    const r = fixture();
    expect(serviceTotals(s.services).due).toBe(0);
    expect(() => apply(s, admin, collect(r))).toThrow();
    accept(r);
    for (const u of [buyer, owner, staff])
      expect(() => apply(s, u, collect(r))).toThrow();
    for (const amount of [0, -1, 0.001, 1000.06])
      expect(() => apply(s, admin, collect(r, amount))).toThrow();
    expect(serviceTotals(s.services).balance).toBe(1000.05);
  });
  it("deduplicates retries, rejects stale forms and settles exact piastres separately", () => {
    const r = fixture();
    accept(r);
    const a = collect(r),
      stale = collect(r);
    const salesBefore = totals(s.deals);
    apply(s, admin, a);
    apply(s, admin, a);
    expect(() => apply(s, admin, stale)).toThrow();
    expect(() => apply(s, admin, { ...a, amount: 2 })).toThrow();
    expect(serviceTotals(s.services).balance).toBe(900.04);
    apply(s, admin, collect(r, 900.04));
    expect(serviceTotals(s.services)).toEqual({
      count: 1,
      due: 1000.05,
      paid: 1000.05,
      balance: 0,
    });
    expect(() => apply(s, admin, collect(r))).toThrow();
    expect(totals(s.deals)).toEqual(salesBefore);
    expect(s.audit.filter((x) => x.action === "collectService")).toHaveLength(
      2,
    );
    expect(project(s, owner).services[0].payments[0]).toEqual({
      amount: a.amount,
      at: expect.any(String),
    });
    expect(project(s, buyer).services).toHaveLength(0);
    expect(activityFor(project(s, admin), owner.id).services).toHaveLength(1);
    expect(activityFor(project(s, admin), buyer.id).services).toHaveLength(0);
  });
});
