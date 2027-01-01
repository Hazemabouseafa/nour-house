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
