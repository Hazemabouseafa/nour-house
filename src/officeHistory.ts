import { useLayoutEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";

type Position = {
  x: number;
  y: number;
  panels: Array<[string, number, number]>;
};
type Visit = { values: Map<string, unknown>; position?: Position };
// Browser memory only. Distinct visits to the same URL may have different filters.
const visits = new Map<string, Visit>();
function visit(key?: string) {
  if (!key || typeof window === "undefined") return;
  let entry = visits.get(key);
  if (!entry) {
    if (visits.size >= 80) visits.delete(visits.keys().next().value!);
    entry = { values: new Map() };
    visits.set(key, entry);
  }
  return entry;
}
function useVisit() {
  const router = useRouter();
  const [entry] = useState(() =>
    visit(router.history.location.state.__TSR_key),
  );
  return entry;
}
export function useVisitState<T>(name: string, initial: T) {
  const entry = useVisit();
  const [value, set] = useState<T>(() =>
    entry?.values.has(name) ? (entry.values.get(name) as T) : initial,
  );
  useLayoutEffect(() => {
    entry?.values.set(name, value);
  }, [entry, name, value]);
  return [value, set] as const;
}
const panels = [
  ".galleryStrip",
  ".compare",
  ".categoryRail",
  ".workTabs",
  ".sectionTabs",
  ".thread",
  ".opTabs",
  ".ledgerTabs",
  ".lanePick",
  ".lanes",
  "aside",
];
export function rememberVisit(key?: string) {
  const entry = visit(key);
  if (!entry) return;
  const position: Position = {
    x: window.scrollX,
    y: window.scrollY,
    panels: [],
  };
  for (const sel of panels) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el) position.panels.push([sel, el.scrollLeft, el.scrollTop]);
  }
  entry.position = position;
}
export function useVisitRestore(enabled = true) {
  const entry = useVisit();
  useLayoutEffect(() => {
    const saved = entry?.position;
    if (!enabled || !saved) return;
    const restore = () => {
      for (const [sel, x, y] of saved.panels) {
        document
          .querySelector<HTMLElement>(sel)
          ?.scrollTo({ left: x, top: y, behavior: "instant" });
      }
      window.scrollTo({ left: saved.x, top: saved.y, behavior: "instant" });
    };
    restore();
    // Apply again after the router's hash handling and the chat's initial positioning.
    const frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, [entry, enabled]);
}
export function useOfficeOrigin() {
  const router = useRouter();
  const origin = (router.history.location.state as { officeFrom?: string })
    .officeFrom;
  return origin?.startsWith("/") &&
    !origin.startsWith("//") &&
    router.history.canGoBack()
    ? origin
    : undefined;
}

export function navigateTo(
  history: ReturnType<typeof useRouter>["history"],
  dest: string,
) {
  const current = history.location;
  if (dest === current.href) return;
  rememberVisit(current.state.__TSR_key);
  history.push(dest, { officeFrom: current.href });
}
export function useVisitRef<T>(name: string, initial: T) {
  const entry = useVisit();
  const [ref] = useState(() => {
    const saved = entry?.values.get(name) as { current: T } | undefined;
    if (saved) return saved;
    const ref = { current: initial };
    entry?.values.set(name, ref);
    return ref;
  });
  return ref;
}
