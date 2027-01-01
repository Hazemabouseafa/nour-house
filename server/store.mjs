import { googleSettings, googleOptions } from "./google.mjs";
import { mkdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { sql } from "drizzle-orm";
import { initial, check } from "./domain.mjs";
import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { twoFactor } from "better-auth/plugins";
import { mobile, chooseLogin, numberForUser } from "./mobile.mjs";
import { recovery, sendResetPassword } from "./messaging.mjs";
import { config } from "./config.mjs";
import pg from "pg";
export const { demo, origin, port, host } = config(process.env);

export const root = demo
  ? process.env.NOUR_TEST === "1"
    ? ".private/qa3"
    : process.env.NOUR_PREVIEW === "1"
      ? ".private/preview"
      : ".private/training"
  : ".private/main";
mkdirSync(root, { recursive: true, mode: 0o700 });
function secret(name) {
  const path = root + "/" + name;
  if (process.env[name] && !demo) return process.env[name];
  if (!existsSync(path))
    writeFileSync(path, randomBytes(32).toString("hex"), {
      mode: 0o600,
      flag: "wx",
    });
  return readFileSync(path, "utf8");
}
const key = Buffer.from(secret("NOUR_KEY"), "hex");
export function seal(bytes) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([
    iv,
    cipher.update(bytes),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}
export function open(bytes) {
  const dec = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  dec.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([dec.update(bytes.subarray(12, -16)), dec.final()]);
}
const pool = demo
  ? null
  : new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 8000,
      max: 10,
    });
if (pool) pool.on("error", () => console.error("PostgreSQL connection lost"));
// Keep existing verified numbers across upgrades. Multiple unconfirmed
// claims never select an arbitrary account or displace a confirmed number.
export async function loginEmail(phone) {
  const { rows } = await pool.query(
    'SELECT email, ("phoneNumberVerified" IS TRUE) AS confirmed FROM "user" WHERE (("phoneNumberVerified" IS TRUE AND "phoneNumber"=$1) OR ("phoneNumberVerified" IS NOT TRUE AND "pendingPhone"=$1)) ORDER BY confirmed DESC LIMIT 2',
    [phone],
  );
  return chooseLogin(rows);
}
export async function syncPhone(tx, person, approve) {
  if (demo) return;
  const number = mobile(person?.phone);
  check(number, "راجع رقم الموبايل");
  const result = approve
    ? await tx.execute(
        sql`UPDATE "user" SET "phoneNumber"=${number}, "phoneNumberVerified"=true, "pendingPhone"=${number} WHERE id=${person.id} AND NOT EXISTS (SELECT 1 FROM "user" WHERE id<>${person.id} AND "phoneNumber"=${number} AND "phoneNumberVerified") RETURNING id`,
      )
    : await tx.execute(
        sql`UPDATE "user" SET "pendingPhone"=${number} WHERE id=${person.id} RETURNING id`,
      );
  check(
    result.rows.length === 1,
    "الرقم مرتبط بحساب آخر أو يحتاج إلى مراجعة. تحقّق من بيانات المالك أو المشتري.",
  );
}
const google = demo ? null : googleSettings(process.env);
export const googleEnabled = !!google;
async function hasTwoFactors(id) {
  const { rows } = await pool.query(
    'SELECT "twoFactorEnabled" FROM "user" WHERE id=$1',
    [id],
  );
  return !rows.length || !!rows[0].twoFactorEnabled;
}
export async function googleState(session) {
  if (!googleEnabled) return null;
  if (!session) return { enabled: true };
  const { rows } = await pool.query(
    'SELECT "providerId" FROM account WHERE "userId"=$1',
    [session.user.id],
  );
  const linked = rows.some((a) => a.providerId === "google");
  return {
    enabled: true,
    linked,
    hasPassword: rows.some((a) => a.providerId === "credential"),
    mfa: !!session.user.twoFactorEnabled,
    setup:
      linked && !session.user.signupKind
        ? { name: session.user.name, email: session.user.email }
        : null,
  };
}
const authOptions = {
  ...googleOptions(google, origin, hasTwoFactors),
  database: pool || new DatabaseSync(root + "/auth.db"),
  secret: secret("BETTER_AUTH_SECRET"),
  baseURL: origin,
  trustedOrigins: [origin],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    autoSignIn: true,
    minPasswordLength: 10,
    resetPasswordTokenExpiresIn: 900,
    revokeSessionsOnPasswordReset: true,
    ...(recovery ? { sendResetPassword } : {}),
  },
  ...(!demo
    ? {
        user: {
          additionalFields: {
            signupKind: { type: "string", required: false },
            pendingPhone: { type: "string", required: false },
            phoneNumber: {
              type: "string",
              required: false,
              input: false,
              unique: true,
            },
            phoneNumberVerified: {
              type: "boolean",
              required: false,
              input: false,
              defaultValue: false,
            },
          },
        },
      }
    : {}),
  plugins: [twoFactor({ issuer: "Nour House" })],
  rateLimit: { enabled: true, max: 60, window: 60 },
  advanced: { useSecureCookies: origin.startsWith("https:") },
};
await (await getMigrations(authOptions)).runMigrations();
export const auth = betterAuth(authOptions);
let db;
if (process.env.DATABASE_URL && !demo) {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  db = drizzle(pool);
} else {
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGlite } = await import("@electric-sql/pglite");
  db = drizzle(new PGlite(root + "/pg"));
}
await db.execute(
  sql.raw(
    "create table if not exists workspace (id integer primary key, data text not null)",
  ),
);
const roles = ["buyer", "owner", "admin", "staff"];
const names = [
  "منى أحمد علي حسن",
  "عمر محمد علي حسن",
  "مدير نور هاوس",
  "سارة نور هاوس",
];
export const demos = {};
if (demo)
  for (const [i, r] of roles.entries()) {
    const email = r + "@nour.example",
      password = secret("pass-" + r);
    const account = await auth.api
      .signInEmail({ body: { email, password } })
      .catch(() =>
        auth.api.signUpEmail({ body: { email, password, name: names[i] } }),
      );
    demos[r] = { email, password, id: account.user.id };
  }
