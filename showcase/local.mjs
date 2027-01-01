import fixture from "virtual:showcase";
import { apply, project } from "../server/domain.mjs";

// Tab-scoped transactions. The demo never calls an application endpoint.
const key = "nour.presentation.v1";
function fresh() {
  const elapsed = Date.now() - fixture.time;
  const state = JSON.parse(JSON.stringify(fixture.snapshot), (_, v) =>
    typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)
      ? new Date(Date.parse(v) + elapsed).toISOString()
      : v,
  );
  return { version: fixture.time, state, current: null };
}
function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved?.version === fixture.time) return saved;
  } catch {}
  return fresh();
}
let db = load();
function save(next) {
  db = next;
  try {
    sessionStorage.setItem(key, JSON.stringify(db));
  } catch {}
}
export const current = () =>
  db.state.people.find((p) => p.id === db.current && !p.suspended);
export const catalog = () => project(db.state, null);
export function reset() {
  save(fresh());
  sessionStorage.removeItem("nh-preview-hearts");
}
/** @param {string} path
 *  @param {Record<string, any>} [body] */
export async function api(path, body = {}) {
  if (path === "state")
    return structuredClone({
      ...project(db.state, current()),
      demo: true,
      showcase: true,
      uploadsEnabled: false,
      recovery: false,
    });
  if (path === "auth/sign-out") {
    save({ ...db, current: null });
    return { ok: true };
  }
  if (path === "demo") {
    const user = db.state.people.find(
      (p) => p.sample && p.role === body.role && !p.suspended,
    );
    if (!user) throw Error("الحساب متوقف. أعد ضبط العرض للمحاولة مرة تانية.");
    save({ ...db, current: user.id });
    return { ok: true };
  }
  if (path === "action") {
    const next = structuredClone(db);
    const u = next.state.people.find((p) => p.id === current()?.id);
    if (body.action === "init" && u) return {};
    const issue = apply(next.state, u, body);
    save(next);
    return { issue };
  }
  if (path.startsWith("upload/"))
    throw Error(
      "رفع الملفات مقفول في نسخة العرض. تقدر تراجع المستندات التجريبية المرفقة.",
    );
  throw Error("الخدمة دي متاحة على الموقع الحقيقي فقط.");
}
