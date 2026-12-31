import nodemailer from "nodemailer";
import webpush from "web-push";
import { writeFile } from "node:fs/promises";
const env = process.env;
const testing =
  env.NOUR_DEMO === "1" && env.NOUR_TEST === "1" && env.NODE_ENV === "test";
const production = env.NOUR_DEMO !== "1";
const smtp =
  production && env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT || 465),
        secure: (env.SMTP_PORT || "465") === "465",
        requireTLS: true,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
        connectionTimeout: 10000,
        socketTimeout: 15000,
      })
    : null;
export const recovery = Boolean(smtp || testing);
export async function sendResetPassword({ user, token }) {
  if (testing)
    return writeFile(".private/qa3/mail-token", token, { mode: 0o600 });
  const link = env.ORIGIN + "/page/login#reset=" + encodeURIComponent(token);
  await smtp.sendMail({
    from: env.SMTP_FROM,
    to: user.email,
    subject: "استعادة حساب نور هاوس",
    text:
      "استخدم الرابط لتعيين كلمة مرور جديدة خلال ١٥ دقيقة. إذا لم تطلب التغيير تجاهل هذه الرسالة.\n" +
      link,
  });
}
export const pushKey = (production && env.VAPID_PUBLIC_KEY) || "";
if (pushKey)
  webpush.setVapidDetails(env.VAPID_SUBJECT, pushKey, env.VAPID_PRIVATE_KEY);
export function subscription(data) {
  const url = new URL(data.endpoint);
  const provider =
    /^(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|([a-z0-9-]+[.])*push[.]apple[.]com|([a-z0-9-]+[.])*notify[.]windows[.]com)$/;
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !provider.test(url.hostname) ||
    url.href.length > 2048 ||
    !data.keys ||
    !["auth", "p256dh"].every(
      (k) =>
        typeof data.keys[k] === "string" &&
        /^[a-zA-Z0-9_-]{16,150}$/.test(data.keys[k]),
    )
  )
    throw Error("اشتراك الإشعارات غير صالح");
  return {
    endpoint: url.href,
    keys: { auth: data.keys.auth, p256dh: data.keys.p256dh },
  };
}
export async function deliver(items, remove) {
  const gone = [];
  async function worker() {
    while (items.length) {
      const item = items.pop();
      try {
        await webpush.sendNotification(item.sub, "update", {
          TTL: 300,
          timeout: 8000,
        });
      } catch (e) {
        if ([404, 410].includes(e.statusCode)) gone.push(item.sub.endpoint);
        else console.warn("Notification delivery unavailable");
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  if (gone.length) await remove(gone);
}
