import { z } from "zod";

const optional = (validator) =>
  z
    .string()
    .trim()
    .pipe(z.union([z.literal(""), validator]))
    .default("");
const secureLink = (hosts) =>
  optional(
    z
      .string()
      .max(350)
      .url()
      .refine((raw) => {
        try {
          const url = new URL(raw);
          return (
            url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            !url.port &&
            hosts.some(
              (h) => url.hostname === h || url.hostname.endsWith("." + h),
            )
          );
        } catch {
          return false;
        }
      }),
  );
const text = (max) => z.string().trim().max(max).default("");
const schema = z
  .object({
    name: text(90),
    phone: optional(z.string().regex(/^(?:\+20|0)\d{8,10}$/)),
    whatsapp: optional(z.string().regex(/^(?:\+20|0)1[0125]\d{8}$/)),
    email: optional(z.string().email().max(190)),
    address: text(240),
    hours: text(100),
    facebook: secureLink(["facebook.com", "fb.com"]),
    instagram: secureLink(["instagram.com"]),
    linkedin: secureLink(["linkedin.com"]),
    tiktok: secureLink(["tiktok.com"]),
    location: secureLink([
      "maps.app.goo.gl",
      "maps.google.com",
      "google.com",
      "google.com.eg",
    ]),
  })
  .strict();
export function saveCompany(state, action) {
  const revision = state.company?.revision ?? 0;
  if (action.revision !== revision)
    throw Error("تم حفظ تعديل أحدث. حدّث الصفحة وراجع البيانات.");
  const data = schema.safeParse(action.data);
  if (!data.success)
    throw Error(
      "راجع بيانات التواصل وروابط الحسابات الرسمية. استخدم رابطًا آمنًا لكل موقع.",
    );
  state.company = { ...data.data, revision: revision + 1 };
}
