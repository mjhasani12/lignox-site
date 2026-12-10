/* LignoX 360 — client-side diagnostic report (screen + A4 print/PDF).
   Presentation only: every number comes from LX360.computeAll() on the answers stored in THIS browser.
   Truth rules: no confidence percentages; missing values read «داده کافی نیست»; demo data is labelled
   «داده نمایشی»; capabilities that are not live yet are labelled «چشم‌انداز». */
(() => {
  "use strict";
  const LX = window.LX360;
  const root = document.getElementById("report"), btn = document.getElementById("rpPrint");
  const html = document.documentElement;
  const demoParam = new URLSearchParams(location.search).get("demo") === "1";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NA = "داده کافی نیست";
  const VISION = "چشم‌انداز";
  const DEMO = "داده نمایشی";
  const FONT = "\"LX Vazir\", Vazirmatn, Tahoma, sans-serif";
  const FA_D = "۰۱۲۳۴۵۶۷۸۹";
  const faD = s => String(s == null ? "" : s).replace(/[0-9]/g, d => FA_D[d]);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const t = s => faD(esc(s));
  const has = v => v != null && v !== "" && !Number.isNaN(Number(v));
  const fa = v => (has(v) ? Math.round(Number(v)).toLocaleString("fa-IR") : NA);
  const naSpan = (extra = "") => `<span class="na">${NA}</span>${extra}`;

  /* ---------- icons: 24×24, 1.5px stroke, currentColor ---------- */
  const P = {
    strategy: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/><path d="M12 12l6.5-6.5M16 5.2l2.5.3.3 2.5"/>',
    leadership: '<path d="M5 21V3.5"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
    structure: '<rect x="9" y="3" width="6" height="4.5" rx="1"/><rect x="3" y="16.5" width="6" height="4.5" rx="1"/><rect x="15" y="16.5" width="6" height="4.5" rx="1"/><path d="M12 7.5V12M6 16.5V12h12v4.5"/>',
    culture: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>',
    hr: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2A6.5 6.5 0 0 1 21.5 20"/>',
    finance: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    sales: '<path d="M3 4h2.2l2.1 10.1a1.6 1.6 0 0 0 1.6 1.3h8.4a1.6 1.6 0 0 0 1.6-1.2L20.5 8H6"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    marketing: '<path d="M4 10v4a1 1 0 0 0 1 1h2l5.5 4V5L7 9H5a1 1 0 0 0-1 1z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    customer: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 10.8-4.9"/><path d="M15 18l2 2 4-4.2"/>',
    production: '<path d="M2.5 20.5h19"/><path d="M3.5 20.5V10l5 3v-3l5 3V9.5"/><path d="M13.5 20.5V6h3.5l.8 14.5"/><path d="M18.5 9.5h2v11"/><path d="M6.5 17h1M10.5 17h1"/>',
    quality: '<path d="M12 2.8l2.3 1.7 2.9-.2.9 2.8 2.3 1.7-.9 2.7.9 2.7-2.3 1.7-.9 2.8-2.9-.2L12 21.2l-2.3-1.7-2.9.2-.9-2.8-2.3-1.7.9-2.7-.9-2.7 2.3-1.7.9-2.8 2.9.2z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
    inventory: '<path d="M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4z"/><path d="M3.8 7.4L12 12l8.2-4.6M12 12v9.2M7.9 5.1l8.2 4.6"/>',
    procurement: '<path d="M2 6h11v10H2zM13 9h4l3.5 3.8V16H13"/><circle cx="6" cy="17.8" r="1.8"/><circle cx="16.5" cy="17.8" r="1.8"/>',
    maintenance: '<path d="M14.8 5.2a4.6 4.6 0 0 0-5.7 5.9L3.7 16.5a1.9 1.9 0 0 0 2.7 2.7l5.4-5.4a4.6 4.6 0 0 0 5.9-5.7l-2.8 2.8-2.4-.4-.4-2.4z"/>',
    rnd: '<path d="M9 3h6M10 3v6.2L4.6 18.4A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.4-2.6L14 9.2V3"/><path d="M7 15h10"/>',
    bpm: '<rect x="3" y="3.5" width="6" height="5" rx="1"/><rect x="15" y="3.5" width="6" height="5" rx="1"/><rect x="15" y="15.5" width="6" height="5" rx="1"/><path d="M9 6h6M18 8.5v7M6 8.5V16a2 2 0 0 0 2 2h7"/>',
    it: '<rect x="3" y="3.5" width="18" height="7" rx="1.5"/><rect x="3" y="13.5" width="18" height="7" rx="1.5"/><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6"/>',
    data: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13"/><path d="M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5"/>',
    ai: '<rect x="6" y="6" width="12" height="12" rx="2.2"/><path d="M10 10h4v4h-4zM9 2.5V6M15 2.5V6M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5"/>',
    risk: '<path d="M12 2.8l7.5 3v5.6c0 4.6-3.2 8.1-7.5 9.8-4.3-1.7-7.5-5.2-7.5-9.8V5.8z"/><path d="M12 8.2v4.6M12 16h.01"/>',
    pulse: '<path d="M2.5 12h4l2.5-6 4 12 2.5-6h6"/>',
    steps: '<path d="M3 20h4.5v-4.5H12V11h4.5V6.5H21"/><path d="M3 20h18"/>',
    chip: '<rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9 1.8V5M15 1.8V5M9 19v3.2M15 19v3.2M1.8 9H5M1.8 15H5M19 9h3.2M19 15h3.2"/><path d="M9.5 12h5M12 9.5v5"/>',
    layers: '<path d="M12 3l9 4.8-9 4.8-9-4.8z"/><path d="M3 12l9 4.8 9-4.8M3 16.2L12 21l9-4.8"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.7 2.7L16.2 9.4"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    puzzle: '<path d="M9 3.5h3.2a1.8 1.8 0 1 1 3.6 0H19a1.5 1.5 0 0 1 1.5 1.5v3.2a1.8 1.8 0 1 0 0 3.6V15a1.5 1.5 0 0 1-1.5 1.5h-3.2a1.8 1.8 0 1 0-3.6 0H9A1.5 1.5 0 0 1 7.5 15v-3.2a1.8 1.8 0 1 1 0-3.6V5A1.5 1.5 0 0 1 9 3.5z"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    radar: '<path d="M12 2.5l9 6.5-3.4 10.5H6.4L3 9z"/><path d="M12 7.5l4.3 3.1-1.6 5H9.3l-1.6-5z"/><path d="M12 2.5V12M21 9l-9 3M17.6 19.5 12 12M6.4 19.5 12 12M3 9l9 3"/>',
    heat: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    alert: '<path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17h.01"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2V16h5v0c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    route: '<circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="5.5" r="2"/><path d="M7.5 18.5H16a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8.5"/>',
    gauge: '<path d="M4 17a8.5 8.5 0 1 1 16 0"/><path d="M12 13l4-4.5"/><circle cx="12" cy="13.5" r="1.2"/><path d="M4 17h16"/>',
    handshake: '<path d="M4 5.5h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V7A1.5 1.5 0 0 1 4 5.5z"/><path d="M16.5 9h3A1.5 1.5 0 0 1 21 10.5v6a1.5 1.5 0 0 1-1.5 1.5H18v2.5L15 18h-4a1.5 1.5 0 0 1-1.5-1.5V15"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
    download: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17"/>',
    phone: '<path d="M5 3.5h3.2l1.6 4.3-2.2 1.4a11.5 11.5 0 0 0 7.2 7.2l1.4-2.2 4.3 1.6V19a1.6 1.6 0 0 1-1.7 1.6A16.5 16.5 0 0 1 3.4 5.2 1.6 1.6 0 0 1 5 3.5z"/>',
    arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    back: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    beaker: '<path d="M8 3h8M9 3v5.5L5 18a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-4-9.5V3"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    shield: '<path d="M12 2.8l7.5 3v5.6c0 4.6-3.2 8.1-7.5 9.8-4.3-1.7-7.5-5.2-7.5-9.8V5.8z"/><path d="M8.6 12l2.4 2.4 4.4-4.6"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    dot: '<circle cx="12" cy="12" r="3"/>'
  };
  const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[n] || P.dot}</svg>`;
  const TYPE_ICON = { management: "flag", structure: "structure", process: "bpm", training: "hr", data: "data", infrastructure: "it", software: "grid", automation: "spark", ai: "ai" };

  /* ---------- score bands (presentation of engine scores) ---------- */
  const BANDS = [[20, "crit", "بحرانی"], [40, "weak", "ضعیف"], [60, "mid", "نیازمند بهبود"], [80, "ok", "مناسب"], [101, "good", "بالغ"]];
  const band = v => (has(v) ? BANDS.find(([hi]) => v < hi) : [0, "na", NA]);
  const meter = (v, target, cls = "") => `<div class="meter ${has(v) ? "" : "hatch"} ${cls}" role="img" aria-label="${has(v) ? fa(v) + " از ۱۰۰" : NA}"><i style="--v:${has(v) ? Math.max(0, Math.min(100, v)) : 0}%"></i>${has(target) ? `<u style="--t:${target}%"></u>` : ""}</div>`;
  const count = v => (has(v) ? `<b data-count="${Math.round(v)}">${fa(v)}</b>` : naSpan());

  /* ---------- load ---------- */
  let state = null;
  try { state = JSON.parse(demoParam ? sessionStorage.getItem("lx360.demo") : localStorage.getItem("lx360.state.v1")); } catch (e) { state = null; }
  if (!state || !state.completedAt) {
    root.innerHTML = `<section class="rp-wrap rp-empty"><h1>گزارشی برای نمایش وجود ندارد</h1><p>گزارش LignoX 360 فقط از پاسخ‌هایی ساخته می‌شود که روی همین مرورگر ثبت شده‌اند. ابتدا ارزیابی را کامل کنید.</p><p><a class="rp-btn gold" href="/360/">رفتن به LignoX 360</a></p></section>`;
    btn.textContent = "گزارشی وجود ندارد"; return;
  }
  const D = "/assets/v2/360/data/";
  Promise.all(["question-bank.v1.json", "capability-registry.v1.json", ({ "0.2.0": "model-config.v2.json", "0.2.1": "model-config.v3.json" }[state.modelVersion] || "model-config.v1.json")]
    .map(f => fetch(D + f + "?v=20261211b").then(r => { if (!r.ok) throw new Error(f); return r.json(); }))
    .concat(["solutions-domains.v1.json", "solutions-scan.v1.json"].map(f => fetch(D + f + "?v=20261211b").then(r => (r.ok ? r.json() : null)).catch(() => null))))
    .then(([bank, registry, config, solD, solQ]) => build(bank, registry, config, solD && solQ ? { d: solD, q: solQ } : null))
    .catch(err => { console.warn("LignoX 360 report:", err); root.innerHTML = `<section class="rp-wrap rp-empty"><h1>بارگذاری مدل ممکن نشد</h1><p>اتصال را بررسی کنید و صفحه را دوباره باز کنید.</p></section>`; btn.textContent = "خطا در بارگذاری"; });

  const slug = s => String(s || "Organization").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-").slice(0, 40) || "Organization";

  function build(bank, registry, config, solKB) {
    const r = LX.computeAll(bank, registry, config, state.intake, state.answers, { contactConsent: !!(state.lead && (state.lead.mobile || state.lead.email || state.lead.contact)) });
    if (r && r.erp && Array.isArray(r.erp.missing)) r.erp.missing = r.erp.missing.filter(m => m !== "حجم تراکنش‌ها و سفارش‌های ماهانه");
    const I = r.indices, T = bank.solutionTypes || {}, lead = state.lead || {}, intake = state.intake || {};
    const isDemo = demoParam || !!state.demo;
    const org = intake.orgName || lead.org || "سازمان مورد ارزیابی";
    const fname = `LignoX-360-${slug(intake.orgName || lead.org)}-${state.assessmentId}`;
    document.title = fname;
    const nameEl = document.getElementById("rpName"); if (nameEl) nameEl.textContent = `${org} — ${isDemo ? DEMO : "گزارش خصوصی"}`;
    const date = new Date(state.completedAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
    const optLabel = (k, v) => { const f = bank.intake && bank.intake[k]; const o = f && f.options && f.options.find(x => x[0] === v); return o ? o[1] : null; };
    const level = "Scan";
    const levelFa = "ارزیابی اولیه (Scan) — تک‌پاسخ‌دهنده";
    const target = r.target && has(r.target.score) ? r.target.score : null;
    const doms = Object.values(r.domains);
    const assessed = doms.filter(d => d.status !== "na");
    const okDoms = doms.filter(d => d.status === "ok");
    const naDoms = doms.filter(d => d.status === "na");
    const groups = (LX.DOMAIN_GROUPS || []).map(g => ({ ...g, list: g.domains.map(id => r.domains[id]).filter(d => d && d.status !== "na") })).filter(g => g.list.length);
    const grouped = new Set(groups.flatMap(g => g.list.map(d => d.id)));
    const rest = assessed.filter(d => !grouped.has(d.id)); if (rest.length) groups.push({ id: "other", name: "سایر حوزه‌ها", list: rest });
    const avg = a => { const v = a.filter(d => d.status === "ok").map(d => d.score); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const roleText = lead.position || optLabel("role", intake.role);
    let sol = null;
    try {
      const S = window.LX360Solutions;
      if (S && solKB) { const given = {}; Object.values(r.domains).forEach(d => { given[d.id] = d.status === "ok" && Number.isFinite(d.score) ? d.score : null; });
        sol = S.scan(solKB.q, solKB.d, S.scanRows(LX, bank, intake, state.answers), given, { intake, maturityLevel: r.maturity ? r.maturity.level : null }); }
    } catch (e) { sol = null; }
    const contactRows = [["نام و نام خانوادگی", lead.name], ["موبایل", lead.mobile], ["ایمیل", lead.email], ["استان و شهر", lead.city]].filter(x => x[1]);

    const SECTIONS = [["sum", "خلاصه مدیریتی"], ["sol", "راهکارهای عملی"], ["dom", "حوزه‌های ارزیابی"], ["heat", "نقشه حرارتی"], ["find", "یافته‌ها و فرضیه‌ها"], ["act", "اقدامات پیشنهادی"], ["erp", "ERP"], ["fit", "تناسب LignoX"], ["road", "نقشه راه"], ["kpi", "KPI و مشاوره"], ["rel", "اعتبار و محدودیت‌ها"], ["next", "گام بعدی"]];
    const sh = (n, icon, title, sub) => `<header class="rp-sh rv"><span class="num">${faD(String(n).padStart(2, "0"))}</span><div class="hd"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${ic(icon)}</header>`;

    /* ---------- index tiles ---------- */
    const IDX = [["OHI", "pulse"], ["OMI", "steps"], ["DMI", "chip"], ["ERI", "check"], ["ENI", "layers"], ["ARI", "spark"], ["LFI", "puzzle"], ["EGI", "eye"]];
    const nec = v => (v >= 65 ? "ضرورت بالا" : v >= 40 ? "ضرورت متوسط" : "ضرورت پایین");
    const tile = ([k, icon], i) => {
      const x = I[k]; if (!x) return "";
      const v = x.value, b = band(v);
      let foot = "";
      if (!has(v)) foot = x.status === "multi-respondent-only" ? `<span>نیازمند ارزیابی چندپاسخ‌دهنده</span><span class="chip vision">${VISION}</span>` : x.status === "not-applicable" ? `<span>برای این سازمان موضوعیت ندارد</span>` : `<span>پاسخ معتبر کافی ثبت نشد</span>`;
      else if (k === "ENI") foot = `<span class="chip gold">${nec(v)}</span>${has(x.complexity) ? `<span>پیچیدگی ${fa(x.complexity)}</span>` : ""}`;
      else if (k === "OMI" && r.maturity && r.maturity.level) foot = `<span class="chip gold">سطح ${fa(r.maturity.level)}</span><span>${t(r.maturity.name)}</span>`;
      else if (k === "ERI" && x.blockers && x.blockers.length) foot = `<span class="chip crit">${fa(x.blockers.length)} مانع حیاتی</span>`;
      else foot = `<span class="chip band b-${b[1]}">${b[2]}</span>`;
      return `<article class="rp-card rp-tile rv b-${k === "ENI" ? "mid" : b[1]}" style="--d:${(i % 4) * 0.06}s"><div class="top">${ic(icon)}<span class="code">${k}</span></div><div class="name">${t(x.name)}</div><div class="v">${has(v) ? count(v) + "<small>/۱۰۰</small>" : naSpan()}</div>${meter(v)}<div class="foot">${foot}</div></article>`;
    };

    /* ---------- domain cards ---------- */
    const DIMS = [["define", "تعریف"], ["measure", "سنجش"], ["execute", "اجرا"], ["improve", "بهبود"]];
    const domCard = (d, i) => {
      const v = d.status === "ok" ? d.score : null, b = band(v);
      return `<article class="rp-card rp-dom rv b-${b[1]}" style="--d:${(i % 3) * 0.05}s">
        <div class="hd"><span class="icw">${ic(d.id)}</span><div class="nm"><b>${t(d.name)}</b>${d.en ? `<span>${esc(d.en)}</span>` : ""}</div><div class="sc">${has(v) ? count(v) : naSpan()}</div></div>
        ${meter(v, target)}
        <dl class="rp-dims">${DIMS.map(([k, l]) => { const x = d.dims ? d.dims[k] : null; const bb = band(x); return `<div class="b-${bb[1]}"><dt>${l}</dt><dd class="${has(x) ? "" : "na"}">${has(x) ? fa(x) : NA}</dd></div>`; }).join("")}</dl>
        <div class="ft"><span class="chip band b-${b[1]}">${has(v) ? t(d.band || b[2]) : NA}</span>${d.critical && d.critical.length ? `<span class="chip crit">${ic("alert", "sm")}${fa(d.critical.length)} پاسخ بحرانی</span>` : ""}<span>${has(d.valid) && has(d.applicable) ? `${fa(d.valid)} از ${fa(d.applicable)} پاسخ معتبر` : ""}</span></div>
      </article>`;
    };

    /* ---------- heatmap ---------- */
    const heat = () => `<div class="rp-heat" role="table" aria-label="نقشه حرارتی حوزه‌ها در چهار بُعد"><div class="h" role="columnheader">حوزه</div>${[["define", "تعریف و مستندسازی"], ["measure", "اندازه‌گیری"], ["execute", "اجرا و هماهنگی"], ["improve", "بهبود و یادگیری"]].map(([, l]) => `<div class="h" role="columnheader">${l}</div>`).join("")}
      ${assessed.map(d => `<div class="r" role="rowheader">${ic(d.id)}${t(d.name)}</div>${DIMS.map(([k]) => { const x = d.dims ? d.dims[k] : null; const b = band(x); return `<div class="c b-${b[1]}" role="cell">${has(x) ? fa(x) : NA}</div>`; }).join("")}`).join("")}</div>
      <div class="rp-legend">${BANDS.map(([, c, l]) => `<span><i class="b-${c}"></i>${l}</span>`).join("")}<span><i class="b-na" style="background:repeating-linear-gradient(45deg,var(--rp-line) 0 2px,transparent 2px 4px)"></i>${NA}</span></div>`;

    /* ---------- findings ---------- */
    const finding = (f, i) => {
      const b = band(100 - f.severity);
      return `<article class="rp-card rp-find rv b-${b[1]}">
        <div class="rp-sev"><div class="rp-ring" style="--p:${f.severity}"><b>${fa(f.severity)}</b></div><small>شدت عارضه<br/>از ۱۰۰</small></div>
        <div>
          <h3>${faD(i + 1)}. ${t(f.title)}</h3>
          <div class="chips"><span class="chip gold">${ic(f.domain, "sm")}${t(f.domainName)}</span>${f.critical ? `<span class="chip crit">${ic("alert", "sm")}بحرانی</span>` : ""}${f.severityLabel ? `<span class="chip">${t(f.severityLabel)}</span>` : ""}</div>
          <p class="desc">${t(f.description)}</p>
          <div class="rp-kv3"><div>شدت<b>${fa(f.severity)}</b>${meter(f.severity, null, "b-crit")}</div><div>اثر (برآورد مدل)<b>${fa(f.impactScore)}</b>${meter(f.impactScore)}</div><div>فوریت (برآورد مدل)<b>${fa(f.urgency)}</b>${meter(f.urgency)}</div></div>
          <div class="rp-cols">
            <div><h4>${ic("doc")}شواهد از پاسخ‌ها</h4><ul class="rp-ev">${(f.evidence || []).map(e => `<li><span>${t(e.text)}</span><span class="chip">${t(e.answer)}</span></li>`).join("") || `<li><span>${NA}</span></li>`}</ul>
              ${f.missingInfo && f.missingInfo.length ? `<h4 style="margin-top:1rem">${ic("info")}اطلاعات ناقص</h4><ul class="rp-list">${f.missingInfo.map(m => `<li>${t(m)}</li>`).join("")}</ul>` : ""}</div>
            <div><h4>${ic("beaker")}ریشه‌های احتمالی <span class="chip hyp">فرضیه</span></h4><ul class="rp-list">${(f.hypotheses || []).map(h => `<li>${t(h)}</li>`).join("") || `<li>${NA}</li>`}</ul>
              <h4 style="margin-top:1rem">${ic("check")}اعتبارسنجی پیش از اقدام</h4><ul class="rp-list">${(f.validation || []).map(v => `<li>${t(v)}</li>`).join("")}</ul></div>
          </div>
          ${f.impact ? `<p class="rp-cap"><b>پیامد گزارش‌شده:</b> ${t(f.impact)}${f.frequency ? ` — <b>فراوانی:</b> ${t(f.frequency)}` : ""}</p>` : ""}
          ${f.solutions && f.solutions.length ? `<div class="rp-sol">${f.solutions.map(s => `<span class="chip">${ic(TYPE_ICON[s.type] || "dot", "sm")}${t(s.text)}</span>`).join("")}</div>` : ""}
        </div></article>`;
    };

    /* ---------- solutions by type ---------- */
    const TYPE_GROUPS = [["مدیریتی و ساختاری", "flag", ["management", "structure"]], ["فرایندی", "bpm", ["process"]], ["آموزشی", "hr", ["training"]], ["فناورانه (داده، زیرساخت، نرم‌افزار، اتوماسیون، AI)", "chip", ["data", "infrastructure", "software", "automation", "ai"]]];
    const byType = types => { const out = []; r.findings.forEach(f => (f.solutions || []).filter(s => types.includes(s.type)).forEach(s => out.push(s.text))); return [...new Set(out)]; };

    /* ---------- roadmap ---------- */
    const HZ = [[0, 7], [0, 30], [30, 90], [90, 180], [180, 365]];
    const items = (r.roadmap || []).map(x => ({ ...x, w: Array.isArray(x.window) && x.window.length === 2 ? x.window : HZ[Math.max(0, Math.min(4, x.horizonIndex || 0))] }));
    const maxDay = Math.max(30, ...items.map(x => x.w[1]));
    const span = [30, 60, 90, 180, 365].find(s => s >= maxDay) || maxDay;
    const ticks = [0, 1, 2, 3, 4, 5, 6].map(k => Math.round((span / 6) * k));
    const PH = LX.PHASES || {}; const phaseOrder = ["diagnosis", "pilot", "rollout", "sustain"];
    const prio = p => ({ P0: 0, P1: 1, P2: 2, P3: 3 }[p] ?? 4);
    const pIdx = x => { const i = phaseOrder.indexOf(x); return i < 0 ? 99 : i; };
    const phases = [...new Set(items.map(x => x.phase || "_"))].sort((a, b) => pIdx(a) - pIdx(b));
    const roadItem = x => `<div class="rp-item rv ${x.priority === "P0" ? "p0" : ""}">
      <div><div class="tt"><span class="chip ${x.priority === "P0" ? "crit" : "gold"} lt">${esc(x.priority || "—")}</span><b>${t(x.title)}</b></div>
      <div class="meta"><span>${ic("calendar")}${t(x.horizon || `روز ${x.w[0]} تا ${x.w[1]}`)}</span><span>${ic(TYPE_ICON[x.type] || "dot")}${t(T[x.type] || x.type || "")}</span><span>${ic("user")}${t(x.owner || "—")}</span><span>${ic("gauge")}${t(x.kpi || "—")}</span>${x.prerequisites && x.prerequisites !== "—" ? `<span>${ic("info")}پیش‌نیاز: ${t(x.prerequisites)}</span>` : ""}</div></div>
      <div class="rp-track" role="img" aria-label="بازه ${faD(x.w[0])} تا ${faD(x.w[1])} روز"><i style="--s:${(x.w[0] / span) * 100}%;--w:${((x.w[1] - x.w[0]) / span) * 100}%"></i></div></div>`;

    /* ---------- fit ---------- */
    const visionStatus = s => ["Planned", "In Development"].includes(s);
    const statusChip = (s, label) => visionStatus(s) ? `<span class="chip vision">${VISION} — ${t(label)}</span>` : s === "Available" ? `<span class="chip gold">${t(label)}</span>` : `<span class="chip">${t(label || s)}</span>`;
    const caps = [...new Map((r.fit.needs || []).flatMap(n => n.capabilities || []).map(c => [c.id, c])).values()];

    /* ---------- kpis ---------- */
    const kpis = [...new Set(r.findings.flatMap(f => f.kpis || []))].slice(0, 16);

    /* ---------- reliability rows (no confidence numbers) ---------- */
    const relStatus = { observed: "مشاهده‌شده", conditional: "مشروط", insufficient: NA };
    const relRows = Object.values(I).filter(x => x.reliability).map(x => { const a = x.reliability; return `<div class="rp-rel-row rv"><b>${t(x.name)} <span class="lt rp-muted rp-small">${esc(x.key)}</span></b><span class="chip">${relStatus[a.status] || t(a.status)}</span><span class="rp-small">${fa(a.evidence.valid)} از ${fa(a.evidence.applicable)} پاسخ معتبر</span><span class="rng">${a.range && has(a.range.min) ? (a.range.min === a.range.max ? "بدون عدم‌قطعیت ناشی از پاسخ‌های ناقص" : `دامنه ممکن ${fa(a.range.min)} تا ${fa(a.range.max)}`) : NA}</span></div>`; }).join("");

    const ohi = I.OHI ? I.OHI.value : null;
    const strengths = r.strengths || [];
    const tel = window.LIGNOX_CONTACT_TEL_FA || "";


    /* ---------- compact A4 brief (print only, ≤5 pages) ---------- */
    const bc = v => band(v)[1];
    const cell = v => `<td class="bb b-${bc(v)}">${has(v) ? fa(v) : `<span class="na">—</span>`}</td>`;
    const topFind = r.findings.slice(0, 4);
    const roadTop = items.slice().sort((a, b) => prio(a.priority) - prio(b.priority) || a.w[0] - b.w[0]).slice(0, 10);
    const domRows = assessed.slice().sort((a, b) => (b.status === "ok") - (a.status === "ok") || (a.score ?? 0) - (b.score ?? 0));
    const brief = `<section class="rp-brief print-only" aria-hidden="true">
  <header class="bf-head"><img src="/assets/p7/lignox-logo-sm.webp" alt="LignoX" width="94" height="30"/><div><b>گزارش عارضه‌یابی LignoX 360 — Scan رایگان</b><h1>${t(org)}</h1>
    <p>${date} · ${levelFa} · شناسه <span class="mono">${esc(state.assessmentId)}</span>${roleText ? ` · پاسخ‌دهنده: ${t(roleText)}` : ""}</p></div></header>
  ${isDemo ? `<p class="bf-demo"><b>${DEMO}</b> — همه اعداد این سند از یک سازمان فرضی است.</p>` : ""}
  ${contactRows.length ? `<p class="bf-model bf-contact">${contactRows.map(([l, v]) => `${l}: <bdi>${t(v)}</bdi>`).join(" · ")}</p>` : ""}
  <p class="bf-model">این گزارش دیدگاه یک پاسخ‌دهنده است، نه ممیزی.</p>
  <h2 class="bf-h">۱. خلاصه مدیریتی</h2>
  <div class="bf-idx">${IDX.map(([k]) => { const x = I[k]; if (!x) return ""; const v = x.value; return `<div class="b-${bc(v)}"><span>${t(x.name)} <i class="lt">${k}</i></span><b>${has(v) ? fa(v) : `<span class="na">${NA}</span>`}</b><small>${has(v) ? (k === "ENI" ? nec(v) : band(v)[2]) : x.status === "multi-respondent-only" ? "نیازمند چندپاسخ‌دهنده — " + VISION : x.status === "not-applicable" ? "موضوعیت ندارد" : NA}</small></div>`; }).join("")}</div>
  <div class="bf-2"><div><h3>جمع‌بندی صریح</h3><ol>${(r.statements || []).slice(0, 5).map(x => `<li>${t(x)}</li>`).join("") || `<li>${NA}</li>`}</ol></div>
    <div><h3>تشخیص‌ها</h3><dl class="bf-dl"><div><dt>سطح بلوغ</dt><dd>${r.maturity && r.maturity.level ? `سطح ${fa(r.maturity.level)} از ۵ — ${t(r.maturity.name)}` : NA}${r.target && r.target.level ? ` · هدف: سطح ${fa(r.target.level)}` : ""}</dd></div><div><dt>ERP</dt><dd>${t(r.erp.title)}</dd></div><div><dt>تناسب LignoX</dt><dd>${t(r.fit.title)}</dd></div><div><dt>مهم‌ترین عارضه‌ها</dt><dd>${r.findings.slice(0, 3).map(f => t(f.title)).join("؛ ") || "عارضه قابل توجهی دیده نشد"}</dd></div>${intake.concern ? `<div><dt>دغدغه اعلام‌شده</dt><dd>${t(intake.concern)}</dd></div>` : ""}</dl></div></div>
  ${r.criticalIssues.length ? `<h3>پاسخ‌های بحرانی</h3><ul class="bf-crit">${r.criticalIssues.slice(0, 6).map(c => `<li><b>${t(c.domainName)}:</b> ${t(c.text)} <span>(${t(c.answer)})</span></li>`).join("")}</ul>` : ""}
  <h2 class="bf-h bf-pb">۲. سه عارضه اصلی، اقدام فوری و برنامه ۳۰ روزه</h2>
  ${sol && window.LX360Solutions ? window.LX360Solutions.renderScanBrief(sol) : `<p>${NA}</p>`}
  <h2 class="bf-h">۳. ERP و تناسب LignoX</h2>
  <div class="bf-2"><div><h3>${t(r.erp.title)}</h3><p class="bf-kv">ضرورت ERP (ENI): <b>${fa(I.ENI && I.ENI.value)}</b> · آمادگی استقرار (ERI): <b>${fa(I.ERI && I.ERI.value)}</b></p><ul>${(r.erp.why || []).slice(0, 3).map(w => `<li>${t(w)}</li>`).join("")}</ul>${r.erp.next ? `<p><b>اقدام بعدی:</b> ${t(r.erp.next)}</p>` : ""}</div>
    <div><h3>${t(r.fit.title)}</h3><ul>${(r.fit.notes || []).slice(0, 3).map(n => `<li>${t(n)}</li>`).join("")}</ul><p class="bf-cap">قابلیت‌های برنامه‌ریزی‌شده با برچسب «${VISION}» مشخص‌اند و در پوشش نیاز حساب نمی‌شوند. بررسی سایر تأمین‌کنندگان نیز توصیه می‌شود.</p></div></div>
  <h2 class="bf-h bf-pb">۴. امتیاز حوزه‌ها و چهار بُعد بلوغ</h2>
  <p class="bf-cap">از ضعیف به قوی. ستون‌های بُعد: تعریف و مستندسازی، اندازه‌گیری، اجرا، بهبود. «—» یعنی پاسخ معتبر کافی نیست.${has(target) ? ` امتیاز هدف: ${fa(target)}.` : ""}</p>
  <table class="bf-tbl"><thead><tr><th>حوزه</th><th>امتیاز</th><th class="bf-mcol">وضعیت</th><th>تعریف</th><th>سنجش</th><th>اجرا</th><th>بهبود</th><th>پاسخ معتبر</th></tr></thead><tbody>
  ${domRows.map(d => { const v = d.status === "ok" ? d.score : null; return `<tr><th scope="row">${t(d.name)}</th><td class="bf-sc">${has(v) ? fa(v) : `<span class="na">${NA}</span>`}</td><td class="bf-mcol">${meter(v, target)}<small>${has(v) ? t(d.band || band(v)[2]) : ""}</small></td>${DIMS.map(([k]) => cell(d.dims ? d.dims[k] : null)).join("")}<td class="bf-n">${has(d.valid) && has(d.applicable) ? `${fa(d.valid)} از ${fa(d.applicable)}` : "—"}</td></tr>`; }).join("")}
  </tbody></table>
  ${naDoms.length ? `<p class="bf-cap">موضوعیت نداشت: ${naDoms.map(d => t(d.name)).join("، ")}.</p>` : ""}
  ${strengths.length ? `<p class="bf-cap"><b>نقاط قوت:</b> ${strengths.map(s => `${t(s.name)} (${fa(s.score)})`).join("، ")}</p>` : ""}
  <h2 class="bf-h">۵. یافته‌های اصلی، ریشه‌ها و اقدام</h2>
  ${topFind.length ? topFind.map((f, i) => `<article class="bf-find"><h3>${faD(i + 1)}. ${t(f.title)} <span>${t(f.domainName)} · شدت ${fa(f.severity)} از ۱۰۰${f.critical ? " · بحرانی" : ""}</span></h3>
    <p>${t(f.description)}</p>
    <div class="bf-2"><div><h4>شواهد از پاسخ‌ها</h4><ul>${(f.evidence || []).slice(0, 3).map(e => `<li>${t(e.text)} <span>— ${t(e.answer)}</span></li>`).join("") || `<li>${NA}</li>`}</ul></div>
    <div><h4>ریشه‌های احتمالی (فرضیه)</h4><ul>${(f.hypotheses || []).slice(0, 3).map(h => `<li>${t(h)}</li>`).join("") || `<li>${NA}</li>`}</ul></div></div>
    ${f.solutions && f.solutions.length ? `<p class="bf-sol"><b>اقدام پیشنهادی:</b> ${f.solutions.slice(0, 3).map(x => t(x.text)).join("؛ ")}</p>` : ""}</article>`).join("") : `<p>عارضه‌ای با شدت قابل توجه در پاسخ‌ها دیده نشد.</p>`}
  ${r.findings.length > topFind.length ? `<p class="bf-cap">${fa(r.findings.length - topFind.length)} یافته دیگر در نسخه آنلاین گزارش آمده است.</p>` : ""}
  <h2 class="bf-h bf-pb">۶. نقشه راه اقدامات اولویت‌دار</h2>
  ${roadTop.length ? `<table class="bf-tbl bf-road"><thead><tr><th>اولویت</th><th>اقدام</th><th>بازه</th><th>مسئول پیشنهادی</th><th>شاخص</th></tr></thead><tbody>${roadTop.map(x => `<tr><td class="lt">${esc(x.priority || "—")}</td><th scope="row">${t(x.title)}</th><td>${t(x.horizon || `روز ${x.w[0]} تا ${x.w[1]}`)}</td><td>${t(x.owner || "—")}</td><td>${t(x.kpi || "—")}</td></tr>`).join("")}</tbody></table>
  ${items.length > roadTop.length ? `<p class="bf-cap">${fa(items.length - roadTop.length)} اقدام دیگر در نسخه آنلاین گزارش آمده است.</p>` : ""}` : `<p>اقدامی برای نقشه راه استخراج نشد.</p>`}
  ${kpis.length ? `<h3>شاخص‌های پیشنهادی</h3><p class="bf-kpis">${kpis.slice(0, 10).map(k => `<span>${t(k)}</span>`).join("")}</p>` : ""}
  <h3>اعتبار و محدودیت‌ها</h3><ul class="bf-lim"><li>دیدگاه یک پاسخ‌دهنده، بدون تأیید با مستندات یا داده عملیاتی؛ عدد شاخص‌ها برآورد اولیه است.</li><li>پاسخ «نمی‌دانم» صفر حساب نمی‌شود و حوزه بدون داده «${NA}» است.</li><li>QC: در حال توسعه / تأییدنشده · AEIS: ${VISION} · پیشنهادهای AI فقط دستیارند و با تأیید انسانی اجرا می‌شوند.</li></ul>
</section>`;

    /* ---------- what Deep adds (screen + last page of the PDF) ---------- */
    const DEEP_ITEMS = ["۲۴۰ پرسش مبتنی بر رویه، سند و داده در ۲۰ حوزه سازمانی (Scan حدود ۴۷ پرسش دارد)", "تحلیل عملی هر حوزه: وضعیت فعلی با استناد به پاسخ‌ها، اثر بر تحویل، هزینه، کیفیت، نقدینگی و نیروی انسانی", "ریشه‌یابی مشکلات با فرضیه‌های ریشه‌ای و پرسش‌های شاهد", "موانع بحرانی با شدت، و تفکیک «تأییدشده» از «نیازمند داده بیشتر»", "ماتریس اولویت اثر × تلاش و وابستگی میان حوزه‌ها", "نقشه راه ۹۰ روزه به‌صورت گانت ۱۳ هفته‌ای", "جدول KPI با روش اندازه‌گیری، جهت مطلوب و مسئول", "هر اقدام با مسئول پیشنهادی، بازه زمانی و قدم اول", "ریشه‌یابی، نقشه راه تحول ۳۰ تا ۳۶۵ روزه، RACI و پیش‌نیازهای تحول دیجیتال", "گزارش حدود ۳۰ صفحه A4، قابل ذخیره به PDF"];
    const deepSec = `<section class="rp-sec rp-deepx" id="s-deep" aria-labelledby="deepx-h">
  <div class="dx-in"><div class="dx-main"><p class="dx-k">LignoX 360 Deep</p><h2 id="deepx-h">در نسخه Deep چه چیزهایی بررسی می‌شود؟</h2>
    <p class="dx-lede">این Scan تصویر اولیه است. Deep برای تصمیم‌گیری عملی ساخته شده: هر حوزه با تحلیل عملی، ریشه‌یابی و گام‌های اجرایی.</p>
    <ul class="dx-list">${DEEP_ITEMS.map(x => `<li>${x}</li>`).join("")}</ul></div>
  <div class="dx-buy"><span>هزینه ارزیابی Deep</span><b data-deep-price>۲٬۹۵۰٬۰۰۰ تومان</b><small>فعال‌سازی با کد پس از پرداخت</small><span class="dx-acts no-print"><button type="button" class="rp-btn lx-btn-deep" data-deep-buy aria-haspopup="dialog">خرید اعتبار Deep</button><a class="rp-btn" href="/360/deep/">جزئیات و فعال‌سازی ${ic("arrow", "sm")}</a></span><span class="print-only dx-url lt">lignox.ir/360/deep</span></div></div>
</section>`;
    root.innerHTML = `
<section class="rp-print-cover print-only" aria-hidden="true">
  <div class="cv-top"><img src="/assets/p7/logo-lignox.webp" alt="LignoX" /><span class="en">ENTERPRISE DIAGNOSTIC — LIGNOX 360</span></div>
  <div class="cv-mid">
    <div class="cv-kicker">گزارش عارضه‌یابی سازمان — LignoX 360 ${level}</div>
    <h1>${t(org)}</h1>
    <p class="cv-sub">${levelFa} — تشخیص پیش از تجویز</p>
    ${isDemo ? `<span class="cv-demo">${DEMO} — این گزارش از یک سازمان فرضی ساخته شده است</span>` : ""}
  </div>
  <ol class="cv-toc">${SECTIONS.map(s => `<li>${s[1]}</li>`).join("")}</ol>
  <div class="cv-score">
    <div class="cv-g"><div class="pc" dir="ltr" data-pchart="gauge" data-w="300" data-h="230"></div><div class="val">${has(ohi) ? `<b>${fa(ohi)}</b><small>از ۱۰۰</small><small>سلامت سازمان</small>` : `<span class="na">${NA}</span>`}</div></div>
    <dl><div><dt>تاریخ ارزیابی</dt><dd>${date}</dd></div><div><dt>سطح ارزیابی</dt><dd>${level} — ارزیابی اولیه</dd></div><div><dt>سطح بلوغ</dt><dd>${r.maturity && r.maturity.level ? `سطح ${fa(r.maturity.level)} — ${t(r.maturity.name)}` : NA}</dd></div><div><dt>شناسه گزارش</dt><dd class="mono">${esc(state.assessmentId)}</dd></div>${roleText ? `<div><dt>نقش پاسخ‌دهنده</dt><dd>${t(roleText)}</dd></div>` : ""}<div><dt>حوزه‌های ارزیابی‌شده</dt><dd>${fa(okDoms.length)} حوزه — ${fa(r.asked)} سؤال</dd></div></dl>
  </div>
  <div class="cv-foot"><span>محرمانه — تهیه‌شده برای سازمان مورد ارزیابی — ساخته‌شده فقط در مرورگر کاربر</span><span class="lt">lignox.ir</span></div>
</section>

<section class="rp-hero">
  <div class="rp-wrap rp-hero-in">
    <div>
      <div class="rp-eyebrow rv"><span class="chip gold">${ic("radar", "sm")}LignoX 360 — ${level}</span>${isDemo ? `<span class="chip demo">${DEMO}</span>` : ""}<span class="en">DIAGNOSIS BEFORE PRESCRIPTION</span></div>
      <h1 class="rv" style="--d:.06s">${t(org)}</h1>
      <p class="sub rv" style="--d:.12s">گزارش عارضه‌یابی سازمان — ${levelFa}. ${t(r.label || "")}</p>
      <dl class="rp-meta rv" style="--d:.18s"><div><dt>تاریخ ارزیابی</dt><dd>${date}</dd></div><div><dt>سطح ارزیابی</dt><dd>${level} — اولیه</dd></div><div><dt>حوزه‌های ارزیابی‌شده</dt><dd>${fa(okDoms.length)} از ${fa(doms.length)}</dd></div><div><dt>شناسه گزارش</dt><dd class="mono">${esc(state.assessmentId)}</dd></div></dl>
      ${isDemo ? `<div class="rp-demo-bar rv" style="--d:.24s">${ic("info")}<span><b>${DEMO}</b> — این گزارش از پاسخ‌های یک سازمان فرضی ساخته شده و فقط برای آشنایی با خروجی است. <a href="/360/">شروع ارزیابی واقعی</a></span></div>` : ""}
    </div>
    <aside class="rp-score rv" style="--d:.15s" aria-label="خلاصه آمادگی">
      <div class="lbl"><span>شاخص سلامت سازمان</span><span class="lt">OHI</span></div>
      <div class="rp-gauge"><div class="ch" data-chart="gauge" dir="ltr"></div><div class="val">${has(ohi) ? `${count(ohi)}<small>از ۱۰۰ — ${band(ohi)[2]}</small>` : `<span class="na">${NA}</span>`}</div></div>
      <dl class="mini"><div><dt>سطح بلوغ</dt><dd>${r.maturity && r.maturity.level ? `${fa(r.maturity.level)} از ۵ — ${t(r.maturity.name)}` : NA}</dd></div><div><dt>عارضه‌های اولویت‌دار</dt><dd>${fa(r.findings.length)} مورد${r.criticalIssues.length ? ` — ${fa(r.criticalIssues.length)} پاسخ بحرانی` : ""}</dd></div></dl>
    </aside>
  </div>
</section>

<nav class="rp-nav no-print" aria-label="بخش‌های گزارش"><ol>${SECTIONS.map(([id, l]) => `<li><a href="#s-${id}">${l}</a></li>`).join("")}</ol></nav>

<div class="rp-wrap">
${brief}
${isDemo ? `<p class="rp-demo-print print-only"><b>${DEMO}</b> — همه اعداد این سند از یک سازمان فرضی است.</p>` : ""}

<section class="rp-sec" id="s-sum">
  ${sh(1, "grid", "خلاصه مدیریتی", "هشت شاخص مستقل؛ هر شاخص جداگانه از پاسخ‌ها محاسبه می‌شود و عدد یکی دیگری را توضیح نمی‌دهد.")}
  <div class="rp-idx">${IDX.map(tile).join("")}</div>
  <div class="rp-grid g2" style="margin-top:1rem">
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("doc")}جمع‌بندی صریح</h3><ul class="rp-list num">${(r.statements || []).map(s => `<li>${t(s)}</li>`).join("") || `<li>${NA}</li>`}</ul>
      ${intake.concern ? `<p class="rp-note"><b>دغدغه اعلام‌شده:</b> ${t(intake.concern)}</p>` : ""}</div>
    <div class="rp-grid">
      <div class="rp-card rp-verdict rv">${ic("layers")}<div><h4>تشخیص ERP</h4><p>${t(r.erp.title)}</p></div></div>
      <div class="rp-card rp-verdict rv">${ic("puzzle")}<div><h4>تناسب LignoX</h4><p>${t(r.fit.title)}</p></div></div>
      <div class="rp-card rp-verdict rv">${ic("alert")}<div><h4>مهم‌ترین عارضه‌ها</h4><p>${r.findings.slice(0, 3).map(f => t(f.title)).join("؛ ") || "عارضه قابل توجهی دیده نشد"}</p></div></div>
    </div>
  </div>
  <h3 class="rp-h3 rv">${ic("steps")}سطح بلوغ سازمانی</h3>
  ${r.maturity && r.maturity.level ? `<div class="rp-ladder rv">${["واکنشی", "ابتدایی و وابسته به افراد", "استانداردشده", "مدیریت‌شده و داده‌محور", "بهینه‌شده و هوشمند"].map((n, i) => `<div class="rp-step ${i + 1 === r.maturity.level ? "cur" : ""} ${r.target && i + 1 === r.target.level && i + 1 !== r.maturity.level ? "tgt" : ""}" style="--h:${i}"><span class="n">سطح ${fa(i + 1)}</span><b>${n}</b>${i + 1 === r.maturity.level ? `<span class="tag chip gold">وضعیت فعلی</span>` : r.target && i + 1 === r.target.level ? `<span class="tag chip">هدف</span>` : ""}</div>`).join("")}</div>
  <p class="rp-cap">سطح هدف: ${r.target && r.target.level ? fa(r.target.level) : NA}${has(target) ? ` (امتیاز ${fa(target)})` : ""} ${r.target && r.target.source === "user" ? "— انتخاب پاسخ‌دهنده" : "— پیش‌فرض مدل"}</p>` : `<p class="rp-note">${NA}</p>`}
  ${r.criticalIssues.length ? `<h3 class="rp-h3 rv">${ic("alert")}پاسخ‌های بحرانی (فارغ از میانگین‌ها)</h3><div class="rp-card rv"><ul class="rp-ev rp-critical">${r.criticalIssues.map(c => `<li><span><b>${t(c.domainName)}:</b> ${t(c.text)}</span><span class="chip crit">${t(c.answer)}</span></li>`).join("")}</ul></div>` : ""}
  <h3 class="rp-h3 rv">${ic("structure")}مشخصات سازمان</h3>
  <div class="rp-tbl-w rv"><table class="rp-tbl"><tbody>${contactRows.map(([l, v]) => `<tr><th scope="row">${l}</th><td><bdi>${t(v)}</bdi></td></tr>`).join("")}${["industry", "businessType", "employees", "branches", "units", "productionType", "software"].filter(k => bank.intake && bank.intake[k]).map(k => `<tr><th scope="row">${t(bank.intake[k].label)}</th><td>${k === "software" && Array.isArray(intake.softwareList) && intake.softwareList.length ? intake.softwareList.map(v => t(optLabel(k, v) || v)).join("، ") : k === "productionType" && Array.isArray(intake.productionTypes) && intake.productionTypes.length ? intake.productionTypes.map(v => t(optLabel(k, v) || v)).join("، ") : optLabel(k, intake[k]) ? t(optLabel(k, intake[k])) : NA}</td></tr>`).join("")}</tbody></table></div>
