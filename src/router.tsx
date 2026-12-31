import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
export function getRouter() {
  return createRouter({
    routeTree,
    ssr: {
      nonce:
        typeof document === "undefined"
          ? (globalThis as any).nourNonce?.()
          : document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce,
    },
    scrollRestoration: true,
    defaultPreload: "intent",
  });
}
declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
