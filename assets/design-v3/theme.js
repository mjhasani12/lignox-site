/* LignoX is dark-only. */
(() => {
  const root = document.documentElement;
  root.dataset.lxTheme = "dark";
  try { localStorage.removeItem("lignox.theme.v3"); } catch {}
  document.querySelectorAll("[data-lx-theme-toggle]").forEach(b => b.remove());
  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("[data-lx-theme-toggle]").forEach(b => b.remove()), {once: true});
})();
