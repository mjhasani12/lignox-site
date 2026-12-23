/* LignoX 360 — client-side diagnostic report (screen + A4 print/PDF).
   Presentation only: every number comes from LX360.computeAll() on the answers stored in THIS browser.
   Truth rules: no confidence percentages; missing values read “Not enough data”; demo data is labelled
   “Demo data”; capabilities that are not live yet are labelled “Vision”. English (LTR) copy of /assets/v2/360/report.js. */
(() => {
  "use strict";
  const LX = window.LX360;
  const root = document.getElementById("report"), btn = document.getElementById("rpPrint");
  const html = document.documentElement;
  const demoParam = new URLSearchParams(location.search).get("demo") === "1";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NA = "Not enough data";
  const VISION = "Vision";
  const DEMO = "Demo data";
  const FONT = "\"LX Sans\", Roboto, \"Segoe UI\", Arial, sans-serif";
  const faD = s => String(s == null ? "" : s);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const t = s => faD(esc(s));
  const has = v => v != null && v !== "" && !Number.isNaN(Number(v));
  const fa = v => (has(v) ? Math.round(Number(v)).toLocaleString("en-US") : NA);
  // Latin runs (BOM (MRP), ERP (ENI), ABC…) inside Persian text: isolate them so parentheses and neighbours do not flip
  const LATIN = /\(?[A-Za-z][A-Za-z0-9 ()\/&+.\-]*[A-Za-z0-9)]/g;
  const tb = s => { const str = String(s == null ? "" : s); let out = "", last = 0; for (const m of str.matchAll(LATIN)) { const x = m[0].trim(); const ok = (x.match(/\(/g) || []).length === (x.match(/\)/g) || []).length && /[ ()]/.test(x); out += t(str.slice(last, m.index)) + (ok ? `<bdi dir="ltr">${esc(m[0])}</bdi>` : esc(m[0])); last = m.index + m[0].length; } return out + t(str.slice(last)); };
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
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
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
  const BANDS = [[20, "crit", "Critical"], [40, "weak", "Weak"], [60, "mid", "Needs improvement"], [80, "ok", "Good"], [101, "good", "Mature"]];
  const band = v => (has(v) ? BANDS.find(([hi]) => v < hi) : [0, "na", NA]);
  const meter = (v, target, cls = "") => `<div class="meter ${has(v) ? "" : "hatch"} ${cls}" role="img" aria-label="${has(v) ? fa(v) + " out of 100" : NA}"><i style="--v:${has(v) ? Math.max(0, Math.min(100, v)) : 0}%"></i>${has(target) ? `<u style="--t:${target}%"></u>` : ""}</div>`;
  const count = v => (has(v) ? `<b data-count="${Math.round(v)}">${fa(v)}</b>` : naSpan());

  /* ---------- load ---------- */
  let state = null;
  try { state = JSON.parse(demoParam ? sessionStorage.getItem("lx360.en.demo") : localStorage.getItem("lx360.en.state.v1")); } catch (e) { state = null; }
  if (!state || !state.completedAt) {
    root.innerHTML = `<section class="rp-wrap rp-empty"><h1>There is no report to display</h1><p>A LignoX 360 report is built only from answers recorded in this browser. Complete the assessment first.</p><p><a class="rp-btn gold" href="/en/360/">Go to LignoX 360</a></p></section>`;
    btn.textContent = "No report available"; return;
  }
  const D = "/assets/v2/360/en/data/";
  Promise.all(["question-bank.v1.json", "capability-registry.v1.json", ({ "0.2.0": "model-config.v2.json", "0.2.1": "model-config.v3.json" }[state.modelVersion] || "model-config.v1.json")]
    .map(f => fetch(D + f + "?v=20261211b").then(r => { if (!r.ok) throw new Error(f); return r.json(); }))
    .concat(["solutions-domains.v1.json", "solutions-scan.v1.json"].map(f => fetch(D + f + "?v=20261211b").then(r => (r.ok ? r.json() : null)).catch(() => null))))
    .then(([bank, registry, config, solD, solQ]) => build(bank, registry, config, solD && solQ ? { d: solD, q: solQ } : null))
    .catch(err => { console.warn("LignoX 360 report:", err); root.innerHTML = `<section class="rp-wrap rp-empty"><h1>The model could not be loaded</h1><p>Check your connection and reopen the page.</p></section>`; btn.textContent = "Loading error"; });

  const slug = s => String(s || "Organization").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-").slice(0, 40) || "Organization";

  function build(bank, registry, config, solKB) {
    const r = LX.computeAll(bank, registry, config, state.intake, state.answers, { contactConsent: !!(state.lead && (state.lead.mobile || state.lead.email || state.lead.contact)) });
    if (r && r.erp && Array.isArray(r.erp.missing)) r.erp.missing = r.erp.missing.filter(m => m !== "Monthly transaction and order volume");
    const I = r.indices, T = bank.solutionTypes || {}, lead = state.lead || {}, intake = state.intake || {};
    const isDemo = demoParam || !!state.demo;
    const org = intake.orgName || lead.org || "Assessed organization";
    const fname = `LignoX-360-${slug(intake.orgName || lead.org)}-${state.assessmentId}`;
    document.title = fname;
    const nameEl = document.getElementById("rpName"); if (nameEl) nameEl.textContent = `${org} — ${isDemo ? DEMO : "Private report"}`;
    const date = new Date(state.completedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const optLabel = (k, v) => { const f = bank.intake && bank.intake[k]; const o = f && f.options && f.options.find(x => x[0] === v); return o ? o[1] : null; };
    const level = "Scan";
    const levelFa = "Initial assessment (Scan) — single respondent";
    const target = r.target && has(r.target.score) ? r.target.score : null;
    const doms = Object.values(r.domains);
    const assessed = doms.filter(d => d.status !== "na");
    const okDoms = doms.filter(d => d.status === "ok");
    const naDoms = doms.filter(d => d.status === "na");
    const groups = (LX.DOMAIN_GROUPS || []).map(g => ({ ...g, list: g.domains.map(id => r.domains[id]).filter(d => d && d.status !== "na") })).filter(g => g.list.length);
    const grouped = new Set(groups.flatMap(g => g.list.map(d => d.id)));
    const rest = assessed.filter(d => !grouped.has(d.id)); if (rest.length) groups.push({ id: "other", name: "Other areas", list: rest });
    const avg = a => { const v = a.filter(d => d.status === "ok").map(d => d.score); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const roleText = lead.position || optLabel("role", intake.role);
    let sol = null;
    try {
      const S = window.LX360Solutions;
      if (S && solKB) { const given = {}; Object.values(r.domains).forEach(d => { given[d.id] = d.status === "ok" && Number.isFinite(d.score) ? d.score : null; });
        sol = S.scan(solKB.q, solKB.d, S.scanRows(LX, bank, intake, state.answers), given, { intake, maturityLevel: r.maturity ? r.maturity.level : null }); }
    } catch (e) { sol = null; }
    const contactRows = [["Full name", lead.name], ["Mobile", lead.mobile], ["Email", lead.email], ["City and country", lead.city]].filter(x => x[1]);

    const SECTIONS = [["sum", "Executive summary"], ["sol", "Three issues and a 30-day plan"], ["erp", "ERP and LignoX fit"], ["dom", "Scores for 20 areas"], ["find", "Findings and root causes"], ["road", "General roadmap"], ["deep", "Deep"]];
    const sh = (n, icon, title, sub) => `<header class="rp-sh rv"><span class="num">${faD(String(n).padStart(2, "0"))}</span><div class="hd"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${ic(icon)}</header>`;

    /* ---------- index tiles ---------- */
    const IDX = [["OHI", "pulse"], ["OMI", "steps"], ["DMI", "chip"], ["ERI", "check"], ["ENI", "layers"], ["ARI", "spark"], ["LFI", "puzzle"], ["EGI", "eye"]];
    const nec = v => (v >= 65 ? "High necessity" : v >= 40 ? "Medium necessity" : "Low necessity");
    const tile = ([k, icon], i) => {
      const x = I[k]; if (!x) return "";
      const v = x.value, b = band(v);
      let foot = "";
      if (!has(v)) foot = x.status === "multi-respondent-only" ? `<span>Requires a multi-respondent assessment</span><span class="chip vision">${VISION}</span>` : x.status === "not-applicable" ? `<span>Not applicable to this organization</span>` : `<span>Not enough valid answers were recorded</span>`;
      else if (k === "ENI") foot = `<span class="chip gold">${nec(v)}</span>${has(x.complexity) ? `<span>Complexity ${fa(x.complexity)}</span>` : ""}`;
      else if (k === "OMI" && r.maturity && r.maturity.level) foot = `<span class="chip gold">Level ${fa(r.maturity.level)}</span><span>${t(r.maturity.name)}</span>`;
      else if (k === "ERI" && x.blockers && x.blockers.length) foot = `<span class="chip crit">${fa(x.blockers.length)} critical blocker(s)</span>`;
      else foot = `<span class="chip band b-${b[1]}">${b[2]}</span>`;
      return `<article class="rp-card rp-tile rv b-${k === "ENI" ? "mid" : b[1]}" style="--d:${(i % 4) * 0.06}s"><div class="top">${ic(icon)}<span class="code">${k}</span></div><div class="name">${t(x.name)}</div><div class="v">${has(v) ? count(v) + "<small>/100</small>" : naSpan()}</div>${meter(v)}<div class="foot">${foot}</div></article>`;
    };

    /* ---------- domain cards ---------- */
    const DIMS = [["define", "Define"], ["measure", "Measure"], ["execute", "Execute"], ["improve", "Improve"]];
    const domCard = (d, i) => {
      const v = d.status === "ok" ? d.score : null, b = band(v);
      return `<article class="rp-card rp-dom rv b-${b[1]}" style="--d:${(i % 3) * 0.05}s">
        <div class="hd"><span class="icw">${ic(d.id)}</span><div class="nm"><b>${t(d.name)}</b>${d.en ? `<span>${esc(d.en)}</span>` : ""}</div><div class="sc">${has(v) ? count(v) : naSpan()}</div></div>
        ${meter(v, target)}
        <dl class="rp-dims">${DIMS.map(([k, l]) => { const x = d.dims ? d.dims[k] : null; const bb = band(x); return `<div class="b-${bb[1]}"><dt>${l}</dt><dd class="${has(x) ? "" : "na"}">${has(x) ? fa(x) : NA}</dd></div>`; }).join("")}</dl>
        <div class="ft"><span class="chip band b-${b[1]}">${has(v) ? t(d.band || b[2]) : NA}</span>${d.critical && d.critical.length ? `<span class="chip crit">${ic("alert", "sm")}${fa(d.critical.length)} critical answer(s)</span>` : ""}<span>${has(d.valid) && has(d.applicable) ? `${fa(d.valid)} of ${fa(d.applicable)} valid answers` : ""}</span></div>
      </article>`;
    };

    /* ---------- heatmap ---------- */
    const heat = () => `<div class="rp-heat" role="table" aria-label="Heat map of areas across four dimensions"><div class="h" role="columnheader">Area</div>${[["define", "Definition and documentation"], ["measure", "Measurement"], ["execute", "Execution and coordination"], ["improve", "Improvement and learning"]].map(([, l]) => `<div class="h" role="columnheader">${l}</div>`).join("")}
      ${assessed.map(d => `<div class="r" role="rowheader">${ic(d.id)}${t(d.name)}</div>${DIMS.map(([k]) => { const x = d.dims ? d.dims[k] : null; const b = band(x); return `<div class="c b-${b[1]}" role="cell">${has(x) ? fa(x) : NA}</div>`; }).join("")}`).join("")}</div>
      <div class="rp-legend">${BANDS.map(([, c, l]) => `<span><i class="b-${c}"></i>${l}</span>`).join("")}<span><i class="b-na" style="background:repeating-linear-gradient(45deg,var(--rp-line) 0 2px,transparent 2px 4px)"></i>${NA}</span></div>`;

    /* ---------- findings ---------- */
    const finding = (f, i) => {
      const b = band(100 - f.severity);
      return `<article class="rp-card rp-find rv b-${b[1]}">
        <div class="rp-sev"><div class="rp-ring" style="--p:${f.severity}"><b>${fa(f.severity)}</b></div><small>Issue severity<br/>out of 100</small></div>
        <div>
          <h3>${faD(i + 1)}. ${t(f.title)}</h3>
          <div class="chips"><span class="chip gold">${ic(f.domain, "sm")}${t(f.domainName)}</span>${f.critical ? `<span class="chip crit">${ic("alert", "sm")}Critical</span>` : ""}${f.severityLabel ? `<span class="chip">${t(f.severityLabel)}</span>` : ""}</div>
          <p class="desc">${t(f.description)}</p>
          <div class="rp-kv3"><div>Severity<b>${fa(f.severity)}</b>${meter(f.severity, null, "b-crit")}</div><div>Impact (model estimate)<b>${fa(f.impactScore)}</b>${meter(f.impactScore)}</div><div>Urgency (model estimate)<b>${fa(f.urgency)}</b>${meter(f.urgency)}</div></div>
          <div class="rp-cols">
            <div><h4>${ic("doc")}Evidence from answers</h4><ul class="rp-ev">${(f.evidence || []).map(e => `<li><span>${t(e.text)}</span><span class="chip">${t(e.answer)}</span></li>`).join("") || `<li><span>${NA}</span></li>`}</ul>
              ${f.missingInfo && f.missingInfo.length ? `<h4 style="margin-top:1rem">${ic("info")}Incomplete data</h4><ul class="rp-list">${f.missingInfo.map(m => `<li>${t(m)}</li>`).join("")}</ul>` : ""}</div>
            <div><h4>${ic("beaker")}Possible root causes <span class="chip hyp">Hypothesis</span></h4><ul class="rp-list">${(f.hypotheses || []).map(h => `<li>${t(h)}</li>`).join("") || `<li>${NA}</li>`}</ul>
              <h4 style="margin-top:1rem">${ic("check")}Validate before acting</h4><ul class="rp-list">${(f.validation || []).map(v => `<li>${t(v)}</li>`).join("")}</ul></div>
          </div>
          ${f.impact ? `<p class="rp-cap"><b>Reported consequence:</b> ${t(f.impact)}${f.frequency ? ` — <b>Frequency:</b> ${t(f.frequency)}` : ""}</p>` : ""}
          ${f.solutions && f.solutions.length ? `<div class="rp-sol">${f.solutions.map(s => `<span class="chip">${ic(TYPE_ICON[s.type] || "dot", "sm")}${t(s.text)}</span>`).join("")}</div>` : ""}
        </div></article>`;
    };

    /* ---------- solutions by type ---------- */
    const TYPE_GROUPS = [["Management and structural", "flag", ["management", "structure"]], ["Process", "bpm", ["process"]], ["Training", "hr", ["training"]], ["Technology (data, infrastructure, software, automation, AI)", "chip", ["data", "infrastructure", "software", "automation", "ai"]]];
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
      <div class="meta"><span>${ic("calendar")}${t(x.horizon || `Days ${x.w[0]} to ${x.w[1]}`)}</span><span>${ic(TYPE_ICON[x.type] || "dot")}${t(T[x.type] || x.type || "")}</span><span>${ic("user")}${t(x.owner || "—")}</span><span>${ic("gauge")}${t(x.kpi || "—")}</span>${x.prerequisites && x.prerequisites !== "—" ? `<span>${ic("info")}Prerequisite: ${t(x.prerequisites)}</span>` : ""}</div></div>
      <div class="rp-track" role="img" aria-label="Timeframe ${faD(x.w[0])} to ${faD(x.w[1])} Days"><i style="--s:${(x.w[0] / span) * 100}%;--w:${((x.w[1] - x.w[0]) / span) * 100}%"></i></div></div>`;

    /* ---------- fit ---------- */
    const visionStatus = s => ["Planned", "In Development"].includes(s);
    const statusChip = (s, label) => visionStatus(s) ? `<span class="chip vision">${VISION} — ${t(label)}</span>` : s === "Available" ? `<span class="chip gold">${t(label)}</span>` : `<span class="chip">${t(label || s)}</span>`;
    const caps = [...new Map((r.fit.needs || []).flatMap(n => n.capabilities || []).map(c => [c.id, c])).values()];

    /* ---------- kpis ---------- */
    const kpis = [...new Set(r.findings.flatMap(f => f.kpis || []))].slice(0, 16);

    /* ---------- reliability rows (no confidence numbers) ---------- */
    const relStatus = { observed: "Observed", conditional: "Conditional", insufficient: NA };
    const relRows = Object.values(I).filter(x => x.reliability).map(x => { const a = x.reliability; return `<div class="rp-rel-row rv"><b>${t(x.name)} <span class="lt rp-muted rp-small">${esc(x.key)}</span></b><span class="chip">${relStatus[a.status] || t(a.status)}</span><span class="rp-small">${fa(a.evidence.valid)} of ${fa(a.evidence.applicable)} valid answers</span><span class="rng">${a.range && has(a.range.min) ? (a.range.min === a.range.max ? "No uncertainty from incomplete answers" : `Possible range ${fa(a.range.min)} to ${fa(a.range.max)}`) : NA}</span></div>`; }).join("");

    const ohi = I.OHI ? I.OHI.value : null;
    const strengths = r.strengths || [];
    const tel = window.LIGNOX_CONTACT_TEL || "";


    /* ---------- the Scan report: ONE body for screen, user PDF and bot PDF (≈5 A4 pages), scoped to the “Scan vs Deep” table ---------- */
    const factVal = k => k === "software" && Array.isArray(intake.softwareList) && intake.softwareList.length ? intake.softwareList.map(v => t(optLabel(k, v) || v)).join(", ") : k === "productionType" && Array.isArray(intake.productionTypes) && intake.productionTypes.length ? intake.productionTypes.map(v => t(optLabel(k, v) || v)).join(", ") : optLabel(k, intake[k]) ? t(optLabel(k, intake[k])) : "";
    const orgFacts = ["industry", "employees", "productionType", "software"].filter(k => bank.intake && bank.intake[k]).map(k => [t(bank.intake[k].label), factVal(k)]).filter(x => x[1]).map(([l, v]) => `${l}: <bdi>${v}</bdi>`).join(" · ");
    const bc = v => band(v)[1];
    const cell = v => `<td class="bb b-${bc(v)}">${has(v) ? fa(v) : `<span class="na">—</span>`}</td>`;
    const topFind = r.findings.slice(0, 4);
    const road90 = items.filter(x => x.w[1] <= 90);
    const roadTop = road90.slice().sort((a, b) => prio(a.priority) - prio(b.priority) || a.w[0] - b.w[0]).slice(0, 10);
    const domRows = assessed.slice().sort((a, b) => (b.status === "ok") - (a.status === "ok") || (a.score ?? 0) - (b.score ?? 0));
    const brief = `<section class="rp-brief" aria-label="Scan report">
  <header class="bf-head"><img src="/assets/p7/lignox-logo-sm.webp" alt="LignoX" width="94" height="30"/><div><b>LignoX 360 diagnostic report — Free Scan</b><h1>${tb(org)}</h1>
    <p>${date} · ${levelFa} · ID <span class="mono">${esc(state.assessmentId)}</span>${roleText ? ` · Respondent: ${tb(roleText)}` : ""}</p></div></header>
  ${isDemo ? `<p class="bf-demo"><b>${DEMO}</b> — all figures in this document come from a hypothetical organization.</p>` : ""}
  ${contactRows.length ? `<p class="bf-model bf-contact">${contactRows.map(([l, v]) => `${l}: <bdi>${tb(v)}</bdi>`).join(" · ")}</p>` : ""}
  ${orgFacts ? `<p class="bf-model bf-org">${orgFacts}</p>` : ""}
  <p class="bf-model">This report reflects one respondent's view; it is not an audit.</p>
  <h2 class="bf-h" id="s-sum">1. Executive summary</h2>
  <div class="bf-idx">${IDX.map(([k]) => { const x = I[k]; if (!x) return ""; const v = x.value; return `<div class="b-${bc(v)}"><span>${tb(x.name)} <i class="lt">${k}</i></span><b>${has(v) ? fa(v) : `<span class="na">${NA}</span>`}</b><small>${has(v) ? (k === "ENI" ? nec(v) : band(v)[2]) : x.status === "multi-respondent-only" ? "Requires multiple respondents — " + VISION : x.status === "not-applicable" ? "Not applicable" : NA}</small></div>`; }).join("")}</div>
  <div class="bf-2"><div><h3>Clear conclusions</h3><ol>${(r.statements || []).slice(0, 5).map(x => `<li>${tb(x)}</li>`).join("") || `<li>${NA}</li>`}</ol></div>
    <div><h3>Diagnoses</h3><dl class="bf-dl"><div><dt>Maturity level</dt><dd>${r.maturity && r.maturity.level ? `Level ${fa(r.maturity.level)} of 5 — ${tb(r.maturity.name)}` : NA}${r.target && r.target.level ? ` · Target: level ${fa(r.target.level)}` : ""}</dd></div><div><dt>ERP</dt><dd>${tb(r.erp.title)}</dd></div><div><dt>LignoX fit</dt><dd>${tb(r.fit.title)}</dd></div><div><dt>Main issues</dt><dd>${r.findings.slice(0, 3).map(f => tb(f.title)).join("; ") || "No significant issue found"}</dd></div>${intake.concern ? `<div><dt>Stated concern</dt><dd>${tb(intake.concern)}</dd></div>` : ""}</dl></div></div>
  ${r.criticalIssues.length ? `<h3>Critical answers</h3><ul class="bf-crit">${r.criticalIssues.slice(0, 6).map(c => `<li><b>${tb(c.domainName)}:</b> ${tb(c.text)} <span>(${tb(c.answer)})</span></li>`).join("")}</ul>` : ""}
  <h2 class="bf-h bf-pb" id="s-sol">2. Three main issues, immediate actions and a 30-day plan</h2>
  ${sol && window.LX360Solutions ? window.LX360Solutions.renderScanBrief(sol) : `<p>${NA}</p>`}
  <h2 class="bf-h" id="s-erp">3. ERP and LignoX fit</h2>
  <div class="bf-2"><div><h3>${tb(r.erp.title)}</h3><p class="bf-kv">ERP necessity <bdi dir="ltr">(ENI)</bdi>: <b>${fa(I.ENI && I.ENI.value)}</b> · Implementation readiness <bdi dir="ltr">(ERI)</bdi>: <b>${fa(I.ERI && I.ERI.value)}</b></p><ul>${(r.erp.why || []).slice(0, 3).map(w => `<li>${tb(w)}</li>`).join("")}</ul>${r.erp.next ? `<p><b>Next step:</b> ${tb(r.erp.next)}</p>` : ""}</div>
    <div><h3>${tb(r.fit.title)}</h3><ul>${(r.fit.notes || []).slice(0, 3).map(n => `<li>${tb(n)}</li>`).join("")}</ul><p class="bf-cap">Planned capabilities are marked “${VISION}” and are not counted as coverage. We also recommend evaluating other vendors.</p></div></div>
  <h2 class="bf-h bf-pb" id="s-dom">4. Area scores and four maturity dimensions</h2>
  <p class="bf-cap">From weakest to strongest. Dimension columns: definition and documentation, measurement, execution, improvement. “—” means not enough valid answers.${has(target) ? ` Target score: ${fa(target)}.` : ""}</p>
  <div class="bf-tw"><table class="bf-tbl"><thead><tr><th>Area</th><th>Score</th><th class="bf-mcol">Status</th><th>Define</th><th>Measure</th><th>Execute</th><th>Improve</th><th>valid answers</th></tr></thead><tbody>
  ${domRows.map(d => { const v = d.status === "ok" ? d.score : null; return `<tr><th scope="row">${tb(d.name)}</th><td class="bf-sc">${has(v) ? fa(v) : `<span class="na">${NA}</span>`}</td><td class="bf-mcol">${meter(v, target)}<small>${has(v) ? tb(d.band || band(v)[2]) : ""}</small></td>${DIMS.map(([k]) => cell(d.dims ? d.dims[k] : null)).join("")}<td class="bf-n">${has(d.valid) && has(d.applicable) ? `${fa(d.valid)} of ${fa(d.applicable)}` : "—"}</td></tr>`; }).join("")}
  </tbody></table></div>
  ${naDoms.length ? `<p class="bf-cap">Not applicable: ${naDoms.map(d => tb(d.name)).join(", ")}.</p>` : ""}
  ${strengths.length ? `<p class="bf-cap"><b>Strengths:</b> ${strengths.map(s => `${tb(s.name)} (${fa(s.score)})`).join(", ")}</p>` : ""}
  <h2 class="bf-h" id="s-find">5. Main findings, root causes and actions</h2>
  <p class="bf-cap">In the Scan, root-cause analysis is done only for the main findings; root causes are hypotheses and must be confirmed with data before acting.</p>
  ${topFind.length ? topFind.map((f, i) => `<article class="bf-find"><h3>${faD(i + 1)}. ${tb(f.title)} <span>${tb(f.domainName)} · severity ${fa(f.severity)} out of 100${f.critical ? " · critical" : ""}</span></h3>
    <p>${tb(f.description)}</p>
    <div class="bf-2"><div><h4>Evidence from answers</h4><ul>${(f.evidence || []).slice(0, 3).map(e => `<li>${tb(e.text)} <span>— ${tb(e.answer)}</span></li>`).join("") || `<li>${NA}</li>`}</ul></div>
    <div><h4>Possible root causes (hypotheses)</h4><ul>${(f.hypotheses || []).slice(0, 3).map(h => `<li>${tb(h)}</li>`).join("") || `<li>${NA}</li>`}</ul></div></div>
    ${f.solutions && f.solutions.length ? `<p class="bf-sol"><b>Recommended action:</b> ${f.solutions.slice(0, 3).map(x => tb(x.text)).join("; ")}</p>` : ""}</article>`).join("") : `<p>No issue of significant severity was found in the answers.</p>`}
  <h2 class="bf-h bf-pb" id="s-road">6. General 90-day roadmap</h2>
  <p class="bf-cap">General Scan roadmap: priority actions up to 90 days with a suggested owner. A 13-week Gantt chart, the first step for each action and a 30- to 365-day roadmap are provided in Deep.</p>
  ${roadTop.length ? `<div class="bf-tw"><table class="bf-tbl bf-road"><thead><tr><th>Priority</th><th>Action</th><th>Timeframe</th><th>Suggested owner</th><th>Indicator</th></tr></thead><tbody>${roadTop.map(x => `<tr><td class="lt">${esc(x.priority || "—")}</td><th scope="row">${tb(x.title)}</th><td>${tb(x.horizon || `Days ${x.w[0]} to ${x.w[1]}`)}</td><td>${tb(x.owner || "—")}</td><td>${tb(x.kpi || "—")}</td></tr>`).join("")}</tbody></table></div>
` : `<p>No actions could be derived for the roadmap.</p>`}
  ${kpis.length ? `<h3>Suggested indicators</h3><p class="bf-kpis">${kpis.slice(0, 10).map(k => `<span>${tb(k)}</span>`).join("")}</p>` : ""}
  <h3>Validity and limitations</h3><ul class="bf-lim"><li>One respondent's view, not verified against documents or operational data; index values are initial estimates.</li><li>A “Don't know” answer is not counted as zero, and an area without data is shown as “${NA}”.</li><li>QC: in development / not verified · AEIS: ${VISION} · AI suggestions are assistive only and are carried out with human approval.</li></ul>
</section>`;

    /* ---------- what Deep adds (screen + last page of the PDF) ---------- */
    const DEEP_ITEMS = ["240 questions based on procedures, documents and data across 20 organizational areas (the Scan has about 47 questions)", "Practical analysis of each area: current state based on the answers, and the impact on delivery, cost, quality, cash flow and people", "Root-cause analysis with root-cause hypotheses and evidence questions", "Critical blockers with severity, separating “confirmed” from “needs more data”", "Impact × effort priority matrix and cross-area dependencies", "90-day roadmap as a 13-week Gantt chart", "KPI table with measurement method, desired direction and owner", "Every action with a suggested owner, timeframe and first step", "Root-cause analysis, a 30- to 365-day transformation roadmap, RACI and digital transformation prerequisites", "A report of about 30 A4 pages that can be saved as PDF"];
    const deepSec = `<section class="rp-sec rp-deepx" id="s-deep" aria-labelledby="deepx-h">
  <div class="dx-in"><div class="dx-main"><p class="dx-k">LignoX 360 Deep</p><h2 id="deepx-h">What does the Deep assessment cover?</h2>
    <p class="dx-lede">This Scan is an initial picture. Deep is built for practical decisions: each area with practical analysis, root causes and implementation steps. Deep is currently available in Persian only.</p>
    <ul class="dx-list">${DEEP_ITEMS.map(x => `<li>${x}</li>`).join("")}</ul></div>
  <div class="dx-buy"><span>Deep assessment fee</span><b data-deep-price>2,950,000 tomans</b><small>Activated with a code after payment</small><span class="dx-acts no-print"><a class="rp-btn" href="/360/deep/" hreflang="fa">Details (Persian) ${ic("arrow", "sm")}</a></span><span class="print-only dx-url lt">lignox.ir/360/deep</span></div></div>
</section>`;
    root.innerHTML = `
<section class="rp-print-cover print-only" aria-hidden="true">
  <div class="cv-top"><img src="/assets/p7/logo-lignox.webp" alt="LignoX" /><span class="en">ENTERPRISE DIAGNOSTIC — LIGNOX 360</span></div>
  <div class="cv-mid">
    <div class="cv-kicker">Organizational diagnostic report — LignoX 360 ${level}</div>
    <h1>${t(org)}</h1>
    <p class="cv-sub">${levelFa} — diagnosis before prescription</p>
    ${isDemo ? `<span class="cv-demo">${DEMO} — this report was built from a hypothetical organization</span>` : ""}
  </div>
  <ol class="cv-toc">${SECTIONS.map(s => `<li>${s[1]}</li>`).join("")}</ol>
  <div class="cv-score">
    <div class="cv-g"><div class="pc" dir="ltr" data-pchart="gauge" data-w="300" data-h="230"></div><div class="val">${has(ohi) ? `<b>${fa(ohi)}</b><small>out of 100</small><small>Organizational health</small>` : `<span class="na">${NA}</span>`}</div></div>
    <dl><div><dt>Assessment date</dt><dd>${date}</dd></div><div><dt>Assessment level</dt><dd>${level} — initial assessment</dd></div><div><dt>Maturity level</dt><dd>${r.maturity && r.maturity.level ? `Level ${fa(r.maturity.level)} — ${t(r.maturity.name)}` : NA}</dd></div><div><dt>Report ID</dt><dd class="mono">${esc(state.assessmentId)}</dd></div>${roleText ? `<div><dt>Respondent role</dt><dd>${t(roleText)}</dd></div>` : ""}<div><dt>Areas assessed</dt><dd>${fa(okDoms.length)} areas — ${fa(r.asked)} Question</dd></div></dl>
  </div>
  <div class="cv-foot"><span>Confidential — prepared for the assessed organization — built only in the user's browser</span><span class="lt">lignox.ir</span></div>
</section>

<section class="rp-hero">
  <div class="rp-wrap rp-hero-in">
    <div>
      <div class="rp-eyebrow rv"><span class="chip gold">${ic("radar", "sm")}LignoX 360 — ${level}</span>${isDemo ? `<span class="chip demo">${DEMO}</span>` : ""}<span class="en">DIAGNOSIS BEFORE PRESCRIPTION</span></div>
      <h1 class="rv" style="--d:.06s">${t(org)}</h1>
      <p class="sub rv" style="--d:.12s">Organizational diagnostic report — ${levelFa}. ${t(r.label || "")}</p>
      <dl class="rp-meta rv" style="--d:.18s"><div><dt>Assessment date</dt><dd>${date}</dd></div><div><dt>Assessment level</dt><dd>${level} — initial</dd></div><div><dt>Areas assessed</dt><dd>${fa(okDoms.length)} of ${fa(doms.length)}</dd></div><div><dt>Report ID</dt><dd class="mono">${esc(state.assessmentId)}</dd></div></dl>
      ${isDemo ? `<div class="rp-demo-bar rv" style="--d:.24s">${ic("info")}<span><b>${DEMO}</b> — this report was built from the answers of a hypothetical organization and is only meant to illustrate the output. <a href="/en/360/">Start a real assessment</a></span></div>` : ""}
    </div>
    <aside class="rp-score rv" style="--d:.15s" aria-label="Readiness summary">
      <div class="lbl"><span>Organizational health index</span><span class="lt">OHI</span></div>
      <div class="rp-gauge"><div class="ch" data-chart="gauge" dir="ltr"></div><div class="val">${has(ohi) ? `${count(ohi)}<small>out of 100 — ${band(ohi)[2]}</small>` : `<span class="na">${NA}</span>`}</div></div>
      <dl class="mini"><div><dt>Maturity level</dt><dd>${r.maturity && r.maturity.level ? `${fa(r.maturity.level)} of 5 — ${t(r.maturity.name)}` : NA}</dd></div><div><dt>Priority issues</dt><dd>${fa(r.findings.length)} items${r.criticalIssues.length ? ` — ${fa(r.criticalIssues.length)} critical answer(s)` : ""}</dd></div></dl>
    </aside>
  </div>
</section>

<nav class="rp-nav no-print" aria-label="Report sections"><ol>${SECTIONS.map(([id, l]) => `<li><a href="#s-${id}">${l}</a></li>`).join("")}</ol></nav>

<div class="rp-wrap">
${brief}

<section class="rp-sec" id="s-next">
  <div class="rp-cta rv">
    <h2>Next step: from initial diagnosis to a confident decision</h2>
    <p>This report is an initial picture from one respondent's point of view. To validate the hypotheses with real data and plan how to carry out the actions, choose one of the paths below.</p>
    <div class="rp-grid g3">
      <div class="opt">${ic("handshake")}<h3>Expert consulting session</h3><p>Review the findings with a consultant, validate root causes and prioritize the roadmap actions.</p><a class="rp-btn gold" href="/en/consulting/">Request consulting ${ic("arrow", "sm")}</a></div>
      <div class="opt">${ic("grid")}<h3>LignoX demo</h3><p>Review the operational capabilities related to the identified needs, using your organization's scenario.</p><a class="rp-btn" href="/en/contact/">Request a demo ${ic("arrow", "sm")}</a></div>
      <div class="opt">${ic("radar")}<h3>Deep assessment · 240 questions</h3><p>Your free Scan had about 47 questions; Deep has 240 questions across 20 areas, 9 analytical charts, critical blockers and a 90-day roadmap for a more precise decision. Currently available in Persian only.</p><a class="rp-btn lx-btn-deep" href="/360/deep/">Deep assessment (Persian) ${ic("arrow", "sm")}</a></div>
    </div>
    <p class="print-only">${ic("phone", "sm")} Contact: <span class="lt">${tel}</span> — Website: <span class="lt">lignox.ir/consulting</span> — <span class="lt">lignox.ir/contact</span></p>
  </div>
  <div class="rp-colophon"><span>Report ID: <span class="mono">${esc(state.assessmentId)}</span></span><span>Model: <span class="mono">${esc(r.modelId)} ${esc(r.modelVersion)}</span> — bank <span class="mono">${esc(r.bankVersion)}</span> — registry <span class="mono">${esc(r.registryVersion)}</span></span><span>This report was built in your browser.${isDemo ? ` <b>${DEMO}</b>` : ""}</span>${tel ? `<span>${ic("phone", "sm")} <span class="lt">${tel}</span></span>` : ""}</div>
</section>
${deepSec}
</div>`;

    if (window.LX360Site) window.LX360Site.price(root);
    pageRules(org, isDemo);
    charts(r, target, okDoms, T);
    motion();
    sectionSpy();
    btn.disabled = false; btn.innerHTML = `${ic("download", "sm")}<span>Download PDF</span>`;
    btn.addEventListener("click", () => downloadPdf(state, isDemo));
    html.dataset.ready = "1";
  }

  /* ---------- user PDF = the same generator and page as the PDF sent to the bot (LX360Pdf.fromPage on /360/report/) ---------- */
  let pdfBusy = false;
  function downloadPdf(state, isDemo) {
    if (pdfBusy) return; pdfBusy = true; finishCounters();
    const label = btn.innerHTML; btn.disabled = true; btn.setAttribute("aria-busy", "true"); btn.innerHTML = `<span>Building PDF…</span>`;
    const load = () => (window.LX360Pdf ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement("script"); s.src = "/assets/v2/360/en/report-pdf.js?v=3"; s.onload = res; s.onerror = rej; document.head.appendChild(s); }));
    const id = String(state.assessmentId || "report").replace(/[^A-Za-z0-9_-]+/g, "");
    const org = (state.intake && state.intake.orgName) || id;
    load().then(() => window.LX360Pdf.fromPage("/en/360/report/" + (isDemo && demoParam ? "?demo=1" : ""), { margins: [13, 12, 13, 12], title: "LignoX 360 Scan — " + org }))
      .then(blob => {
        const url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = `LignoX-360-Scan-${id}.pdf`; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      })
      .catch(() => { window.print(); })
      .then(() => { pdfBusy = false; btn.disabled = false; btn.removeAttribute("aria-busy"); btn.innerHTML = label; });
  }

  /* ---------- running header / footer for print (English page numbers) ---------- */
  function pageRules(org, isDemo) {
    const q = s => '"' + String(s).replace(/["\\]/g, "").replace(/\s+/g, " ").slice(0, 96) + '"';
    const box = 'font-family: "LX Sans", Roboto, Arial, sans-serif; font-size: 7.5pt; color: #6b5e4c;';
    const st = document.createElement("style");
    st.media = "print";
    const logo = 'image-set(url("/assets/p7/lignox-logo-sm.webp") 4x)';
    st.textContent = `@page { @top-center { content: ${logo}; vertical-align: middle; } @bottom-center { content: "lignox.ir"; ${box} font-weight: 700; color: #7d561c; direction: ltr; vertical-align: middle; } @bottom-right { content: "Page " counter(page) " of " counter(pages); ${box} vertical-align: middle; } }`;
    document.head.appendChild(st);
  }

  /* ---------- charts (ECharts, SVG) ---------- */
  function charts(r, target, okDoms, T) {
    if (!window.echarts) { document.querySelectorAll("[data-chart]").forEach(el => { el.classList.add("na-chart"); el.textContent = "The chart did not load"; }); return; }
    const cssv = n => getComputedStyle(document.body).getPropertyValue(n).trim();
    const screenPal = () => ({ ink: cssv("--rp-ink"), muted: cssv("--rp-muted"), line: cssv("--rp-line"), soft: cssv("--rp-line-soft"), gold: cssv("--rp-gold"), surface: cssv("--rp-surface"), bg: cssv("--rp-bg"), crit: cssv("--rp-crit"), weak: cssv("--rp-weak"), mid: cssv("--rp-mid"), ok: cssv("--rp-ok"), good: cssv("--rp-good"), na: cssv("--rp-na"), light: html.dataset.lxTheme === "light" });
    const paper = { ink: "#1f1a14", muted: "#5a4f41", line: "#cdbfa8", soft: "#e9e0d2", gold: "#9a6b22", surface: "#ffffff", bg: "#ffffff", crit: "#a3281d", weak: "#b4581d", mid: "#9a6b22", ok: "#5b7a23", good: "#23683a", na: "#8a7f70", light: true };
    const coverPal = { ...paper, ink: "#faf4e9", muted: "#c4b8a4", line: "#514435", soft: "#2c2620", gold: "#e4b974", light: false };
    const bc = (p, v) => (v == null ? p.na : v < 20 ? p.crit : v < 40 ? p.weak : v < 60 ? p.mid : v < 80 ? p.ok : p.good);
    const A = (p, a) => ({ animation: a, animationDuration: 1300, animationEasing: "cubicOut", animationDurationUpdate: 600, textStyle: { fontFamily: FONT, color: p.ink }, tooltip: { confine: true, textStyle: { fontFamily: FONT, color: p.ink }, backgroundColor: p.surface, borderColor: p.line } });
    const wrapN = (s, n) => { const out = []; let line = ""; String(s).split(/\s+/).forEach(wd => { if (line && (line + " " + wd).length > n) { out.push(line); line = wd; } else line = line ? line + " " + wd : wd; }); if (line) out.push(line); return out.join("\n"); };
    const fa0 = v => Math.round(v).toLocaleString("en-US");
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
          legend: { bottom: 0, data: ["Current state", ...(target != null ? ["Target"] : [])], textStyle: { fontFamily: FONT, color: p.muted, fontSize: 11 }, itemWidth: 16, itemHeight: 3, icon: "rect" },
          radar: { indicator: okDoms.map(d => ({ name: wrapN(d.name, narrow ? 10 : 14), max: 100 })), radius: narrow ? "56%" : "64%", center: ["50%", "47%"], splitNumber: 4, shape: "polygon",
            axisName: { color: p.muted, fontFamily: FONT, fontSize: narrow ? 9 : 10.5, lineHeight: narrow ? 12 : 14 }, nameGap: narrow ? 4 : 7,
            splitLine: { lineStyle: { color: p.soft } }, splitArea: { areaStyle: { color: ["transparent", alpha(p.gold, p.light ? .03 : .025)] } }, axisLine: { lineStyle: { color: p.soft } } },
          series: [{ type: "radar", data: [
            { name: "Current state", value: okDoms.map(d => d.score), symbol: "circle", symbolSize: 5, areaStyle: { color: alpha(p.gold, .22) }, lineStyle: { color: p.gold, width: 2 }, itemStyle: { color: p.gold } },
            ...(target != null ? [{ name: "Target", value: okDoms.map(() => target), symbol: "none", lineStyle: { color: p.ink, width: 1.2, type: "dashed", opacity: .75 }, itemStyle: { color: p.ink }, areaStyle: { opacity: 0 } }] : [])] }],
          tooltip: Object.assign(A(p, a).tooltip, { trigger: "item" })
        });
      },
      bars(p, a, w) {
        if (!okDoms.length) return null;
        const ds = [...okDoms].sort((x, y) => x.score - y.score);
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          grid: { left: narrow ? 118 : 176, right: 34, top: 8, bottom: 22 },
          xAxis: { type: "value", max: 100, inverse: false, splitNumber: 5, axisLabel: { color: p.muted, fontFamily: FONT, fontSize: 9.5, formatter: v => fa0(v) }, splitLine: { lineStyle: { color: p.soft } } },
          yAxis: { type: "category", position: "left", inverse: true, data: ds.map(d => wrapN(d.name, narrow ? 16 : 28)), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { interval: 0, color: p.ink, fontFamily: FONT, fontSize: narrow ? 9.5 : 10.5, lineHeight: narrow ? 12 : 14 } },
          tooltip: Object.assign(A(p, a).tooltip, { trigger: "axis", axisPointer: { type: "shadow" }, formatter: q => `${ds[q[0].dataIndex].name}: ${fa0(q[0].value)}${target != null ? ` — target ${fa0(target)}` : ""}` }),
          series: [{ type: "bar", barWidth: "58%", data: ds.map(d => ({ value: d.score, itemStyle: { color: bc(p, d.score), borderRadius: [0, 3, 3, 0] } })),
            label: { show: true, position: "right", color: p.muted, fontFamily: FONT, fontSize: 9.5, formatter: q => fa0(q.value) },
            markLine: target != null ? { silent: true, symbol: "none", lineStyle: { color: p.ink, type: "dashed", width: 1, opacity: .7 }, label: { show: false }, data: [{ xAxis: target }] } : undefined }]
        });
      },
      matrix(p, a, w) {
        const fs = r.findings; if (!fs.length) return null;
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          grid: { left: 52, right: 22, top: 16, bottom: 46 },
          xAxis: { name: "Urgency (model estimate)", nameLocation: "middle", nameGap: 28, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { lineStyle: { color: p.soft } }, axisLine: { lineStyle: { color: p.line } } },
          yAxis: { name: "Impact (model estimate)", nameLocation: "middle", nameGap: 34, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { lineStyle: { color: p.soft } }, axisLine: { lineStyle: { color: p.line } } },
          tooltip: Object.assign(A(p, a).tooltip, { formatter: q => `${fs[q.dataIndex].title}<br/>Impact ${fa0(q.value[1])} — urgency ${fa0(q.value[0])} — severity ${fa0(fs[q.dataIndex].severity)}` }),
          series: [{ type: "scatter", data: fs.map(f => [f.urgency, f.impactScore]), symbolSize: (v, q) => 16 + fs[q.dataIndex].severity / 9,
            itemStyle: { color: alpha(p.gold, .82), borderColor: p.light ? "#fff" : p.bg, borderWidth: 1.5 },
                        label: { show: true, position: "inside", color: p.light ? "#fff" : "#1e160b", fontFamily: FONT, fontWeight: 800, fontSize: 10.5, formatter: q => fa0(q.dataIndex + 1) },
            markArea: { silent: true, itemStyle: { color: alpha(p.crit, .07) }, label: { color: p.muted, fontFamily: FONT, fontSize: 9.5, position: "insideTopRight" }, data: [[{ name: "Immediate priority", xAxis: 50, yAxis: 50 }, { xAxis: 100, yAxis: 100 }]] },
            markLine: { silent: true, symbol: "none", lineStyle: { color: p.line, type: "dashed" }, label: { show: false }, data: [{ xAxis: 50 }, { yAxis: 50 }] } }]
        });
      },
      erp(p, a) {
        const n = r.indices.ENI && r.indices.ENI.value, e = r.indices.ERI && r.indices.ERI.value;
        if (n == null || e == null || ["conditional", "insufficient"].includes(r.erp.status)) return null;
        const q = (name, x0, y0, x1, y1, c) => [{ name, xAxis: x0, yAxis: y0, itemStyle: { color: c } }, { xAxis: x1, yAxis: y1 }];
        return Object.assign(A(p, a), {
          grid: { left: 52, right: 18, top: 14, bottom: 46 },
          xAxis: { name: "Implementation readiness (ERI)", nameLocation: "middle", nameGap: 28, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { show: false }, axisLine: { lineStyle: { color: p.line } } },
          yAxis: { name: "Necessity (ENI)", nameLocation: "middle", nameGap: 34, min: 0, max: 100, nameTextStyle: { fontFamily: FONT, color: p.muted, fontSize: 10.5 }, axisLabel: { color: p.muted, formatter: v => fa0(v), fontFamily: FONT, fontSize: 9.5 }, splitLine: { show: false }, axisLine: { lineStyle: { color: p.line } } },
          series: [{ type: "scatter", symbolSize: 20, data: [[e, n]], itemStyle: { color: p.gold, borderColor: p.light ? "#fff" : p.bg, borderWidth: 3, shadowBlur: p.light ? 0 : 16, shadowColor: alpha(p.gold, .6) },
            label: { show: true, position: "top", distance: 8, color: p.ink, fontFamily: FONT, fontWeight: 800, fontSize: 11, formatter: "Your organization" },
            markArea: { silent: true, label: { color: p.muted, fontFamily: FONT, fontSize: 9.5, position: "inside" }, data: [
              q("Necessary, but not ready", 0, 50, 50, 100, alpha(p.weak, .09)), q("Necessary and ready", 50, 50, 100, 100, alpha(p.good, .08)),
              q("Neither necessary nor ready", 0, 0, 50, 50, alpha(p.line, .08)), q("Ready, but low necessity", 50, 0, 100, 50, alpha(p.gold, .07))] } }]
        });
      },
      donut(p, a, w) {
        const d = r.solutionsDistribution || {}, keys = Object.keys(d); if (!keys.length) return null;
        const pal = [p.gold, p.ok, p.weak, p.muted, p.good, p.crit, p.line, p.mid, p.ink];
        const narrow = w < 520;
        return Object.assign(A(p, a), {
          tooltip: Object.assign(A(p, a).tooltip, { formatter: q => `${q.name}: ${fa0(q.value)} action(s)` }),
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
      if (!o) { el.classList.add("na-chart"); el.innerHTML = `<span>${NA} for this chart</span>`; return; }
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
  function finishCounters() { document.querySelectorAll("[data-count]").forEach(el => { el.textContent = Number(el.dataset.count).toLocaleString("en-US"); }); }
  function motion() {
    const els = [...document.querySelectorAll(".rv")];
    if (reduced || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    html.classList.add("rp-anim");
    const countUp = el => { const to = Number(el.dataset.count), t0 = performance.now(), d = 1100; const step = now => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e).toLocaleString("en-US"); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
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
