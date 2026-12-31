import { areaKey } from "./catalog";
export function searchKey(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15))
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .trim()
    .replace(/\s+/g, " ");
}
export function searchUnits<T extends Record<string, any>>(
  items: readonly T[],
  filter: Record<string, string>,
  order: string[],
  favorites: string[] | null,
) {
  const saved = favorites ? new Set(favorites) : null;
  const query = searchKey(filter.q || "");
  const low = Number(searchKey(filter.low || ""));
  const high = Number(searchKey(filter.high || ""));
  const size = Number(searchKey(filter.size || ""));
  const results = items.filter(
    (p) =>
      (!saved || saved.has(p.id)) &&
      (!filter.gov || p.gov === filter.gov) &&
      (!filter.kind || filter.kind === p.kind) &&
      (!filter.city || filter.city === p.city) &&
      (!filter.region || areaKey(filter.region) === areaKey(p.region || "")) &&
      (!filter.low || low <= p.price) &&
      (!filter.high || high >= p.price) &&
      (!filter.size || size <= p.size) &&
      (!query ||
        areaKey(p.region || "").includes(areaKey(query)) ||
        searchKey(
          [p.title, p.region, p.city, p.gov, p.id, p.kind].join(" "),
        ).includes(query)),
  );
  if (filter.sort === "asc") return results.sort((a, b) => a.price - b.price);
  if (filter.sort === "desc") return results.sort((a, b) => b.price - a.price);
  const ranks = new Map(order.map((id, i) => [id, i]));
  const rank = (p: T) =>
    p.featured ? (ranks.get(p.id) ?? order.length) : order.length + 1;
  return results.sort((a, b) => rank(a) - rank(b));
}
