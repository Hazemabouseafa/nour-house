import { seed } from "./training-listings.mjs";
import { it, expect } from "vitest";
import * as D from "./domain.mjs";
import * as C from "../src/catalog.js";
import { config } from "./config.mjs";
function setup() {
  const s = D.initial("owner", seed);
  s.people = ["admin", "buyer", "owner"].map((role) => ({
    role,
    id: role,
    review: "approved",
    saved: [],
    name: role,
  }));
  return [s, ...s.people];
}
it.each(["pending", "quoted", "accepted", "started", "done"])(
  "preserves client access for %s service",
  (status) => {
    const [s, a, b] = setup();
    s.services = [
      { user: b.id, status, amount: 3000, payments: [{ amount: 500 }] },
    ];
    expect(() =>
      D.apply(s, a, { action: "assignRole", target: b.id }),
    ).toThrow();
    expect(b.role).toBe("buyer");
  },
);
it("requires explicit audience and matching count", () => {
  const [s, a, b] = setup();
  const msg = { action: "notice", text: "رسالة اختبار" };
  for (const target of ["", undefined, "ALL", "unknown"])
    expect(() => D.apply(s, a, { ...msg, target })).toThrow();
  expect(s.notes).toHaveLength(0);
  D.apply(s, a, { ...msg, target: b.id });
  expect(s.notes.map((x) => x.to)).toEqual(["buyer"]);
  D.apply(s, a, { ...msg, target: "ALL", broadcastCount: 3 });
  expect(s.notes).toHaveLength(4);
});
it("resets the rolling upload quota and protects referenced files", () => {
  const [s, a, b] = setup();
  const old = new Date(Date.now() - 90000000).toISOString();
  s.files = ["saved", "unused", "legacy"].map((id) => ({
    id,
    by: b.id,
    at: old,
    temporary: id !== "legacy",
  }));
  s.files.push({
    id: "recent",
    by: b.id,
    temporary: true,
    at: new Date().toISOString(),
  });
  b.docs = ["saved"];
  expect(D.quota(s, b).remaining).toBe(99);
  expect(D.expired(s, b)).toEqual(["unused"]);
});
it("publishes clear labels while keeping old area keys", () => {
  expect(C.areaLabel("ونينةالشرقية")).toBe("ونينة الشرقية");
  expect(C.areaKey("ونينة الغربية")).toBe(C.areaKey("ونينةالغربية"));
});
it("rejects partial mail configuration", () =>
  expect(() => config({ NOUR_DEMO: "1", SMTP_HOST: "mail.local" })).toThrow());

it("accepts browser push endpoints and keeps only subscription data", async () => {
  const { subscription } = await import("./messaging.mjs");
  const keys = { auth: "a".repeat(22), p256dh: "b".repeat(87) };
  for (const host of [
    "fcm.googleapis.com",
    "updates.push.services.mozilla.com",
    "web.push.apple.com",
    "wns2-bl2p.notify.windows.com",
  ]) {
    const endpoint = "https://" + host + "/example";
    expect(subscription({ endpoint, keys, other: "ignored" })).toEqual({
      endpoint,
      keys,
    });
  }
});
