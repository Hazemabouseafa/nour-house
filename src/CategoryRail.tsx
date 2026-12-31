import { cardImage } from "./catalog";
import { useVisitRef, useVisitState } from "./officeHistory";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, ArrowUpRight, ArrowLeft, ArrowRight } from "lucide-react";
import { url } from "./directory";
import { panelTransform } from "./panelCurve";
export type Category = { name: string; title: string; image: string };

export function CategoryRail({ items }: { items: Category[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const last = useVisitRef("railOffset", 0);
  const [paused, setPaused] = useVisitState("paused", false);
  const [loop, setLoop] = useState(false);
  const [more, showArrows] = useState(false);
  const stop = useRef(paused);
  const sync = useRef(() => {});
  const step = useRef((_dir: number) => {});
  const sequence = JSON.stringify(items.map((c) => c.name));
  useEffect(() => {
    stop.current = paused;
    sync.current();
  }, [paused]);
  useEffect(() => {
    const root = rail.current;
    const progress = track.current;
    if (!root || !progress) return;
    const cards = Array.from(root.querySelectorAll("a"));
    const count = cards.length;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    const opts = { signal: controller.signal };
    let cleanup = () => {};
    import("gsap")
      .then(({ gsap }) => {
        if (opts.signal.aborted) return;
        const wrap = gsap.utils.wrap(-count / 2, count / 2);
        const state = { offset: last.current };
        let w = 0,
          h = 0,
          pitch = 0,
          active = false,
          visible = false,
          hover = false,
          focus = false,
          dragged = false;
        let move: gsap.core.Tween | undefined,
          timer: gsap.core.Tween | undefined,
          automatic = false;
        let press:
          | {
              pointer: number;
              startX: number;
              startY: number;
              x: number;
              time: number;
              speed: number;
            }
          | undefined;
        const progressAt = (i: number) => {
          progress.style.transform = "translateX(" + i * 100 + "%)";
        };
        function render() {
          if (!active) return;
          const index = ((Math.round(state.offset) % count) + count) % count;
          progressAt(index);
          cards.forEach((card, i) => {
            const d = wrap(i - state.offset);
            const next = panelTransform(d, w, h, pitch);
            if (card.style.visibility !== (next ? "visible" : "hidden"))
              card.style.visibility = next ? "visible" : "hidden";
            if (next) card.style.transform = next;
          });
        }
        function stopMotion() {
          timer?.kill();
          move?.kill();
          move = undefined;
        }
        function syncPlay() {
          timer?.kill();
          if (
            !active ||
            !visible ||
            press ||
            focus ||
            hover ||
            stop.current ||
            document.hidden
          ) {
            if (automatic) move?.pause();
            return;
          }
          if (move) {
            if (automatic) move.resume();
            return;
          }
          timer = gsap.delayedCall(3.2, () =>
            slide(Math.round(state.offset) + 1, true),
          );
        }
        function slide(target: number, auto = false) {
          stopMotion();
          automatic = auto;
          move = gsap.to(state, {
            offset: target,
            ease: auto ? "power2.inOut" : "power3.out",
            duration: auto ? 1.65 : 0.68,
            onUpdate: render,
            onComplete() {
              state.offset = wrap(target);
              move = undefined;
              syncPlay();
            },
          });
        }
        function nativeProgress() {
          if (!active)
            progressAt(
              Math.round(
                (Math.abs(root!.scrollLeft) /
                  Math.max(1, root!.scrollWidth - w)) *
                  (count - 1),
              ),
            );
        }
        function layout() {
          stopMotion();
          press = undefined;
          w = root!.clientWidth;
          h = root!.clientHeight;
          // Keep the same pitch in native and looping layouts to avoid breakpoint oscillation.
          pitch = cards[0].offsetWidth;
          active =
            !reduced.matches && pitch > 0 && (count - 1) * pitch > w * 1.19;
          root!.classList.toggle("looping", active);
          setLoop(active);
          if (active) {
            root!.scrollLeft = 0;
            render();
          } else {
            cards.forEach((card) => {
              card.style.removeProperty("transform");
              card.style.removeProperty("visibility");
            });
            nativeProgress();
          }
          showArrows(active || root!.scrollWidth > w + 1);
          syncPlay();
        }
        sync.current = syncPlay;
        step.current = (direction) => {
          if (!active) {
            root.scrollBy({
              left: -direction * (pitch + 10),
              behavior: reduced.matches ? "instant" : "smooth",
            });
            return;
          }
          slide(Math.round(state.offset) + direction);
        };
        const size = new ResizeObserver(layout);
        size.observe(root);
        size.observe(cards[0]);
        const view = new IntersectionObserver(
          ([entry]) => {
            visible = entry.isIntersecting;
            syncPlay();
          },
          { threshold: 0.25 },
        );
        view.observe(root);
        reduced.addEventListener("change", layout, opts);
        document.addEventListener("visibilitychange", syncPlay, opts);
        root.addEventListener("scroll", nativeProgress, opts);
        root.addEventListener(
          "pointerenter",
          (e) => {
            hover = e.pointerType === "mouse";
            syncPlay();
          },
          opts,
        );
        root.addEventListener(
          "pointerleave",
          () => {
            hover = false;
            syncPlay();
          },
          opts,
        );
        root.addEventListener(
          "pointerdown",
          (e) => {
            if (!e.isPrimary || e.button !== 0) return;
            dragged = false;
            if (!active) return;
            stopMotion();
            press = {
              pointer: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              x: e.clientX,
              time: e.timeStamp,
              speed: 0,
            };
          },
          opts,
        );
        root.addEventListener(
          "pointermove",
          (e) => {
            if (!press || e.pointerId !== press.pointer) return;
            if (!dragged) {
              const dx = Math.abs(e.clientX - press.startX);
              if (dx < 8 || dx < Math.abs(e.clientY - press.startY)) return;
              root.setPointerCapture(e.pointerId);
              dragged = true;
            }
            const delta = (press.x - e.clientX) / pitch;
            state.offset += delta;
            press.speed = gsap.utils.clamp(
              -0.006,
              0.006,
              delta / Math.max(10, e.timeStamp - press.time),
            );
            press.x = e.clientX;
            press.time = e.timeStamp;
            render();
          },
          opts,
        );
        const release = (e: PointerEvent) => {
          if (!press || press.pointer !== e.pointerId) return;
          const momentum =
            e.timeStamp - press.time < 85 ? press.speed * 110 : 0;
          press = undefined;
          if (dragged) slide(Math.round(state.offset + momentum));
          else syncPlay();
        };
        window.addEventListener("pointerup", release, opts);
        window.addEventListener("pointercancel", release, opts);
        root.addEventListener(
          "click",
          (e) => {
            if (dragged && e.detail > 0) e.preventDefault();
          },
          opts,
        );
        root.addEventListener(
          "focusin",
          (e) => {
            if (
              !active ||
              !(e.target instanceof HTMLAnchorElement) ||
              !e.target.matches(":focus-visible")
            )
              return;
            focus = true;
            stopMotion();
            state.offset = cards.indexOf(e.target);
            render();
          },
          opts,
        );
        root.addEventListener(
          "focusout",
          () => {
            focus = false;
            syncPlay();
          },
          opts,
        );
        root.addEventListener(
          "keydown",
          (e) => {
            if (!["ArrowLeft", "ArrowRight"].includes(e.key) || !active) return;
            e.preventDefault();
            const target =
              Math.round(state.offset) + (e.key === "ArrowLeft" ? -1 : 1);
            state.offset = target;
            render();
            cards[((target % count) + count) % count].focus({
              preventScroll: true,
            });
          },
          opts,
        );
        layout();
        cleanup = () => {
          last.current = state.offset;
          stopMotion();
          size.disconnect();
          view.disconnect();
          sync.current = () => {};
          step.current = () => {};
        };
      })
      .catch(() => {
        /* Native scroll remains available. */
      });
    return () => {
      controller.abort();
      cleanup();
    };
  }, [sequence]);
  if (!items.length) return null;
  return (
    <section className="categoryShow" aria-labelledby="rail-heading">
      <div className="railTitle">
        <strong dir="ltr" aria-hidden>
          NOUR HOUSE
        </strong>
        <h2 id="rail-heading">اختار نوع العقار</h2>
      </div>
      <div
        className="categoryRail"
        ref={rail}
        role="region"
        aria-label="تصفّح حسب نوع العقار"
      >
        {items.map((c) => (
          <a
            key={c.name}
            draggable={false}
            href={url("list", { kind: c.name })}
          >
            <span>
              <img
                loading="lazy"
                decoding="async"
                src={cardImage(c.image)}
                alt=""
                draggable={false}
              />
              <b>
                {c.title}
                <ArrowUpRight aria-hidden />
              </b>
            </span>
          </a>
        ))}
      </div>
      <div className="collectionButtons" dir="ltr" data-visible={more}>
        <button onClick={() => step.current(-1)} aria-label="الفئة السابقة">
          <ArrowLeft />
        </button>
        <div className="railProgress" aria-hidden>
          <div ref={track} style={{ width: 100 / items.length + "%" }} />
        </div>
        <button onClick={() => step.current(1)} aria-label="الفئة التالية">
          <ArrowRight />
        </button>
        <div className="railTools">
          {loop && (
            <button
              onClick={() => setPaused(!paused)}
              aria-label={paused ? "تشغيل الحركة" : "إيقاف الحركة"}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