</section>

<section class="rp-sec" id="s-sol">
  ${sh(2, "bulb", "راهکارهای عملی: سه عارضه اصلی و برنامه ۳۰ روزه", "از ضعیف‌ترین حوزه‌ها و پاسخ‌ها، با توجه به صنعت، اندازه و سطح بلوغ سازمان؛ راهنمای اقدام است و باید در جلسه مدیریت تأیید شود.")}
  <div class="rp-card rv sx-card">${sol && window.LX360Solutions ? window.LX360Solutions.renderScan(sol) : `<p class="rp-note">${NA}</p>`}</div>
</section>

<section class="rp-sec pb" id="s-dom">
  ${sh(3, "radar", "حوزه‌های ارزیابی‌شده", `${fa(okDoms.length)} حوزه با پاسخ معتبر. خط‌چین/نشانگر عمودی = امتیاز هدف${has(target) ? ` (${fa(target)})` : ""}.`)}
  <div class="rp-grid g2 rp-pair">
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("radar")}نمای راداری: وضعیت فعلی در برابر هدف</h3><div class="rp-chart" data-chart="radar" dir="ltr"></div><div class="pc" dir="ltr" data-pchart="radar" data-w="760" data-h="420"></div></div>
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("steps")}رتبه‌بندی حوزه‌ها</h3><div class="rp-chart" data-chart="bars" dir="ltr"></div><div class="pc" dir="ltr" data-pchart="bars" data-w="760" data-h="${Math.max(200, okDoms.length * 16 + 40)}"></div></div>
  </div>
  ${groups.map(g => `<div class="rp-group"><h3 class="rv">${ic(g.id === "governance" ? "hr" : g.id === "commercial" ? "finance" : g.id === "operations" ? "production" : g.id === "digital" ? "chip" : "grid")}${t(g.name)}<span class="avg">میانگین گروه: ${fa(avg(g.list))}</span></h3><div class="rp-grid g3">${g.list.map(domCard).join("")}</div></div>`).join("")}
  ${naDoms.length ? `<p class="rp-note">حوزه‌هایی که برای این سازمان موضوعیت نداشتند و ارزیابی نشدند: ${naDoms.map(d => t(d.name)).join("، ")}.</p>` : ""}
