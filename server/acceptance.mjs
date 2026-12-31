// Runs inside the web container. Never prints credentials or sends mail.

import { config } from "./config.mjs";
import nodemailer from "nodemailer";
import webpush from "web-push";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { scan } from "./scan.mjs";
import sharp from "sharp";
const env = process.env;
let phase = "production settings";
try {
  const { demo, origin, port } = config(env);
  if (demo || env.NODE_ENV !== "production") throw Error();
  const verify = async (title, fn) => {
    phase = title;
    await fn();
    console.log("PASS", title);
  };
  await verify("runtime, PostgreSQL and scanner", async () => {
    const res = await fetch("http://127.0.0.1:" + port + "/healthz", {
      signal: AbortSignal.timeout(26000),
    });
    if (!res.ok || !(await res.json()).ok) throw Error();
  });
  await verify("public origin and launch configuration", async () => {
    const res = await fetch(origin + "/readyz", {
      redirect: "error",
      signal: AbortSignal.timeout(28000),
    });
    if (!res.ok || !(await res.json()).ready) throw Error();
  });
  await verify("private volume and clean image scan", async () => {
    const file = ".private/main/qa-" + randomUUID();
    const image = await sharp({
      create: { width: 16, height: 16, channels: 3, background: "#001435" },
    })
      .png()
      .toBuffer();
    await scan(image);
    await writeFile(file, image, { flag: "wx", mode: 0o600 });
    try {
      if (!(await readFile(file)).equals(image)) throw Error();
    } finally {
      await unlink(file);
    }
  });
  if (env.SMTP_HOST)
    await verify("SMTP TLS and sign-in", async () => {
      const port = Number(env.SMTP_PORT || 465);
      await nodemailer
        .createTransport({
          host: env.SMTP_HOST,
          port,
          secure: port === 465,
          requireTLS: true,
          auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
          connectionTimeout: 10000,
          socketTimeout: 15000,
        })
        .verify();
    });
  else console.log("SKIP optional SMTP (password recovery disabled)");
  await verify("VAPID settings", async () =>
    webpush.setVapidDetails(
      env.VAPID_SUBJECT,
      env.VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY,
    ),
  );
  await verify("public app and sitemap", async () => {
    for (const path of [
      "/",
      "/sw.js",
      "/manifest.webmanifest",
      "/sitemap.xml",
    ]) {
      const res = await fetch(origin + path, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw Error();
      if (
        path === "/sitemap.xml" &&
        !(await res.text()).includes(origin + "/page/areas")
      )
        throw Error();
    }
  });
} catch {
  console.error("FAILED", phase);
  process.exitCode = 1;
}
