import { useEffect, type RefObject } from "react";

// The browser owns scrolling. All effects share the same section and are reversible.
export function useEstateMotion(
  ref: RefObject<HTMLElement | null>,
  sequence: string,
) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let closed = false;
    let cleanup: () => void = () => {};
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ gsap }, { ScrollTrigger }]) => {
        if (closed) return;
        gsap.registerPlugin(ScrollTrigger);
        const mm = gsap.matchMedia();
        mm.add(
          {
            animate: "(prefers-reduced-motion: no-preference)",
            portrait: "(max-aspect-ratio: 1/1)",
          },
          (context) => {
            if (!context.conditions?.animate) return;
            const mobile = context.conditions.portrait;
            const hero = root.querySelector(".lifestyle")!;
            const rail = root.querySelector(".categoryShow");
            if (window.scrollY < 48) {
              gsap
                .timeline({
                  defaults: {
                    ease: "power3.out",
                    clearProps: "transform,opacity",
                  },
                })
                .from(
                  ".motto h1, .motto a",
                  {
                    y: mobile ? 15 : 32,
                    opacity: 0.4,
                    duration: 0.72,
                    stagger: 0.07,
                  },
                  0,
                )
                .from(".sunPath > svg", { opacity: 0, x: -16, duration: 1 }, 0)
                .from(".quick", { y: 16, duration: 0.85 }, 0.05);
            }
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: hero,
                  start: "top top",
                  end: "bottom top",
                  scrub: 0.38,
                },
                defaults: { ease: "none" },
              })
              .to(
                ".sky",
                { yPercent: mobile ? 8 : 16, scale: mobile ? 1.07 : 1.13 },
                0,
              )
              .to(".dimming", { opacity: 0.94 }, 0)
              .to(".motto", { yPercent: -32, opacity: 0 }, 0)
              .to(".sunPath", { xPercent: 15, opacity: 0 }, 0);
            if (!rail) return;
            const faces = Array.from(rail.querySelectorAll("a > span"));
            const total = faces.length;
            const entrance = gsap.timeline({
              scrollTrigger: {
                trigger: rail,
                start: "top bottom",
                end: mobile ? "top 24%" : "top 18%",
                scrub: 0.32,
              },
              defaults: { ease: "power2.out" },
            });
            entrance
              .from(
                ".railTitle",
                { y: mobile ? 30 : 55, opacity: 0, duration: 0.52 },
                0,
              )
              .from(".railTitle strong", { scaleX: 0.87, duration: 0.74 }, 0)
              .from(
                ".categoryRail",
                {
                  scale: 0.81,
                  yPercent: 11,
                  transformOrigin: "50% 30%",
                  duration: 0.88,
                },
                0.06,
              );
            // Fold the side images outwards from the centre as the scene clears.
            faces.forEach((el, i) => {
              const slot = i > total / 2 ? i - total : i;
              const distance = Math.min(2, Math.abs(slot));
              entrance.from(
                el,
                {
                  yPercent: 19 + 9 * distance,
                  xPercent: -Math.sign(slot) * distance * 22,
                  rotation: Math.sign(slot) * distance * 6,
                  opacity: 0,
                  duration: 0.71,
                  ease: "power1.out",
                },
                0.09 + distance * 0.09,
              );
            });
          },
          root,
        );
        cleanup = () => mm.revert();
      })
      .catch(() => {
        /* The static gallery and full search are also usable without animation. */
      });
    return () => {
      closed = true;
      cleanup();
    };
  }, [ref, sequence]);
}