</section>

<section class="rp-sec" id="s-heat">
  ${sh(4, "heat", "نقشه حرارتی چهار بُعد بلوغ", "هر حوزه در چهار بُعد تعریف، اندازه‌گیری، اجرا و بهبود. خانه‌های هاشورخورده یعنی پاسخ معتبر کافی برای آن بُعد ثبت نشده است.")}
  <div class="rp-card rv">${heat()}</div>
</section>

<section class="rp-sec pb" id="s-find">
  ${sh(5, "alert", "یافته‌ها، شواهد و فرضیه‌ها", "عارضه‌ها به ترتیب شدت. ریشه‌ها فرضیه‌اند، نه علت قطعی؛ پیش از اقدام با داده و گفت‌وگو اعتبارسنجی شوند.")}
  ${r.findings.length ? `<div class="rp-card rv" style="margin-bottom:1rem"><h3 class="rp-h3" style="margin-top:0">${ic("target")}ماتریس اثر و فوریت</h3><div class="rp-chart" data-chart="matrix" dir="ltr"></div><div class="pc" dir="ltr" data-pchart="matrix" data-w="680" data-h="320"></div><ol class="rp-mlist">${r.findings.map(f => `<li><b>${t(f.title)}</b><span>اثر ${fa(f.impactScore)} — فوریت ${fa(f.urgency)}</span></li>`).join("")}</ol><p class="rp-cap">اثر و فوریت برآورد مدل بر پایه شدت و بحرانی‌بودن پاسخ‌ها هستند؛ فراوانی و اثر مالی واقعی در ارزیابی تخصصی سنجیده می‌شود.</p></div>` : ""}
  ${r.findings.map(finding).join("") || `<div class="rp-card"><p>عارضه‌ای با شدت قابل توجه در پاسخ‌ها دیده نشد.</p></div>`}
  <h3 class="rp-h3 rv">${ic("shield")}نقاط قوت</h3>
  ${strengths.length ? `<div class="rp-grid g-auto">${strengths.map(s => `<div class="rp-strength rv">${ic(s.domain)}<span>${t(s.name)}</span><b>${fa(s.score)}</b></div>`).join("")}</div>` : `<p class="rp-note">حوزه‌ای با امتیاز ۷۰ یا بیشتر و بدون پاسخ بحرانی دیده نشد.</p>`}
