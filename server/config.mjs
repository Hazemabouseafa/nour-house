export function config(env) {
  const mail = ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"].map(
    (k) => env[k],
  );
  if (mail.some(Boolean) && !mail.every(Boolean))
    throw Error("Incomplete SMTP configuration");
  if (env.SMTP_PORT && !["465", "587"].includes(env.SMTP_PORT))
    throw Error("Use SMTP port 465 or 587");
  const push = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"].map(
    (k) => env[k],
  );
  if (push.some(Boolean) && !push.every(Boolean))
    throw Error("Incomplete push configuration");
  const demo = env.NOUR_DEMO === "1";
  if (demo) {
    if (env.NODE_ENV === "production")
      throw Error("Demo disabled in production");
    const port = env.NOUR_TEST === "1" ? 14281 : 4280;
    return {
      demo,
      origin: "http://127.0.0.1:" + port,
      port,
      host: "127.0.0.1",
    };
  }
  if (env.NOUR_TEST === "1" || env.NOUR_PREVIEW === "1")
    throw Error("Test mode disabled outside demo");
  if (!["0", "1", undefined].includes(env.UPLOADS_ENABLED))
    throw Error("UPLOADS_ENABLED must be 0 or 1");
  const origin = env.ORIGIN;
  if (
    !origin ||
    !origin.startsWith("https://") ||
    new URL(origin).origin !== origin ||
    !new URL(origin).hostname.includes(".")
  )
    throw Error(
      "ORIGIN must be the canonical HTTPS origin without a trailing slash",
    );
  if (
    !/^[0-9a-f]{64}$/i.test(env.NOUR_KEY || "") ||
    new Set(env.NOUR_KEY).size < 8
  )
    throw Error("Set a random 32-byte NOUR_KEY (hex)");
  if (
    (env.BETTER_AUTH_SECRET || "").length < 32 ||
    new Set(env.BETTER_AUTH_SECRET).size < 10 ||
    env.BETTER_AUTH_SECRET === env.NOUR_KEY
  )
    throw Error("Set an independent BETTER_AUTH_SECRET");
  if (
    !env.DATABASE_URL ||
    !["postgres:", "postgresql:"].includes(new URL(env.DATABASE_URL).protocol)
  )
    throw Error("PostgreSQL is required");
  const dbSecret = decodeURIComponent(new URL(env.DATABASE_URL).password);
  if ([env.NOUR_KEY, env.BETTER_AUTH_SECRET].includes(dbSecret))
    throw Error("Use independent database credentials");
  if (!env.CLAMD_HOST && !env.CLAMDSCAN)
    throw Error("ClamAV configuration required");
  if (
    env.UPLOADS_ENABLED === "1" &&
    (!env.PRIVACY_URL || new URL(env.PRIVACY_URL).protocol !== "https:")
  )
    throw Error("Set a published HTTPS privacy policy before enabling uploads");
  const port = Number(env.PORT || 4280);
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw Error("Invalid PORT");
  return {
    demo,
    origin,
    port,
    host: env.NOUR_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1",
  };
}
