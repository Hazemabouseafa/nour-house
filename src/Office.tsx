import { PhoneTabs, type Tab } from "./Phone";
import { cardImage } from "./catalog";
import {
  useOfficeOrigin,
  useVisitState,
  useVisitRestore,
  navigateTo,
} from "./officeHistory";
import { LinkedRow, ProfileName } from "./ProfileLinks";
import { can, rights } from "./permissions";
import { useRouter } from "@tanstack/react-router";
import { Pipeline, WorkspaceTabs } from "./Pipeline";
import { InstallButton } from "./Install";
import { searchKey } from "./propertySearch";
import { ServiceReport } from "./ServiceFinance";
import { totals } from "./finance";
import { Brand, ThemeToggle } from "./Brand";
import { Fragment, useState, useRef, useEffect } from "react";
import {
  Download,
  BriefcaseBusiness,
  ClipboardList,
  TrendingUp,
  ChevronsUpDown,
  ChevronRight,
  LayoutDashboard,
  Users,
  Building2,
  MessagesSquare,
  Wallet,
  ShieldAlert,
  Settings2,
  History,
  Bell,
  ArrowUpLeft,
  ArrowLeft,
  LogOut,
  Search,
  Heart,
  ShieldCheck,
  Plus,
  Menu,
  Ellipsis,
  X,
  CalendarDays,
  ChevronLeft,
  House,
  UserRoundCheck,
} from "lucide-react";
import { api, names, money } from "./shared";
import "./office.css";
import "./admin.css";
import "./pipeline.css";
import "./workspace.css";
type R = Record<string, any>;
const url = (k: string, q: R = {}) =>
  "/page/" + k + (Object.keys(q).length ? "?" + new URLSearchParams(q) : "");
const pending = (p: R) => !!p.draft || p.review === "pending";
const match = (p: R, q: string) =>
  searchKey(
    [
      p.title,
      p.draft?.title,
      p.name,
      p.region,
      p.gov,
      p.kind,
      p.email,
      p.phone,
      p.no,
      p.id,
    ].join(" "),
  ).includes(searchKey(q));
const tag = (p: R) =>
  p.suspended
    ? "موقوف"
    : p.draft
      ? "تعديل معلّق"
      : !p.review || p.review === "approved"
        ? p.status || "معتمد"
        : names[p.review];
