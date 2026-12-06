/* LignoX v3 — site behaviour: theme, mega menu, drawer, reveal, tabs, lazy video, demo/contact form. */
(() => {
  "use strict";
  const d = document, root = d.documentElement;
  root.classList.add("js");
  const $ = (s, c = d) => c.querySelector(s), $$ = (s, c = d) => [...c.querySelectorAll(s)];

  /* theme */
  const tbtn = $(".lx-theme");
  if (tbtn) tbtn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("lx-theme", next); } catch (e) {}
    tbtn.setAttribute("aria-label", next === "dark" ? "حالت روشن" : "حالت تیره");
  });

  /* mega menu */
  const items = $$(".lx-item");
  const close = except => items.forEach(i => { if (i !== except) { i.classList.remove("open"); $(".lx-trigger", i).setAttribute("aria-expanded", "false"); } });
  items.forEach(i => {
    const t = $(".lx-trigger", i);
    let timer;
    t.addEventListener("click", e => { e.stopPropagation(); const o = !i.classList.contains("open"); close(i); i.classList.toggle("open", o); t.setAttribute("aria-expanded", String(o)); });
    if (matchMedia("(hover:hover)").matches) {
      i.addEventListener("mouseenter", () => { clearTimeout(timer); close(i); i.classList.add("open"); t.setAttribute("aria-expanded", "true"); });
      i.addEventListener("mouseleave", () => { timer = setTimeout(() => { i.classList.remove("open"); t.setAttribute("aria-expanded", "false"); }, 140); });
    }
  });
  d.addEventListener("click", e => { if (!e.target.closest(".lx-item")) close(); });

  /* drawer */
  const burger = $(".lx-burger"), drawer = $(".lx-drawer");
  const setDrawer = o => { if (!drawer) return; drawer.classList.toggle("open", o); burger.setAttribute("aria-expanded", String(o)); burger.setAttribute("aria-label", o ? "بستن منو" : "باز کردن منو"); d.body.classList.toggle("lx-menu-open", o); $(".i-x", burger).style.display = o ? "block" : "none"; $(".i-m", burger).style.display = o ? "none" : "block"; };
  if (burger) burger.addEventListener("click", () => setDrawer(!drawer.classList.contains("open")));
  if (drawer) $$("a", drawer).forEach(a => a.addEventListener("click", () => setDrawer(false)));
  d.addEventListener("keydown", e => { if (e.key === "Escape") { close(); if (drawer && drawer.classList.contains("open")) { setDrawer(false); burger.focus(); } } });

  /* header state */
  const hdr = $(".lx-header");
  const onScroll = () => hdr && hdr.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* current page */
  const here = location.pathname.replace(/index\.html$/, "");
  $$(".lx-nav>a").forEach(a => { if (a.pathname.length > 1 && here.startsWith(a.pathname)) a.setAttribute("aria-current", "page"); });

  /* reveal */
  const rv = $$(".reveal");
  if (!("IntersectionObserver" in window)) rv.forEach(e => e.classList.add("in"));
  else {
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); o.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px", threshold: .04 });
    rv.forEach(e => o.observe(e));
    /* lazy autoplay muted clips only while visible */
    const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const vo = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.dataset.loaded) { $$("source[data-src]", v).forEach(s => (s.src = s.dataset.src)); v.load(); v.dataset.loaded = "1"; }
        if (!reduce) v.play().catch(() => {});
      } else v.pause();
    }), { threshold: .25 });
    $$("video[data-lazy]").forEach(v => vo.observe(v));
  }

  /* tabs */
  $$("[data-tabs]").forEach(g => {
    const tabs = $$('[role="tab"]', g);
    tabs.forEach(t => t.addEventListener("click", () => {
      tabs.forEach(x => { const on = x === t; x.setAttribute("aria-selected", String(on)); const p = d.getElementById(x.getAttribute("aria-controls")); if (p) { p.hidden = !on; if (on) $$("video", p).forEach(v => v.play && v.play().catch(() => {})); } });
    }));
  });

  /* toast */
  window.lxToast = msg => { let t = $(".toast"); if (!t) { t = d.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); d.body.appendChild(t); } t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 3200); };

  /* demo / consulting request forms → FormSubmit (real result shown; never faked) */
  const FS = (window.LX_FORM_ENDPOINT || "https://formsubmit.co/ajax/mjhasani12@gmail.com");
  $$("form[data-lx-form]").forEach(f => {
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const out = $(".form-status", f), btn = $('button[type="submit"]', f);
      $$(".field", f).forEach(x => x.classList.remove("invalid"));
      let bad = null;
      $$("[required]", f).forEach(i => { if (!i.value.trim() || (i.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim()))) { i.closest(".field").classList.add("invalid"); bad = bad || i; } });
      const ph = f.elements.phone;
      if (ph && ph.value.trim() && !/^[+0-9۰-۹\s\-()]{8,18}$/.test(ph.value.trim())) { ph.closest(".field").classList.add("invalid"); bad = bad || ph; }
      if (bad) { bad.focus(); out.className = "form-status alert err"; out.textContent = "لطفاً فیلدهای مشخص‌شده را کامل کنید."; return; }
      if (f.elements._honey && f.elements._honey.value) return;
      const data = Object.fromEntries(new FormData(f).entries());
      data._subject = (f.dataset.lxForm === "consult" ? "درخواست مشاوره" : "درخواست دمو") + " — lignox.ir — " + (data.org || data.name || "");
      data._template = "table"; data._captcha = "false"; data.page = location.href;
      btn.classList.add("is-loading"); out.className = "form-status alert info"; out.textContent = "در حال ارسال…";
      try {
        const r = await fetch(FS, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && String(j.success) === "true") { out.className = "form-status alert ok"; out.textContent = "درخواست شما ثبت و ارسال شد. در اولین فرصت با شما تماس می‌گیریم."; f.reset(); }
        else throw new Error(j.message || ("HTTP " + r.status));
      } catch (err) {
        out.className = "form-status alert err";
        out.innerHTML = "ارسال انجام نشد (" + String(err.message || err).replace(/[<>]/g, "") + "). لطفاً دوباره تلاش کنید یا مستقیم تماس بگیرید: <a href=\"tel:+989379196117\">۰۹۳۷۹۱۹۶۱۱۷</a>";
      } finally { btn.classList.remove("is-loading"); }
    });
  });
})();
