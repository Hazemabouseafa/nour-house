import { expect, it } from "vitest";
import { project, initial, apply } from "./domain.mjs";
import {
  registration,
  mobile,
  phoneLogin,
  chooseLogin,
  numberForUser,
  limiter,
} from "./mobile.mjs";
import egypt from "../src/egypt.json" with { type: "json" };
import { defaults } from "./cms.mjs";
function fixture() {
  const s = initial();
  s.people = ["admin", "owner", "staff", "buyer"].map((role) => ({
    id: role,
    role,
    name: role,
    saved: [],
    review: "approved",
    docs: ["identity1", "identity2"],
  }));
  const [admin, owner, staff, buyer] = s.people;
  return { s, admin, owner, staff, buyer };
}
it("starts empty, independently of the demo and all training accounts", () => {
  const s = initial();
  expect(s.people).toEqual([]);
  expect(s.units).toEqual([]);
  expect(project(s, null)).toMatchObject({
    company: { revision: 0 },
    units: [],
    deals: [],
    people: [],
    services: [],
  });
});
it("restricts company edits to admins, validates links and guards concurrent edits", () => {
  const { s, admin, staff } = fixture();
  const action = {
    action: "company",
    revision: 0,
    data: {
      name: "Nour House",
      phone: "01012345678",
      instagram: "https://www.instagram.com/example/",
    },
  };
  expect(() =>
    apply(s, { ...staff, permissions: ["content"] }, action),
  ).toThrow();
  for (const instagram of [
    "https://instagram.com.evil.test/",
    "https://name:pw@instagram.com/",
    "data:text/html,hi",
    "javascript:alert(1)",
  ])
    expect(() => apply(s, admin, { ...action, data: { instagram } })).toThrow();
  apply(s, admin, action);
  expect(project(s, null).company).toMatchObject({
    ...action.data,
    revision: 1,
  });
  expect(() => apply(s, admin, action)).toThrow();
  apply(s, admin, { ...action, revision: 1, data: {} });
  expect(project(s, null).company.name).toBe("");
  expect(s.audit.at(-1).action).toBe("company");
});
it("keeps ownership and confidential documents with a verified seller for admin submissions", () => {
  const { s, admin, owner, staff, buyer } = fixture();
  const gov = Object.keys(egypt)[0],
    city = Object.keys(egypt[gov])[0],
    region = egypt[gov][city][0];
  const data = {
    title: "شقة للبيع",
    gov,
    city,
    region,
    kind: defaults.kinds[0],
    price: 1500000,
    size: 125,
    rooms: 3,
    description: "حديقة خاصة",
  };
  s.files = ["photo", "contract", "chain"].map((id) => ({
    id,
    by: admin.id,
    kind: id === "photo" ? "photo" : "document",
  }));
  const a = {
    action: "unit",
    ownerId: owner.id,
    data,
    images: ["photo"],
    docs: ["contract"],
    chain: ["chain"],
  };
  for (const actor of [staff, buyer, owner])
    expect(() => apply(s, actor, a)).toThrow();
  expect(() => apply(s, admin, { ...a, ownerId: buyer.id })).toThrow();
  owner.suspended = true;
  expect(() => apply(s, admin, a)).toThrow();
  delete owner.suspended;
  owner.review = "pending";
  expect(() => apply(s, admin, a)).toThrow();
  owner.review = "approved";
  expect(() => apply(s, admin, { ...a, chain: [] })).toThrow();
  apply(s, admin, a);
  expect(s.audit.at(-1)).toMatchObject({
    action: "unitByAdmin",
    user: admin.id,
  });
  expect(s.notes.some((n) => n.to === owner.id)).toBe(true);
  expect(project(s, owner).mine[0]).toMatchObject({
    owner: owner.id,
    review: "pending",
  });
  expect(project(s, null).units).toHaveLength(0);
  apply(s, admin, { action: "review", id: s.units[0].id, verdict: "approved" });
  const listing = project(s, null).units[0];
  expect(listing.title).toBe(data.title);
  for (const key of ["owner", "docs", "chain"])
    expect(listing).not.toHaveProperty(key);
});
it("requires both contact methods, normalizes Egyptian numbers, forbids role injection", () => {
  const input = {
    name: "Tester",
    email: "QA@Example.org",
    signupKind: "buyer",
    password: "abcde67890",
    pendingPhone: "٠١٠١٢٣٤٥٦٧٨",
  };
  expect(registration.parse(input)).toMatchObject({
    pendingPhone: "+201012345678",
    email: "qa@example.org",
  });
  expect(mobile("+20 10 1234 5678")).toBe("+201012345678");
  expect(mobile("01312345678")).toBe(null);
  for (const item of [
    { pendingPhone: "" },
    { email: "" },
    { signupKind: "admin" },
    { phoneNumberVerified: true },
    { twoFactorEnabled: true },
  ]) {
    expect(registration.safeParse({ ...input, ...item }).success).toBe(false);
  }
});
it("normalizes a mobile login and requires a password", () => {
  expect(
    phoneLogin.parse({ phone: "٠١٠١٢٣٤٥٦٧٨", password: "example password" })
      .phone,
  ).toBe("+201012345678");
  expect(phoneLogin.safeParse({ phone: "01012345678" }).success).toBe(false);
  expect(
    phoneLogin.safeParse({ phone: "01012345678", code: "123456" }).success,
  ).toBe(false);
  expect(numberForUser({ pendingPhone: "+201012345678" })).toBe(
    "+201012345678",
  );
  expect(
    numberForUser({
      pendingPhone: "+201012345678",
      phoneNumber: "+201111111111",
      phoneNumberVerified: true,
    }),
  ).toBe("+201111111111");
});
it("does not guess between conflicting phone claims or replace an approved number", () => {
  const a = { email: "a@example.org", confirmed: false },
    b = { email: "b@example.org", confirmed: false };
  expect(chooseLogin([])).toBeNull();
  expect(chooseLogin([a])).toBe(a.email);
  expect(chooseLogin([a, b])).toBeNull();
  expect(chooseLogin([a, { ...b, confirmed: true }])).toBe(b.email);
});
it("throttles mobile password attempts and allows retry after the window", () => {
  let t = 0;
  const limit = limiter(() => t);
  limit("number", 1, 300000);
  expect(() => limit("number", 1, 300000)).toThrow();
  t += 300001;
  expect(() => limit("number", 1, 300000)).not.toThrow();
});
