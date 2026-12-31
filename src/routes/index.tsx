import { cachedCatalog } from "../stateCache";
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
const catalog = createServerFn({ method: "GET" }).handler(async () => {
  return await (globalThis as any).nourPublicCatalog();
});
import App from "../App";
export const Route = createFileRoute("/")({
  loader: () => cachedCatalog() ?? catalog(),
  component: () => <App preview={Route.useLoaderData()} />,
});
