try {
  if (localStorage.getItem("nh-theme") === "light") {
    document.documentElement.dataset.theme = "light";
  }
} catch {}
window.addEventListener("storage", (e) => {
  if (e.key !== "nh-theme" && e.key !== null) return;
  document.documentElement.dataset.theme =
    e.newValue === "light" ? "light" : "dark";
  window.dispatchEvent(new Event("nh-theme"));
});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  window.nourInstall = e;
  window.dispatchEvent(new Event("nh-install"));
});
window.addEventListener("appinstalled", () => {
  window.nourInstall = null;
  window.nourInstalled = true;
  window.dispatchEvent(new Event("nh-install"));
});
