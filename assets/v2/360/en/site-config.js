/* LignoX 360 — site config + assessment delivery (client only, no secrets).
 * LX360Site.config()  -> Promise<{deepPrice, submitEndpoint, submitEndpoints, botUrl, ...}> (cached; falls back to defaults offline)
 * Delivery is endpoint-list based: data/site-config.json submitEndpoints = [primary, fallback, ...] (submitEndpoint kept for old pages).
 *   The last endpoint that worked is tried first. *.workers.dev and *.pages.dev are filtered separately in Iran.
 * LX360Site.enqueue(payload) -> small JSON (intake + contact + summary) into a persistent localStorage outbox (lx360.outbox.v1),
 *   sent at once as text/plain (no CORS preflight) with keepalive; retried with backoff while the page is open, on the next page
 *   load, when the tab becomes visible again and when the device comes back online; sendBeacon on pagehide/hidden.
 *   The Worker dedupes per assessment, so repeats are harmless. Never for demo data.
 * LX360Site.ping(type, assessmentId) -> anonymous "started" counter (same outbox, /api/event).
 * LX360Site.submit(p) -> Promise<"sent"|"queued"|"skipped">; JSON (used by Deep as its fallback) through the outbox.
 * LX360Site.submitReport(meta, pdfBlob) -> Promise<"sent"|"skipped"|"failed">; the PDF (multipart: meta JSON + pdf), tried on each endpoint.
 * LX360Site.price(el) fills [data-deep-price] elements inside el (or document).
 */
