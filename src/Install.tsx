import { navigateTo } from "./officeHistory";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Share, CheckCircle2 } from "lucide-react";
function useInstallation() {
  const [mode, set] = useState("manual");
  useEffect(() => {
    const w = window as any;
    const media = matchMedia("(display-mode: standalone)");
    const refresh = () =>
      set(
        w.nourInstalled || media.matches || (navigator as any).standalone
          ? "installed"
          : w.nourInstall
            ? "ready"
            : "manual",
      );
    refresh();
    window.addEventListener("nh-install", refresh);
    media.addEventListener("change", refresh);
    return () => {
      window.removeEventListener("nh-install", refresh);
      media.removeEventListener("change", refresh);
    };
  }, []);
  return mode;
}
async function promptInstall(router: ReturnType<typeof useRouter>) {
  const w = window as any;
  if (!w.nourInstall) {
    navigateTo(router.history, "/page/install");
    return;
  }
  const event = w.nourInstall;
  w.nourInstall = null;
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    if (location.pathname !== "/page/install")
      navigateTo(router.history, "/page/install");
  } finally {
    window.dispatchEvent(new Event("nh-install"));
  }
}
export function InstallButton() {
  const router = useRouter();
  const mode = useInstallation();
  if (import.meta.env.MODE === "showcase" || mode === "installed") return null;
  return (
    <button
      type="button"
      className="installNour"
      onClick={() => promptInstall(router)}
    >
      <Download />
      تثبيت التطبيق
    </button>
  );
}
export function InstallPage() {
  const router = useRouter();
  const mode = useInstallation();
  return (
    <section className="installPage">
      <h1>
        {mode === "installed" ? "التطبيق مثبّت" : "ثبّت نور هاوس على جهازك"}
      </h1>
      {mode === "installed" ? (
        <a className="primary" href="/">
          <CheckCircle2 />
          افتح الرئيسية
        </a>
      ) : (
        <>
          <p>
            افتح العقارات والمفضلة من الشاشة الرئيسية. تحتاج اتصالًا بالإنترنت
            لعرض البيانات وإرسال الطلبات.
          </p>
          {mode === "ready" && (
            <button className="primary" onClick={() => promptInstall(router)}>
              <Download />
              تثبيت الآن
            </button>
          )}
          <h2>آيفون وآيباد</h2>
          <p>
            افتح الموقع في Safari واضغط على مشاركة <Share /> ثم «إضافة إلى
            الشاشة الرئيسية» واختر «إضافة».
          </p>
          <h2>أندرويد والكمبيوتر</h2>
          <p>
            من قائمة Chrome أو Edge اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة
            الرئيسية» لو الخيار متاح. لو التطبيق مثبّت، افتحه من قائمة التطبيقات.
          </p>
        </>
      )}
    </section>
  );
}
