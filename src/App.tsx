import { PublicTabs } from "./Phone";
import { Collection } from "./Collection";
import { CompanyDetails, hasContact } from "./Company";
import { HomeFooter } from "./HomeSections";
import { cardImage } from "./catalog";
import {
  navigateTo,
  useVisitState,
  useVisitRestore,
  useOfficeOrigin,
} from "./officeHistory";
import { browserClient } from "./stateCache";
import { InstallButton, InstallPage } from "./Install";
import { searchUnits } from "./propertySearch";
import { Gallery } from "./Gallery";
import { Brand, ThemeToggle } from "./Brand";
import { useLocation, useRouter } from "@tanstack/react-router";
import { url, categories, LocationFields, govs, Directory } from "./directory";
import { List, LayoutGrid } from "lucide-react";
import { useMemo, useState, useRef, useEffect, lazy, Suspense } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpLeft,
  Compass,
  UserRound,
  ChevronRight,
  Landmark,
  BookOpen,
  Building2,
  ChevronDown,
  Menu,
  Heart,
  Search,
  X,
  MapPin,
  Maximize2,
  BedDouble,
  Check,
  Share2,
  ArrowUp,
  SlidersHorizontal,
  Bell,
  Plus,
} from "lucide-react";
import { Estate } from "./Estate";
import { money, api } from "./shared";
import { areaLabel, kinds } from "./catalog";
const showcase = import.meta.env.MODE === "showcase";
const savedKey = showcase ? "nh-preview-hearts" : "hearts";
const layoutKey = showcase ? "nh-preview-list" : "nh-list";
const Account = lazy(() => import("./Account"));
type Item = Record<string, any>;
const blank = {
  gov: "",
  city: "",
  region: "",
  kind: "",
  low: "",
  high: "",
  size: "",
  q: "",
  sort: "",
};
export default function App({
  section = "",
  initial,
  preview,
}: {
  section?: string;
  initial?: Item;
  preview?: Item;
}) {
  const [client] = useState(() => browserClient ?? new QueryClient());
  const route = useLocation();
  return (
    <QueryClientProvider client={client}>
      <Home
        key={
          !section ||
          [
            "search",
            "list",
            "favorites",
            "areas",
            "compare",
            "menu",
            "contact",
            "privacy",
            "install",
          ].includes(section)
            ? route.state.__TSR_key
            : "account"
        }
        section={section}
        initial={initial}
        preview={preview}
      />
    </QueryClientProvider>
  );
}
function Home({
  initial,
  preview,
  section,
}: {
  initial?: Item;
  preview?: Item;
  section: string;
}) {
  const router = useRouter();
  const searchStr = useLocation().searchStr;
  const q = new URLSearchParams(searchStr);
  const homepage = !section && !initial;
  const listings = homepage || section === "list" || section === "favorites";
  const panel = initial ? "detail" : listings ? "" : section;
  const sel = initial?.id || q.get("unit") || "";
  const fav = section === "favorites";
  const origin = useOfficeOrigin();
  useVisitRestore(
    listings ||
      !!initial ||
      [
        "search",
        "areas",
        "compare",
        "menu",
        "contact",
        "privacy",
        "install",
      ].includes(section),
  );

  const {
    data: s,
    refetch,
    isError,
  } = useQuery<any>({
    queryKey: ["state"],
    initialData: preview as any,
    initialDataUpdatedAt: 0,
    staleTime: 30000,
    refetchOnWindowFocus: "always",
    queryFn: () => api("state"),
    refetchInterval: 90000,
    retry: 1,
  });
  const [filter, F] = useVisitState("listingFilters", {
      ...blank,
      ...Object.fromEntries(
        Object.keys(blank).map((key) => [key, q.get(key) || ""]),
      ),
    }),
    [likes, like] = useState<string[]>([]),
    [compare, mark] = useVisitState<string[]>(
      "compare",
      (q.get("ids") || "").split(",").filter(Boolean),
    ),
    [notice, say] = useState(""),
    [busy, wait] = useState(false),
    [advanced, more] = useVisitState("advanced", !!(filter.low || filter.size)),
    [filtersOpen, toggleFilters] = useVisitState("filtersOpen", false);
  const timer = useRef<any>(null);
  const ListingTitle = homepage ? "h2" : "h1";
  const me = s?.me,
    items: Item[] = s?.units || [],
    saved: string[] = me?.saved || likes,
    unit = items.find((x) => x.id === sel) || (!s ? initial : null);
  const toast = (text: string) => {
    say(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 4000);
  };
  function open(name: string, id = "") {
    if (!name) {
      navigateTo(router.history, "/");
      return;
    }
    navigateTo(
      router.history,
      url(name, {
        id,
        unit: ["confirm", "profile", "register", "login", "otp"].includes(name)
          ? sel
          : "",
        ids: name === "compare" ? compare.join(",") : "",
      }),
    );
  }
  const lastNote = useRef("");
  useEffect(() => {
    if (!s?.notes?.length) return;
    const latest = s.notes[0].id;
    if (lastNote.current && latest !== lastNote.current) {
      toast("عندك إشعار جديد");
      if (
        !showcase &&
        document.hidden &&
        !s.pushKey &&
        "Notification" in window &&
        Notification.permission === "granted"
      )
        navigator.serviceWorker?.ready.then((r) =>
          r.showNotification("NOUR HOUSE", {
            body: "لديك تحديث في حسابك",
            icon: "/192.png",
            tag: "nour",
          }),
        );
    }
    lastNote.current = latest;
  }, [s?.notes]);
  useEffect(() => {
    if (!showcase && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {});
  }, []);
  useEffect(() => {
    let off = () => {},
      stop = false;
    if (me && !showcase)
      import("socket.io-client").then(({ io }) => {
        if (stop) return;
        const c = io({ transports: ["websocket"] });
        c.on("refresh", () => refetch());
        off = () => {
          c.disconnect();
        };
      });
    return () => {
      stop = true;
      off();
    };
  }, [me?.id]);
  useEffect(() => {
    try {
      like(
        JSON.parse(
          (showcase ? sessionStorage : localStorage).getItem(savedKey) || "[]",
        ),
      );
    } catch {}
    if (initial)
      api("action", { action: "view", id: initial.id }).catch(() => {});
  }, []);
  function go(region = "", only = false) {
    navigateTo(router.history, url(only ? "favorites" : "list", { region }));
  }
  async function act(
    action: string,
    payload: Item = {},
    success = "",
    next?: string,
  ) {
    const r = await api("action", { ...payload, action });
    await refetch();
    if (r.issue) {
      toast(r.issue);
      return false;
    }
    if (next !== undefined) open(next);
    if (success) toast(success);
    return true;
  }
  async function task(fn: () => Promise<any>) {
    if (busy) return;
    wait(true);
    try {
      await fn();
    } catch (e: any) {
      toast(e.message);
    } finally {
      wait(false);
    }
  }
  function save(id: string) {
    if (me) return task(() => act("save", { id }));
    const next = likes.includes(id)
      ? likes.filter((x) => x !== id)
      : likes.concat(id);
    like(next);
    (showcase ? sessionStorage : localStorage).setItem(
      savedKey,
      JSON.stringify(next),
    );
    toast(
      next.includes(id) ? "اتحفظ في مفضلة الجهاز" : "تمت الإزالة من المفضلة",
    );
  }
  const addListing = () =>
    open(
      !me ? "register" : ["owner", "admin"].includes(me.role) ? "edit" : "home",
    );
  function detail(id: string) {
    navigateTo(router.history, "/property/" + encodeURIComponent(id));
  }
  function select(k: keyof typeof blank, label: string, values: string[]) {
    return (
      <label>
        {label}
        <select
          value={filter[k]}
          onChange={(e) =>
            F({
              ...filter,
              [k]: e.target.value,
              ...(k === "gov"
                ? { city: "", region: "" }
                : k === "city"
                  ? { region: "" }
                  : {}),
            })
          }
        >
          <option value="">الكل</option>
          {Array.from(new Set(values)).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  const [compact, setCompact] = useVisitState<boolean | undefined>(
    "rows",
    undefined,
  );
  useEffect(() => {
    try {
      if (compact === undefined)
        setCompact(localStorage.getItem(layoutKey) === "rows");
    } catch {}
  }, []);
  function layout(rows: boolean) {
    setCompact(rows);
    try {
      localStorage.setItem(layoutKey, rows ? "rows" : "grid");
    } catch {}
  }
  const results = useMemo(
    () =>
      listings
        ? searchUnits(
            items,
            filter,
            s?.content?.order || [],
            fav ? saved : null,
          )
        : [],
    [items, filter, s?.content?.order, fav, saved, listings],
  );
  const picked = items.filter((x) => compare.includes(x.id));
  const heart = (id: string) => (
    <button
      aria-label={saved.includes(id) ? "إزالة من المفضلة" : "حفظ في المفضلة"}
      aria-pressed={saved.includes(id)}
      onClick={() => save(id)}
    >
      <Heart fill={saved.includes(id) ? "currentColor" : "none"} />
    </button>
  );
  const msg = notice ? (
    <div className="toast" role="status">
      {notice}
    </div>
  ) : null;
  const activeFilters = Object.entries(filter).filter(
    ([k, v]) => k !== "sort" && v,
  );
  const filterTitle: Record<string, string> = {
    high: "حتى",
    low: "من",
    size: "المساحة من",
  };
  const search = (
    <form
      className="filters"
      data-advanced={advanced}
      id="property-filters"
      data-open={filtersOpen}
      onSubmit={(e) => {
        e.preventDefault();
        navigateTo(router.history, url(fav ? "favorites" : "list", filter));
      }}
    >
      <label>
        البحث
        <input
          type="search"
          placeholder="المنطقة أو العقار أو الكود"
          value={filter.q}
          onChange={(e) => F({ ...filter, q: e.target.value })}
        />
      </label>
      <LocationFields value={filter} set={F} />
      {select("kind", "نوع العقار", s?.content.kinds || kinds)}
      <label>
        أقصى سعر
        <input
          type="number"
          min="0"
          placeholder="بالجنيه"
          value={filter.high}
          onChange={(e) => F({ ...filter, high: e.target.value })}
        />
      </label>
      <button
        className="extraFilters"
        aria-expanded={advanced}
        type="button"
        onClick={() => more(!advanced)}
      >
        <SlidersHorizontal /> {advanced ? "أقل" : "المزيد"}
      </button>
      <button className="primary">
        <Search />
        بحث {listings && s && <span>({results.length})</span>}
      </button>
      {advanced && (
        <>
          <label>
            أقل سعر
            <input
              type="number"
              min="0"
              value={filter.low}
              onChange={(e) => F({ ...filter, low: e.target.value })}
            />
          </label>
          <label>
            أقل مساحة بالمتر
            <input
              type="number"
              min="0"
              value={filter.size}
              onChange={(e) => F({ ...filter, size: e.target.value })}
            />
          </label>
        </>
      )}
    </form>
  );
  return (
    <>
      {homepage ? (
        <>
          <Estate
            hero={s?.content?.hero}
            items={categories(s?.content)}
            types={s?.content.kinds}
            places={govs}
            signed={!!me}
            open={open}
            find={go}
            add={addListing}
            search={(values) => navigateTo(router.history, url("list", values))}
          />
        </>
      ) : (
        <header className="innerHead">
          <a href="/" className="mastLogo" aria-label="نور هاوس، الرئيسية">
            <Brand />
          </a>
          <nav aria-label="تصفّح الموقع">
            {[
              ["list", "العقارات"],
              ["areas", "المناطق"],
              ["services", "خدماتنا"],
              ["favorites", "المفضلة"],
            ].map(([key, text]) => (
              <a
                key={key}
                href={url(key)}
                aria-current={section === key ? "page" : undefined}
              >
                {text}
              </a>
            ))}
          </nav>
          <div className="publicActions">
            {!listings && (
              <button className="publishLink" onClick={addListing}>
                <Plus />
                أضف عقارك
              </button>
            )}
            <a
              className="accessLink"
              href={me ? "/page/home" : "/page/login"}
              aria-label={me ? "حسابي" : "تسجيل الدخول"}
            >
              <UserRound /> <span>{me ? "حسابي" : "دخول"}</span>
            </a>
            <ThemeToggle />
            <button
              aria-label="القائمة"
              className="browseMenu"
              onClick={() => open("menu")}
            >
              <Menu />
            </button>
          </div>
        </header>
      )}
      {listings && (
        <main id="results" className={homepage ? "homeResults" : undefined}>
          {!homepage && origin && (
            <a className="visitBack" data-office-back href={origin}>
              رجوع <ArrowLeft />
            </a>
          )}
          {s?.content.announcement && (
            <p className="hint">{s.content.announcement}</p>
          )}
          <div className="bar">
            <div>
              <ListingTitle>
                {homepage
                  ? items.length
                    ? "عقارات مختارة"
                    : "عقارات للبيع"
                  : fav
                    ? "المفضلة"
                    : filter.kind || filter.region || filter.gov
                      ? [
                          filter.kind,
                          filter.region || filter.city || filter.gov,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "كل العقارات"}
              </ListingTitle>
            </div>
            {homepage ? (
              items.length > 0 && (
                <a className="moreLink" href="/page/list">
                  عرض الكل <ArrowLeft aria-hidden />
                </a>
              )
            ) : (
              <button
                className="outline addListing"
                onClick={() =>
                  open(
                    !me
                      ? "register"
                      : ["owner", "admin"].includes(me.role)
                        ? "edit"
                        : "home",
                  )
                }
              >
                <Plus />
                أضف عقارك
              </button>
            )}
          </div>
          {!homepage && (
            <>
              <button
                className="showFilters"
                aria-controls="property-filters"
                aria-expanded={filtersOpen}
                onClick={() => toggleFilters(!filtersOpen)}
              >
                <SlidersHorizontal /> البحث والفلاتر{" "}
                {activeFilters.length > 0 && " (" + activeFilters.length + ")"}
                <ChevronDown />
              </button>
              {search}
              {activeFilters.length > 0 && (
                <div className="filterTags">
                  {activeFilters.map(([k, v]) => (
                    <button
                      type="button"
                      key={k}
                      aria-label={
                        "إزالة فلتر " + (filterTitle[k] || "") + " " + v
                      }
                      onClick={() => {
                        const next = {
                          ...filter,
                          [k]: "",
                          ...(k === "gov"
                            ? { city: "", region: "" }
                            : k === "city"
                              ? { region: "" }
                              : {}),
                        };
                        navigateTo(
                          router.history,
                          url(fav ? "favorites" : "list", next),
                        );
                      }}
                    >
                      {filterTitle[k]
                        ? filterTitle[k] +
                          " " +
                          Number(v).toLocaleString("en-US") +
                          (k === "size" ? " م²" : " ج.م")
                        : v}{" "}
                      <X />
                    </button>
                  ))}
                  <button onClick={() => go("", fav)}>مسح الفلاتر</button>
                </div>
              )}
              <div className="bar sub">
                <span aria-live="polite">{results.length} عقار</span>
                <div className="layoutPick">
                  <button
                    aria-label="عرض شبكي"
                    aria-pressed={!compact}
                    onClick={() => layout(false)}
                  >
                    <LayoutGrid />
                  </button>
                  <button
                    aria-label="عرض قائمة"
                    aria-pressed={compact}
                    onClick={() => layout(true)}
                  >
                    <List />
                  </button>
                </div>
                <select
                  aria-label="ترتيب"
                  value={filter.sort}
                  onChange={(e) =>
                    navigateTo(
                      router.history,
                      url(fav ? "favorites" : "list", {
                        ...filter,
                        sort: e.target.value,
                      }),
                    )
                  }
                >
                  <option value="">المميزة أولًا</option>
                  <option value="asc">الأقل سعرًا</option>
                  <option value="desc">الأعلى سعرًا</option>
                </select>
              </div>
            </>
          )}
          <Collection
            homes={homepage ? results.slice(0, 6) : results}
            compact={!homepage && !!compact}
            heart={heart}
            compare={compare}
            mark={(id) =>
              compare.includes(id)
                ? mark(compare.filter((x) => x !== id))
                : compare.length < 3
                  ? mark([...compare, id])
                  : toast("يمكن مقارنة ٣ وحدات معًا")
            }
          />
          {homepage && results.length > 0 && (
            <div className="allHomes">
              <a href="/page/list">
                تصفّح كل العقارات <ArrowLeft aria-hidden />
              </a>
            </div>
          )}
          {!results.length && (
            <div className="empty" role="status">
              {isError ? (
                <button onClick={() => refetch()}>
                  تعذّر الاتصال، أعد المحاولة
                </button>
              ) : !s ? (
                "جارٍ تحميل العقارات…"
              ) : !fav && !items.length ? (
                <>
                  لسه مفيش عقارات منشورة. هتلاقي هنا الإعلانات بعد اعتمادها.
                  {(!me || ["owner", "admin"].includes(me.role)) &&
                    s.content?.intake?.listings !== false &&
                    homepage && (
                      <button className="publishFirst" onClick={addListing}>
                        <Plus aria-hidden />
                        أضف عقارًا
                      </button>
                    )}
                </>
              ) : fav && !activeFilters.length ? (
                "اضغط على القلب لحفظ العقارات هنا."
              ) : (
                "لا توجد نتائج مطابقة. جرّب تغيير الفلاتر."
              )}
              {(fav || !!items.length) && (
                <button onClick={() => go()}>كل العقارات</button>
              )}
            </div>
          )}
          {homepage && <CompanyDetails company={s?.company} />}
          {picked.length > 0 && (
            <div className="tray">
              <button aria-label="إلغاء المقارنة" onClick={() => mark([])}>
                <X />
              </button>
              <button
                disabled={picked.length < 2}
                onClick={() => open("compare")}
              >
                {picked.length === 1
                  ? "اختر عقارًا آخر للمقارنة"
                  : "مقارنة (" + picked.length + ")"}
              </button>
            </div>
          )}
        </main>
      )}
      {!panel && msg}
      {panel && (
        <main
          data-page={panel}
          className={
            "inside " +
            ([
              "menu",
              "login",
              "register",
              "contact",
              "privacy",
              "profile",
              "confirm",
              "security",
              "otp",
              "consent",
            ].includes(panel) || s?.google?.setup
              ? "narrow"
              : "")
          }
        >
          <div className="crumb">
            <a href="/">الرئيسية</a>
            <button
              onClick={() =>
                origin ? router.history.back() : navigateTo(router.history, "/")
              }
            >
              <ChevronRight aria-hidden />
              رجوع
            </button>
          </div>
          {msg}
          {panel === "areas" ? (
            <Directory />
          ) : panel !== "detail" && !s && !isError ? (
            <p>جارٍ التحميل…</p>
          ) : (
            <>
              {panel === "contact" ? (
                <CompanyDetails company={s?.company} full />
              ) : panel === "install" ? (
                <InstallPage />
              ) : panel === "menu" ? (
                <nav className="siteMenu">
                  <h1>{me?.name || "أهلًا بك"}</h1>
                  <InstallButton />
                  <button onClick={() => open("services")}>
                    خدماتنا <Landmark />
                  </button>
                  <button onClick={() => open("areas")}>
                    دليل المحافظات <Compass />
                  </button>
                  <button onClick={() => go()}>
                    كل العقارات <Building2 />
                  </button>
                  <button onClick={() => go("", true)}>
                    المفضلة <Heart />
                  </button>
                  <button
                    onClick={() =>
                      open(
                        !me
                          ? "register"
                          : ["owner", "admin"].includes(me.role)
                            ? "edit"
                            : "home",
                      )
                    }
                  >
                    أضف عقارك <Plus />
                  </button>
                  {me && (
                    <button onClick={() => open("notes")}>
                      الإشعارات <Bell />
                      {
                        s.notes.filter((n: Item) => !me.seen || n.at > me.seen)
                          .length
                      }
                    </button>
                  )}
                  {hasContact(s?.company) && (
                    <button onClick={() => open("contact")}>تواصل معنا</button>
                  )}
                  <button onClick={() => open("privacy")}>
                    إزاي بنشتغل؟ <BookOpen />
                  </button>
                  {isError && (
                    <button onClick={() => open("security")}>
                      تفعيل التحقق بخطوتين
                    </button>
                  )}
                  <button
                    className="primary"
                    onClick={() => open(me ? "home" : "login")}
                  >
                    {me ? "لوحة التحكم" : "تسجيل الدخول"}
                  </button>
                </nav>
              ) : panel === "search" ? (
                <>
                  <h2>ابحث عن عقار</h2>
                  {search}
                </>
              ) : panel === "compare" ? (
                <>
                  <h2>مقارنة العقارات</h2>
                  <div className="compare">
                    {picked.map((p) => (
                      <button key={p.id} onClick={() => detail(p.id)}>
                        <img src={cardImage(p.images[0])} alt={p.title} />
                        <b>{p.title}</b>
                        <span>{p.region}</span>
                        <strong>{money(p.price)}</strong>
                        <span>{p.size} م²</span>
                        <span>{p.rooms} غرف</span>
                        <span>
                          {p.status} <ArrowUpLeft />
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : panel === "detail" ? (
                unit ? (
                  <div className="details">
                    <Gallery
                      key={unit.id}
                      images={unit.images}
                      title={unit.title}
                    />
                    <div className="stack unitInfo">
                      <small>
                        <MapPin />
                        {[
                          ...new Set([
                            areaLabel(unit.region),
                            unit.city,
                            unit.gov,
                          ]),
                        ].join("، ")}
                        <bdi dir="ltr" className="refNo">
                          {unit.id}
                        </bdi>
                      </small>
                      <h1>{unit.title}</h1>
                      <b>{money(unit.price)}</b>
                      <div className="unitFacts">
                        <span>
                          <Building2 />
                          {unit.kind}
                        </span>
                        <span>
                          <Maximize2 />
                          {unit.size} م²
                        </span>
                        {unit.rooms > 0 && (
                          <span>
                            <BedDouble />
                            {unit.rooms} غرف
                          </span>
                        )}
                        <span>{unit.status}</span>
                      </div>
                      <p>{unit.description}</p>
                      <div className="verification">
                        <label>
                          اكتمال ملف البائع {unit.sellerCompletion}٪
                          <progress max="100" value={unit.sellerCompletion} />
                        </label>
                        {unit.identity && (
                          <span>
                            <Check /> هوية المالك معتمدة
                          </span>
                        )}
                        {unit.verified && (
                          <span>
                            <Check /> إعلان معتمد · مستندات الوحدة مُراجعة
                          </span>
                        )}
                        <small>المراجعة لا تضمن الملكية قانونيًا.</small>
                      </div>
                      <div className="tools unitActions">
                        {heart(unit.id)}
                        <button
                          onClick={() =>
                            task(async () => {
                              const link =
                                location.origin +
                                (showcase ? "/showcase/#" : "") +
                                "/property/" +
                                unit.id;
                              if (
                                navigator.share &&
                                matchMedia("(max-width: 800px)").matches
                              ) {
                                try {
                                  await navigator.share({
                                    title: unit.title,
                                    url: link,
                                  });
                                  return;
                                } catch (error) {
                                  if (
                                    error instanceof Error &&
                                    error.name === "AbortError"
                                  )
                                    return;
                                }
                              }
                              await navigator.clipboard.writeText(link);
                              toast("تم نسخ الرابط");
                            })
                          }
                        >
                          <Share2 />{" "}
                          <span className="copyLabel">نسخ الرابط</span>
                          <span className="shareLabel">مشاركة</span>
                        </button>
                        <button
                          disabled={
                            busy || s?.content?.intake?.requests === false
                          }
                          className="primary"
                          aria-busy={busy}
                          onClick={() =>
                            task(async () => {
                              const current = await refetch({
                                cancelRefetch: false,
                              });
                              if (current.isError || !current.data)
                                return toast(
                                  "تعذّر التحقق من الحساب. أعد المحاولة",
                                );
                              if (
                                current.data.content?.intake?.requests === false
                              )
                                return toast("طلبات التواصل متوقفة مؤقتًا");
                              const account = current.data.me;
                              if (!account) return open("login");
                              if (account.role !== "buyer")
                                return toast("الطلب متاح من حساب مشتري");
                              open(
                                account.review === "approved"
                                  ? "confirm"
                                  : "profile",
                              );
                            })
                          }
                        >
                          {s?.content?.intake?.requests === false
                            ? "طلبات التواصل متوقفة مؤقتًا"
                            : "طلب تواصل أو معاينة"}
                        </button>
                      </div>
                      {me?.role === "buyer" && (
                        <a
                          className="outline legalLink"
                          href={url("services", {
                            kind: "legal",
                            unit: unit.id,
                          })}
                        >
                          طلب محامي نور هاوس
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <p>الإعلان مغلق</p>
                )
              ) : panel === "confirm" &&
                s?.content?.intake?.requests === false ? (
                <p>استقبال طلبات التواصل متوقف مؤقتًا</p>
              ) : panel === "confirm" && (!s?.fee || !unit || !me) ? (
                <a href="/page/list">الطلب غير متاح. ارجع إلى العقارات</a>
              ) : panel === "confirm" ? (
                <>
                  <h2>طلب تواصل مع المالك</h2>
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      task(() =>
                        act(
                          "request",
                          { id: sel, accept: true, version: s.fee.version },
                          "تم إرسال الطلب",
                          "deals",
                        ),
                      );
                    }}
                  >
                    <p>
                      {unit?.title} · ستراجع الإدارة طلبك قبل فتح محادثة مع
                      المالك وموظف نور هاوس.
                    </p>
                    <label className="terms">
                      <input type="checkbox" name="commission" required />{" "}
                      {s.fee.text}
                    </label>
                    <button disabled={busy} className="primary">
                      إرسال الطلب
                    </button>
                  </form>
                </>
              ) : (
                panel && (
                  <Suspense fallback={<p>لحظات…</p>}>
                    <Account
                      key={panel + "?" + searchStr + ":" + me?.id}
                      {...{
                        params: q,
                        record: q.get("id") || "",
                        panel,
                        s,
                        open,
                        toast,
                        task,
                        act,
                        busy,
                        refetch,
                        sel,
                        detail,
                      }}
                    />
                  </Suspense>
                )
              )}
            </>
          )}
        </main>
      )}{" "}
      {!s?.google?.setup && !["login", "register", "otp"].includes(panel) && (
        <PublicTabs section={panel || section} signed={!!me} />
      )}
      {homepage ? (
        <HomeFooter
          contact={hasContact(s?.company)}
          signed={!!me}
          about={s?.content?.about}
          add={addListing}
        />
      ) : (
        <footer className="bar">
          <a href="/">
            <Brand />
          </a>
          <InstallButton />
          {hasContact(s?.company) && (
            <button onClick={() => open("contact")}>تواصل معنا</button>
          )}
          <button onClick={() => open("privacy")}>الشروط والخصوصية</button>
          <button onClick={() => window.scrollTo(0, 0)}>
            للأعلى <ArrowUp />
          </button>
        </footer>
      )}
    </>
  );
}
