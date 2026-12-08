/* LignoX icon system: consistent 24px line icons (1.6 stroke), attached by link target. */
(() => {
  "use strict";
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    receipt: '<path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 2h6v4H9z"/><path d="M9 11h6M9 15h6M9 19h3"/>',
    cube: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    ar: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="m12 7 5 2.8v5.4L12 18l-5-2.8V9.8z"/><path d="m7 9.8 5 2.8 5-2.8M12 12.6V18"/>',
    gantt: '<path d="M3 3v18h18"/><rect x="7" y="6" width="8" height="3" rx="1"/><rect x="10" y="11" width="9" height="3" rx="1"/><rect x="7" y="16" width="6" height="3" rx="1"/>',
    factory: '<path d="M2 20V9l6 4V9l6 4V5h4l2 15z"/><path d="M2 20h20M7 17h2M12 17h2"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M6 12l3-3 3 2 4-4"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.5L22 7H6"/>',
    warehouse: '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8M7 17h10"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M10 2h4"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 3.1a4 4 0 0 1 0 7.8M22 21a7 7 0 0 0-4-6.3"/>',
    flow: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M6 9v4a2 2 0 0 0 2 2h7"/><circle cx="18" cy="6" r="3"/>',
    printer: '<path d="M6 9V2h12v7"/><rect x="2" y="9" width="20" height="9" rx="2"/><path d="M6 14h12v8H6z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    orbit: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4.5"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(60 12 12)"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 4h6"/><circle cx="9" cy="14" r="1.2"/><circle cx="15" cy="14" r="1.2"/><path d="M2 13v3M22 13v3"/>',
    pen: '<path d="m12 19 7-7 3 3-7 7z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18z"/><path d="m2 2 7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18.4 5.6"/><circle cx="12" cy="12" r="1"/>',
    compass: '<circle cx="12" cy="12" r="10"/><path d="m16 8-2 6-6 2 2-6z"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    docs: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5M8 7h8M8 11h5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-5M12 8h.01"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>',
    route: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/>',
    erp: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    diag: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'
  };
  const map = [
    [/^\/manufacturing-dashboard/, "dashboard"], [/^\/sales/, "receipt"], [/^\/order-management/, "clipboard"],
    [/^\/product-engineering/, "cube"], [/^\/technical-documents/, "file"], [/^\/3d-ar/, "ar"],
    [/^\/production-planning/, "gantt"], [/^\/production-control/, "factory"], [/^\/shop-floor-display/, "monitor"],
    [/^\/material-planning/, "cart"], [/^\/warehouse/, "warehouse"], [/^\/outsourcing/, "share"],
    [/^\/projects-time/, "timer"], [/^\/communication/, "chat"], [/^\/ai/, "spark"], [/^\/hr/, "users"],
    [/^\/workflow/, "flow"], [/^\/print-templates/, "printer"], [/^\/security/, "shield"], [/^\/features/, "grid"],
    [/^\/aeis/, "orbit"], [/^\/agents/, "bot"], [/^\/design-engine/, "pen"], [/^\/360/, "radar"],
    [/^\/consulting/, "compass"], [/^\/resources\/do-i-need-erp/, "help"], [/^\/resources\/erp-mes-aps-bi/, "erp"],
    [/^\/resources\/organizational-diagnosis/, "diag"], [/^\/resources/, "book"], [/^\/docs/, "docs"],
    [/^\/about/, "info"], [/^\/contact/, "mail"], [/^\/#product/, "layers"], [/^\/#lifecycle/, "route"], [/^\/#industries/, "factory"]
  ];
  function iconFor(href) {
    let u; try { u = new URL(href, location.href); } catch { return null; }
    if (u.origin !== location.origin) return null;
    const key = u.pathname + (u.pathname === "/" ? u.hash : "");
    for (const [re, name] of map) if (re.test(key)) return name;
    return null;
  }
  function svg(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "lx-ico");
    s.innerHTML = P[name];
    return s;
  }
  window.lxIcon = svg;
  const targets = ".lx-links-grid > a, .lx-rail > a, .lx-mega a, .sp-related a, .lx-route-plate > a, .lx-route-jump > a, .lx-foot-col a, main .cards a, main [class*='grid'] > a";
  for (const a of document.querySelectorAll(targets)) {
    if (a.querySelector(".lx-ico")) continue;
    const name = iconFor(a.getAttribute("href") || "");
    if (!name) continue;
    const wrap = document.createElement("span");
    wrap.className = "lx-ico-wrap"; wrap.append(svg(name));
    a.prepend(wrap);
    a.classList.add("has-ico");
  }
  /* rail: FLOW/PLAN/VISION/AI get their own marks */
  const rail = { "FLOW": "factory", "PLAN": "gantt", "VISION": "dashboard", "AI": "spark" };
  for (const b of document.querySelectorAll(".lx-rail b, .lx-stack button, .lx-tabs button")) {
    const n = rail[b.textContent.trim()];
    if (n && !b.querySelector(".lx-ico") && !b.parentElement.querySelector(".lx-ico-wrap")) b.prepend(svg(n));
  }
})();
