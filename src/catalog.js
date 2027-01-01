export const photoLimit = 5;
export const cardImage = (src) => (src === "/6.webp" ? "/card-6.webp" : src);
export const areaKey = (x) =>
  x
    .normalize("NFKC")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\s\u0640\u064b-\u065f]/g, "");
export const areaLabel = (x) =>
  x.replace(
    /([^ ])(الشرقية|الغربية|القبلية|البحرية|الشمالية|الجنوبية|الجديدة|القديمة|الكبرى|الصغرى)$/u,
    "$1 $2",
  );
export const regions = [
  ["الزمالك", "القاهرة", 6, "القاهرة"],
  ["الشيخ زايد", "الجيزة", 0, "الشيخ زايد"],
  ["التجمع الخامس", "القاهرة", 5, "القاهرة الجديدة"],
  ["سموحة", "الإسكندرية", 1, "الإسكندرية"],
  ["سيدي حنيش", "مطروح", 2, "الساحل الشمالي"],
];
export const kinds = ["شقة", "فيلا", "شاليه", "أرض", "تجاري", "إداري", "ساحلي"];
export const defaultHero = {
  title: "من المالك مباشرة",
  summary: "",
  linkText: "استكشف العقارات",
  image: "/dusk.webp",
};
