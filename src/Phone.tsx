import { useEffect } from "react";
import {
  House,
  Heart,
  UserRound,
  Building2,
  BriefcaseBusiness,
  type LucideIcon,
} from "lucide-react";

export type Tab = [key: string, title: string, Icon: LucideIcon, href?: string];
export function PhoneTabs({
  items,
  current,
  label,
}: {
  items: Tab[];
  current: string;
  label: string;
}) {
  return (
    <nav className="appTabs" aria-label={label}>
      {items.map(([key, title, Icon, href]) => (
        <a
          key={key}
          href={href || "/page/" + key}
          aria-current={current === key ? "page" : undefined}
          onClick={(e) => {
            if (
              e.button !== 0 ||
              e.metaKey ||
              e.ctrlKey ||
              e.shiftKey ||
              e.altKey ||
              e.currentTarget.href !== location.href
            )
              return;
            e.preventDefault();
            window.scrollTo({
              top: 0,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "instant"
                : "smooth",
            });
          }}
        >
          <Icon aria-hidden />
          <span>{title}</span>
        </a>
      ))}
    </nav>
  );
}
export function PublicTabs({
  section,
  signed,
}: {
  section: string;
  signed: boolean;
}) {
  const items: Tab[] = [
    ["start", "الرئيسية", House, "/"],
    ["list", "العقارات", Building2],
    ["services", "خدماتنا", BriefcaseBusiness],
    ["favorites", "المفضلة", Heart],
    [
      "account",
      signed ? "حسابي" : "دخول",
      UserRound,
      signed ? "/page/home" : "/page/login",
    ],
  ];
  const current = !section
    ? "start"
    : ["search", "areas", "compare", "detail"].includes(section)
      ? "list"
      : ["favorites", "services", "list"].includes(section)
        ? section
        : ["menu", "install", "privacy", "contact"].includes(section)
          ? "start"
          : "account";
  return <PhoneTabs items={items} current={current} label="تصفّح سريع" />;
}

// The on-screen keyboard changes the visible area without always resizing the layout.
export function usePhoneShell() {
  useEffect(() => {
    const root = document.documentElement,
      viewport = window.visualViewport;
    const theme = () => {
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"]',
      );
      if (meta)
        meta.content = root.dataset.theme === "light" ? "#fcf9f3" : "#011234";
    };
    const observer = new MutationObserver(theme);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    theme();
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const input = document.activeElement;
        const open =
          !!viewport &&
          viewport.scale === 1 &&
          window.innerHeight - viewport.height > 130 &&
          !!input?.matches("textarea,input,[contenteditable=true]");
        root.toggleAttribute("data-keyboard", open);
        if (open && input) {
          root.style.setProperty(
            "--phone-height",
            Math.floor(viewport.height) + "px",
          );
          const rect = input.getBoundingClientRect(),
            edge = viewport.offsetTop + viewport.height;
          if (rect.bottom > edge - 12 || rect.top < viewport.offsetTop)
            input.scrollIntoView({ block: "center", behavior: "instant" });
        } else root.style.removeProperty("--phone-height");
      });
    };
    viewport?.addEventListener("resize", measure);
    document.addEventListener("focusin", measure);
    document.addEventListener("focusout", measure);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", measure);
      document.removeEventListener("focusin", measure);
      document.removeEventListener("focusout", measure);
    };
  }, []);
}