function Status({ p }: { p: R }) {
  return (
    <span
      className={
        "state " + (p.suspended ? "paused" : pending(p) ? "pending" : p.review)
      }
    >
      {tag(p)}
    </span>
  );
}
function pic(p: R) {
  return (
    <img src={cardImage((p.draft || p).images?.[0])} alt="" loading="lazy" />
  );
}
function Avatar({ name }: { name: string }) {
  return (
    <span className="initial">
      {name
        ?.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((t) => t[0])
        .join(" ")}
    </span>
  );
}
const count = (n: number) => n.toLocaleString("en-US");
export function Ledger({ s, mode, review, params }: any) {
  const origin = useOfficeOrigin();
  const people = mode === "people",
    rows: R[] = s[mode],
    id = params.get("id");
  const [q, set] = useVisitState("ledgerSearch", params.get("q") || ""),
    [status, filter] = useVisitState(
      "ledgerStatus",
      params.get("status") || "",
    );
  const [kind, setKind] = useVisitState("ledgerKind", params.get("kind") || "");
  const backParams = {
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
    ...(kind ? { kind } : {}),
  };
  const item =
    rows.find((p) => p.id === id) ??
    (!people &&
      s.me.role === "admin" &&
      s.archivedListings?.find((p: R) => p.id === id));
  if (id)
    return (
      <>
        {origin ? (
          <a className="backlink originBack" data-office-back href={origin}>
            رجوع <ArrowLeft />
          </a>
        ) : (
          <a className="backlink" href={url(mode, backParams)}>
            العودة إلى القائمة <ArrowLeft />
          </a>
        )}
        {item ? review(item, people) : <p>السجل غير متاح</p>}
      </>
    );
  const list = rows
    .filter(
      (p) =>
        match(p, q) &&
        (!kind || p.kind === kind) &&
        (!status ||
          (status === "pending"
            ? pending(p)
            : !pending(p) && p.review === status)),
    )
    .sort((a, b) => Number(pending(b)) - Number(pending(a)));
  return (
    <div className="paper">
      <div className="sectionTabs ledgerTabs">
        {[
          ["", "الكل"],
          ["pending", "تحت المراجعة"],
          ["approved", "معتمد"],
          ["more", "استكمال"],
          ["rejected", "مرفوض"],
        ].map(([v, t]) => (
          <button
            key={v}
            type="button"
            aria-pressed={status === v}
            onClick={() => filter(v)}
          >
            {t}{" "}
            <small>
              {
                rows.filter(
                  (p) =>
                    !v ||
                    (v === "pending"
                      ? pending(p)
                      : !pending(p) && p.review === v),
                ).length
              }
            </small>
          </button>
        ))}
      </div>
      <div className="findrow">
        <input
          type="search"
          aria-label="بحث في القائمة"
          placeholder={
            people
              ? "الاسم أو الهاتف أو البريد"
              : "اسم العقار أو المنطقة أو الرقم"
          }
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        {!people && (
          <select
            aria-label="نوع العقار"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="">كل الأنواع</option>
            {Array.from(new Set(rows.map((x) => x.kind))).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
        <select
          aria-label="حالة المراجعة"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">كل الحالات</option>
          {Object.entries(names)
            .slice(4)
            .map(([v, n]) => (
              <option value={v} key={v}>
                {n}
              </option>
            ))}
        </select>
      </div>
      <div className="ledger head">
        <span>{people ? "الحساب" : "العقار"}</span>
        <span>{people ? "الدور" : "السعر"}</span>
        <span>الحالة</span>
        <span>{list.length} نتيجة</span>
      </div>
      {list.map((p) => (
        <LinkedRow
          label={people ? p.name : (p.draft || p).title}
          key={p.id}
          href={url(mode, { ...backParams, id: p.id })}
          className="ledger"
        >
          <div className="entity">
            {people ? <Avatar name={p.name} /> : pic(p)}
            <div>
              <b>{people ? p.name : (p.draft || p).title}</b>
              <small>
                {people ? <bdi>{p.email}</bdi> : p.region + "، " + p.gov}
              </small>
              {!people && s.me.role === "admin" && (
                <small className="sellerLine">
                  البائع ·{" "}
                  <ProfileName
                    id={p.owner}
                    name={s.people.find((v: R) => v.id === p.owner)?.name}
                  />
                </small>
              )}
              {people && s.me.role === "admin" && (
                <small className="ledgerPhone">
                  <bdi dir="ltr">{p.phone || "الهاتف غير مسجّل"}</bdi>
                </small>
              )}
            </div>
          </div>
          <span className="ledgerValue">
            {people ? names[p.role] : money((p.draft || p).price)}
          </span>
          <Status p={p} />
          <ChevronLeft />
        </LinkedRow>
      ))}
      {!list.length && (
        <div className="noRows">
          لا توجد سجلات مطابقة{" "}
          {(q || kind || status) && (
            <button
              onClick={() => {
                set("");
                setKind("");
                filter("");
              }}
            >
              مسح الفلاتر
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export function Office({
  s,
  panel,
  children,
  params,
  task,
  open,
  act,
  busy,
}: any) {
  useVisitRestore();
  const origin = useOfficeOrigin();
  const [headerSearch, setHeaderSearch] = useVisitState(
    "headerSearch",
    params.get("q") || "",
  );
  const u = s.me,
    root = u.role === "admin",
    staff = root || u.role === "staff",
    owner = u.role === "owner",
    buyer = u.role === "buyer";
  const router = useRouter();
  function routeSearch(event: React.FormEvent<HTMLDivElement>) {
    const form = event.target as HTMLFormElement;
    if (
      event.defaultPrevented ||
      form.getAttribute("action") !== "/page/home" ||
      form.method !== "get"
    )
      return;
    event.preventDefault();
    const search = new URLSearchParams();
    new FormData(form).forEach((v, k) => {
      if (typeof v === "string" && v) search.set(k, v);
    });
    navigateTo(router.history, "/page/home?" + search);
  }
  const listings: R[] = staff ? s.queue : owner ? s.mine : s.units,
    active: R[] = s.deals.filter((d: R) => !d.closed);
  const fresh = s.notes.filter((n: R) => !u.seen || n.at > u.seen).length;
  const check = listings.filter(pending).length,
    identity = s.people.filter(pending).length;
  const saved = listings.filter((p) => u.saved?.includes(p.id));
  const [expanded, toggle] = useState(false);
  const links: any[] = [
    ["home", root ? "مكتب المبيعات" : "المتابعة", LayoutDashboard],
    (can(u, "queue") || can(u, "featured")) && [
      "queue",
      "الإعلانات",
      Building2,
      check,
    ],
    can(u, "identity") && ["people", "الحسابات والهوية", Users, identity],
    owner && ["mine", "عقاراتي", Building2],
    buyer && ["favorites", "المفضلة", Heart, saved.length],
    !staff && ["profile", "الملف والهوية", UserRoundCheck],
    ["deals", "الطلبات والمحادثات", MessagesSquare, active.length],
    (root || owner || buyer) && [
      "services",
      "خدمات نور هاوس",
      BriefcaseBusiness,
      s.services?.filter((x: R) =>
        root
          ? ["pending", "accepted"].includes(x.status)
          : x.status === "quoted",
      ).length,
    ],
    ["finance", root ? "التقارير المالية" : "المبيعات والعمولات", Wallet],
    can(u, "flags") && ["flags", "البلاغات", ShieldAlert, s.flags.length],
    ["notes", "الإشعارات", Bell, fresh],
    root && ["company", "بيانات الشركة", Building2],
    root && ["permissions", "صلاحيات المستخدمين", ShieldCheck],
    can(u, "content") && ["content", "تخصيص الموقع", Settings2],
    can(u, "audit") && ["audit", "سجل الإجراءات", History],
    (!s.demo ||
      !["buyer", "owner", "admin", "staff"].some(
        (k) => u.email === k + "@nour.example",
      )) && ["security", "التحقق بخطوتين", ShieldCheck],
  ].filter(Boolean);
  const activeKey =
    (
      {
        edit: root ? "queue" : "mine",
        chat: "deals",
        sale: "deals",
        close: "deals",
        pay: "finance",
        promote: "people",
        report: "flags",
      } as R
    )[panel] || panel;
  const groups: R = {
    home: "إدارة العمليات",
    flags: "المتابعة",
    company: "إعدادات الموقع",
  };
  const [searching, setSearching] = useState(false);
  const globalSearch = useRef<HTMLInputElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const secondary = owner
    ? "mine"
    : buyer
      ? "favorites"
      : links.some(([k]) => k === "queue")
        ? "queue"
        : links.some(([k]) => k === "people")
          ? "people"
          : "site";
  const quick: Record<string, string> = {
    home: "الرئيسية",
    queue: "الإعلانات",
    mine: "عقاراتي",
    favorites: "المفضلة",
    people: "الحسابات",
    deals: "الطلبات",
    finance: "المالية",
    services: "الخدمات",
  };
  const tabs: Tab[] = [
    "home",
    secondary,
    "deals",
    staff ? "finance" : "services",
  ].map((key): Tab =>
    key === "site"
      ? [key, "الموقع", House, "/"]
      : [key, quick[key], links.find(([k]) => k === key)[2]],
  );
  const selected = tabs.some(([k]) => k === activeKey) ? activeKey : "sections";
  tabs.push(["sections", "المزيد", Ellipsis]);
  useEffect(() => {
    if (searching) globalSearch.current?.focus();
  }, [searching]);
  function closeSearch() {
    setSearching(false);
    requestAnimationFrame(() => searchTrigger.current?.focus());
  }
  useEffect(() => {
    if (!root) return;
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (matchMedia("(max-width: 800px)").matches) setSearching(true);
        globalSearch.current?.focus();
        globalSearch.current?.select();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [root]);
  const title =
    links.find((l) => l[0] === panel)?.[1] ||
    (
      {
        sections: "كل الأقسام",
        chat: "المحادثة",
        consent: "شروط المحادثة",
        edit: "بيانات العقار",
        pay: "التحصيل",
        sale: "إتمام البيع",
      } as R
    )[panel] ||
    "إدارة الطلب";
  const link = (p: R) =>
    staff
      ? url("queue", { id: p.id })
      : buyer
        ? "/property/" + p.id
        : url("mine", { id: p.id });
  const q = params.get("q")?.trim();
  const navigation = (
    <>
      {links.map(([k, n, I, badge]) => (
        <Fragment key={k}>
          {root && groups[k] && (
            <small className="groupLabel">{groups[k]}</small>
          )}
          <a
            key={k}
            href={url(k)}
            aria-current={activeKey === k ? "page" : undefined}
          >
            <I />
            {n}
            {badge > 0 && <strong>{badge}</strong>}
          </a>
        </Fragment>
      ))}
      <InstallButton />
      <a href="/">
        <House />
        الموقع الرئيسي
        <ArrowUpLeft />
      </a>
      <button
        onClick={() =>
          task(async () => {
            await api("auth/sign-out", {});
            location.assign(s.showcase ? "/showcase/" : "/");
          })
        }
      >
        <LogOut />
        تسجيل خروج
      </button>
    </>
  );
  return (
    <div
      className="office"
      data-admin={root}
      data-role={u.role}
      data-panel={panel}

      data-searching={searching}
      onSubmit={routeSearch}
    >
      <aside className={expanded ? "unfold" : ""}>
        <div className="brandrow">
          {(origin || panel !== "home" || q) && (
            <a
              className="phoneBack"
              aria-label="رجوع"
              href={origin || url("home")}
              data-office-back
            >
              <ChevronRight aria-hidden />
            </a>
          )}
          <a className="officebrand" href="/" dir="ltr">
            <Brand />
          </a>
          <button
            aria-controls="dashboard-links"
            aria-expanded={expanded}
            aria-label="قائمة لوحة التحكم"
            onClick={() => toggle(!expanded)}
          >
            <Menu />
          </button>
        </div>
        <div
          role="navigation"
          id="dashboard-links"
          aria-label="أقسام لوحة التحكم"
          className="sidelinks"
        >
          {navigation}
        </div>
      </aside>
      <PhoneTabs items={tabs} current={selected} label="تنقل لوحة التحكم" />
      <div className="workspace">
        <div className="officebar">
          <button
            type="button"
            ref={searchTrigger}
            aria-expanded={searching}
            aria-controls="workspace-search"
            aria-label="بحث"
            className="phoneSearch"
            onClick={() => setSearching(true)}
          >
            <Search />
          </button>
          <form
            id="workspace-search"
            action="/page/home"
            onKeyDown={(e) => {
              if (searching && e.key === "Escape") closeSearch();
            }}
          >
            <Search />
            <input
              ref={globalSearch}
              aria-label="البحث في لوحة التحكم"
              type="search"
              enterKeyHint="search"
              name="q"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder={staff ? "عقار، حساب أو طلب" : "عقار أو طلب"}
            />
            <button className="phoneExecute" aria-label="تنفيذ البحث">
              <Search />
            </button>
            {root && <kbd dir="ltr">Ctrl K</kbd>}
          </form>
          {searching && (
            <button
              type="button"
              className="phoneDismiss"
              aria-label="إغلاق البحث"
              onClick={closeSearch}
            >
              <X />
            </button>
          )}
          {root && (
            <a className="siteLink" href="/" target="_blank" rel="noreferrer">
              <ArrowUpLeft />
              معاينة الموقع
            </a>
          )}
          <ThemeToggle />
          <a
            href="/page/notes"
            className="alarm"
            aria-label={"الإشعارات غير المقروءة " + fresh}
          >
            <Bell />
            {fresh > 0 && <b>{fresh}</b>}
          </a>
          <div className="who">
            <Avatar name={u.name} />
            <div>
              <b>{root ? <ProfileName id={u.id} name={u.name} /> : u.name}</b>
              <small>
                {names[u.role]}
                {s.demo ? " · نسخة تجريبية" : ""}
              </small>
            </div>
          </div>
        </div>
        <div className="desk">
          {origin &&
            !(params.get("id") && ["people", "queue"].includes(panel)) &&
            !params.get("profile") &&
            !(panel === "permissions" && params.get("id")) && (
              <a className="visitBack" data-office-back href={origin}>
                رجوع <ArrowLeft />
              </a>
            )}
          {root && panel !== "home" && (
            <nav className="pathNav" aria-label="مسار الصفحة">
              <a href="/page/home">لوحة الإدارة</a>
              <ChevronLeft />
              {(params.get("id") || activeKey !== panel) && (
                <>
                  <a href={url(activeKey)}>
                    {links.find((l) => l[0] === activeKey)?.[1]}
                  </a>
                  <ChevronLeft />
                </>
              )}
              <span>
                {params.get("id") && activeKey === panel ? "التفاصيل" : title}
              </span>
            </nav>
          )}
          {root &&
            panel === "home" &&
            (s.content.intake?.listings === false ||
              s.content.intake?.requests === false) && (
              <a className="pausedNotice" href="/page/content?tab=3">
                متوقف حاليًا ·{" "}
                {[
                  s.content.intake.listings === false
                    ? "الإعلانات الجديدة"
                    : "",
                  s.content.intake.requests === false ? "طلبات التواصل" : "",
                ]
                  .filter(Boolean)
                  .join(" و ")}{" "}
                <Settings2 />
              </a>
            )}
          <div className="deskTitle">
            <h1>
              {panel === "home"
                ? q
                  ? "نتائج البحث"
                  : staff
                    ? root
                      ? "مكتب المبيعات"
                      : "متابعة العمليات"
                    : owner
                      ? "متابعة عقاراتي"
                      : "البحث عن عقار"
                : title}
            </h1>
            {(owner && panel !== "edit") ||
            (root && ["home", "queue"].includes(panel)) ? (
              <button className="primary" onClick={() => open("edit")}>
                <Plus />
                إضافة عقار
              </button>
            ) : buyer ? (
              <a className="primary" href="/page/list">
                تصفّح العقارات <ArrowUpLeft />
              </a>
            ) : root && panel !== "home" ? null : panel !== "home" ? (
              <a href="/page/home">
                المتابعة <ArrowLeft />
              </a>
            ) : (
              <span>
                <CalendarDays />
                {new Date().toLocaleDateString("ar-EG-u-nu-latn", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  weekday: "long",
                  timeZone: "Africa/Cairo",
                })}
              </span>
            )}
          </div>
          {root && panel === "home" && !q && (
            <>
              <WorkspaceTabs params={params} />
              <nav className="quickAdmin" aria-label="إجراءات سريعة">
                <a href="/page/queue?status=pending">
                  <ClipboardList />
                  مراجعة الإعلانات<b>{check}</b>
                </a>
                <a href="/page/people?status=pending">
                  <UserRoundCheck />
                  مراجعة الهوية<b>{identity}</b>
                </a>
                <a href="/page/deals?agent=none">
                  <Users />
                  توزيع الطلبات<b>{active.filter((d) => !d.agent).length}</b>
                </a>
                <a href="/page/content">
                  <Settings2 />
                  تخصيص الموقع
                </a>
              </nav>
            </>
          )}
          {s.demo && panel !== "home" && panel !== "sections" && (
            <div className="safe">
              للتجربة فقط. استخدم بيانات ومستندات وهمية.
            </div>
          )}
          {panel !== "home" ? (
            <div className="stack account" data-section={panel}>
              {panel === "sections" ? (
                <nav className="allSections" aria-label="جميع أقسام الحساب">
                  <div className="sectionOwner">
                    <Avatar name={u.name} />
                    <div>
                      <b>{u.name}</b>
                      <small>{names[u.role]}</small>
                    </div>
                  </div>
                  {navigation}
                </nav>
              ) : (
                children
              )}
            </div>
          ) : q ? (
            <div className="paper results">
              <a href="/page/home">
                مسح البحث <ArrowLeft />
              </a>
              {[...listings, ...s.people, ...s.deals]
                .filter((p) => match(p, q))
                .map((p) => (
                  <a
                    key={p.id}
                    href={
                      p.role
                        ? url("people", { id: p.id })
                        : p.no
                          ? url("deals", { id: p.id })
                          : link(p)
                    }
                  >
                    {p.name || p.title} ·{" "}
                    {p.role ? names[p.role] : p.no ? "طلب " + p.no : p.region}
                    <ChevronLeft />
                  </a>
                ))}
              {![...listings, ...s.people, ...s.deals].some((p) =>
                match(p, q),
              ) && (
                <p className="nothing">
                  لا توجد نتائج مطابقة. جرّب اسمًا أقصر أو كود العقار.
                </p>
              )}
            </div>
          ) : root &&
            !params.has("view") &&
            params.get("mode") !== "reports" ? (
            <div className="ops">
              <Pipeline {...{ s, task, act, busy }} />
            </div>
          ) : (
            <Operations
              {...{
                s,
                staff,
                owner,
                buyer,
                root,
                listings,
                active,
                link,
                saved,
                params,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
function Breakdown({
  rows,
  field,
  title,
  view,
}: {
  rows: R[];
  field: "kind" | "status";
  title: string;
  view: string;
}) {
  const groups = new Map<string, number>();
  for (const row of rows)
    groups.set(row[field], (groups.get(row[field]) || 0) + 1);
  const entries = Array.from(groups).sort((a, b) => b[1] - a[1]);
  const colors = [
    "var(--amber)",
    "var(--aqua)",
    "var(--blue)",
    "var(--rose)",
    "var(--violet)",
    "light-dark(#497e20,#b4d78c)",
    "light-dark(#92407f,#ef93cf)",
  ];
  let start = 0;
  const segments = entries.map(([label, count], index) => {
    const offset = start;
    const amount = (count / rows.length) * 100;
    start += amount;
    return {
      label,
      count,
      amount,
      offset,
      color: colors[index % colors.length],
    };
  });
  return (
    <section className="report">
      <h2>{title}</h2>
      {rows.length ? (
        <div className="distribution">
          <div className="dial" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              {segments.map(({ label, color, offset, amount }) => (
                <circle
                  key={label}
                  cx="60"
                  cy="60"
                  r="50"
                  fill="none"
                  stroke={color}
                  strokeWidth="13"
                  pathLength="100"
                  strokeDasharray={
                    segments.length === 1
                      ? "100 0"
                      : Math.max(0.1, amount - 1.1) + " 100"
                  }
                  strokeDashoffset={-offset}
                />
              ))}
            </svg>
            <strong>{rows.length}</strong>
          </div>
          <div className="legend">
            {segments.map(({ label, count, color }) => (
              <a key={label} href={url("home", { view, [field]: label })}>
                <i style={{ backgroundColor: color }} />
                {label}
                <b>{count}</b>
                <ChevronLeft />
              </a>
            ))}
          </div>
        </div>
      ) : (
        <p>لا توجد عناصر حاليًا.</p>
      )}
    </section>
  );
}
function Priorities({ items, title }: { items: R[]; title: string }) {
  return (
    <section className="report">
      <h2>{title}</h2>
      {items.slice(0, 3).map((x) => (
        <a className="priority" key={x.href} href={x.href}>
          {x.p?.images?.[0] ? (
            <img src={cardImage(x.p.images[0])} alt="" />
          ) : (
            <span>
              <ClipboardList />
            </span>
          )}
          <div>
            <b>{x.title}</b>
            <small>{x.sub || x.status}</small>
          </div>
          <em>{x.action || x.status}</em>
          <ChevronLeft />
        </a>
      ))}
      {!items.length && <p>لا توجد مهام معلّقة.</p>}
    </section>
  );
}
function Operations({
  s,
  staff,
  owner,
  buyer,
  root,
  listings,
  active,
  link,
  saved,
  params,
}: any) {
  const router = useRouter();
  const sales: R[] = s.deals.filter((x: R) => x.sale);
  const { sale: salesValue, balance: outstanding } = totals(sales);
  const agent = (id: string) => s.agents.find((a: R) => a.id === id)?.name;
  const byPerson = (id: string) => s.people.find((a: R) => a.id === id)?.name;
  const assigned = (id: string) => active.filter((d: R) => d.agent === id);
  const byUnit = new Map<string, number>();
  for (const d of active) byUnit.set(d.unit, 1 + (byUnit.get(d.unit) || 0));
  const property = (p: R) => {
    const item = p.draft || p;
    return {
      p,
      title: item.title,
      sub: [item.region, item.gov].filter(Boolean).join("، "),
      code: p.id.startsWith("NH-") ? p.id : p.id.slice(0, 8).toUpperCase(),
      kind: item.kind,
      gov: item.gov,
      price: item.price,
      status: tag(p),
      views: p.views,
      requests: byUnit.get(p.id) || 0,
      href: link(p),
    };
  };
  const stock = listings.map(property);
  const cases = active.map((d: R) => ({
    title: d.title,
    sub: "طلب رقم " + d.no,
    code: d.no,
    p: listings.find((p: R) => p.id === d.unit),
    status: d.phase,
    personId: d.agent,
    person: staff ? agent(d.agent) || "غير مسند" : null,
    at: d.at,
    action: !d.agent
      ? root
        ? "تعيين موظف"
        : "بانتظار التعيين"
      : !d.ownerConsent
        ? owner
          ? "مراجعة الشروط"
          : "انتظار البائع"
        : d.ready
          ? "فتح المحادثة"
          : "متابعة الطلب",
    href: url(
      d.ready ? "chat" : owner && !d.ownerConsent ? "consent" : "deals",
      { id: d.id },
    ),
  }));
  const todo: R[] = [
    ...s.people.filter(pending).map((p: R) => ({
      title: p.name,
      sub: names[p.role],
      kind: "هوية",
      person: p.name,
      personId: p.id,
      status: "بانتظار التحقق",
      action: "مراجعة الهوية",
      href: url("people", { id: p.id }),
    })),
    ...stock
      .filter((x: R) => pending(x.p))
      .map((x: R) => ({
        ...x,
        kind: "إعلان",
        person: byPerson(x.p.owner),
        personId: x.p.owner,
        action: staff ? "مراجعة الإعلان" : "متابعة الإعلان",
      })),
    ...s.flags.map((x: R) => ({
      title: "بلاغ على طلب " + x.deal,
      kind: "بلاغ",
      person: byPerson(x.by),
      personId: x.by,
      status: "بلاغ مفتوح",
      action: "مراجعة البلاغ",
      href: url("flags", { id: x.id }),
    })),
    ...cases
      .filter((_: R, i: number) =>
        root ? !active[i].agent : owner && !active[i].ownerConsent,
      )
      .map((x: R) => ({ ...x, kind: "طلب تواصل" })),
  ];
  const accounts = sales.map((d) => ({
    title: d.title,
    sub: "طلب رقم " + d.no,
    ...totals([d]),
    href: url("finance", { id: d.id }),
  }));
  const team = root
    ? [
        {
          title: "بلا مسؤول",
          requests: active.filter((d: R) => !d.agent).length,
          href: url("deals", { agent: "none" }),
          action: "تعيين مسؤول",
        },
        ...s.agents.map((a: R) => ({
          title: a.name,
          teamId: a.id,
          sub: names[s.people.find((p: R) => p.id === a.id)?.role],
          requests: assigned(a.id).length,
          visits: assigned(a.id).filter(
            (d: R) => d.date && Date.parse(d.date) > Date.now(),
          ).length,
          closed: sales.filter((d) => d.agent === a.id).length,
          href: url("deals", { agent: a.id }),
          action: "عرض الطلبات",
        })),
      ]
    : [];
  const sets: R = {
    stock,
    review: todo,
    requests: cases,
    accounts,
    team,
    saved: saved.map(property),
  };
  const tabs = [
    ["stock", buyer ? "المعروض" : "العقارات"],
    buyer ? ["saved", "المفضلة"] : ["review", "بانتظار المراجعة"],
    ["requests", "الطلبات المفتوحة"],
    ...(root ? [["team", "الفريق"]] : []),
    ["accounts", "الصفقات"],
  ];
  const tab =
    tabs.find(([key]) => key === params.get("view"))?.[0] ||
    (!buyer && todo.length ? "review" : "stock");
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = tabsRef.current;
    const selected = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && selected && bar.scrollWidth > bar.clientWidth) {
      const outer = bar.getBoundingClientRect(),
        inner = selected.getBoundingClientRect();
      bar.scrollLeft +=
        inner.left - outer.left - (bar.clientWidth - inner.width) / 2;
    }
  }, [tab]);
  const data: R[] = sets[tab];
  const inventory = ["stock", "saved"].includes(tab);
  const cols = inventory
    ? ["title", "price", "status", "views", ...(buyer ? [] : ["requests"])]
    : tab === "review"
      ? ["title", "kind", ...(staff ? ["person"] : []), "status", "action"]
      : tab === "team"
        ? ["title", "requests", "visits", "closed", "action"]
        : tab === "accounts"
          ? ["title", "sale", "fee", "paid", "balance"]
          : ["title", ...(staff ? ["person"] : []), "at", "status", "action"];
  const titles: R = {
    code: "كود العقار",
    sub: "الموقع",
    title: tab === "team" ? "الموظف" : tab === "review" ? "المطلوب" : "العقار",
    kind: "النوع",
    status: "الحالة",
    price: "السعر بالجنيه",
    views: "المشاهدات",
    requests: "الطلبات",
    person: tab === "review" ? "الحساب" : "المسؤول",
    at: "تاريخ الطلب",
    action: "الخطوة التالية",
    sale: "سعر البيع",
    fee: "العمولة",
    paid: "المحصّل",
    balance: "المتبقي",
    visits: "معاينات قادمة",
    closed: "مبيعات مكتملة",
  };
  const filterKeys = inventory
    ? ["gov", "kind", "status"]
    : tab === "review"
      ? ["kind"]
      : tab === "requests"
        ? ["status", ...(staff ? ["person"] : [])]
        : [];
  const search = params.get("find") || "";
  const [tableSearch, setTableSearch] = useVisitState("tableSearch", search);
  const filtered = data.filter(
    (x) =>
      filterKeys.every((k) => !params.get(k) || params.get(k) === x[k]) &&
      searchKey([x.title, x.code, x.sub, x.person, x.kind].join(" ")).includes(
        searchKey(search),
      ),
  );
  const key = params.get("sort"),
    descending = params.get("dir") === "down";
  if (cols.includes(key))
    filtered.sort(
      (a, b) =>
        (descending ? -1 : 1) *
        (typeof a[key] === "number"
          ? a[key] - (b[key] || 0)
          : String(a[key] || "").localeCompare(String(b[key] || ""), "ar")),
    );
  const size = 10,
    last = Math.max(Math.ceil(filtered.length / size), 1),
    page = Math.max(1, Math.min(last, parseInt(params.get("page")) || 1));
  const target = (patch: R) =>
    url("home", {
      ...Object.fromEntries(params),
      view: tab,
      page: 1,
      ...patch,
    });
  const label = (r: R, k: string) =>
    k === "at"
      ? new Date(r.at).toLocaleDateString("ar-EG-u-nu-latn")
      : typeof r[k] === "number"
        ? count(r[k])
        : (r[k] ?? "—");
  function download() {
    const quote = (v: any) =>
      '"' +
      String(v)
        .replace(/^([\s]*[=+@-])/, "'$1")
        .replaceAll('"', '""') +
      '"';
    const exported = inventory
      ? ["code", "title", "sub", "kind", ...cols.slice(1)]
      : cols;
    const lines = [
      exported.map((k) => titles[k]),
      ...filtered.map((r) => exported.map((k) => r[k] ?? "")),
    ]
      .map((line) => line.map(quote).join(","))
      .join("\r\n");
    const el = document.createElement("a");
    el.href = URL.createObjectURL(
      new Blob(["\uFEFF" + lines], { type: "text/csv;charset=utf-8" }),
    );
    el.download = "Nour-House-" + tab + ".csv";
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 5000);
  }
  const overview = staff
    ? [
        {
          title: "بانتظار المراجعة",
          value: todo.length,
          href: url("home", { view: "review" }),
          Icon: ClipboardList,
        },
        root
          ? {
              title: "طلبات بلا مسؤول",
              value: team[0].requests,
              href: "/page/deals?agent=none",
              Icon: Users,
            }
          : {
              title: "طلبات مفتوحة",
              value: active.length,
              href: "/page/deals?status=active",
              Icon: MessagesSquare,
            },
        {
          title: "قيمة المبيعات",
          value: money(salesValue),
          href: "/page/finance",
          Icon: TrendingUp,
        },
        {
          title: "عمولات متبقية",
          value: money(outstanding),
          href: "/page/finance",
          Icon: Wallet,
        },
      ]
    : [
        buyer
          ? {
              title: "عقارات محفوظة",
              value: saved.length,
              href: "/page/favorites",
              Icon: Heart,
            }
          : {
              title: "عقاراتي",
              value: listings.length,
              href: "/page/mine",
              Icon: Building2,
            },
        {
          title: "طلبات مفتوحة",
          value: active.length,
          href: "/page/deals?status=active",
          Icon: MessagesSquare,
        },
        {
          title: "اكتمال الملف",
          value: s.me.completion + "٪",
          href: "/page/profile",
          Icon: UserRoundCheck,
        },
        {
          title: "عمولات متبقية",
          value: money(outstanding),
          href: "/page/finance",
          Icon: Wallet,
        },
      ];
  return (
    <div className="ops">
      <a className="jumpRecords" href="#records">
        انتقل إلى السجل
      </a>
      <div className="overview" aria-label="ملخص الحساب">
        {overview.map(({ title, value, href, Icon }) => (
          <a href={href} key={title}>
            <span>
              <Icon />
              {title}
            </span>
            <strong>{value}</strong>
            <ChevronLeft />
          </a>
        ))}
      </div>
      {root && params.get("mode") === "reports" && (
        <ServiceReport rows={s.services || []} compact />
      )}
      {!params.has("view") && (
        <div className="reports">
          {staff ? (
            <Breakdown
              rows={todo}
              field="kind"
              title="قائمة المراجعة"
              view="review"
            />
          ) : (
            <Breakdown
              rows={cases}
              field="status"
              title="حالة طلبات التواصل"
              view="requests"
            />
          )}
          {buyer ? (
            <Priorities
              items={saved.length ? sets.saved : stock}
              title={saved.length ? "من المفضلة" : "عقارات متاحة"}
            />
          ) : (
            <Priorities
              items={todo.length ? todo : cases}
              title={todo.length ? "تحتاج متابعتك" : "طلبات التواصل"}
            />
          )}
        </div>
      )}
      <div className="snapshot" id="records" tabIndex={-1}>
        <div
          ref={tabsRef}
          className="opTabs"
          role="navigation"
          aria-label="أقسام المتابعة"
        >
          {tabs.map(([k, n]) => (
            <a
              href={url("home", { view: k })}
              key={k}
              aria-current={k === tab ? "page" : undefined}
            >
              {n}
              <span>{k === "team" ? s.agents.length : sets[k].length}</span>
            </a>
          ))}
        </div>
        <span className="resultCaption">
          {tabs.find((t) => t[0] === tab)?.[1]} · {filtered.length} نتيجة
        </span>
        <button onClick={download} disabled={!filtered.length}>
          <Download />
          تصدير CSV
        </button>
      </div>
      <form className="opFilters" action="/page/home">
        <input type="hidden" name="view" value={tab} />
        {key && cols.includes(key) && (
          <>
            <input type="hidden" name="sort" value={key} />
            <input
              type="hidden"
              name="dir"
              value={descending ? "down" : "up"}
            />
          </>
        )}
        <label>
          <input
            type="search"
            name="find"
            aria-label="بحث في السجل"
            placeholder={
              inventory ? "اسم العقار، المنطقة أو الكود" : "بحث في السجل"
            }
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
          />
          <button aria-label="بحث">
            <Search />
          </button>
        </label>
        {filterKeys.map((k) => (
          <select
            name={k}
            aria-label={titles[k] || "المحافظة"}
            key={k}
            defaultValue={params.get(k) || ""}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
          >
            <option value="">
              {
                {
                  kind: "كل الأنواع",
                  gov: "كل المحافظات",
                  person: "كل الموظفين",
                  status: "كل الحالات",
                }[k]
              }
            </option>
            {Array.from(new Set(data.map((x) => x[k]).filter(Boolean))).map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
        ))}
        {search || filterKeys.some((k) => params.get(k)) ? (
          <a href={url("home", { view: tab })}>مسح الفلاتر</a>
        ) : null}
      </form>
      <div className="dataGrid" data-view={tab} data-count={cols.length}>
        <div className="mobileOrder">
          <label>
            ترتيب حسب
            <select
              value={cols.includes(key) ? key : ""}
              onChange={(e) =>
                navigateTo(
                  router.history,
                  target({ sort: e.target.value, dir: "down" }),
                )
              }
            >
              <option value="">الترتيب الأصلي</option>
              {cols.map((k) => (
                <option key={k} value={k}>
                  {titles[k]}
                </option>
              ))}
            </select>
          </label>
          {key && cols.includes(key) && (
            <a href={target({ dir: descending ? "up" : "down" })}>
              {descending ? "تنازلي" : "تصاعدي"}
              <ChevronsUpDown />
            </a>
          )}
        </div>
        <div className="opRow opHead">
          {cols.map((k) => (
            <a
              key={k}
              href={target({
                sort: k,
                dir: key === k && descending ? "up" : "down",
              })}
            >
              {titles[k]}
              {key === k ? (
                <ArrowLeft
                  style={{
                    transform: descending ? "rotate(-90deg)" : "rotate(90deg)",
                  }}
                />
              ) : (
                <ChevronsUpDown />
              )}
            </a>
          ))}
          <span />
        </div>
        {filtered.slice((page - 1) * size, page * size).map((x, i) => (
          <LinkedRow
            key={x.href + i}
            href={x.href}
            className="opRow"
            label={x.teamId ? "عرض طلبات " + x.title : x.title}
          >
            {cols.map((k) => (
              <div key={k} className={"field-" + k} data-caption={titles[k]}>
                {k === "title" ? (
                  <>
                    {x.p ? pic(x.p) : <Avatar name={x.title} />}
                    <div>
                      <b>
                        {root && x.teamId ? (
                          <ProfileName id={x.teamId} name={x.title} />
                        ) : (
                          x.title
                        )}
                      </b>
                      <small>
                        {inventory && <bdi dir="ltr">{x.code}</bdi>}
                        {x.sub}
                      </small>
                      {root && inventory && x.p?.owner && (
                        <small className="sellerLine">
                          البائع ·{" "}
                          <ProfileName
                            id={x.p.owner}
                            name={byPerson(x.p.owner)}
                          />
                        </small>
                      )}
                    </div>
                  </>
                ) : k === "status" ? (
                  <span
                    className={
                      pending(x.p || {})
                        ? "wait"
                        : x.status === "متاحة"
                          ? "available"
                          : ""
                    }
                  >
                    {x.status}
                  </span>
                ) : root && k === "person" && x.personId ? (
                  <ProfileName id={x.personId} name={byPerson(x.personId)} />
                ) : (
                  label(x, k)
                )}
              </div>
            ))}
            <ChevronLeft />
          </LinkedRow>
        ))}
        {!filtered.length && (
          <div className="nothing">
            {data.length
              ? "لا توجد نتائج مطابقة. جرّب تغيير الفلاتر."
              : (
                  {
                    review: "انتهت كل المراجعات المطلوبة.",
                    accounts: "لم تُسجّل أي عملية بيع بعد.",
                    requests: "لا توجد طلبات مفتوحة.",
                    saved: "لم تحفظ أي عقارات بعد.",
                  } as R
                )[tab] || "لا توجد عقارات بعد."}
          </div>
        )}
      </div>
      <div className="opFoot">
        <span>
          {filtered.length
            ? (page - 1) * size +
              1 +
              " – " +
              Math.min(page * size, filtered.length) +
              " من " +
              filtered.length
            : "٠ نتيجة"}
        </span>
        {page > 1 && (
          <a href={target({ page: page - 1 })}>
            <ChevronRight />
            السابق
          </a>
        )}
        {page < last && (
          <a href={target({ page: page + 1 })}>
            التالي
            <ChevronLeft />
          </a>
        )}
      </div>
    </div>
  );
}

const auditNames: R = {
  requestService: "طلب خدمة",
  collectService: "تحصيل تكلفة خدمة",
  quoteService: "تقديم عرض سعر",
  acceptService: "قبول تكلفة الخدمة",
  declineService: "إلغاء الطلب أو رفض العرض",
  startService: "بدء تنفيذ الخدمة",
  completeService: "إتمام الخدمة",
  rejectService: "اعتذار عن خدمة",
  company: "تحديث بيانات الشركة",
  unitByAdmin: "إضافة عقار نيابة عن المالك",
  permissions: "تعديل الصلاحيات",
  profile: "تقديم الهوية",
  identity: "مراجعة الهوية",
  review: "مراجعة الإعلان",
  unit: "تقديم عقار",
  content: "نشر محتوى الموقع",
  status: "حالة العقار",
  featured: "تمييز إعلان",
  access: "حالة الحساب",
  assignRole: "تعيين موظف",
  promote: "تعيين مدير",
  request: "طلب تواصل",
  assign: "إسناد طلب",
  consent: "قبول العمولة",
  message: "رسالة",
  visit: "موعد معاينة",
  phase: "تغيير المرحلة",
  sale: "إتمام بيع",
  close: "إغلاق طلب",
  pay: "تسجيل تحصيل",
  file: "فتح مستند",
  notice: "إرسال إشعار",
  report: "بلاغ",
  resolve: "مراجعة بلاغ",
  download: "فتح مستند",
};
export function AuditLog({ s }: { s: R }) {
  const [term, search] = useVisitState("auditSearch", ""),
    [action, pick] = useVisitState("auditAction", "");
  const events: R[] = s.audit;
  const filtered = events.filter(
    (x) =>
      (!action || x.action === action) &&
      searchKey(
        [x.by, x.ref, auditNames[x.action] || x.action].join(" "),
      ).includes(searchKey(term)),
  );
  return (
    <div className="paper auditLog">
      <div className="findrow">
        <input
          type="search"
          aria-label="بحث في السجل"
          placeholder="اسم المستخدم أو رقم السجل"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="نوع الإجراء"
          value={action}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">كل الإجراءات</option>
          {Array.from(new Set<string>(events.map((x) => x.action))).map((a) => (
            <option value={a} key={a}>
              {auditNames[a] || a}
            </option>
          ))}
        </select>
      </div>
      <p aria-live="polite">
        {filtered.length} نتيجة من أحدث {events.length} إجراء
      </p>
      {filtered.map((x, i) => {
        const page =
          x.ref &&
          (s.me.role === "admin" && s.services?.some((r: R) => r.id === x.ref)
            ? "services"
            : s.queue.some((u: R) => u.id === x.ref)
              ? "queue"
              : s.people.some((u: R) => u.id === x.ref)
                ? "people"
                : s.deals.some((u: R) => u.id === x.ref)
                  ? ["sale", "pay"].includes(x.action)
                    ? "finance"
                    : "deals"
                  : null);
        return (
          <div className="auditLine" key={i}>
            <div>
              <b>
                {auditNames[x.action] || x.action}
                {x.action === "collectService" && " · " + money(x.amount)}
              </b>
              {x.action === "permissions" && (
                <small>
                  {x.permissions?.length
                    ? x.permissions
                        .map((k: keyof typeof rights) => rights[k]?.[0])
                        .join("، ")
                    : "إلغاء كل الصلاحيات"}
                </small>
              )}
              <small>
                {s.me.role === "admin" &&
                s.people.some((v: R) => v.id === x.user) ? (
                  <ProfileName id={x.user} name={x.by} />
                ) : (
                  x.by
                )}
              </small>
            </div>
            <time>
              {new Date(x.at).toLocaleString("ar-EG", {
                dateStyle: "short",
                timeStyle: "short",
                timeZone: "Africa/Cairo",
              })}
            </time>
            {page ? (
              <a href={url(page, { id: x.ref })}>
                فتح السجل <ChevronLeft />
              </a>
            ) : (
              <small>{x.ref}</small>
            )}
          </div>
        );
      })}
    </div>
  );
}
