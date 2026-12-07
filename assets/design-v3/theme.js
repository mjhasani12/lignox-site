(() => {
  const root = document.documentElement;
  const preference = window.matchMedia("(prefers-color-scheme: light)");
  let choice;
  try { choice = localStorage.getItem("lignox.theme.v3"); } catch {}
  if (!["light", "dark"].includes(choice)) choice = null;

  function sync() {
    const light = (choice || (preference.matches ? "light" : "dark")) === "light";
    root.dataset.lxTheme = light ? "light" : "dark";
    document.querySelectorAll("[data-lx-theme-toggle]").forEach(button => {
      button.textContent = light ? "پوستهٔ تیره" : "پوستهٔ روشن";
      button.setAttribute("aria-label", button.textContent);
      button.setAttribute("aria-pressed", String(light));
    });
    window.dispatchEvent(new CustomEvent("lignox:theme", {detail: root.dataset.lxTheme}));
  }

  document.addEventListener("click", event => {
    if (!event.target.closest("[data-lx-theme-toggle]")) return;
    choice = root.dataset.lxTheme === "light" ? "dark" : "light";
    try { localStorage.setItem("lignox.theme.v3", choice); } catch {}
    sync();
  });
  document.addEventListener("DOMContentLoaded", sync, {once: true});
  preference.addEventListener("change", sync);
  sync();
})();
