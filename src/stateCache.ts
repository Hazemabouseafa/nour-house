import { QueryClient } from "@tanstack/react-query";
// Never share an authenticated query cache between SSR requests.
export const browserClient =
  typeof window === "undefined" ? undefined : new QueryClient();
export function cachedCatalog() {
  const data = browserClient?.getQueryData<any>(["state"]);
  if (!data) return;
  return {
    units: data.units,
    content: data.content,
    company: data.company,
    demo: data.demo,
  };
}