const data = demo
  ? initial(demos.owner.id, (await import("./training-listings.mjs")).seed)
  : initial();
if (demo)
  data.people = roles.map((r, i) => ({
    id: demos[r].id,
    role: r,
    sample: true,
    name: names[i],
    email: demos[r].email,
    review: "approved",
    saved: [],
  }));
if (
  demo &&
  root === ".private/training" &&
  !(await db.execute(sql`select id from workspace where id=1`)).rows.length
) {
  const { populate } = await import("./training.mjs");
  await populate(data, async (id, bytes) =>
    writeFileSync(root + "/" + id, seal(bytes), { flag: "wx", mode: 0o600 }),
  );
}
const encode = (s) => seal(Buffer.from(JSON.stringify(s))).toString("base64");
await db.execute(
  sql`insert into workspace values(1,${encode(data)}) on conflict do nothing`,
);
await db.execute(
  sql`CREATE TABLE IF NOT EXISTS listing_views (listing text primary key,total bigint not null)`,
);
export async function countView(id) {
  await db.execute(
    sql`INSERT INTO listing_views(listing,total) VALUES(${id},1) ON CONFLICT(listing) DO UPDATE SET total=listing_views.total+1`,
  );
}
export async function storageReady(launch = false) {
  const { rows } = await db.execute(sql`select data from workspace where id=1`);
  const data = JSON.parse(open(Buffer.from(rows[0].data, "base64")).toString());
  if (
    !demo &&
    (data.people.some((p) => p.sample) ||
      data.units.some((p) => p.id.startsWith("NH-")))
  )
    throw Error("Refusing sample data in production");
  if (launch && !demo) {
    const ids = data.people
      .filter((p) => p.role === "admin" && !p.suspended)
      .map((p) => p.id);
    const { rowCount } = await pool.query(
      'SELECT id FROM "user" WHERE id=ANY($1::text[]) AND "twoFactorEnabled" LIMIT 1',
      [ids],
    );
    if (!rowCount)
      throw Error(
        "Set up an active administrator with two-factor authentication",
      );
  }
}
await storageReady();
export async function run(session, fn, write = false, role, enrollment) {
  return db.transaction(async (tx) => {
    const { rows } = await tx.execute(
      write
        ? sql`select data from workspace where id=1 for update`
        : sql`select data from workspace where id=1`,
    );
    const state = JSON.parse(
      open(Buffer.from(rows[0].data, "base64")).toString(),
    );
    if (!write && state.units.length) {
      const counts = new Map(
        (
          await tx.execute(sql`SELECT listing,total FROM listing_views`)
        ).rows.map((r) => [r.listing, Number(r.total)]),
      );
      for (const listing of state.units)
        listing.views = (listing.views || 0) + (counts.get(listing.id) || 0);
    }
    if (demo)
      for (const person of state.people)
        if (Object.values(demos).some((v) => v.id === person.id))
          person.sample = true;
    let u = session && state.people.find((x) => x.id === session.user.id);
    if (enrollment)
      check(
        !demo && googleEnabled && write && session && !u,
        "تم إعداد الحساب بالفعل",
      );
    if (session && !u && write) {
      let profile = session.user;
      if (enrollment) {
        const { rows: updated } =
          await tx.execute(sql`UPDATE "user" SET "signupKind"=${enrollment.signupKind}, "pendingPhone"=${enrollment.pendingPhone},name=${enrollment.name}
         WHERE id=${profile.id} AND "signupKind" IS NULL AND "emailVerified"=true AND EXISTS (SELECT 1 FROM account WHERE "userId"=${profile.id} AND "providerId"='google') RETURNING id`);
        check(updated.length === 1, "أعد تسجيل الدخول بحساب Google.");
        profile = { ...profile, ...enrollment };
      }
      if (!demo)
        check(
          ["owner", "buyer"].includes(profile.signupKind) &&
            numberForUser(profile),
          "أكمل بيانات الحساب أولًا",
        );
      u = {
        id: session.user.id,
        name: profile.name,
        email: profile.email,
        role:
          (demo ? role : profile.signupKind) === "owner" ? "owner" : "buyer",
        ...(!demo
          ? {
              phone: numberForUser(profile)?.slice(2) || "",
              verifiedMobile: !!session.user.phoneNumberVerified,
            }
          : {}),
        saved: [],
        review: "new",
      };
      state.people.push(u);
    }
    check(!u?.suspended, "الحساب موقوف");
    if (
      (["admin", "staff"].includes(u?.role) ||
        (!demo && u?.permissions?.length)) &&
      !Object.values(demos).some((v) => v.id === u.id)
    )
      check(session.user.twoFactorEnabled, "فعّل التحقق بخطوتين");
    const result = await fn(state, u, tx);
    if (write)
      await tx.execute(
        sql`update workspace set data=${encode(state)} where id=1`,
      );
    return result;
  });
}
if (
  demo &&
  root === ".private/training" &&
  !(await run(null, (s) => s.trainingGalleryVersion))
) {
  const { fillTrainingGalleries } = await import("./training.mjs");
  await run(null, fillTrainingGalleries, true);
}
if (
  demo &&
  root === ".private/training" &&
  !(await run(null, (s) => s.trainingServicesVersion))
) {
  const { seedTrainingServices } = await import("./training.mjs");
  await run(null, seedTrainingServices, true);
}
// Only replace literal placeholder values from the original training fixtures.
if (demo && root === ".private/training") {
  const legacy = (p) =>
    /^010\*{4}12\d{2}$/.test(p.phone) && p.email?.endsWith("@nour.example");
  if (await run(null, (s) => s.people.some(legacy))) {
    await run(
      null,
      (s) => {
        for (const p of s.people.filter(legacy))
          p.phone = p.phone.replace("****", "0000");
      },
      true,
    );
  }
}
export async function secureRoleChange(tx, uid, requireMfa) {
  if (demo) return;
  if (requireMfa) {
    const r = await tx.execute(
      sql`SELECT id FROM "user" WHERE id=${uid} AND "twoFactorEnabled"=true FOR UPDATE`,
    );
    check(
      r.rows.length === 1,
      "يجب على صاحب الحساب تفعيل التحقق بخطوتين قبل الترقية",
    );
  }
  await tx.execute(sql`DELETE FROM "session" WHERE "userId"=${uid}`);
}
if (process.argv[2] === "lookup") {
  check(!demo, "Not in demo");
  const result = await pool.query(
    'SELECT id,"twoFactorEnabled" FROM "user" WHERE email=$1',
    [process.argv[3]?.toLowerCase()],
  );
  console.log(result.rows);
  await pool.end();
  process.exit();
}
if (process.argv[2] === "promote") {
  if (demo) throw Error("Not in demo");
  await run(
    null,
    async (s, _, tx) => {
      const x = s.people.find((u) => u.id === process.argv[3]);
      check(
        x &&
          !x.suspended &&
          x.role === "buyer" &&
          !x.docs?.length &&
          !s.deals.some((d) => d.buyer === x.id) &&
          !s.services?.some((r) => r.user === x.id),
        "Use a dedicated, active buyer account",
      );
      await secureRoleChange(tx, x.id, true);
      x.role = "admin";
      s.audit.push({
        at: new Date().toISOString(),
        action: "promote",
        by: "CLI",
        ref: x.id,
      });
    },
    true,
  );
  console.log("Admin role set. Two-factor required.");
  process.exit();
}
