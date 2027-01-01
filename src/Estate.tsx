import { useEffect, useRef, useState } from "react";
import { useVisitState } from "./officeHistory";
import { Brand, ThemeToggle, toggleTheme } from "./Brand";
import {
  MapPin,
  ChevronDown,
  ArrowLeft,
  ArrowDown,
  UserRound,
  Plus,
  Search,
  Menu,
  Moon,
  Sun,
} from "lucide-react";
import { CategoryRail, type Category } from "./CategoryRail";
import { kinds, defaultHero } from "./catalog";
import { useEstateMotion } from "./estateMotion";

type Filters = { gov: string; kind: string; high: string };
type Props = {
  hero?: typeof defaultHero;
  items: Category[];
  types?: string[];
  places: string[];
  find: (place?: string, favorites?: boolean) => void;
  search: (filters: Filters) => void;
  open: (name: string) => void;
  add: () => void;
  signed: boolean;
};

function Sky({ image }: { image: string }) {
  const [needDay, day] = useState(false);
  useEffect(() => {
    const sync = () => {
      if (document.documentElement.dataset.theme === "light") day(true);
    };
    sync();
    window.addEventListener("nh-theme", sync);
    return () => window.removeEventListener("nh-theme", sync);
  }, []);
  return (
    <div className="sky" aria-hidden>
      <picture>
        {image === defaultHero.image && (
          <source media="(max-aspect-ratio: 1/1)" srcSet="/dusk-tall.webp" />
        )}
        <img src={image} fetchPriority="high" alt="" />
      </picture>
      {image === defaultHero.image && needDay && (
        <picture className="morning">
          <source
            media="(max-aspect-ratio: 1/1)"
            srcSet="/daylight-tall.webp"
          />
          <img
            src="/daylight.webp"
            alt=""
            onLoad={(e) => e.currentTarget.classList.add("ready")}
          />
        </picture>
      )}
    </div>
  );
}
function SunPath() {
  return (
    <button
      className="sunPath"
      aria-label="التبديل بين ضوء النهار والغروب"
      onClick={toggleTheme}
    >
      <svg viewBox="0 0 460 94" fill="none" aria-hidden>
        <Sun x="1" y="61" width="27" height="27" strokeWidth={1.35} />
        <path
          d="M40 67 Q230 -37 420 67"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="1 5"
          strokeLinecap="round"
        />
        <circle className="orbitDot" r="5" fill="currentColor" />
        <Moon x="432" y="61" width="25" height="25" strokeWidth={1.5} />
      </svg>
    </button>
  );
}
export function Estate({
  hero = defaultHero,
  items,
  types = kinds,
  places,
  find,
  search,
  open,
  add,
  signed,
}: Props) {
  const [choice, change] = useVisitState<Filters>("quickSearch", {
    gov: "",
    kind: "",
    high: "",
  });
  const root = useRef<HTMLElement>(null);
  const custom = hero.image !== defaultHero.image;
  const hasCopy = hero.title !== defaultHero.title || !!hero.summary;
  useEstateMotion(root, items.map((x) => x.name).join("|"));
  function field(key: keyof Filters, label: string, values: string[]) {
    return (
      <label>
        {key === "gov" && <MapPin aria-hidden />}
        <select
          aria-label={label}
          value={choice[key]}
          onChange={(e) => change({ ...choice, [key]: e.target.value })}
        >
          <option value="">{choice[key] ? "الكل" : label}</option>
          {values.map((v) => (
            <option key={v} value={v}>
              {key === "high"
                ? "حتى " + Number(v).toLocaleString("en-US") + " ج.م"
                : v}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden />
      </label>
    );
  }
  return (
    <section className="estate" ref={root}>
      <div className="lifestyle" data-copy={hasCopy}>
        <header>
          <button
            type="button"
            className="signature"
            aria-label="القائمة"
            onClick={() => open("menu")}
          >
            <Brand />
            <Menu className="hamb" aria-hidden />
          </button>
          <div className="links">
            <button onClick={() => find()}>العقارات</button>
            <button onClick={() => open("services")}>خدماتنا</button>
            <button onClick={() => find("", true)}>المفضلة</button>
          </div>
          <div className="member">
            <button className="addUnit" onClick={add}>
              <Plus aria-hidden />
              أضف عقارك
            </button>
            <button
              aria-label={signed ? "لوحة التحكم" : "تسجيل الدخول"}
              onClick={() => open(signed ? "home" : "login")}
            >
              <UserRound className="userGlyph" />
              <span>{signed ? "حسابي" : "دخول"}</span>
            </button>
            <ThemeToggle />
          </div>
        </header>
        <div className="terrace" data-custom={custom}>
          <Sky image={hero.image} />
          <div className="dimming" />
          <SunPath />
          <div className="motto">
            <h1>
              {hero.title === defaultHero.title ? (
                <>
                  <span>من المالك</span> <em>مباشرة</em>
                </>
              ) : (
                hero.title
              )}
            </h1>
            {hero.summary && <p>{hero.summary}</p>}
            <a href="/page/list">
              {hero.linkText}
              <ArrowLeft aria-hidden />
            </a>
          </div>
        </div>
        <form
          className="quick"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(choice);
          }}
        >
          {field("gov", "المحافظة", places)}
          {field("kind", "نوع العقار", types)}
          {field("high", "الميزانية", [
            "1000000",
            "2000000",
            "3500000",
            "5000000",
            "7500000",
            "10000000",
            "15000000",
            "25000000",
          ])}
          <button aria-label="ابحث عن عقار">
            <Search aria-hidden />
            ابحث
          </button>
        </form>
        {items.length > 0 && (
          <button
            className="toCollection"
            aria-label="تصفّح حسب نوع العقار"
            onClick={() =>
              root.current?.querySelector(".categoryShow")?.scrollIntoView({
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              })
            }
          >
            <ArrowDown />
          </button>
        )}
      </div>
      <CategoryRail items={items} />
    </section>
  );
}
