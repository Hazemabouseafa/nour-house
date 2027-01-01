// A separate, static client. No database, credentials or production state enter this build.
import { build, normalizePath } from "vite";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { cp, mkdir, writeFile, access } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { apply, initial, project } from "../server/domain.mjs";
import { seed } from "../server/training-listings.mjs";
import {
  populate,
  fillTrainingGalleries,
  seedTrainingServices,
} from "../server/training.mjs";
const dir = resolve("dist/client/showcase");
const personas = ["buyer", "owner", "admin", "staff"].map((role, i) => ({
  id: randomUUID(),
  role,
  sample: true,
  review: "approved",
  saved: [],
  name: [
    "منى أحمد علي حسن",
    "عمر محمد علي حسن",
    "مدير نور هاوس",
    "سارة نور هاوس",
  ][i],
  email: role + "@nour.example",
}));
const snapshot = initial(personas[1].id, seed);
snapshot.people = personas;
const docs = new Map();
process.env.NOUR_DEMO = "1";
await populate(snapshot, async (id, image) => docs.set(id, image));
fillTrainingGalleries(snapshot);
seedTrainingServices(snapshot);
delete process.env.NOUR_DEMO;
// Include one settled service and one partial payment for the financial report.
for (const [i, r] of snapshot.services
  .filter((r) => r.status === "done")
  .entries()) {
  apply(snapshot, personas[2], {
    action: "collectService",
    id: r.id,
    amount: i === 0 ? r.amount : r.amount / 2,
    version: 0,
    receipt: randomUUID(),
  });
}
assert(snapshot.services.filter((r) => r.payments?.length).length === 2);
personas[0].saved = ["NH-101", "NH-105"];
snapshot.content.announcement = "";
for (const p of snapshot.people) {
  assert(p.email.endsWith("@nour.example"));
  if (p.phone) p.phone = "010••••" + p.phone.slice(-4);
}
for (const p of snapshot.units) {
  for (const v of [p, p.draft].filter(Boolean)) {
    assert.equal(v.images.length, 5);
    for (const url of v.images) await access("public" + url);
    v.images = v.images.map((src) =>
      src.replace("/training/", "/showcase/tours/"),
    );
  }
}
const publicUnits = project(snapshot, null).units;
assert(snapshot.services.length === 18 && publicUnits.length >= 7);
assert(snapshot.files.every((f) => docs.has(f.id)));
console.log("Showcase", {
  people: snapshot.people.length,
  properties: snapshot.units.length,
  published: publicUnits.length,
  awaitingReview: snapshot.units.filter(
    (p) => p.review === "pending" || p.draft,
  ).length,
  deals: snapshot.deals.length,
  services: snapshot.services.length,
  documents: docs.size,
});
const data = JSON.stringify({ time: Date.now(), snapshot });
await build({
  configFile: false,
  envDir: false,
  root: resolve("showcase"),
  base: "/showcase/",
  publicDir: false,
  mode: "showcase",
  plugins: [
    react(),
    tailwind(),
    {
      name: "nour-showcase",
      enforce: "pre",
      resolveId(id) {
        if (id === "virtual:showcase") return "\0showcase";
        if (id === "node:crypto") return "\0uuid";
        if (id === "./transport")
          return normalizePath(resolve("showcase/local.mjs"));
      },
      load(id) {
        if (id === "\0showcase") return "export default " + data;
        if (id === "\0uuid")
          return "export const randomUUID = () => globalThis.crypto.randomUUID()";
      },
    },
  ],
  build: { outDir: dir, emptyOutDir: true, cssCodeSplit: false },
});
await cp("public/training", dir + "/tours", { recursive: true });
await mkdir(dir + "/docs", { recursive: true });
for (const [id, bytes] of docs)
  await writeFile(dir + "/docs/" + id + ".webp", bytes);