(function (root) {
  "use strict";
  const URL_ = "/assets/v2/360/data/site-config.json?v=20261212";
  const DEF = { deepPrice: "2,950,000 tomans", submitEndpoint: "", submitEndpoints: [], botUrl: "https://t.me/lignoxdeepbot", cardNumber: "", cardBank: "", cardHolder: "" };
  let p = null;
  function config() {
    if (!p) p = fetch(URL_, { cache: "no-cache" }).then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(c => Object.assign({}, DEF, c || {}));
    return p;
  }
  const LS = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  const SENT = "lx360.submitted.v1", OUT = "lx360.outbox.v1", EP = "lx360.ep.v1";
  const sentIds = () => LS.get(SENT, []);
  const markSent = key => LS.set(SENT, sentIds().filter(k => k !== key).concat(key).slice(-80));
  /** submit endpoints in try order (last success first); only https */
  function endpoints(c) {
    const list = [].concat(Array.isArray(c.submitEndpoints) ? c.submitEndpoints : [], c.submitEndpoint || []).map(u => String(u || "").trim()).filter(u => /^https:\/\//.test(u));
    const uniq = list.filter((u, i) => list.indexOf(u) === i), last = LS.get(EP, "");
    return uniq.includes(last) ? [last].concat(uniq.filter(u => u !== last)) : uniq;
  }
  const urlFor = (ep, path) => path === "event" ? ep.replace(/\/api\/(submit|report)\/?$/, "/api/event") : ep;
  function postText(url, body, ms) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), ms || 15000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body, mode: "cors", credentials: "omit", cache: "no-store", keepalive: body.length < 60000, signal: ctl ? ctl.signal : undefined })
      .then(r => { clearTimeout(t); return r.status; }, e => { clearTimeout(t); throw e; });
  }
  /* ---------- persistent outbox ---------- */
  const MAXAGE = 30 * 864e5, BACKOFF = [0, 4e3, 15e3, 45e3, 120e3, 300e3];
  const outbox = () => LS.get(OUT, []).filter(x => x && x.k && x.body && Date.now() - (x.c || 0) < MAXAGE);
  const saveOut = list => LS.set(OUT, list.slice(-25));
  let flushing = null, timer = null;
  function enqueueRaw(k, path, bodyObj) {
    if (sentIds().includes(k)) return false;
    const list = outbox();
    if (list.some(x => x.k === k)) { flush(); return true; }
    let body; try { body = JSON.stringify(bodyObj); } catch (e) { return false; }
    list.push({ k, path, body, c: Date.now(), n: 0, t: 0 });
    if (!saveOut(list)) mem.push(list[list.length - 1]); // storage full/blocked: keep it in memory for this page
    flush();
    return true;
  }
  const mem = [];
  function sendOne(item, eps) {
    let i = 0, perm = 0;
    const next = () => {
      if (i >= eps.length) return Promise.resolve(perm === eps.length ? "drop" : "retry"); // drop only if every endpoint refused it for good
      const ep = eps[i++];
      return postText(urlFor(ep, item.path), item.body).then(st => {
        if (st >= 200 && st < 300 || st === 409) { LS.set(EP, ep); return "done"; }
        if (st === 400 || st === 403 || st === 413 || st === 415) perm++;
        return next(); // 429 / 5xx / blocked: try the next endpoint, then retry later
      }, () => next());
    };
    return next();
  }
  function flush() {
    if (flushing) return flushing;
    flushing = config().then(c => {
      const eps = endpoints(c);
      if (!eps.length) return;
      const now = Date.now(), due = outbox().concat(mem).filter(x => (x.t || 0) <= now);
      return due.reduce((pr, item) => pr.then(() => sendOne(item, eps).then(res => {
        const list = outbox(), j = list.findIndex(x => x.k === item.k), m = mem.findIndex(x => x.k === item.k);
        if (res === "done" || res === "drop") {
          if (j >= 0) list.splice(j, 1); if (m >= 0) mem.splice(m, 1);
          if (res === "done") markSent(item.k);
        } else {
          const it = j >= 0 ? list[j] : m >= 0 ? mem[m] : null;
          if (it) { it.n = (it.n || 0) + 1; it.t = Date.now() + BACKOFF[Math.min(it.n, BACKOFF.length - 1)]; }
        }
        saveOut(list);
      })), Promise.resolve());
    }).catch(() => {}).then(() => {
      flushing = null;
      const rest = outbox().concat(mem);
      clearTimeout(timer);
      if (rest.length) { const wait = Math.max(1000, Math.min.apply(null, rest.map(x => (x.t || 0) - Date.now()))); timer = setTimeout(flush, wait); }
    });
    return flushing;
  }
  /** pagehide / hidden: hand every pending item to sendBeacon (fire-and-forget; stays queued until a fetch confirms). */
  let cfgNow = null;
  function beaconAll() {
    if (!cfgNow || !navigator.sendBeacon) return;
    const eps = endpoints(cfgNow); if (!eps.length) return;
    outbox().concat(mem).forEach(x => { try { navigator.sendBeacon(urlFor(eps[0], x.path), new Blob([x.body], { type: "text/plain;charset=UTF-8" })); } catch (e) { /* noop */ } });
  }
  if (typeof document !== "undefined" && typeof window !== "undefined" && !/[?&]lxpdf=/.test(location.search)) { // not inside the PDF-render iframe
    config().then(c => { cfgNow = c; });
    const kick = () => { if (outbox().length || mem.length) flush(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kick); else setTimeout(kick, 0);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") kick(); else beaconAll(); });
    window.addEventListener("pagehide", beaconAll);
    window.addEventListener("online", kick);
  }
  const keyOf = pl => "sum:" + pl.type + ":" + pl.assessmentId + ":" + (pl.completedAt || "");
  /** Completion summary (intake + contact + scores), queued and sent immediately. */
  function enqueue(payload) {
    if (!payload || payload.demo || !payload.assessmentId || !payload.type) return false;
    if (sentIds().includes("rpt:" + payload.type + ":" + payload.assessmentId + ":" + (payload.completedAt || ""))) return false; // PDF already delivered with its summary
    return enqueueRaw(keyOf(payload), "submit", payload);
  }
  /** Anonymous "started" counter: only type + the random assessment id. */
  function ping(type, assessmentId) {
    if (!type || !assessmentId || /^DEMO/.test(assessmentId)) return false;
    return enqueueRaw("st:" + type + ":" + assessmentId, "event", { type, event: "started", assessmentId });
  }
  function submit(payload) {
    if (!payload || payload.demo || !payload.assessmentId) return Promise.resolve("skipped");
    const k = keyOf(payload);
    if (sentIds().includes(k)) return Promise.resolve("skipped");
    if (!enqueueRaw(k, "submit", payload)) return Promise.resolve("skipped");
    return flush().then(() => (sentIds().includes(k) ? "sent" : "queued"));
  }
  function submitReport(meta, pdf) {
    return config().then(c => {
      const eps = endpoints(c);
      if (!meta || meta.demo || !meta.assessmentId || !pdf || !eps.length) return "skipped";
      const key = "rpt:" + meta.type + ":" + meta.assessmentId + ":" + (meta.completedAt || "");
      if (sentIds().includes(key)) return "skipped";
      const send = url => {
        const fd = new FormData();
        fd.append("meta", JSON.stringify(meta));
        fd.append("pdf", pdf, "report.pdf");
        const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const t = setTimeout(() => ctl && ctl.abort(), 90000);
        return fetch(url, { method: "POST", body: fd, mode: "cors", credentials: "omit", signal: ctl ? ctl.signal : undefined })
          .then(r => { clearTimeout(t); if (!r.ok && r.status !== 409) throw new Error("HTTP " + r.status); LS.set(EP, url); return "sent"; });
      };
      const tryAll = () => eps.reduce((pr, url) => pr.catch(() => send(url)), Promise.reject(new Error("start")));
      const ok = () => { markSent(key); markSent(keyOf(meta)); return "sent"; };
      return tryAll().then(ok).catch(() => new Promise(res => setTimeout(res, 8000)).then(tryAll).then(ok).catch(() => "failed"));
    }).catch(() => "failed");
  }
  /** Was this report already delivered from this browser? */
  function reportSent(type, id, completedAt) { return sentIds().includes("rpt:" + type + ":" + id + ":" + (completedAt || "")); }
  function price(scope) {
    // English page: format the price from the numeric value (the JSON deepPrice string is Persian)
    return config().then(c => { const txt = Number(c.deepPriceToman) > 0 ? Number(c.deepPriceToman).toLocaleString("en-US") + " tomans" : DEF.deepPrice; (scope || document).querySelectorAll("[data-deep-price]").forEach(el => { el.textContent = txt; }); return c; });
  }

  /* ---------- Scan vs Deep comparison (one source for /360/ and the Deep gate) ---------- */
  // y = has it, n = does not, p = partial (text says how), t = plain text value
  const COMPARE = [
    ["Number of questions", ["t", "About 47"], ["t", "240"], 1],
    ["Scores for 20 organizational areas", ["y"], ["y"], 1],
    ["Practical analysis of each area", ["n"], ["y"], 1],
    ["Root-cause analysis", ["p", "Only for the main findings"], ["y"], 1],
    ["Critical blockers", ["p", "Critical answers"], ["y", "With severity and data status"], 1],
    ["Action priority matrix", ["p", "Impact and urgency of findings"], ["y", "Impact × effort"], 0],
    ["Cross-area dependencies", ["n"], ["y"], 0],
    ["90-day roadmap (Gantt)", ["p", "General roadmap, no Gantt"], ["y", "13 weeks"], 1],
    ["KPI table", ["p", "List of indicators"], ["y", "With desired direction and owner"], 0],
    ["Actions with owner and first step", ["p", "Owner, no first step"], ["y"], 1],
    ["Practical solutions and action plan", ["p", "3 main issues, 5 immediate actions, 30-day plan"], ["y", "Root causes, RACI, 30- to 365-day roadmap"], 1],
    ["PDF report length", ["t", "About 5–8 pages"], ["t", "About 30 pages"], 1],
    ["Price", ["t", "Free"], ["price"], 1]
  ];
  const ICON = { y: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7"/></svg>', n: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17"/></svg>', p: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 12h12"/></svg>' };
  const WORD = { y: "Yes", n: "No", p: "Limited" };
  function compareCell(c, price) {
    if (c[0] === "t") return `<span class="cmp-t">${c[1]}</span>`;
    if (c[0] === "price") return `<span class="cmp-t cmp-price" data-deep-price>${price || DEF.deepPrice}</span>`;
    return `<span class="cmp-${c[0]}">${ICON[c[0]]}<b>${WORD[c[0]]}</b>${c[1] ? `<small>${c[1]}</small>` : ""}</span>`;
  }
  function compareTable(opts) {
    const o = opts || {}, rows = COMPARE.filter(r => !o.compact || r[3]);
    return `<table class="lx-cmp${o.compact ? " lx-cmp-sm" : ""}"><caption class="lx-cmp-cap">${o.caption || "Free Scan vs. Deep assessment"}</caption>
<thead><tr><th scope="col">Feature</th><th scope="col">Free Scan</th><th scope="col" class="cmp-deep">Deep assessment</th></tr></thead>
<tbody>${rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${compareCell(r[1], o.price)}</td><td class="cmp-deep">${compareCell(r[2], o.price)}</td></tr>`).join("")}</tbody></table>`;
  }
  /* ---------- intake + contact as Persian label/value rows (Telegram summary, PDF header, admin email) ---------- */
  const CONTACT = [["name", "Full name"], ["mobile", "Mobile"], ["email", "Email"], ["city", "City and country"]];
  const INTAKE = ["industry", "businessType", "employees", "branches", "units", "productionType", "role", "software", "targetLevel", "criticalNeeds"];
  function intakeRows(bank, intake, lead) {
    const I = intake || {}, L = lead || {}, B = (bank && bank.intake) || {}, rows = [];
    const lab = (k, v) => { const f = B[k], o = f && Array.isArray(f.options) ? f.options.find(x => x[0] === v) : null; return o ? o[1] : v; };
    const push = (k, label, v) => { v = Array.isArray(v) ? v.filter(Boolean).join(", ") : String(v == null ? "" : v).trim(); if (v) rows.push({ k, label, value: v }); };
    push("orgName", "Organization name", I.orgName || L.org);
    CONTACT.forEach(([k, label]) => push(k, label, L[k]));
    INTAKE.forEach(k => {
      const f = B[k], label = f ? f.label.replace(/\s*\(.*\)\s*$/, "") : k;
      if (k === "software") push(k, label, (I.softwareList || (I.software ? [I.software] : [])).map(v => lab(k, v)));
      else if (k === "productionType") push(k, label, ((Array.isArray(I.productionTypes) && I.productionTypes.length) ? I.productionTypes : (I.productionType ? [I.productionType] : [])).map(v => lab(k, v)));
      else if (k === "criticalNeeds") push(k, label, (I[k] || []).map(v => lab(k, v)));
      else push(k, label, I[k] ? lab(k, I[k]) : "");
    });
    push("concern", "Main concern", I.concern);
    return rows;
  }
  const validEmail = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
  const faToEn = v => String(v || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s-]/g, "");
  /** Iranian mobile -> "09xxxxxxxxx" (English digits) or null. Accepts Persian/Arabic digits, spaces, dashes, +98 / 0098 / 98 / 9xxxxxxxxx. */
  const irMobile = v => { let d = faToEn(v).replace(/[^\d+]/g, "").replace(/^\+/, ""); if (d.startsWith("0098")) d = d.slice(4); else if (d.startsWith("98") && d.length === 12) d = d.slice(2); if (d.length === 10 && d[0] === "9") d = "0" + d; return /^09\d{9}$/.test(d) ? d : null; };
  const validMobile = v => !v || /^(\+?[1-9]\d{9,14}|0?9\d{9})$/.test(faToEn(v));

  /** International phone (English page) -> "+<digits>" when entered with + or 00, otherwise the digits as typed; null if not 7-15 digits. */
  const intlPhone = v => { let d = faToEn(v).replace(/[().]/g, ""); if (d.startsWith("00")) d = "+" + d.slice(2); if (!/^\+?\d{7,15}$/.test(d)) return null; return d; };
  root.LX360Site = { config, submit, submitReport, enqueue, ping, flush, reportSent, price, compareTable, intakeRows, validEmail, validMobile, irMobile, intlPhone, faToEn, COMPARE, DEFAULTS: DEF };
})(typeof self !== "undefined" ? self : this);