</section>

<section class="rp-sec" id="s-act">
  ${sh(6, "bulb", "فرصت‌های بهبود و اقدامات پیشنهادی", "اقدامات استخراج‌شده از یافته‌ها، دسته‌بندی‌شده بر اساس نوع مداخله.")}
  <div class="rp-grid g2">
    ${TYPE_GROUPS.map(([l, icon, types]) => { const list = byType(types); return `<div class="rp-card rp-type rv"><h4>${ic(icon)}${l}<span class="chip gold">${fa(list.length)} اقدام</span></h4>${list.length ? `<ul class="rp-list">${list.map(x => `<li>${t(x)}</li>`).join("")}</ul>` : `<p class="rp-muted rp-small">اقدامی در این دسته از پاسخ‌ها استخراج نشد.</p>`}</div>`; }).join("")}
  </div>
  ${Object.keys(r.solutionsDistribution || {}).length ? `<div class="rp-card rv" style="margin-top:1rem"><h3 class="rp-h3" style="margin-top:0">${ic("gauge")}ترکیب انواع اقدام</h3><div class="rp-chart" data-chart="donut" dir="ltr"></div><div class="pc" dir="ltr" data-pchart="donut" data-w="680" data-h="250"></div><p class="rp-cap">سهم انواع اقدام در پیشنهادها؛ نه درصد تضمینی حل مسئله.</p></div>` : ""}
