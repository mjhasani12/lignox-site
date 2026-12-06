/* LignoX 360 v3 — shared core: data loading, state, Persian formatting, SVG charts.
   Scores come only from the deterministic rule engine (assets/v2/360/engine.js). */
(function () {
  "use strict";
  const BASE = (document.querySelector('meta[name="lx-base"]') || {}).content || "";
  const DATA = BASE + "/assets/v2/360/data/";
  const KEY = "lx360.state.v3";
  const fa = n => (n == null || n === "" ? "—" : String(n).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const DIMS = { define: "تعریف", measure: "اندازه‌گیری", execute: "اجرا", improve: "بهبود" };
  const IDX_ORDER = [
    ["OHI", "سلامت سازمان", "Health"], ["OMI", "بلوغ سازمانی", "Maturity"], ["DMI", "بلوغ دیجیتال", "Digital"], ["ENI", "ضرورت ERP", "ERP Necessity"],
    ["ERI", "آمادگی استقرار ERP", "ERP Readiness"], ["ARI", "آمادگی هوش مصنوعی", "AI Readiness"], ["LFI", "تناسب LignoX", "LignoX Fit"], ["DCI", "اطمینان ارزیابی", "Confidence"]];
  const color = v => v == null ? "var(--faint)" : v < 35 ? "#B4442E" : v < 55 ? "#C68A1E" : v < 75 ? "#4F7385" : "#2E8B62";
  const bandLabel = v => v == null ? "داده ناکافی" : v < 35 ? "ضعیف" : v < 55 ? "نیازمند بهبود" : v < 75 ? "قابل قبول" : "قوی";

  async function loadData() {
    const get = f => fetch(DATA + f).then(r => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
    const [bank, registry, config] = await Promise.all([get("question-bank.v1.json"), get("capability-registry.v1.json"), get("model-config.v1.json")]);
    return { bank, registry, config };
  }
  const loadState = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const saveState = s => { try { s.updatedAt = new Date().toISOString(); localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; } };
  async function demoState() {
    const r = await fetch(BASE + "/assets/v3/data/demo-answers.json"); const j = await r.json();
    return Object.assign({ assessmentId: "LX360-DEMO-0001", createdAt: new Date().toISOString(), demo: true, idx: 0 }, j);
  }
  function compute(D, s) { return window.LX360.computeAll(D.bank, D.registry, D.config, s.intake || {}, s.answers || {}, {}); }
  function indexVal(R, k) {
    if (k === "DCI") return { value: R.confidence.value, label: R.confidence.level };
    const i = R.indices[k]; return i ? { value: i.value, status: i.status } : { value: null };
  }

  /* ---------- tooltip ---------- */
  function initTips(root) {
    let tip = document.getElementById("lx-tip");
    if (!tip) { tip = document.createElement("div"); tip.id = "lx-tip"; tip.className = "lx-tip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip); }
    const show = (e, t) => { tip.textContent = t; tip.style.opacity = 1; const x = e.clientX, y = e.clientY; tip.style.left = clamp(x - tip.offsetWidth / 2, 8, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = (y - tip.offsetHeight - 12) + "px"; };
    (root || document).addEventListener("pointermove", e => { const t = e.target.closest && e.target.closest("[data-tip]"); if (t) show(e, t.getAttribute("data-tip")); else tip.style.opacity = 0; });
    (root || document).addEventListener("pointerleave", () => (tip.style.opacity = 0));
    (root || document).addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-tip]"); if (t) show(e, t.getAttribute("data-tip")); });
  }

  /* ---------- chart wrapper ---------- */
  function card(o) {
    const legend = o.legend ? `<div class="ch-legend">${o.legend.map(([c, l, dash]) => `<span><i style="background:${c}${dash ? ";background-image:repeating-linear-gradient(90deg,#fff 0 2px,transparent 2px 5px)" : ""}"></i>${esc(l)}</span>`).join("")}</div>` : "";
    return `<figure class="ch-card${o.wide ? " wide" : ""}" id="${o.id || ""}"><figcaption class="ch-head"><div><h3>${esc(o.title)}</h3>${o.en ? `<span class="kicker">${o.en}</span>` : ""}</div>${o.unit ? `<span class="ch-unit">واحد: ${esc(o.unit)}</span>` : ""}</figcaption>${legend}<div class="ch-body">${o.svg}</div>${o.note ? `<p class="ch-note"><b>تفسیر مدیریتی:</b> ${o.note}</p>` : ""}</figure>`;
  }

  /* ---------- charts (return SVG strings) ---------- */
  function radar(R) {
    const ds = Object.values(R.domains).filter(d => d.status !== "na");
    const n = ds.length, cx = 260, cy = 230, r = 165, tgt = R.target && R.target.score;
    const pt = (i, v) => { const a = -Math.PI / 2 - (i * 2 * Math.PI) / n; return [cx + Math.cos(a) * r * v / 100, cy + Math.sin(a) * r * v / 100]; };
    let g = "";
    [20, 40, 60, 80, 100].forEach(v => { g += `<polygon points="${ds.map((_, i) => pt(i, v).join(",")).join(" ")}" fill="none" stroke="var(--line-2)" stroke-width="1"/>`; });
    ds.forEach((d, i) => { const [x, y] = pt(i, 100); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--line)"/>`; const [lx, ly] = pt(i, 118); g += `<text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" class="ch-lbl">${esc(d.name.split(" ")[0].replace("،", ""))}</text>`; });
    if (tgt) g += `<polygon points="${ds.map((_, i) => pt(i, tgt).join(",")).join(" ")}" fill="none" stroke="#4F7385" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    g += `<polygon points="${ds.map((d, i) => pt(i, d.score == null ? 0 : d.score).join(",")).join(" ")}" fill="rgba(189,144,85,.22)" stroke="#BD9055" stroke-width="2.2" stroke-linejoin="round"/>`;
    ds.forEach((d, i) => { if (d.score == null) return; const [x, y] = pt(i, d.score); g += `<circle cx="${x}" cy="${y}" r="4.5" fill="#BD9055" stroke="#fff" stroke-width="1.5" data-tip="${esc(d.name)}: ${fa(d.score)} از ۱۰۰ (${esc(d.band || "")})"/>`; });
    return `<svg viewBox="0 0 520 460" class="ch-svg" role="img" aria-label="نمودار راداری امتیاز ${fa(n)} حوزه">${g}</svg>`;
  }
  function heatmap(R) {
    const ds = Object.values(R.domains).filter(d => d.status !== "na");
    const cols = ["define", "measure", "execute", "improve"];
    const cell = (v, t) => `<td class="hm" style="--c:${color(v)};--o:${v == null ? 0 : .18 + v / 130}" data-tip="${esc(t)}: ${v == null ? "داده ناکافی" : fa(Math.round(v)) + " از ۱۰۰"}">${v == null ? "—" : fa(Math.round(v))}</td>`;
    return `<div class="table-wrap hm-wrap"><table class="hm-table"><thead><tr><th>حوزه</th>${cols.map(c => `<th>${DIMS[c]}</th>`).join("")}<th>کل</th></tr></thead><tbody>${ds.map(d => `<tr><th>${esc(d.name)}</th>${cols.map(c => cell(d.dims[c], d.name + " · " + DIMS[c])).join("")}${cell(d.score, d.name + " · کل")}</tr>`).join("")}</tbody></table></div>`;
  }
  function gap(R) {
    const t = (R.target && R.target.score) || 60;
    const ds = Object.values(R.domains).filter(d => d.score != null).map(d => Object.assign({ gap: t - d.score }, d)).sort((a, b) => b.gap - a.gap).slice(0, 12);
    const H = 26, W = 520, L = 150, h = ds.length * H + 30; let g = "";
    const x = v => L + (W - L - 20) * v / 100;
    [0, 25, 50, 75, 100].forEach(v => { g += `<line x1="${x(v)}" y1="0" x2="${x(v)}" y2="${h - 22}" stroke="var(--line)"/><text x="${x(v)}" y="${h - 6}" text-anchor="middle" class="ch-ax">${fa(v)}</text>`; });
    ds.forEach((d, i) => { const y = i * H + 4; g += `<text x="${L - 8}" y="${y + 13}" direction="rtl" text-anchor="start" class="ch-lbl fa">${esc(d.name)}</text><rect x="${x(0)}" y="${y + 3}" width="${x(d.score) - x(0)}" height="14" rx="4" fill="${color(d.score)}" data-tip="${esc(d.name)}: ${fa(d.score)} — فاصله تا هدف ${fa(Math.max(0, Math.round(d.gap)))}"/>`; if (d.gap > 0) g += `<rect x="${x(d.score)}" y="${y + 3}" width="${x(t) - x(d.score)}" height="14" rx="4" fill="none" stroke="${color(d.score)}" stroke-dasharray="3 3"/>`; });
    g += `<line x1="${x(t)}" y1="0" x2="${x(t)}" y2="${h - 22}" stroke="#4F7385" stroke-width="2"/>`;
    return `<svg viewBox="0 0 ${W} ${h}" class="ch-svg" role="img" aria-label="تحلیل شکاف حوزه‌ها تا سطح هدف" style="direction:ltr">${g}</svg>`;
  }
  function pareto(R) {
    const fs = R.findings.slice().sort((a, b) => b.severity - a.severity);
    if (fs.length < 3) return null;
    const tot = fs.reduce((s, f) => s + f.severity, 0); let cum = 0;
    const W = 520, H = 260, L = 36, B = 200, bw = (W - L - 40) / fs.length; let g = "", line = [];
    [0, 50, 100].forEach(v => { const y = B - (B - 20) * v / 100; g += `<line x1="${L}" y1="${y}" x2="${W - 30}" y2="${y}" stroke="var(--line)"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" class="ch-ax">${fa(v)}</text><text x="${W - 26}" y="${y + 4}" class="ch-ax">${fa(v)}٪</text>`; });
    fs.forEach((f, i) => { const x = L + i * bw + 8, hh = (B - 20) * f.severity / 100; cum += f.severity; const cy = B - (B - 20) * cum / tot; line.push([x + (bw - 16) / 2, cy]);
      g += `<rect x="${x}" y="${B - hh}" width="${bw - 16}" height="${hh}" rx="5" fill="${f.critical ? "#B4442E" : "#C68A1E"}" opacity=".85" data-tip="${esc(f.title)} — شدت ${fa(f.severity)}"/><text x="${x + (bw - 16) / 2}" y="${B + 16}" text-anchor="middle" class="ch-lbl fa">${esc(f.domainName.split(" ")[0])}</text>`; });
    g += `<polyline points="${line.map(p => p.join(",")).join(" ")}" fill="none" stroke="#4F7385" stroke-width="2.2"/>` + line.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#4F7385"/>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg" role="img" aria-label="نمودار پارتو شدت عارضه‌ها" style="direction:ltr">${g}</svg>`;
  }
  function matrix(points, o) {
    const W = 420, H = 340, L = 46, T = 14, S = 280;
    const X = v => L + S * v / 100, Y = v => T + S - S * v / 100; let g = "";
    o.quads.forEach(([x, y, t, c]) => { g += `<rect x="${X(x ? 50 : 0)}" y="${Y(y ? 100 : 50)}" width="${S / 2}" height="${S / 2}" fill="${c}" opacity=".10"/><text x="${X(x ? 75 : 25)}" y="${Y(y ? 92 : 42)}" text-anchor="middle" class="ch-q fa">${esc(t)}</text>`; });
    g += `<rect x="${L}" y="${T}" width="${S}" height="${S}" fill="none" stroke="var(--line-2)"/><line x1="${X(50)}" y1="${T}" x2="${X(50)}" y2="${T + S}" stroke="var(--line-2)" stroke-dasharray="4 4"/><line x1="${L}" y1="${Y(50)}" x2="${L + S}" y2="${Y(50)}" stroke="var(--line-2)" stroke-dasharray="4 4"/>`;
    [0, 50, 100].forEach(v => { g += `<text x="${X(v)}" y="${T + S + 16}" text-anchor="middle" class="ch-ax">${fa(v)}</text><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="ch-ax">${fa(v)}</text>`; });
    g += `<text x="${L + S / 2}" y="${H - 4}" text-anchor="middle" class="ch-lbl fa">${esc(o.xl)}</text><text transform="translate(12 ${T + S / 2}) rotate(-90)" text-anchor="middle" class="ch-lbl fa">${esc(o.yl)}</text>`;
    points.forEach((p, i) => { g += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 9}" fill="${p.c || "#BD9055"}" stroke="#fff" stroke-width="2" data-tip="${esc(p.t)}"/>${p.l ? `<text x="${X(p.x)}" y="${Y(p.y) + 4}" text-anchor="middle" class="ch-pt">${p.l}</text>` : ""}`; });
    return `<svg viewBox="0 0 ${W} ${H}" class="ch-svg sq" role="img" aria-label="${esc(o.aria)}" style="direction:ltr">${g}</svg>`;
  }
  const impactMatrix = R => R.findings.length ? matrix(R.findings.map((f, i) => ({ x: f.urgency, y: f.impactScore, c: f.critical ? "#B4442E" : "#C68A1E", l: fa(i + 1), r: 11, t: `${i + 1}. ${f.title} — اثر ${fa(f.impactScore)}، فوریت ${fa(f.urgency)}` })),
    { xl: "فوریت ←", yl: "اثر ←", aria: "ماتریس اثر و فوریت عارضه‌ها", quads: [[0, 0, "پایش", "#8FA9B5"], [1, 0, "اقدام سریع", "#C68A1E"], [0, 1, "برنامه‌ریزی", "#4F7385"], [1, 1, "اولویت اول", "#B4442E"]] }) : null;
  const erpMatrix = R => matrix([{ x: R.erp.necessity == null ? 50 : R.erp.necessity, y: R.erp.readiness == null ? 50 : R.erp.readiness, r: 12, c: "#BD9055", t: `ضرورت ${fa(R.erp.necessity)} · آمادگی ${fa(R.erp.readiness)}` }],
    { xl: "ضرورت ERP ←", yl: "آمادگی استقرار ←", aria: "ماتریس ضرورت در برابر آمادگی ERP", quads: [[0, 0, "ERP فعلاً لازم نیست", "#8FA9B5"], [1, 0, "ابتدا آماده‌سازی", "#C68A1E"], [0, 1, "ابزار ساده کافی است", "#4F7385"], [1, 1, "آماده انتخاب ERP", "#2E8B62"]] });
  function donut(R, types) {
    const e = Object.entries(R.solutionsDistribution || {}).filter(([, v]) => v > 0); if (!e.length) return null;
    const cols = ["#BD9055", "#4F7385", "#8FA9B5", "#7A8F6A", "#C9B28A", "#3A4A54", "#B4442E", "#2E8B62", "#86622F"];
    const tot = e.reduce((s, [, v]) => s + v, 0); let a = -Math.PI / 2, g = "";
    e.forEach(([k, v], i) => { const a2 = a + 2 * Math.PI * v / tot, la = a2 - a > Math.PI ? 1 : 0, r = 90, ri = 56, c = 110;
      const p = (ang, rr) => [c + Math.cos(ang) * rr, c + Math.sin(ang) * rr];
      const [x1, y1] = p(a, r), [x2, y2] = p(a2, r), [x3, y3] = p(a2, ri), [x4, y4] = p(a, ri);
      g += `<path d="M${x1} ${y1}A${r} ${r} 0 ${la} 1 ${x2} ${y2}L${x3} ${y3}A${ri} ${ri} 0 ${la} 0 ${x4} ${y4}Z" fill="${cols[i % 9]}" data-tip="${esc(types[k] || k)}: ${fa(v)} راهکار (${fa(Math.round(100 * v / tot))}٪)"/>`; a = a2; });
    g += `<text x="110" y="106" text-anchor="middle" class="ch-big">${fa(tot)}</text><text x="110" y="128" text-anchor="middle" class="ch-lbl fa">راهکار</text>`;
    const leg = e.map(([k, v], i) => `<li><i style="background:${cols[i % 9]}"></i>${esc(types[k] || k)}<b>${fa(v)}</b></li>`).join("");
    return `<div class="donut"><svg viewBox="0 0 220 220" class="ch-svg" role="img" aria-label="توزیع نوع راهکارها">${g}</svg><ul class="donut-leg">${leg}</ul></div>`;
  }
  function bars(items, o) {
    if (!items.length) return null;
    return `<ul class="hbars">${items.map(it => `<li data-tip="${esc(it.tip || it.label + ": " + fa(it.value))}"><span class="hb-l">${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span><span class="hb-t"><i style="width:${clamp(it.value, 0, 100)}%;background:${it.c || color(it.value)}"></i></span><b>${it.badge ? esc(it.badge) : fa(Math.round(it.value)) + (o && o.pct ? "٪" : "")}</b></li>`).join("")}</ul>`;
  }
  const H_DAYS = { 0: [0, 14], 1: [0, 30], 2: [30, 90], 3: [90, 180], 4: [180, 365] };
  function horizonIdx(r) { const h = String(r.horizon); if (/۳۶۵|365/.test(h)) return 4; if (/۱۸۰|180/.test(h)) return 3; if (/۹۰|90/.test(h)) return 2; if (/۳۰|30/.test(h)) return 1; return 0; }
  function gantt(R, max) {
    const rows = R.roadmap.slice().sort((a, b) => horizonIdx(a) - horizonIdx(b)).slice(0, max || 12); if (!rows.length) return null;
    const W = 760, L = 260, rh = 26, T = 26, h = T + rows.length * rh + 10, X = d => L + (W - L - 10) * d / 365; let g = "";
    [[0, "امروز"], [30, "۳۰"], [90, "۹۰"], [180, "۱۸۰"], [365, "۳۶۵ روز"]].forEach(([d, t]) => { g += `<line x1="${X(d)}" y1="${T - 6}" x2="${X(d)}" y2="${h - 6}" stroke="var(--line)"/><text x="${X(d)}" y="14" text-anchor="middle" class="ch-ax fa">${t}</text>`; });
    const pc = { P0: "#B4442E", P1: "#C68A1E", P2: "#4F7385", P3: "#8FA9B5" };
    rows.forEach((r, i) => { const [s, e] = H_DAYS[horizonIdx(r)], y = T + i * rh; const t = r.title.length > 34 ? r.title.slice(0, 33) + "…" : r.title;
      g += `<text x="${L - 8}" y="${y + 15}" direction="rtl" text-anchor="start" class="ch-lbl fa">${esc(t)}</text><rect x="${X(s)}" y="${y + 5}" width="${Math.max(8, X(e) - X(s))}" height="15" rx="5" fill="${pc[r.priority] || "#BD9055"}" data-tip="${esc(r.title)} — ${esc(r.horizon)} · ${esc(r.priority)} · مسئول: ${esc(r.owner)}"/>`; });
    return `<svg viewBox="0 0 ${W} ${h}" class="ch-svg" role="img" aria-label="گانت نقشه راه تحول" style="direction:ltr">${g}</svg>`;
  }
  function gauge(v) {
    const a = Math.PI * (1 - clamp(v || 0, 0, 100) / 100), x = 110 + Math.cos(a) * 80, y = 110 - Math.sin(a) * 80;
    return `<svg viewBox="0 0 220 130" class="ch-svg gauge" role="img" aria-label="میزان اطمینان ${fa(v)} از ۱۰۰"><path d="M30 110A80 80 0 0 1 190 110" fill="none" stroke="var(--line-2)" stroke-width="16" stroke-linecap="round"/><path d="M30 110A80 80 0 0 1 ${x} ${y}" fill="none" stroke="${color(v)}" stroke-width="16" stroke-linecap="round"/><text x="110" y="100" text-anchor="middle" class="ch-big">${fa(v)}</text></svg>`;
  }
  function classify(R) {
    const out = { management: [], process: [], technology: [] };
    R.findings.forEach(f => { const t = (f.solutions || []).map(s => s.type);
      if (t.some(x => ["management", "structure"].includes(x))) out.management.push(f.title);
      if (t.some(x => ["process", "training"].includes(x))) out.process.push(f.title);
      if (t.some(x => ["software", "data", "infrastructure", "automation", "ai"].includes(x))) out.technology.push(f.title); });
    return out;
  }
  const GLOSSARY = { ERP: "برنامه‌ریزی منابع سازمان؛ نرم‌افزار یکپارچه برای ثبت و مدیریت اطلاعات واحدها.", MES: "سیستم اجرای تولید؛ ثبت و کنترل کار در ایستگاه‌ها و سالن.", APS: "برنامه‌ریزی پیشرفته تولید بر اساس ظرفیت واقعی.", MRP: "برنامه‌ریزی نیازمندی مواد بر اساس سفارش‌ها و BOM.", BOM: "فهرست مواد و قطعات یک محصول.", KPI: "شاخص کلیدی عملکرد؛ عددی برای پایش یک هدف.", CRM: "مدیریت ارتباط با مشتری.", BI: "هوش تجاری؛ داشبورد و تحلیل داده.", Lean: "رویکرد ناب؛ حذف اتلاف و فعالیت بدون ارزش.", TOC: "تئوری محدودیت‌ها؛ مدیریت گلوگاه.", OTD: "درصد تحویل به‌موقع سفارش‌ها.", RACI: "ماتریس مسئولیت: مجری، پاسخگو، مشورت‌دهنده، مطلع.", "گلوگاه": "ایستگاه یا منبعی که ظرفیتش کل خروجی را محدود می‌کند.", "ظرفیت": "حداکثر کاری که یک ایستگاه در زمان مشخص انجام می‌دهد.", "زمان استاندارد": "زمان تعریف‌شده برای انجام یک عملیات توسط فرد ماهر با روش استاندارد.", "نقطه سفارش": "سطح موجودی که با رسیدن به آن باید خرید انجام شود.", "یکپارچه": "سیستم‌هایی که داده مشترک دارند و اطلاعات را دوباره ثبت نمی‌کنند." };
  function glossaryFor(text) { return Object.entries(GLOSSARY).filter(([k]) => new RegExp(k.length <= 4 ? "\\b" + k + "\\b" : k).test(text)); }

  window.LXC = { BASE, KEY, fa, esc, clamp, color, bandLabel, DIMS, IDX_ORDER, loadData, loadState, saveState, demoState, compute, indexVal, initTips, card, radar, heatmap, gap, pareto, impactMatrix, erpMatrix, donut, bars, gantt, gauge, classify, horizonIdx, glossaryFor };
})();
