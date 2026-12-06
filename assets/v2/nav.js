/* LignoX v2 — mega-menu dropdowns. The hamburger itself is handled by each page's own script (#mainNav/#menuToggle). */
(() => {
  "use strict";
  const triggers = [...document.querySelectorAll(".nv-trigger")];
  if (!triggers.length) return;
  const closeAll = except => triggers.forEach(t => { if (t !== except) t.setAttribute("aria-expanded", "false"); });
  triggers.forEach(t => {
    t.addEventListener("click", e => {
      e.stopPropagation();
      const open = t.getAttribute("aria-expanded") !== "true";
      closeAll(t);
      t.setAttribute("aria-expanded", String(open));
    });
  });
  document.addEventListener("click", e => { if (!e.target.closest(".nv-item")) closeAll(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeAll(); });
  /* mark the current section */
  const path = location.pathname.replace(/index\.html$/, "");
  document.querySelectorAll(".v2nav a[href]").forEach(a => {
    const h = a.getAttribute("href").split("#")[0];
    if (h && h !== "/" && h === path && !a.hash) {
      a.setAttribute("aria-current", "page");
      const tr = a.closest(".nv-item")?.querySelector(".nv-trigger");
      if (tr) tr.classList.add("is-current");
    }
  });
})();
