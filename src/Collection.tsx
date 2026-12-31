import {
  useRef,
  useState,
  useEffect,
  type ReactNode,
  type PointerEvent,
} from "react";
import {
  ArrowUpLeft,
  BadgeCheck,
  BedDouble,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize2,
  Scale,
} from "lucide-react";
import { cardImage, areaLabel } from "./catalog";
import { money } from "./shared";
import { useVisitRef, useVisitState } from "./officeHistory";
import { usePrints, motion, usePhotoSurface } from "./collectionMotion";

type Unit = Record<string, any>;
type Options = {
  homes: Unit[];
  compact: boolean;
  compare: string[];
  mark: (id: string) => void;
  heart: (id: string) => ReactNode;
};
export function Collection({ homes, compact, compare, mark, heart }: Options) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useVisitRef("cardPrints", new Set<string>());
  usePrints(root, homes.map((p) => p.id).join("|"), seen);
  return (
    <div ref={root} className="cards" data-rows={compact}>
      {homes.map((p) => {
        const path = "/property/" + encodeURIComponent(p.id);
        const checked = compare.includes(p.id);
        return (
          <article key={p.id} className="listing" data-unit={p.id}>
            <CardPhotos key={JSON.stringify(p.images)} p={p} path={path}>
              {heart(p.id)}
            </CardPhotos>
            <div className="propertyCopy">
              <div className="addressLine">
                <span>
                  <MapPin aria-hidden />
                  {[p.region && areaLabel(p.region), p.gov]
                    .filter(Boolean)
                    .join("، ")}
                </span>
                <small>{p.status}</small>
              </div>
              <a
                href={path}
                className="name"
                aria-label={"التفاصيل، " + p.title}
              >
                {p.title}
                <ArrowUpLeft aria-hidden />
              </a>
              <div className="cardFacts">
                <span>
                  <Maximize2 aria-hidden />
                  {Number(p.size).toLocaleString("en-US")} م²
                </span>
                {p.rooms > 0 && (
                  <span>
                    <BedDouble aria-hidden />
                    {p.rooms === 1
                      ? "غرفة"
                      : p.rooms === 2
                        ? "غرفتين"
                        : p.rooms + (p.rooms < 11 ? " غرف" : " غرفة")}
                  </span>
                )}
                <button aria-pressed={checked} onClick={() => mark(p.id)}>
                  <Scale aria-hidden />
                  {checked ? "إلغاء المقارنة" : "قارن"}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

type Swipe = { x: number; y: number; id: number; drag: boolean };
function CardPhotos({
  p,
  path,
  children,
}: {
  p: Unit;
  path: string;
  children: ReactNode;
}) {
  const photos: string[] = p.images;
  const count = photos.length;
  const surface = usePhotoSurface(count > 1);
  const [saved, remember] = useVisitState("cardPhoto:" + p.id, 0);
  const current = saved < count ? saved : 0;
  const [pending, show] = useState<{ index: number; direction: number }>();
  const [failed, fail] = useState(false);
  const touch = useRef<Swipe | null>(null);
  const moved = useRef(false);
  const wipe = useRef<gsap.core.Timeline | null>(null);
  const drag = useRef<HTMLSpanElement>(null);
  const rebound = useRef<gsap.core.Tween | null>(null);
  useEffect(
    () => () => {
      wipe.current?.kill();
      rebound.current?.kill();
    },
    [],
  );
  function step(direction: number) {
    if (count < 2) return;
    wipe.current?.kill();
    fail(false);
    show((last) => {
      const index = ((last?.index ?? current) + direction + count) % count;
      return index === current ? undefined : { index, direction };
    });
  }
  function develop(img: HTMLImageElement) {
    const holder = img.parentElement;
    if (!pending || !holder) return;
    const gs = motion();
    const finish = () => {
      remember(pending.index);
      show(undefined);
    };
    if (!gs) {
      finish();
      return;
    }
    wipe.current?.kill();
    // The frame travels faster than the photograph inside it.
    wipe.current = gs
      .timeline({
        onComplete: finish,
        defaults: { duration: 0.64, ease: "power3.inOut" },
      })
      .fromTo(
        holder,
        { xPercent: 100 * pending.direction, opacity: 1 },
        { xPercent: 0 },
        0,
      )
      .fromTo(
        img,
        { xPercent: -78 * pending.direction, scale: 1.09 },
        { xPercent: 0, scale: 1 },
        0,
      );
  }
  function start(e: PointerEvent<HTMLAnchorElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    moved.current = false;
    if (count > 1)
      touch.current = {
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        drag: false,
      };
  }
  function move(e: PointerEvent<HTMLAnchorElement>) {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.x,
      dy = e.clientY - t.y;
    if (!t.drag) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      t.drag = moved.current = true;
      e.currentTarget.setPointerCapture(t.id);
      rebound.current?.kill();
    }
    if (drag.current && motion())
      drag.current.style.transform =
        "translate3d(" +
        Math.max(-10, Math.min(10, dx * 0.1)) +
        "px,0,0) scale(1.08)";
  }
  function end(e: PointerEvent<HTMLAnchorElement>) {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null;
    if (!t.drag) return;
    const dx = e.clientX - t.x;
    const gs = motion(),
      el = drag.current;
    if (el && gs)
      rebound.current = gs.to(el, {
        scale: 1,
        x: 0,
        duration: 0.44,
        ease: "power3.out",
        clearProps: "transform",
      });
    else el?.style.removeProperty("transform");
    if (e.type === "pointerup" && Math.abs(dx) > 35) step(dx < 0 ? 1 : -1);
  }
  return (
    <div
      className="print"
      role="group"
      aria-label={"صور " + p.title}
      onKeyDown={(e) => {
        if (count > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? 1 : -1);
        }
      }}
    >
      <a
        href={path}
        ref={surface}
        className="cover"
        aria-label={"فتح " + p.title + "، " + money(p.price)}
        draggable={false}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onClick={(e) => {
          if (e.detail && moved.current) e.preventDefault();
        }}
      >
        <span className="exposure">
          <span ref={drag} className="pan">
            <img
              className="proof"
              draggable={false}
              loading="lazy"
              decoding="async"
              src={cardImage(photos[current])}
              alt={p.title}
            />
          </span>
          {pending && (
            <span key={pending.index} className="incoming">
              <img
                src={cardImage(photos[pending.index])}
                draggable={false}
                alt=""
                decoding="async"
                onLoad={(e) => develop(e.currentTarget)}
                onError={() => {
                  show(undefined);
                  fail(true);
                }}
              />
            </span>
          )}
        </span>
        <strong className="askPrice">
          <bdi dir="ltr">
            {Number(p.price).toLocaleString("en-US", {
              maximumFractionDigits: 2,
            })}
          </bdi>{" "}
          <span>ج.م</span>
        </strong>
      </a>
      {p.verified && (
        <span className="stamp" title="إعلان معتمد">
          <BadgeCheck aria-hidden />
          إعلان معتمد
        </span>
      )}
      <div className="pin">{children}</div>
      {count > 1 && (
        <>
          <button
            className="advance"
            aria-label="الصورة التالية"
            onClick={() => step(1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="retreat"
            aria-label="الصورة السابقة"
            onClick={() => step(-1)}
          >
            <ChevronRight />
          </button>
          <span className="frames" aria-hidden>
            {photos.map((_, i) => (
              <i key={i} data-lit={current === i} />
            ))}
          </span>
          <span
            className="frameNumber"
            dir="ltr"
            aria-live="polite"
            aria-atomic="true"
          >
            {current + 1} / {count}
          </span>
        </>
      )}
      {failed && (
        <span role="status" className="loadProblem">
          تعذّر فتح الصورة
        </span>
      )}
      <span aria-hidden className="shutter shutterA" />
      <span aria-hidden className="shutter shutterB" />
    </div>
  );
}
