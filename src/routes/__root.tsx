import { navigateTo } from "../officeHistory";
import {
  createRootRoute,
  useRouter,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { usePhoneShell } from "../Phone";
import phone from "../phone.css?url";
import { Brand } from "../Brand";
import interiors from "../interiors.css?url";
import design from "../design.css?url";
import style from "../style.css?url";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#011234" },
      { name: "apple-mobile-web-app-title", content: "Nour House" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { title: "NOUR HOUSE | نور هاوس للعقارات في مصر" },
      {
        name: "description",
        content:
          "تصفّح عقارات للبيع من المالك في مصر وقارن المساحات والأسعار واطلب معاينة بإشراف نور هاوس.",
      },
    ],
    links: [
      {
        rel: "preload",
        href: "/fonts/plex-arabic-400.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },

      {
        rel: "preload",
        href: "/fonts/alexandria-arabic-wght.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "stylesheet", href: "/identity.css" },
      { rel: "stylesheet", href: style },
      { rel: "stylesheet", href: design },
      { rel: "stylesheet", href: interiors },
      { rel: "stylesheet", href: phone },
      { rel: "icon", href: "/192.png" },
      { rel: "apple-touch-icon", href: "/192.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  component: function Shell() {
    const router = useRouter();
    usePhoneShell();
    function routeLink(event: React.MouseEvent<HTMLBodyElement>) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const a = (event.target as Element).closest("a");
      if (
        !a ||
        a.target ||
        a.hasAttribute("download") ||
        a.origin !== location.origin ||
        !a.getAttribute("href")?.startsWith("/") ||
        !(a.pathname === "/" || /^\/(page|property)\/[^/]+$/.test(a.pathname))
      )
        return;
      event.preventDefault();
      const history = router.history;
      const current = history.location;
      const dest = a.pathname + a.search + a.hash;
      const from = (current.state as { officeFrom?: string }).officeFrom;
      if (
        a.hasAttribute("data-office-back") &&
        from?.startsWith("/") &&
        !from.startsWith("//") &&
        history.canGoBack()
      ) {
        history.back();
        return;
      }
      if (a.href === location.href) return;
      const inOffice = a.closest(".office");
      const toProfile =
        a.pathname === "/page/people" && new URL(a.href).searchParams.has("id");
      const here = new URL(location.href);
      const onProfile =
        here.pathname === "/page/people" && here.searchParams.has("id");
      if (
        inOffice &&
        onProfile &&
        toProfile &&
        here.searchParams.get("id") === new URL(a.href).searchParams.get("id")
      ) {
        history.replace(dest, { officeFrom: from });
        return;
      }
      navigateTo(history, dest);
    }
    return (
      <html suppressHydrationWarning lang="ar" dir="rtl">
        <head>
          <script src="/theme.js"></script>
          <HeadContent />
        </head>
        <body onClick={routeLink}>
          <Outlet />
          <Scripts />
        </body>
      </html>
    );
  },
  notFoundComponent: () => (
    <main className="missingPage">
      <a href="/">
        <Brand />
      </a>
      <h1>الصفحة مش موجودة</h1>
      <p>ممكن يكون الرابط اتغيّر أو الإعلان اتشال.</p>
      <a className="primary" href="/">
        العودة للرئيسية
      </a>
    </main>
  ),
});
