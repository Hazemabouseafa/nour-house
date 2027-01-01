import {
  googleCallback,
  duringGoogleCallback,
  googleProfile,
  googleStart,
  googleLink,
  beginGoogle,
} from "./google.mjs";
import { registration, phoneLogin, limiter } from "./mobile.mjs";
import { can } from "../src/permissions.js";
import { isIP } from "node:net";
import { recovery, pushKey, subscription, deliver } from "./messaging.mjs";
import { scan } from "./scan.mjs";
import { createServer } from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID, randomBytes } from "node:crypto";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import sharp from "sharp";
import { Server } from "socket.io";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";
import {
  auth,
  origin,
  demo,
  demos,
  root,
  run,
  seal,
  open,
  port,
  host,
  storageReady,
  countView,
  secureRoleChange,
  googleEnabled,
  googleState,
  loginEmail,
  syncPhone,
} from "./store.mjs";
import {
  apply,
  project,
  quota,
  expired,
  check,
  staff,
  parties,
  ready,
} from "./domain.mjs";
const scope = new AsyncLocalStorage();
globalThis.nourNonce = () => scope.getStore();
globalThis.nourPublicCatalog = () =>
  run(null, (s) => {
    const { units, content, company } = project(s, null);
    return { units, content, company, demo };
  });
