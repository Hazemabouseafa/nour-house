import { useVisitState } from "./officeHistory";
import { useState } from "react";
import { areaKey, areaLabel } from "./catalog";
import egypt from "./egypt.json";
const map: Record<string, Record<string, string[]>> = egypt;
const sort = (a: string[]) =>
  Array.from(new Set(a)).sort((a, b) => a.localeCompare(b, "ar"));
export const govs = sort(Object.keys(map));
export function LocationFields({ value, set, required = false }: any) {
  const { gov, city, region } = value || {};
  const cities = Object.hasOwn(map, gov) ? sort(Object.keys(map[gov])) : [];
  const areas = cities.includes(city) ? sort(map[gov][city]) : [];
  const field = (
    name: string,
    title: string,
    data: string[],
    current: string,
    reset: object,
    disabled = false,
  ) => (
    <label>
      {title}
      <select
        name={name}
        value={current || ""}
        required={required}
        disabled={disabled}
        onChange={(e) => set({ ...value, [name]: e.target.value, ...reset })}
      >
        <option value="">{required ? "اختر" : "الكل"}</option>
        {data.map((v) => (
          <option key={v} value={v}>
            {areaLabel(v)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {field("gov", "المحافظة", govs, gov, { city: "", region: "" })}
      {field("city", "المدينة أو المركز", cities, city, { region: "" }, !gov)}
      {field("region", "المنطقة أو القرية", areas, region, {}, !city)}
    </>
  );
}
export function Address({ p }: any) {
  const [v, set] = useState(p || {});
  return <LocationFields required value={v} set={set} />;
}
export function Directory() {
  const [q, set] = useVisitState("directory", "");
  const clean = areaKey;
  return (
    <>
      <h1>دليل المحافظات</h1>
      <input
        type="search"
        aria-label="البحث في المناطق"
        value={q}
        placeholder="اكتب اسم محافظة أو مركز أو قرية"
        onChange={(e) => set(e.target.value)}
      />
      <div className="directory">
        {govs.map((gov) => {
          const entries = Object.entries(map[gov]);
          const hits = entries.flatMap(([city, list]) =>
            [...new Set([city, ...list])]
              .filter((x) => clean(x).includes(clean(q)))
              .map((region) => ({ city, region })),
          );
          return !q || clean(gov).includes(clean(q)) ? (
            <a key={gov} href={url("list", { gov })}>
              <b>{gov}</b>
              <span>←</span>
            </a>
          ) : (
            hits.slice(0, 18).map(({ city, region }) => (
              <a
                key={gov + city + region}
                href={url("list", {
                  gov,
                  city,
                  region: region === city ? "" : region,
                })}
              >
                {areaLabel(region)} · {gov}
              </a>
            ))
          );
        })}
      </div>
      <p className="credit">
        بيانات التقسيمات الإدارية من{" "}
        <a href="https://github.com/open-admin-data/egypt-administrative-divisions">
          Open Admin Data
        </a>{" "}
        بترخيص{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>، مع
        توحيد الأسماء وإضافة مناطق عقارية.
      </p>
    </>
  );
}
export function url(page: string, params: Record<string, string> = {}) {
  const q = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v),
  ).toString();
  return "/page/" + encodeURIComponent(page) + (q ? "?" + q : "");
}
const presets: Record<string, string[]> = {
  فيلا: ["فلل", "/category4.webp"],
  شقة: ["شقق", "/category0.webp"],
  شاليه: ["شاليهات", "/category1.webp"],
  أرض: ["أراضٍ", "/category3.webp"],
  تجاري: ["محلات", "/shops.webp"],
  إداري: ["مكاتب", "/offices.webp"],
  ساحلي: ["ساحلي", "/category7.webp"],
};
export function categories(content: any) {
  return (
    content?.categories ||
    [...(content?.kinds || [])]
      .sort((a, b) => {
        const slots = [
          "فيلا",
          "شقة",
          "إداري",
          "أرض",
          "ساحلي",
          "تجاري",
          "شاليه",
        ];
        return slots.indexOf(a) - slots.indexOf(b);
      })
      .map((name) => ({
        name,
        title: presets[name]?.[0] || name,
        image: presets[name]?.[1] || "/3.webp",
      }))
  );
}
