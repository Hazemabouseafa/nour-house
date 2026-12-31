import { Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";

export function Brand() {
  return (
    <span className="nh-brand" role="img" aria-label="NOUR HOUSE">
      <i />
      <b />
    </span>
  );
}

export function toggleTheme() {
  const theme =
    document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("nh-theme", theme);
  } catch {}
  window.dispatchEvent(new Event("nh-theme"));
}
export function ThemeToggle() {
  const [day, setDay] = useState(false);
  useEffect(() => {
    const sync = () =>
      setDay(document.documentElement.dataset.theme === "light");
    sync();
    window.addEventListener("nh-theme", sync);
    return () => window.removeEventListener("nh-theme", sync);
  }, []);
  const label = day ? "تفعيل الوضع الليلي" : "تفعيل الوضع النهاري";
  return (
    <button
      type="button"
      className="nh-toggle"
      title={label}
      aria-label={label}
      onClick={toggleTheme}
    >
      <Sun aria-hidden />
      <Moon aria-hidden />
    </button>
  );
}