const page = (await import("../dist/server/server.js")).default;
const routeAuth = toNodeHandler(auth);
const types = {
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".html": "text/html; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};
const clients = new Map();
const limit = limiter();
setInterval(() => clients.clear(), 60000).unref();
async function input(req, max = 60000) {
  let n = 0;
  const chunks = [];
  for await (const b of req) {
    n += b.length;
    check(n <= max, "الحجم أكبر من المسموح");
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}
const getSession = (req) =>
  auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
const server = createServer(async (req, res) => {
  const send = (
    obj,
    status = 200,
    type = "application/json; charset=utf-8",
  ) => {
    res.writeHead(status, { "content-type": type });
    res.end(Buffer.isBuffer(obj) ? obj : JSON.stringify(obj));
  };
  try {
    const nonce = randomBytes(18).toString("base64");
    const incoming = new URL(req.url, origin);
    if (incoming.origin !== origin) return send({}, 400);
    const path = incoming.pathname;
    if (path === "/readyz" && req.method === "GET") {
      res.setHeader("Cache-Control", "no-store");
      if (demo || !pushKey || process.env.UPLOADS_ENABLED !== "1")
        return send({ ready: false }, 503);
      try {
        await storageReady(true);
        await scan(Buffer.from("NOUR HOUSE launch"));
        return send({ ready: true });
      } catch {
        return send({ ready: false }, 503);
      }
    }
    if (path === "/healthz" && req.method === "GET") {
      res.setHeader("Cache-Control", "no-store");
      try {
        await storageReady();
        if (!demo) await scan(Buffer.from("NOUR HOUSE readiness"));
        return send({ ok: true });
      } catch {
        return send({ ok: false }, 503);
      }
    }
    if (req.headers.host !== new URL(origin).host) return send({}, 403);
    if (!demo) res.setHeader("Strict-Transport-Security", "max-age=31536000");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    const forwarded = req.headers["x-forwarded-for"]?.split(",").at(-1)?.trim();
    const ip =
      !demo && process.env.NOUR_CONTAINER === "1" && isIP(forwarded)
        ? forwarded
        : req.socket.remoteAddress;
    req.headers["x-forwarded-for"] = ip;
    delete req.headers["x-real-ip"];
    delete req.headers["x-forwarded-host"];
    req.headers["x-forwarded-proto"] = demo ? "http" : "https";
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("Cache-Control", "private,no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'nonce-" +
        nonce +
        "'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' " +
        origin.replace(/^http/, "ws") +
        "; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    );
    if (demo) res.setHeader("X-Robots-Tag", "noindex");

    if (req.method !== "GET" && req.headers.origin !== origin)
      return send({}, 403);
    if (path.startsWith("/api/")) {
      clients.set(ip, 1 + (clients.get(ip) || 0));
      if (clients.get(ip) > 480)
        return send({ error: "أعد المحاولة بعد دقيقة" }, 429);
      if (!demo && path === "/api/register" && req.method === "POST") {
        const body = registration.safeParse(JSON.parse(await input(req, 4096)));
        check(body.success, "راجع الاسم والإيميل ورقم الموبايل وكلمة المرور");

        limit("register:" + ip, 10, 600000);
        limit("mail:" + body.data.email, 3, 900000);
        const r = await auth.api.signUpEmail({
          body: body.data,
          headers: fromNodeHeaders(req.headers),
          asResponse: true,
        });
        check(r.ok, "تعذّر التسجيل. راجع بياناتك أو استخدم تسجيل الدخول");
        const cookies = r.headers.getSetCookie();
        check(
          cookies.length > 0,
          "تم إنشاء الحساب. سجّل الدخول باستخدام كلمة المرور.",
        );
        res.setHeader("Set-Cookie", cookies);
        return send({ ok: true });
      }
      if (!demo && path === "/api/mobile/login" && req.method === "POST") {
        limit("login:" + ip, 25, 60000);
        const parsed = phoneLogin.safeParse(JSON.parse(await input(req, 2048)));
        const denied = () =>
          send(
            {
              error:
                "راجع رقم الموبايل وكلمة المرور أو استخدم البريد الإلكتروني.",
            },
            401,
          );
        if (!parsed.success) return denied();
        const { phone, password } = parsed.data;
        limit("mobile:" + phone, 10, 300000);
        const email = await loginEmail(phone);
        const r = await auth.api.signInEmail({
          body: { email: email || randomUUID() + "@invalid.example", password },
          headers: fromNodeHeaders(req.headers),
          asResponse: true,
        });
        if (!email || !r.ok) return denied();
        const result = await r.json();
        const cookies = r.headers.getSetCookie();
        if (cookies.length) res.setHeader("Set-Cookie", cookies);
        return send({
          ok: true,
          twoFactorRedirect: !!result.twoFactorRedirect,
        });
      }
      if (googleEnabled && path === googleCallback && req.method === "GET") {
        limit("google-return:" + ip, 60, 60000);
        res.setHeader("Referrer-Policy", "no-referrer");
        return await duringGoogleCallback.run(true, () => routeAuth(req, res));
      }
      if (path.startsWith("/api/auth/")) {
        if (!demo && path === "/api/auth/sign-in/email") {
          limit("login:" + ip, 25, 60000);
        }
        if (
          req.method === "POST" &&
          (!req.headers["content-length"] ||
            Number(req.headers["content-length"]) > 16384)
        )
          return send({}, 413);
        if (
          !demo &&
          ![
            ...(recovery
              ? ["/api/auth/request-password-reset", "/api/auth/reset-password"]
              : []),
            "/api/auth/sign-in/email",
            "/api/auth/sign-out",
            "/api/auth/two-factor/enable",
            "/api/auth/two-factor/verify-totp",
            "/api/auth/two-factor/verify-backup-code",
          ].includes(path)
        )
          return send({}, 404);
        if (
          demo &&
          /two-factor|delete-user|change-|set-password|update-user/.test(
            path,
          ) &&
          Object.values(demos)
            .map((v) => v.id)
            .includes((await getSession(req))?.user?.id)
        )
          return send({}, 403);
        return await routeAuth(req, res);
      }
      if (path === "/api/demo" && demo && req.method === "POST") {
        const { role } = JSON.parse(await input(req));
        check(Object.hasOwn(demos, role));
        const { email, password } = demos[role];
        const response = await auth.api.signInEmail({
          body: { email, password },
          asResponse: true,
        });
        res.setHeader("set-cookie", response.headers.getSetCookie());
        return send({ ok: response.ok }, response.status);
      }
      const session = await getSession(req);
      if (
        googleEnabled &&
        path.startsWith("/api/google/") &&
        req.method === "POST"
      ) {
        const headers = fromNodeHeaders(req.headers);
        const data = JSON.parse(await input(req, 2048));
        if (path === "/api/google/start" || path === "/api/google/link") {
          const link = path === "/api/google/link";
          limit("google-start:" + ip, 20, 60000);
          const parsed = (link ? googleLink : googleStart).safeParse(data);
          check(parsed.success, "راجع البيانات وحاول مرة أخرى");
          if (link) {
            check(
              session && !session.user.twoFactorEnabled,
              "استخدم البريد وكلمة المرور لهذا الحساب",
            );
            limit("google-link:" + session.user.id, 5, 300000);
            await run(session, (_, u) =>
              check(
                u &&
                  ["owner", "buyer"].includes(u.role) &&
                  !u.permissions?.length,
              ),
            );
          } else check(!session, "سجّل الخروج من حسابك الحالي أولًا.");
          const { url, cookies } = await beginGoogle({
            auth,
            headers,
            origin,
            link,
            id: parsed.data.unit,
            password: parsed.data.password,
          });
          res.setHeader("Set-Cookie", cookies);
          return send({ url });
        }
        if (path === "/api/google/complete") {
          check(session);
          const parsed = googleProfile.safeParse(data);
          check(parsed.success, "راجع الاسم ورقم الموبايل المصري ونوع الحساب");
          await run(session, (_, u) => check(u), true, undefined, parsed.data);
          return send({ ok: true });
        }
        if (path === "/api/google/password") {
          check(session && !session.user.twoFactorEnabled);
          const state = await googleState(session);
          check(state.linked && !state.hasPassword && !state.setup);
          check(
            typeof data.password === "string" &&
              data.password.length >= 10 &&
              data.password.length <= 128,
            "استخدم كلمة مرور من ١٠ إلى ١٢٨ حرفًا",
          );
          const response = await auth.api.setPassword({
            headers,
            body: { newPassword: data.password },
            asResponse: true,
          });
          check(response.ok, "سجّل الدخول مرة أخرى قبل تعيين كلمة المرور.");
          return send({ ok: true });
        }
        return send({}, 404);
      }
      if (path === "/api/state" && req.method === "GET") {
        const google = await googleState(session);
        return send(
          await run(
            session,
            (s, u) => ({
              ...project(s, u),
              demo,
              recovery,
              pushKey,
              policyUrl: demo ? null : process.env.PRIVACY_URL || null,
              uploadsEnabled: demo || process.env.UPLOADS_ENABLED === "1",
              google,
              needsProfile: !!session && !u,
            }),
            false,
          ),
        );
      }
      if (path === "/api/push" && req.method === "POST") {
        check(session && pushKey);
        const body = JSON.parse(await input(req, 4096));
        const sub = subscription(body);
        await run(
          session,
          (s, u) => {
            check(u);
            s.subscriptions = (s.subscriptions || []).filter(
              (x) =>
                x.sub.endpoint !== sub.endpoint ||
                (body.remove && x.user !== u.id),
            );
            if (!body.remove) {
              const owned = s.subscriptions.filter((x) => x.user === u.id);
              if (owned.length >= 5)
                s.subscriptions = s.subscriptions.filter((x) => x !== owned[0]);
              s.subscriptions.push({ user: u.id, sub });
            }
          },
          true,
        );
        return send({ ok: true });
      }
      if (path === "/api/action" && req.method === "POST") {
        const a = JSON.parse(await input(req));
        if (a.action === "view") {
          await run(session, (s, u) => apply(s, u, a));
          await countView(a.id);
          return send({});
        }
        const result = await run(
          session,
          async (s, u, tx) => {
            const start = s.notes.length;
            let issue;
            if (a.action === "init") check(u);
            else issue = apply(s, u, a);
            if (!demo && a.action === "profile") await syncPhone(tx, u, false);
            if (!demo && a.action === "identity" && a.verdict === "approved") {
              const subject = s.people.find((p) => p.id === a.target);
              check(
                subject?.phone && a.confirmedPhone === subject.phone,
                "اتغيّر رقم الموبايل. راجع الملف من جديد.",
              );
              await syncPhone(tx, subject, true);
              subject.verifiedMobile = true;
            }
            if (
              !demo &&
              ["assignRole", "access", "permissions"].includes(a.action)
            )
              await secureRoleChange(
                tx,
                a.target,
                a.action === "assignRole" ||
                  (a.action === "permissions" && a.permissions.length > 0),
              );
            const d = s.deals.find((x) => x.id === a.id);
            const targets = new Set(s.notes.slice(start).map((n) => n.to));
            return {
              pushes: (s.subscriptions || []).filter(
                (x) =>
                  targets.has(x.user) &&
                  s.people.some((p) => p.id === x.user && !p.suspended),
              ),
              issue,
              notify: [
                ...(a.action === "notice" && a.target === "ALL"
                  ? s.people.map((x) => x.id)
                  : []),
                s.services?.find((x) => x.id === a.id)?.user,
                d?.owner,
                d?.agent,
                d?.buyer,
                ...s.people.filter((x) => x.role === "admin").map((x) => x.id),
                s.units.find((x) => x.id === a.id)?.owner,
                ...(a.action === "unit" && u.role === "admin"
                  ? [a.ownerId]
                  : []),
                a.target,
              ].filter(Boolean),
            };
          },
          true,
          a.action === "init" ? a.role : undefined,
        );
        if (!["view", "seen", "save", "init", "read"].includes(a.action))
          for (const user of new Set(result.notify))
            io.to(user).emit("refresh");
        if (pushKey && result.pushes.length)
          void deliver(result.pushes, (gone) =>
            run(
              null,
              (s) => {
                s.subscriptions = (s.subscriptions || []).filter(
                  (x) => !gone.includes(x.sub.endpoint),
                );
              },
              true,
            ),
          ).catch(() => console.warn("Push cleanup failed"));
        return send({ issue: result.issue });
      }
      if (path.startsWith("/api/upload/") && req.method === "POST") {
        check(
          session &&
            (demo ||
              ((process.env.CLAMDSCAN || process.env.CLAMD_HOST) &&
                process.env.UPLOADS_ENABLED === "1")),
          "رفع الملفات الحقيقية متوقف لحين تفعيل الفحص الأمني",
        );
        const kind = path.split("/").pop();
        check(["photo", "document", "attachment"].includes(kind));
        await run(session, (s, u) =>
          check(
            u && quota(s, u).remaining > 0,
            "وصلت إلى حد الرفع خلال آخر ٢٤ ساعة. حاول لاحقًا",
          ),
        );
        const bytes = await input(req, 5 * 1024 * 1024);
        check(bytes.length, "اختر صورة سليمة");
        if (!demo) await scan(bytes);
        const image = sharp(bytes, { limitInputPixels: 24000000 });
        const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
        const png = bytes
          .subarray(0, 8)
          .equals(Buffer.from("89504e470d0a1a0a", "hex"));
        const webp =
          bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP";
        check(jpg || png || webp, "ارفع صورة بصيغة JPG أو PNG أو WebP");
        check(
          ["jpeg", "png", "webp"].includes((await image.metadata()).format),
          "الصور المسموحة JPG وPNG وWebP",
        );
        const data = await image
          .rotate()
          .resize({
            width: 2400,
            height: 2400,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 88 })
          .toBuffer();
        const id = randomUUID();
        const unused = await run(
          session,
          async (s, u) => {
            check(u && quota(s, u).remaining > 0);
            await writeFile(root + "/" + id, seal(data), {
              flag: "wx",
              mode: 0o600,
            });
            const stale = expired(s, u);
            const removed = new Set(stale);
            s.files = s.files.filter((f) => !removed.has(f.id));
            s.files.push({
              id,
              kind,
              by: u.id,
              temporary: true,
              at: new Date().toISOString(),
            });
            return stale;
          },
          true,
        );
        for (const file of unused)
          if (/^[a-f0-9-]{36}$/.test(file))
            await unlink(root + "/" + file).catch(() =>
              console.warn("Unused upload cleanup pending"),
            );
        return send({ id });
      }
      if (/^\/api\/(file|photo)\/[a-f0-9-]{36}$/.test(path)) {
        const id = path.split("/").pop();
        if (
          path.startsWith("/api/photo/") &&
          (await run(
            null,
            (s) =>
              s.files.some((f) => f.id === id && f.kind === "photo") &&
              (project(s, null).units.some((p) => p.images.includes(path)) ||
                s.content?.hero?.image === path ||
                s.content?.categories?.some((c) => c.image === path)),
          ))
        )
          return send(open(await readFile(root + "/" + id)), 200, "image/webp");
        await run(
          session,
          (s, u) => {
            const f = s.files.find((x) => x.id === id);
            check(f);
            check(
              u &&
                (f.by === u.id ||
                  (f.kind !== "attachment" &&
                    ((can(u, "identity") &&
                      s.people.some(
                        (p) =>
                          ["buyer", "owner"].includes(p.role) &&
                          p.docs?.includes(id),
                      )) ||
                      s.units.some(
                        (p) =>
                          (can(u, "queue") || p.owner === u.id) &&
                          p.review !== "deleted" &&
                          [p, p.draft].some(
                            (v) =>
                              v &&
                              (v.docs?.includes(id) ||
                                v.chain?.includes(id) ||
                                v.images?.includes("/api/photo/" + id)),
                          ),
                      ))) ||
                  (f.kind === "attachment" &&
                    s.deals.some(
                      (d) =>
                        ((parties(d, u) && ready(s, d) && !d.closed) ||
                          u.role === "admin") &&
                        d.messages.some((m) => m.attachment === id),
                    ))),
            );
            s.audit.push({
              at: new Date().toISOString(),
              by: u.name,
              user: u.id,
              action: "file",
              ref: id,
            });
          },
          true,
        );
        return send(open(await readFile(root + "/" + id)), 200, "image/webp");
      }
      return send({}, 404);
    }
    if (!demo && path.startsWith("/training/")) return send({}, 404);
    if (path === "/showcase" || path.startsWith("/showcase/")) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (!["GET", "HEAD"].includes(req.method)) return send({}, 405);
      if (path === "/showcase") {
        res.writeHead(308, { Location: "/showcase/" });
        return res.end();
      }
      if (path === "/showcase/") {
        // A separate static build. No user sessions, form posts or API connections.
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        );
        return send(
          await readFile("dist/client/showcase/index.html"),
          200,
          types[".html"],
        );
      }
      if (
        !/^\/showcase\/(?:assets|tours|docs)\/[a-zA-Z0-9_.-]+\.(?:webp|js|css|woff2|png|jpg)$/.test(
          path,
        )
      )
        return send({}, 404);
    }
    if (!["GET", "HEAD"].includes(req.method)) return send({}, 405);
    if (path === "/robots.txt")
      return send(
        Buffer.from(
          demo
            ? "User-agent: *\nDisallow: /"
            : "User-agent: *\nDisallow: /api/\nSitemap: " +
                origin +
                "/sitemap.xml",
        ),
        200,
        "text/plain",
      );
    if (path === "/sitemap.xml") {
      const { ids, hasCompany } = await run(null, (s) => ({
        ids: project(s, null).units.map((x) => x.id),
        hasCompany: Object.entries(s.company || {}).some(
          ([k, v]) => k !== "revision" && v,
        ),
      }));
      return send(
        Buffer.from(
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            [
              "",
              "page/areas",
              "page/list",
              ...(hasCompany ? ["page/contact"] : []),
              ...ids.map((x) => "property/" + x),
            ]
              .map((x) => "<url><loc>" + origin + "/" + x + "</loc></url>")
              .join("") +
            "</urlset>",
        ),
        200,
        "application/xml",
      );
    }
    if (extname(path) === ".html" && path !== "/offline.html")
      return send({}, 404);
    if (Object.hasOwn(types, extname(path))) {
      const file = resolve("dist/client", "." + path);
      check(file.startsWith(resolve("dist/client") + sep));
      const bytes = await readFile(file);
      res.setHeader(
        "Cache-Control",
        [
          "/sw.js",
          "/theme.js",
          "/identity.css",
          "/manifest.webmanifest",
          "/offline.html",
        ].includes(path)
          ? "no-cache"
          : path.startsWith("/assets/")
            ? "public,max-age=31536000,immutable"
            : "public,max-age=3600",
      );
      return send(bytes, 200, types[extname(path)]);
    }
    const response = await scope.run(nonce, () =>
      page.fetch(
        new Request(new URL(req.url, origin), {
          headers: fromNodeHeaders(req.headers),
        }),
      ),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (e) {
    if (!res.headersSent && e.code === "ENOENT") return send({}, 404);
    if (!res.headersSent)
      send(
        {
          error: /^[\u0600-\u06ff]/.test(e.message)
            ? e.message
            : "تعذّر تنفيذ الطلب. راجع البيانات وحاول مجددًا.",
        },
        400,
      );
    else res.end();
  }
});
const io = new Server(server, {
  allowRequest: (req, cb) => cb(null, req.headers.origin === origin),
  transports: ["websocket"],
});
io.on("connection", async (client) => {
  try {
    const session = await getSession(client.request);
    if (session) client.join(session.user.id);
    else client.disconnect();
  } catch {
    client.disconnect();
  }
});
server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.listen(port, host, () => console.log("NOUR HOUSE " + origin));
process.once("SIGTERM", () => {
  server.close(() => process.exit(0));
  io.disconnectSockets(true);
  setTimeout(() => process.exit(1), 15000).unref();
});
