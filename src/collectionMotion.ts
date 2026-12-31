import { useEffect, useRef, type RefObject } from "react";

// Stop a horizontal photo gesture from starting browser momentum, which
// otherwise swallows the following tap. Leave vertical scroll and pinch alone.
export function usePhotoSurface(enabled: boolean) {
  const anchor = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = anchor.current;
    if (!el || !enabled) return;
    let start: Touch | undefined;
    const ac = new AbortController();
    el.addEventListener(
      "touchstart",
      (e) => {
        start = e.touches.length === 1 ? e.touches[0] : undefined;
      },
      { signal: ac.signal, passive: true },
    );
    el.addEventListener(
      "touchmove",
      (e) => {
        if (!start || !e.cancelable || e.touches.length !== 1) return;
        const dx = Math.abs(e.touches[0].clientX - start.clientX);
        const dy = Math.abs(e.touches[0].clientY - start.clientY);
        if (dx > 8 && dx > 1.2 * dy) e.preventDefault();
      },
      { signal: ac.signal, passive: false },
    );
    return () => ac.abort();
  }, [enabled]);
  return anchor;
}
let engine: typeof import("gsap").gsap | undefined;
export function motion() {
  return engine && !matchMedia("(prefers-reduced-motion: reduce)").matches
    ? engine
    : undefined;
}

export function usePrints(
  root: RefObject<HTMLDivElement | null>,
  ids: string,
  seen: RefObject<Set<string>>,
) {
  useEffect(() => {
    const grid = root.current;
    if (!grid || !ids) return;
    let closed = false,
      dispose = () => {};
    import("gsap")
      .then(({ gsap }) => {
        if (closed) return;
        engine = gsap;
        const mm = gsap.matchMedia();
        mm.add(
          "(prefers-reduced-motion: no-preference)",
          (ctx) => {
            const events = new AbortController();
            const opts = { signal: events.signal };
            const prints = Array.from(
              grid.querySelectorAll<HTMLElement>(".print"),
            );
            const id = (el: HTMLElement) => el.parentElement!.dataset.unit!;
            // Only prepare shots below the fold. Never cover a visible or previously seen image.
            const hidden = prints.filter(
              (el) =>
                !seen.current.has(id(el)) &&
                el.getBoundingClientRect().top >= innerHeight,
            );
            if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
              for (const el of prints) {
                let zoom: gsap.core.Tween | undefined;
                el.addEventListener(
                  "mouseenter",
                  () => {
                    if (!zoom)
                      ctx.add(() => {
                        zoom = gsap.to(el.querySelector(".proof"), {
                          scale: 1.07,
                          duration: 0.92,
                          ease: "power2.out",
                        });
                      });
                    else zoom.play();
                  },
                  opts,
                );
                el.addEventListener("mouseleave", () => zoom?.reverse(), opts);
              }
            }
            // Build a timeline only when a card enters the viewport.
            const observer = new IntersectionObserver(
              (entries) => {
                if (events.signal.aborted) return;
                let order = 0;
                ctx.add(() => {
                  for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    const el = entry.target as HTMLElement;
                    observer.unobserve(el);
                    if (!el.hasAttribute("data-develop")) continue;
                    el.removeAttribute("data-develop");
                    seen.current.add(id(el));
                    const a = el.querySelector(".shutterA"),
                      b = el.querySelector(".shutterB");
                    const tl = gsap.timeline({
                      delay: Math.min(0.18, order++ * 0.09),
                      defaults: { ease: "power3.inOut", duration: 0.85 },
                    });
                    tl.fromTo(
                      a,
                      { yPercent: 0, opacity: 1 },
                      { yPercent: -102 },
                      0,
                    )
                      .fromTo(
                        b,
                        { yPercent: 0, opacity: 1 },
                        { yPercent: 102 },
                        0,
                      )
                      .fromTo(
                        el.querySelector(".exposure"),
                        { scale: 1.18 },
                        {
                          scale: 1,
                          duration: 1.24,
                          ease: "power3.out",
                          clearProps: "transform",
                        },
                        0,
                      )
                      .set([a, b], { clearProps: "opacity,transform" }, 0.86);
                    el.addEventListener("focusin", () => tl.progress(1), {
                      ...opts,
                      once: true,
                    });
                  }
                });
              },
              { rootMargin: "0px 0px 18px" },
            );
            const waiting = new Set(hidden);
            for (const el of prints) {
              if (!waiting.has(el)) {
                seen.current.add(id(el));
                continue;
              }
              el.setAttribute("data-develop", "");
              observer.observe(el);
              el.addEventListener(
                "focusin",
                () => {
                  el.removeAttribute("data-develop");
                  seen.current.add(id(el));
                },
                { ...opts, once: true },
              );
            }
            return () => {
              observer.disconnect();
              events.abort();
              for (const el of hidden) el.removeAttribute("data-develop");
            };
          },
          grid,
        );
        dispose = () => mm.revert();
      })
      .catch(() => {
        /* Native links and photo switching remain available. */
      });
    return () => {
      closed = true;
      dispose();
    };
  }, [root, ids, seen]);
}
