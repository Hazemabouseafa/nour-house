import { createRoot } from "react-dom/client";
import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useRouter,
  useLocation,
} from "@tanstack/react-router";
import {
  UserRound,
  Building2,
  BriefcaseBusiness,
  ShieldCheck,
  ArrowLeft,
  RotateCcw,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { api, catalog, current, reset } from "./local.mjs";
import App from "../src/App";
import { Brand } from "../src/Brand";
import { usePhoneShell } from "../src/Phone";
import { navigateTo } from "../src/officeHistory";
import { browserClient } from "../src/stateCache";
import "../src/style.css";
import "../src/design.css";
import "../src/interiors.css";
import "../src/phone.css";
import "./showcase.css";

const roles = [
  ["admin", "المدير", "المراجعات والفريق والتقارير المالية", ShieldCheck],
  ["owner", "المالك", "إعلاناتي وطلبات التواصل والمعاينات", Building2],
  ["buyer", "المشتري", "المفضلة والمحادثات وطلبات الخدمات", UserRound],
  ["staff", "الموظف", "الطلبات المعيّنة ومتابعة الصفقات", BriefcaseBusiness],
] as const;

function Shell() {
  usePhoneShell();
  const router = useRouter();
  // Refresh the role label when the hash router changes screens.
  useLocation();
  const user = current();

  const [confirm, setConfirm] = useState(false);
  function visit(e: React.MouseEvent) {
    const a = (e.target as Element).closest("a");
    if (!a || a.origin !== location.origin || e.defaultPrevented) return;
    if (
      a.pathname.startsWith("/showcase/") ||
      !/^\/(?:page\/|property\/|$)/.test(a.pathname)
    )
      return;
    e.preventDefault();
    const h = router.history;
    if (a.hasAttribute("data-office-back") && h.canGoBack()) return h.back();
    navigateTo(h, a.pathname + a.search + a.hash);
  }
  return (
    <div onClick={visit}>
      <nav className="presentationBar" aria-label="أدوات العرض">
        <a href="/">
          نور هاوس <span>· بيانات تجريبية</span>
        </a>
        <a href="/page/login">
          <UsersRound size={16} />
          {user ? "تبديل الحساب" : "اختار حساب"}
        </a>
        {confirm ? (
          <>
            <button
              onClick={() => {
                reset();
                browserClient!.clear();
                setConfirm(false);
                window.history.replaceState(null, "", "/showcase/");
                location.reload();
              }}
            >
              تأكيد البدء من جديد
            </button>
            <button onClick={() => setConfirm(false)}>إلغاء</button>
          </>
        ) : (
          <button
            aria-label="إعادة ضبط العرض"
            title="إعادة ضبط العرض"
            onClick={() => setConfirm(true)}
          >
            <RotateCcw size={15} />
          </button>
        )}
      </nav>
      <Outlet key={user?.id || "guest"} />
    </div>
  );
}
function Roles() {
  const router = useRouter();
  const [error, showError] = useState("");
  async function enter(role: string) {
    try {
      await api("demo", { role });
      browserClient!.clear();
      await browserClient!.fetchQuery({
        queryKey: ["state"],
        queryFn: () => api("state"),
      });
      router.history.replace("/page/home");
    } catch (e) {
      showError(e instanceof Error ? e.message : "تعذر فتح الحساب");
    }
  }
  return (
    <main className="rolePicker">
      <a href="/" aria-label="الرئيسية">
        <Brand />
      </a>
      <h1>جرّب نور هاوس</h1>
      <p>اختار الحساب اللي تحب تستكشفه. كل التغييرات بتفضل في التبويب ده بس.</p>
      <div className="roleChoices">
        {roles.map(([role, title, detail, Icon]) => (
          <button key={role} data-role={role} onClick={() => enter(role)}>
            <Icon />
            <b>{title}</b>
            <small>{detail}</small>
            <ArrowLeft />
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <a href="/">تصفح العقارات</a>
    </main>
  );
}
function Page() {
  const { section } = page.useParams();
  if (["login", "otp", "security", "register"].includes(section))
    return <Roles />;
  return <App section={section} />;
}
function Property() {
  const { id } = property.useParams();
  const initial = catalog().units.find((p: { id: string }) => p.id === id);
  if (!initial)
    return (
      <main className="rolePicker">
        العقار غير متاح حاليًا. <a href="/page/list">كل العقارات</a>
      </main>
    );
  return <App initial={initial} />;
}
const root = createRootRoute({ component: Shell });
const index = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: () => <App />,
});
const page = createRoute({
  getParentRoute: () => root,
  path: "page/$section",
  component: Page,
});
const property = createRoute({
  getParentRoute: () => root,
  path: "property/$id",
  component: Property,
});
const router = createRouter({
  routeTree: root.addChildren([index, page, property]),
  history: createHashHistory(),
  scrollRestoration: true,
});
createRoot(document.querySelector("#showcase")!).render(
  <RouterProvider router={router} />,
);
