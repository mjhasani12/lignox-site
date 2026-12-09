/* LignoX public site: light (Apple-style) only. */
(() => {
  const root = document.documentElement;
  root.dataset.lxTheme = "light";
  try { localStorage.removeItem("lignox.theme.v3"); } catch {}
  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("[data-lx-theme-toggle]").forEach(b => b.remove()), {once: true});
})();
