import { z } from "zod";
import { regions, kinds, defaultHero } from "../src/catalog.js";
export const defaults = {
  hero: defaultHero,
  revision: 0,
  regions,
  kinds,
  announcement: "",
  about:
    "نربط المشتري بالمالك مباشرةً ونتابع خطوات المعاينة والبيع مع موظف من نور هاوس.",
  order: [],
};
// Upgrade only the unedited starter artwork. Keep all published CMS overrides.
export function publishedContent(content) {
  if (!content) return defaults;
  const old = content.hero;
  if (old?.image !== "/estate.webp")
    return old?.title === "لكل بيت نوره."
      ? { ...content, hero: { ...old, title: defaultHero.title } }
      : content;
  return {
    ...content,
    hero: {
      title: ["بيتك على مزاجك.", "لكل بيت نوره."].includes(old.title)
        ? defaultHero.title
        : old.title,
      summary:
        old.summary === "اختار عقارك في مصر وتواصل مع المالك مباشرة."
          ? ""
          : old.summary,
      linkText:
        old.linkText === "كل العقارات" ? defaultHero.linkText : old.linkText,
      image: defaultHero.image,
    },
  };
}
const label = z.string().trim().min(2).max(55);
export function saveContent(s, a, u) {
  const data = z
    .object({
      regions: z
        .array(z.tuple([label, label, z.number().int().min(0).max(6), label]))
        .min(1)
        .max(30),
      categories: z
        .array(
          z.object({
            name: label,
            title: label,
            image: z.string(),
            previous: z.string().optional(),
          }),
        )
        .min(1)
        .max(40),
      intake: z
        .object({ listings: z.boolean(), requests: z.boolean() })
        .optional(),
      hero: z
        .object({
          title: z.string().trim().min(2).max(40),
          summary: z.string().trim().max(95),
          linkText: z.string().trim().min(2).max(22),
          image: z.string(),
        })
        .optional(),
      announcement: z.string().trim().max(180),
      about: z.string().trim().min(8).max(600),
      order: z.array(z.string().max(60)).max(100),
    })
    .parse(a.data);
  const old = s.content || defaults;
  const revision = old.revision ?? 0;
  if ((a.revision ?? 0) !== revision)
    throw Error("تم نشر تعديل أحدث. حدّث الصفحة وراجع التغييرات قبل النشر");
  data.intake ??= old.intake || { listings: true, requests: true };
  data.hero ??= old.hero || defaultHero;
  if (
    data.hero.image !== defaultHero.image &&
    data.hero.image !== old.hero?.image &&
    !s.files.some(
      (f) =>
        f.kind === "photo" &&
        f.by === u.id &&
        data.hero.image === "/api/photo/" + f.id,
    )
  )
    throw Error("اختر صورة غلاف صالحة");
  const prior = new Set(old.categories?.map((c) => c.image) || []);
  const map = new Map();
  const names = data.categories.map((c) => c.name);
  if (new Set(names).size !== names.length) throw Error("الأقسام مكررة");
  for (const c of data.categories) {
    if (!(
      /^\/(?:area)?[0-6]\.webp$/.test(c.image) ||
      /^\/category[0-47]\.webp$/.test(c.image) ||
      ["/estate.webp", "/shops.webp", "/offices.webp"].includes(c.image) ||
      prior.has(c.image) ||
      s.files.some(
        (f) =>
          f.kind === "photo" &&
          f.by === u.id &&
          c.image === "/api/photo/" + f.id,
      )
    ))
      throw Error("اختر صورة صالحة");
    if (c.previous) {
      if (!old.kinds.includes(c.previous) || map.has(c.previous))
        throw Error("راجع الأقسام");
      map.set(c.previous, c.name);
    }
    delete c.previous;
  }
  for (const p of s.units.filter((p) => p.review !== "deleted"))
    for (const v of [p, p.draft].filter(Boolean)) {
      const name = map.get(v.kind) || v.kind;
      if (!names.includes(name)) throw Error("لا يمكن حذف قسم مرتبط بإعلانات");
      v.kind = name;
    }
  s.content = { ...data, revision: revision + 1, kinds: names };
}
