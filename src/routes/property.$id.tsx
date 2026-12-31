import { cachedCatalog } from "../stateCache";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import App from "../App";
const detail = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data }) => {
    return (
      (await (globalThis as any).nourPublicCatalog()).units.find(
        (p: any) => p.id === data,
      ) ?? null
    );
  });
export const Route = createFileRoute("/property/$id")({
  loader: async ({ params }) => {
    const p =
      cachedCatalog()?.units.find((item: any) => item.id === params.id) ??
      (await detail({ data: params.id }));
    if (!p) throw notFound();
    return p;
  },
  head: ({ loaderData: p }) =>
    p
      ? {
          meta: [
            { title: p.title + " | نور هاوس" },
            {
              name: "description",
              content: p.region + " · " + p.size + " م² · " + p.price + " جنيه",
            },
          ],
          links: [{ rel: "canonical", href: "/property/" + p.id }],
          scripts: [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "RealEstateListing",
                name: p.title,
                description: p.description,
                offers: {
                  "@type": "Offer",
                  price: p.price,
                  priceCurrency: "EGP",
                },
              }).replaceAll("<", "\\u003c"),
            },
          ],
        }
      : {},
  component: () => <App initial={Route.useLoaderData()} />,
});
