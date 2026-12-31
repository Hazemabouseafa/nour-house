export const names: Record<string, string> = {
  buyer: "مشتري",
  owner: "مالك",
  staff: "موظف",
  admin: "مدير",
  new: "لم يبدأ التحقق",
  approved: "معتمد",
  pending: "تحت المراجعة",
  more: "استكمال مطلوب",
  paused: "معلّق",
  rejected: "مرفوض",
};
export const money = (n: number) =>
  Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";
export const time = (s: string) =>
  new Date(s).toLocaleString("ar-EG", {
    dateStyle: "short",
    timeStyle: "short",
  });
export async function api(path: string, body?: any) {
  const r = await fetch(
    "/api/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers:
            body instanceof File ? {} : { "Content-Type": "application/json" },
          body: body instanceof File ? body : JSON.stringify(body),
        },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "راجع بيانات الدخول أو حاول مرة أخرى");
  return data;
}
export async function upload(f: FormData, key: string, kind: string) {
  const ids = [];
  for (const v of f.getAll(key))
    if (v instanceof File && v.size)
      ids.push((await api("upload/" + kind, v)).id);
  return ids;
}
