import { z } from "zod";

export function mobile(raw) {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const value = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[\s()-]/g, "")
    .replace(/^(?:\+20|0020)/, "0");
  return /^01[0125]\d{8}$/.test(value) ? "+2" + value : null;
}
export const registration = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(190).toLowerCase(),
    password: z.string().min(10).max(128),
    signupKind: z.enum(["owner", "buyer"]),
    pendingPhone: z.string().transform(mobile).refine(Boolean),
  })
  .strict();

// A mobile number is only a login name. The password and any second factor
// are still checked by the same Better Auth endpoint used for email.
export const phoneLogin = z
  .object({
    phone: z.string().transform(mobile).refine(Boolean),
    password: z.string().min(1).max(128),
  })
  .strict();
export function chooseLogin(rows) {
  const confirmed = rows.filter((row) => row.confirmed);
  if (confirmed.length === 1) return confirmed[0].email;
  return rows.length === 1 ? rows[0].email : null;
}
export function numberForUser(user) {
  return mobile(
    user?.phoneNumberVerified ? user.phoneNumber : user?.pendingPhone,
  );
}
export function limiter(clock = Date.now) {
  const limits = new Map();
  let nextCleanup = 0;
  return (key, max, window) => {
    const now = clock();
    if (now >= nextCleanup) {
      for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
      nextCleanup = now + 60000;
    }
    const old = limits.get(key);
    const value = old && old.until > now ? old : { n: 0, until: now + window };
    if (++value.n > max)
      throw Error("محاولات كثيرة. انتظر قبل المحاولة مرة أخرى");
    limits.set(key, value);
  };
}