</section>

<section class="rp-sec pb" id="s-erp">
  ${sh(7, "layers", "ضرورت و آمادگی ERP", "ضرورت ERP با آمادگی استقرار یکی نیست؛ هر دو جداگانه سنجیده می‌شوند.")}
  <div class="rp-grid g2">
    <div class="rp-card rv">
      <div class="rp-verdict">${ic("layers", "lg")}<div><h4>نتیجه</h4><p>${t(r.erp.title)}</p></div></div>
      <div class="rp-kv3" style="grid-template-columns:1fr 1fr;margin-top:1.2rem"><div>ضرورت ERP (ENI)<b>${fa(I.ENI && I.ENI.value)}</b>${meter(I.ENI && I.ENI.value)}</div><div>آمادگی استقرار (ERI)<b>${fa(I.ERI && I.ERI.value)}</b>${meter(I.ERI && I.ERI.value)}</div></div>
      <h4 class="rp-h3">${ic("info")}چرا؟</h4><ul class="rp-list">${(r.erp.why || []).map(w => `<li>${t(w)}</li>`).join("") || `<li>${NA}</li>`}</ul>
      ${I.ERI && I.ERI.blockers && I.ERI.blockers.length ? `<h4 class="rp-h3">${ic("alert")}موانع حیاتی آمادگی</h4><ul class="rp-list">${I.ERI.blockers.map(x => `<li>${t(x)}</li>`).join("")}</ul>` : ""}
    </div>
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("target")}موقعیت سازمان: ضرورت × آمادگی</h3><div class="rp-chart" data-chart="erp" dir="ltr"></div><div class="pc" dir="ltr" data-pchart="erp" data-w="560" data-h="380"></div></div>
  </div>
  <div class="rp-grid g2" style="margin-top:1rem">
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("route")}گزینه‌های جایگزین و مکمل</h3>${(r.alternatives || []).length ? r.alternatives.map(a => `<div class="rp-hbar b-${band(a.value)[1]}"><span class="lbl">${t(a.name)}</span>${meter(a.value)}<span class="end">${t(a.suitability)}</span></div>`).join("") : `<p>${NA}</p>`}</div>
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("info")}برای تصمیم قطعی کم است</h3><ul class="rp-list">${(r.erp.missing || []).map(w => `<li>${t(w)}</li>`).join("") || `<li>—</li>`}</ul>
      ${r.erp.next ? `<p class="rp-note"><b>اقدام بعدی:</b> ${t(r.erp.next)}</p>` : ""}</div>
  </div>
  ${r.erp.evidence && r.erp.evidence.length ? `<h3 class="rp-h3 rv">${ic("doc")}شواهد</h3><div class="rp-card rv"><ul class="rp-list">${r.erp.evidence.map(w => `<li>${t(w)}</li>`).join("")}</ul></div>` : ""}
</section>

<section class="rp-sec" id="s-fit">
  ${sh(8, "puzzle", "تناسب LignoX و محدودیت‌ها", "فقط قابلیت‌های «عملیاتی» و «نسخه اولیه» به‌عنوان پوشش نیاز محاسبه می‌شوند. موارد برنامه‌ریزی‌شده با برچسب «چشم‌انداز» مشخص شده‌اند.")}
  <div class="rp-card rp-verdict rv">${ic("puzzle", "lg")}<div><h4>نتیجه</h4><p>${t(r.fit.title)}${has(r.fit.coverage) ? `` : ""}</p></div></div>
  ${(r.fit.notes || []).length ? `<ul class="rp-list rv" style="margin-top:1rem">${r.fit.notes.map(n => `<li>${t(n)}</li>`).join("")}</ul>` : ""}
  ${(r.fit.needs || []).length ? `<h3 class="rp-h3 rv">${ic("target")}پوشش نیازهای تشخیص‌داده‌شده</h3><div class="rp-card rv">${r.fit.needs.map(n => `<div class="rp-hbar b-${n.coverage >= 1 ? "good" : n.coverage > 0 ? "mid" : "na"}"><span class="lbl">${n.critical ? `${ic("alert", "sm")} ` : ""}${t(n.name)}</span>${meter(Math.round(n.coverage * 100))}<span class="end">${statusChip(n.status, n.statusLabel)}</span></div>`).join("")}</div>` : `<p class="rp-note">نیاز نرم‌افزاری مشخصی برای سنجش تناسب تشخیص داده نشد.</p>`}
  ${caps.length ? `<h3 class="rp-h3 rv">${ic("grid")}قابلیت‌های مرتبط، محدودیت‌ها و پیش‌نیازها</h3><div class="rp-tbl-w rv"><table class="rp-tbl"><thead><tr><th>قابلیت</th><th>وضعیت</th><th>محدودیت</th><th>پیش‌نیاز</th></tr></thead><tbody>${caps.map(c => `<tr><td>${t(c.name)}</td><td>${statusChip(c.status, c.statusLabel)}</td><td>${t(c.limitations)}</td><td>${t(c.prerequisites)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  <p class="rp-note">بررسی سایر تأمین‌کنندگان ERP و نرم‌افزارهای تخصصی توصیه می‌شود. این بخش مقایسه بازار نیست.</p>
</section>

<section class="rp-sec pb" id="s-road">
  ${sh(9, "route", "نقشه راه اقدامات اولویت‌دار", `${fa(items.length)} اقدام، مرتب‌شده بر اساس فاز، اولویت و زمان شروع. طول بازه‌ها تقریبی است.`)}
  ${items.length ? `<div class="rp-road">${phases.map(ph => { const list = items.filter(x => (x.phase || "_") === ph).sort((a, b) => prio(a.priority) - prio(b.priority) || a.w[0] - b.w[0] || a.w[1] - b.w[1]); return `
    <div class="rp-phase rv"><span class="dot">${ic(ph === "diagnosis" ? "eye" : ph === "pilot" ? "beaker" : ph === "rollout" ? "route" : ph === "sustain" ? "gauge" : "flag")}</span><div><b>${t(PH[ph] || (ph === "_" ? "اقدامات" : ph))}</b><br/><span>${fa(list.length)} اقدام</span></div></div>
    <div class="rp-axis"><span class="lbl">اقدام — مسئول پیشنهادی — KPI</span><div class="ticks">${ticks.map(d => `<span style="--x:${(d / span) * 100}%">${d === 0 ? "روز ۰" : faD(d)}</span>`).join("")}</div></div>
    ${list.map(roadItem).join("")}`; }).join("")}</div>` : `<p class="rp-note">اقدامی برای نقشه راه استخراج نشد.</p>`}
</section>

<section class="rp-sec" id="s-kpi">
  ${sh(10, "gauge", "KPIهای پیشنهادی و خدمات مشاوره‌ای", "شاخص‌هایی که پیشرفت اقدامات را قابل سنجش می‌کنند و خدماتی که با یافته‌ها متناسب‌اند.")}
  ${kpis.length ? `<div class="rp-grid g-auto">${kpis.map(k => `<div class="rp-kpi rv">${ic("gauge")}${t(k)}</div>`).join("")}</div>` : `<p class="rp-note">${NA}</p>`}
  <h3 class="rp-h3 rv">${ic("handshake")}خدمات مشاوره‌ای پیشنهادی</h3>
  ${r.consulting.length ? `<div class="rp-grid g2">${r.consulting.map(c => `<div class="rp-card rp-svc rv"><h4>${ic("handshake")}${t(c.name)}</h4><div class="dom">حوزه‌های مرتبط: ${t((c.domains || []).join("، "))}</div><ul class="rp-list">${(c.items || []).map(x => `<li>${t(x)}</li>`).join("")}</ul></div>`).join("")}</div>` : `<p class="rp-note">نیاز مشاوره‌ای مشخصی از این پاسخ‌ها استخراج نشد.</p>`}
  ${(r.referrals || []).length ? `<h3 class="rp-h3">${ic("user")}ارجاع به متخصص</h3><ul class="rp-list">${r.referrals.map(x => `<li>${t(x)}</li>`).join("")}</ul>` : ""}
</section>

<section class="rp-sec" id="s-rel">
  ${sh(11, "shield", "اعتبار شاخص‌ها و محدودیت‌ها", "پوشش پاسخ‌ها و دامنه ممکن هر شاخص تصمیم.")}
  ${relRows ? `<div class="rp-rel">${relRows}</div>` : ""}
  <div class="rp-grid g2" style="margin-top:1rem">
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("info")}ملاحظات این ارزیابی</h3><ul class="rp-list">${(r.confidence && r.confidence.reasons || []).map(x => `<li>${t(x)}</li>`).join("")}<li>این ارزیابی بر دیدگاه یک پاسخ‌دهنده تکیه دارد و با مستندات یا داده عملیاتی تأیید نشده است.</li><li>اعداد در حد برآورد اولیه‌اند؛ تفاوت‌های کوچک (مثلاً ۵ واحد) معنادار تلقی نشوند.</li></ul></div>
    <div class="rp-card rv"><h3 class="rp-h3" style="margin-top:0">${ic("alert")}ناسازگاری‌های احتمالی در پاسخ‌ها</h3>${r.confidence && r.confidence.contradictions && r.confidence.contradictions.length ? `<ul class="rp-list">${r.confidence.contradictions.map(c => `<li>${t(c.text)}</li>`).join("")}</ul>` : `<p class="rp-muted rp-small">ناسازگاری آشکاری میان پاسخ‌ها شناسایی نشد.</p>`}
      <p class="rp-note">ماتریس ریسک (احتمال × شدت) و شاخص شکاف ادراک به داده رخداد و چند پاسخ‌دهنده نیاز دارند و در این گزارش با داده فرضی ساخته نشده‌اند. <span class="chip vision">${VISION}</span></p></div>
  </div>
</section>

<section class="rp-sec" id="s-next">
  <div class="rp-cta rv">
    <h2>گام بعدی: از تشخیص اولیه تا تصمیم مطمئن</h2>
    <p>این گزارش تصویر اولیه از دید یک پاسخ‌دهنده است. برای اعتبارسنجی فرضیه‌ها با داده واقعی و طراحی اجرای اقدامات، یکی از مسیرهای زیر را انتخاب کنید.</p>
    <div class="rp-grid g3">
      <div class="opt">${ic("handshake")}<h3>جلسه مشاوره تخصصی</h3><p>مرور یافته‌ها با مشاور، اعتبارسنجی ریشه‌ها و اولویت‌بندی اقدامات ${fa(Math.min(items.length, 30))}‌گانه نقشه راه.</p><a class="rp-btn gold" href="/consulting/">درخواست مشاوره ${ic("arrow", "sm")}</a></div>
      <div class="opt">${ic("grid")}<h3>دمو LignoX</h3><p>بررسی قابلیت‌های عملیاتی مرتبط با نیازهای تشخیص‌داده‌شده، روی سناریوی سازمان شما.</p><a class="rp-btn" href="/contact/">درخواست دمو ${ic("arrow", "sm")}</a></div>
      <div class="opt">${ic("radar")}<h3>ارزیابی تخصصی Deep · ۲۴۰ سؤال</h3><p>Scan رایگان شما حدود ۴۷ سؤال داشت؛ Deep با ۲۴۰ سؤال در ۲۰ حوزه، ۹ نمودار تحلیلی، موانع بحرانی و نقشه راه ۹۰ روزه برای تصمیم دقیق‌تر.</p><a class="rp-btn lx-btn-deep" href="/360/deep/">ارزیابی تخصصی Deep ${ic("arrow", "sm")}</a></div>
    </div>
    <p class="print-only">${ic("phone", "sm")} تماس: <span class="lt">${tel}</span> — وب‌سایت: <span class="lt">lignox.ir/consulting</span> — <span class="lt">lignox.ir/contact</span></p>
  </div>
  <div class="rp-colophon"><span>شناسه گزارش: <span class="mono">${esc(state.assessmentId)}</span></span><span>مدل: <span class="mono">${esc(r.modelId)} ${esc(r.modelVersion)}</span> — bank <span class="mono">${esc(r.bankVersion)}</span> — registry <span class="mono">${esc(r.registryVersion)}</span></span><span>این گزارش در مرورگر شما ساخته شده است${isDemo ? " و چون داده نمایشی است برای کسی ارسال نمی‌شود" : ""}.</span>${tel ? `<span>${ic("phone", "sm")} <span class="lt">${tel}</span></span>` : ""}</div>
</section>
${deepSec}
</div>`;

    if (window.LX360Site) window.LX360Site.price(root);
    pageRules(org, isDemo);
    charts(r, target, okDoms, T);
    motion();
    sectionSpy();
    btn.disabled = false; btn.innerHTML = `${ic("download", "sm")}<span>دانلود PDF</span>`;
    btn.addEventListener("click", () => { finishCounters(); window.print(); });
    html.dataset.ready = "1";
  }

  /* ---------- running header / footer for print (Persian page numbers) ---------- */
  function pageRules(org, isDemo) {
    const q = s => '"' + String(s).replace(/["\\]/g, "").replace(/\s+/g, " ").slice(0, 96) + '"';
    const box = 'font-family: Vazirmatn, Tahoma, sans-serif; font-size: 7.5pt; color: #6b5e4c;';
    const st = document.createElement("style");
    st.media = "print";
    const logo = 'image-set(url("/assets/p7/lignox-logo-sm.webp") 4x)';
    st.textContent = `@page { @top-center { content: ${logo}; vertical-align: middle; } @bottom-center { content: "lignox.ir"; ${box} font-weight: 700; color: #7d561c; direction: ltr; vertical-align: middle; } @bottom-left { content: "صفحه " counter(page, persian) " از " counter(pages, persian); ${box} vertical-align: middle; } }`;
    document.head.appendChild(st);
  }

  /* ---------- charts (ECharts, SVG) ---------- */
  function charts(r, target, okDoms, T) {
    if (!window.echarts) { document.querySelectorAll("[data-chart]").forEach(el => { el.classList.add("na-chart"); el.textContent = "نمودار بارگذاری نشد"; }); return; }
    const cssv = n => getComputedStyle(document.body).getPropertyValue(n).trim();
    const screenPal = () => ({ ink: cssv("--rp-ink"), muted: cssv("--rp-muted"), line: cssv("--rp-line"), soft: cssv("--rp-line-soft"), gold: cssv("--rp-gold"), surface: cssv("--rp-surface"), bg: cssv("--rp-bg"), crit: cssv("--rp-crit"), weak: cssv("--rp-weak"), mid: cssv("--rp-mid"), ok: cssv("--rp-ok"), good: cssv("--rp-good"), na: cssv("--rp-na"), light: html.dataset.lxTheme === "light" });
    const paper = { ink: "#1f1a14", muted: "#5a4f41", line: "#cdbfa8", soft: "#e9e0d2", gold: "#9a6b22", surface: "#ffffff", bg: "#ffffff", crit: "#a3281d", weak: "#b4581d", mid: "#9a6b22", ok: "#5b7a23", good: "#23683a", na: "#8a7f70", light: true };
    const coverPal = { ...paper, ink: "#faf4e9", muted: "#c4b8a4", line: "#514435", soft: "#2c2620", gold: "#e4b974", light: false };
    const bc = (p, v) => (v == null ? p.na : v < 20 ? p.crit : v < 40 ? p.weak : v < 60 ? p.mid : v < 80 ? p.ok : p.good);
    const A = (p, a) => ({ animation: a, animationDuration: 1300, animationEasing: "cubicOut", animationDurationUpdate: 600, textStyle: { fontFamily: FONT, color: p.ink }, tooltip: { confine: true, textStyle: { fontFamily: FONT, color: p.ink }, backgroundColor: p.surface, borderColor: p.line } });
    const wrapN = (s, n) => { const out = []; let line = ""; String(s).split(/\s+/).forEach(wd => { if (line && (line + " " + wd).length > n) { out.push(line); line = wd; } else line = line ? line + " " + wd : wd; }); if (line) out.push(line); return out.join("\n"); };
    const fa0 = v => Math.round(v).toLocaleString("fa-IR");
    const alpha = (c, a) => { const m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return c; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

    const B = {
      gauge(p, a) {
        const v = r.indices.OHI ? r.indices.OHI.value : null;
        return Object.assign(A(p, a), { animationDuration: 1800, series: [
          { type: "gauge", startAngle: 215, endAngle: -35, min: 0, max: 100, radius: "96%", center: ["50%", "56%"], splitNumber: 10,
            axisLine: { lineStyle: { width: 1, color: [[1, p.line]] } }, progress: { show: false }, pointer: { show: false }, anchor: { show: false }, detail: { show: false }, title: { show: false },
            axisTick: { distance: 2, length: 5, splitNumber: 5, lineStyle: { color: p.line, width: 1 } }, splitLine: { distance: 2, length: 10, lineStyle: { color: p.muted, width: 1.2 } },
            axisLabel: { show: false }, data: [{ value: 0 }] },
          { type: "gauge", startAngle: 215, endAngle: -35, min: 0, max: 100, radius: "74%", center: ["50%", "56%"],
            axisLine: { roundCap: true, lineStyle: { width: 14, color: [[1, alpha(p.line, .45)]] } },
            progress: { show: v != null, width: 14, roundCap: true, itemStyle: { color: { type: "linear", x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: alpha(p.gold, .45) }, { offset: 1, color: p.gold }] }, shadowBlur: p.light ? 0 : 18, shadowColor: alpha(p.gold, .45) } },
            pointer: { show: false }, anchor: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, detail: { show: false }, title: { show: false }, data: [{ value: v == null ? 0 : v }] }] });
      },
      radar(p, a, w) {
        if (okDoms.length < 3) return null;
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          legend: { bottom: 0, data: ["وضعیت فعلی", ...(target != null ? ["هدف"] : [])], textStyle: { fontFamily: FONT, color: p.muted, fontSize: 11 }, itemWidth: 16, itemHeight: 3, icon: "rect" },
          radar: { indicator: okDoms.map(d => ({ name: wrapN(d.name, narrow ? 10 : 14), max: 100 })), radius: narrow ? "56%" : "64%", center: ["50%", "47%"], splitNumber: 4, shape: "polygon",
            axisName: { color: p.muted, fontFamily: FONT, fontSize: narrow ? 9 : 10.5, lineHeight: narrow ? 12 : 14 }, nameGap: narrow ? 4 : 7,
            splitLine: { lineStyle: { color: p.soft } }, splitArea: { areaStyle: { color: ["transparent", alpha(p.gold, p.light ? .03 : .025)] } }, axisLine: { lineStyle: { color: p.soft } } },
          series: [{ type: "radar", data: [
            { name: "وضعیت فعلی", value: okDoms.map(d => d.score), symbol: "circle", symbolSize: 5, areaStyle: { color: alpha(p.gold, .22) }, lineStyle: { color: p.gold, width: 2 }, itemStyle: { color: p.gold } },
            ...(target != null ? [{ name: "هدف", value: okDoms.map(() => target), symbol: "none", lineStyle: { color: p.ink, width: 1.2, type: "dashed", opacity: .75 }, itemStyle: { color: p.ink }, areaStyle: { opacity: 0 } }] : [])] }],
          tooltip: Object.assign(A(p, a).tooltip, { trigger: "item" })
        });
      },
      bars(p, a, w) {
        if (!okDoms.length) return null;
        const ds = [...okDoms].sort((x, y) => x.score - y.score);
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          grid: { left: 34, right: narrow ? 118 : 176, top: 8, bottom: 22 },
          xAxis: { type: "value", max: 100, inverse: true, splitNumber: 5, axisLabel: { color: p.muted, fontFamily: FONT, fontSize: 9.5, formatter: v => fa0(v) }, splitLine: { lineStyle: { color: p.soft } } },
          yAxis: { type: "category", position: "right", inverse: true, data: ds.map(d => wrapN(d.name, narrow ? 16 : 28)), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { interval: 0, color: p.ink, fontFamily: FONT, fontSize: narrow ? 9.5 : 10.5, lineHeight: narrow ? 12 : 14 } },
          tooltip: Object.assign(A(p, a).tooltip, { trigger: "axis", axisPointer: { type: "shadow" }, formatter: q => `${ds[q[0].dataIndex].name}: ${fa0(q[0].value)}${target != null ? ` — هدف ${fa0(target)}` : ""}` }),
          series: [{ type: "bar", barWidth: "58%", data: ds.map(d => ({ value: d.score, itemStyle: { color: bc(p, d.score), borderRadius: [3, 0, 0, 3] } })),
            label: { show: true, position: "left", color: p.muted, fontFamily: FONT, fontSize: 9.5, formatter: q => fa0(q.value) },
            markLine: target != null ? { silent: true, symbol: "none", lineStyle: { color: p.ink, type: "dashed", width: 1, opacity: .7 }, label: { show: false }, data: [{ xAxis: target }] } : undefined }]
        });
      },
      matrix(p, a, w) {
        const fs = r.findings; if (!fs.length) return null;
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          grid: { left: 52, right: 22, top: 16, bottom: 46 },
          xAxis: { name: "فوریت (برآورد مدل)", nameLocation: "middle", nameGap: 28, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { lineStyle: { color: p.soft } }, axisLine: { lineStyle: { color: p.line } } },
          yAxis: { name: "اثر (برآورد مدل)", nameLocation: "middle", nameGap: 34, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { lineStyle: { color: p.soft } }, axisLine: { lineStyle: { color: p.line } } },
          tooltip: Object.assign(A(p, a).tooltip, { formatter: q => `${fs[q.dataIndex].title}<br/>اثر ${fa0(q.value[1])} — فوریت ${fa0(q.value[0])} — شدت ${fa0(fs[q.dataIndex].severity)}` }),
          series: [{ type: "scatter", data: fs.map(f => [f.urgency, f.impactScore]), symbolSize: (v, q) => 16 + fs[q.dataIndex].severity / 9,
            itemStyle: { color: alpha(p.gold, .82), borderColor: p.light ? "#fff" : p.bg, borderWidth: 1.5 },
                        label: { show: true, position: "inside", color: p.light ? "#fff" : "#1e160b", fontFamily: FONT, fontWeight: 800, fontSize: 10.5, formatter: q => fa0(q.dataIndex + 1) },
            markArea: { silent: true, itemStyle: { color: alpha(p.crit, .07) }, label: { color: p.muted, fontFamily: FONT, fontSize: 9.5, position: "insideTopRight" }, data: [[{ name: "اولویت فوری", xAxis: 50, yAxis: 50 }, { xAxis: 100, yAxis: 100 }]] },
            markLine: { silent: true, symbol: "none", lineStyle: { color: p.line, type: "dashed" }, label: { show: false }, data: [{ xAxis: 50 }, { yAxis: 50 }] } }]
        });
      },
      erp(p, a) {
        const n = r.indices.ENI && r.indices.ENI.value, e = r.indices.ERI && r.indices.ERI.value;
        if (n == null || e == null || ["conditional", "insufficient"].includes(r.erp.status)) return null;
        const q = (name, x0, y0, x1, y1, c) => [{ name, xAxis: x0, yAxis: y0, itemStyle: { color: c } }, { xAxis: x1, yAxis: y1 }];
        return Object.assign(A(p, a), {
          grid: { left: 52, right: 18, top: 14, bottom: 46 },
          xAxis: { name: "آمادگی استقرار (ERI)", nameLocation: "middle", nameGap: 28, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { show: false }, axisLine: { lineStyle: { color: p.line } } },
          yAxis: { name: "ضرورت (ENI)", nameLocation: "middle", nameGap: 34, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { show: false }, axisLine: { lineStyle: { color: p.line } } },
          series: [{ type: "scatter", symbolSize: 20, data: [[e, n]], itemStyle: { color: p.gold, borderColor: p.light ? "#fff" : p.bg, borderWidth: 3, shadowBlur: p.light ? 0 : 16, shadowColor: alpha(p.gold, .6) },
            label: { show: true, position: "top", distance: 8, color: p.ink, fontFamily: FONT, fontWeight: 800, fontSize: 11, formatter: "سازمان شما" },
            markArea: { silent: true, label: { color: p.muted, fontFamily: FONT, fontSize: 9.5, position: "inside" }, data: [
              q("ضروری، اما آماده نیست", 0, 50, 50, 100, alpha(p.weak, .09)), q("ضروری و آماده", 50, 50, 100, 100, alpha(p.good, .08)),
              q("نه ضروری، نه آماده", 0, 0, 50, 50, alpha(p.line, .08)), q("آماده، اما ضرورت پایین", 50, 0, 100, 50, alpha(p.gold, .07))] } }]
        });
      },
      donut(p, a, w) {
        const d = r.solutionsDistribution || {}, keys = Object.keys(d); if (!keys.length) return null;
        const pal = [p.gold, p.ok, p.weak, p.muted, p.good, p.crit, p.line, p.mid, p.ink];
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          tooltip: Object.assign(A(p, a).tooltip, { formatter: q => `${q.name}: ${fa0(q.value)} اقدام` }),
          legend: { orient: "vertical", right: narrow ? 4 : "8%", top: "middle", textStyle: { fontFamily: FONT, color: p.ink, fontSize: 11 }, itemWidth: 10, itemHeight: 10, icon: "roundRect",
            formatter: name => { const k = keys.find(x => (T[x] || x) === name); return `${name}  ${fa0(d[k])}`; } },
          series: [{ type: "pie", radius: narrow ? ["42%", "66%"] : ["48%", "74%"], center: [narrow ? "30%" : "34%", "50%"], avoidLabelOverlap: true, padAngle: 2, itemStyle: { borderRadius: 4, borderColor: p.light ? "#fff" : p.surface, borderWidth: 2 },
            label: { show: false }, data: keys.map((k, i) => ({ name: T[k] || k, value: d[k], itemStyle: { color: pal[i % pal.length] } })) }]
        });
      }
    };
    const H = { gauge: () => 240, radar: w => (w < 520 ? 340 : 440), bars: w => Math.max(260, okDoms.reduce((t, d) => t + Math.max(23, wrapN(d.name, w < 520 ? 16 : 28).split("\n").length * 12 + 8), 0) + 50), matrix: w => (w < 520 ? 320 : 380), erp: () => 380, donut: w => (w < 520 ? 230 : 270) };

    /* print/PDF copies: server-side style SVG strings at fixed sizes, always light paper palette (cover gauge on dark) */
    document.querySelectorAll("[data-pchart]").forEach(el => {
      const k = el.dataset.pchart, w = +el.dataset.w, h = +el.dataset.h;
      const pal = el.closest(".rp-print-cover") ? coverPal : paper;
      const o = B[k] && B[k](pal, false, w);
      if (!o) { el.innerHTML = `<p class="rp-note">${NA}</p>`; return; }
      try {
        const c = echarts.init(null, null, { renderer: "svg", ssr: true, width: w, height: h });
        c.setOption(o); let s = c.renderToSVGString(); c.dispose();
        if (!/viewBox=/.test(s)) s = s.replace("<svg", `<svg viewBox="0 0 ${w} ${h}"`);
        el.innerHTML = s;
      } catch (e) { console.warn("print chart", k, e); el.innerHTML = ""; }
    });

    /* screen charts: drawn when they scroll into view (animated), redrawn on theme change */
    const live = new Map();
    const draw = (el, animate) => {
      const k = el.dataset.chart, w = el.clientWidth || 600;
      const o = B[k] && B[k](screenPal(), animate && !reduced, w);
      if (!o) { el.classList.add("na-chart"); el.innerHTML = `<span>${NA} برای این نمودار</span>`; return; }
      if (!el.classList.contains("ch")) el.style.height = H[k](w) + "px";
      let c = live.get(el);
      if (!c) { c = echarts.init(el, null, { renderer: "svg" }); live.set(el, c); }
      c.setOption(o, true);
    };
    const hosts = [...document.querySelectorAll("[data-chart]")];
    if ("IntersectionObserver" in window && !reduced) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target, true); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.15 });
      hosts.forEach(el => { if (!el.classList.contains("ch")) el.style.height = H[el.dataset.chart](el.clientWidth || 600) + "px"; io.observe(el); });
    } else hosts.forEach(el => draw(el, false));
    window.addEventListener("lignox:theme", () => requestAnimationFrame(() => live.forEach((c, el) => draw(el, false))));
    let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => live.forEach((c, el) => { const k = el.dataset.chart; if (!el.classList.contains("ch")) el.style.height = H[k](el.clientWidth) + "px"; c.resize(); if (["radar", "bars", "matrix", "donut"].includes(k)) draw(el, false); }), 180); });
  }

  /* ---------- entrance motion + count-up ---------- */
  function finishCounters() { document.querySelectorAll("[data-count]").forEach(el => { el.textContent = Number(el.dataset.count).toLocaleString("fa-IR"); }); }
  function motion() {
    const els = [...document.querySelectorAll(".rv")];
    if (reduced || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    html.classList.add("rp-anim");
    const countUp = el => { const to = Number(el.dataset.count), t0 = performance.now(), d = 1100; const step = now => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e).toLocaleString("fa-IR"); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.classList.add("in"); e.target.querySelectorAll("[data-count]").forEach(countUp); }), { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
    els.forEach(e => io.observe(e));
    window.addEventListener("beforeprint", () => { els.forEach(e => e.classList.add("in")); finishCounters(); });
  }

  /* ---------- section nav highlight ---------- */
  function sectionSpy() {
    const links = [...document.querySelectorAll(".rp-nav a")]; if (!links.length || !("IntersectionObserver" in window)) return;
    const map = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; links.forEach(a => a.classList.remove("on")); const a = map.get(e.target.id); if (a) a.classList.add("on"); }), { rootMargin: "-30% 0px -60% 0px" });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
    window.addEventListener("scroll", () => { if (scrollY < 400) links.forEach(a => a.classList.remove("on")); }, { passive: true });
  }
})();
