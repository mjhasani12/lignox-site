/* LignoX 360 — site config + assessment submission (client only, no secrets).
 * LX360Site.config()  -> Promise<{deepPrice, submitEndpoint, botUrl, ...}> (cached; falls back to defaults offline)
 * LX360Site.submit(p) -> Promise<"sent"|"skipped"|"failed">; never throws, never blocks the report.
 *   JSON fallback (used when the PDF could not be built). Sent whenever submitEndpoint is set; never for demo data. One retry after 3 s.
 * LX360Site.submitReport(meta, pdfBlob) -> Promise<"sent"|"skipped"|"failed">; the finished report as a PDF for the LignoX team
 *   (multipart: field "meta" = JSON, field "pdf" = application/pdf). Always sent on completion (the assessment shows the notice
 *   «با تکمیل ارزیابی، نتیجه برای تیم LignoX ارسال می‌شود.»), with all intake + contact fields. Never for demo data. One retry.
 * LX360Site.price(el) fills [data-deep-price] elements inside el (or document).
 */
(function (root) {
  "use strict";
  const URL_ = "/assets/v2/360/data/site-config.json";
  const DEF = { deepPrice: "۲٬۹۵۰٬۰۰۰ تومان", submitEndpoint: "", botUrl: "https://t.me/lignoxdeepbot", cardNumber: "", cardBank: "", cardHolder: "" };
  let p = null;
  function config() {
    if (!p) p = fetch(URL_).then(r => (r.ok ? r.json() : {})).catch(() => ({})).then(c => Object.assign({}, DEF, c || {}));
    return p;
  }
  const SENT = "lx360.submitted.v1";
  const sentIds = () => { try { return JSON.parse(localStorage.getItem(SENT)) || []; } catch (e) { return []; } };
  function post(url, body) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), 10000);
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, mode: "cors", credentials: "omit", keepalive: body.length < 60000, signal: ctl ? ctl.signal : undefined })
      .then(r => { clearTimeout(t); if (!r.ok) throw new Error("HTTP " + r.status); return "sent"; });
  }
  function submit(payload) {
    return config().then(c => {
      const url = String(c.submitEndpoint || "").trim();
      if (!payload || payload.demo || !payload.assessmentId || !url || !/^https:\/\//.test(url)) return "skipped";
      const key = payload.type + ":" + payload.assessmentId + ":" + (payload.completedAt || "");
      if (sentIds().includes(key)) return "skipped";
      const body = JSON.stringify(payload);
      const ok = () => { try { localStorage.setItem(SENT, JSON.stringify(sentIds().concat(key).slice(-50))); } catch (e) { /* noop */ } return "sent"; };
      return post(url, body).then(ok).catch(() => new Promise(res => setTimeout(res, 3000)).then(() => post(url, body)).then(ok).catch(() => "failed"));
    }).catch(() => "failed");
  }
  function submitReport(meta, pdf) {
    return config().then(c => {
      const url = String(c.submitEndpoint || "").trim();
      if (!meta || meta.demo || !meta.assessmentId || !pdf || !url || !/^https:\/\//.test(url)) return "skipped";
      const key = "rpt:" + meta.type + ":" + meta.assessmentId + ":" + (meta.completedAt || "");
      if (sentIds().includes(key)) return "skipped";
      const send = () => {
        const fd = new FormData();
        fd.append("meta", JSON.stringify(meta));
        fd.append("pdf", pdf, "report.pdf");
        const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const t = setTimeout(() => ctl && ctl.abort(), 60000);
        return fetch(url, { method: "POST", body: fd, mode: "cors", credentials: "omit", signal: ctl ? ctl.signal : undefined })
          .then(r => { clearTimeout(t); if (!r.ok && r.status !== 409) throw new Error("HTTP " + r.status); return "sent"; });
      };
      const ok = () => { try { localStorage.setItem(SENT, JSON.stringify(sentIds().concat(key).slice(-50))); } catch (e) { /* noop */ } return "sent"; };
      return send().then(ok).catch(() => new Promise(res => setTimeout(res, 5000)).then(send).then(ok).catch(() => "failed"));
    }).catch(() => "failed");
  }
  /** Was this report already delivered from this browser? */
  function reportSent(type, id, completedAt) { return sentIds().includes("rpt:" + type + ":" + id + ":" + (completedAt || "")); }
  function price(scope) {
    return config().then(c => { (scope || document).querySelectorAll("[data-deep-price]").forEach(el => { el.textContent = c.deepPrice; }); return c; });
  }

  /* ---------- Scan vs Deep comparison (one source for /360/ and the Deep gate) ---------- */
  // y = has it, n = does not, p = partial (text says how), t = plain text value
  const COMPARE = [
    ["تعداد سؤال", ["t", "حدود ۴۷"], ["t", "۲۴۰"], 1],
    ["امتیاز ۲۰ حوزه سازمانی", ["y"], ["y"], 1],
    ["تحلیل عملی هر حوزه", ["n"], ["y"], 1],
    ["ریشه‌یابی مشکلات", ["p", "فقط برای یافته‌های اصلی"], ["y"], 1],
    ["موانع حیاتی", ["p", "پاسخ‌های بحرانی"], ["y", "با شدت و وضعیت داده"], 1],
    ["ماتریس اولویت اقدام‌ها", ["p", "اثر و فوریت یافته‌ها"], ["y", "اثر × تلاش"], 0],
    ["وابستگی بین حوزه‌ها", ["n"], ["y"], 0],
    ["نقشه راه ۹۰ روزه (گانت)", ["p", "نقشه راه کلی، بدون گانت"], ["y", "۱۳ هفته"], 1],
    ["جدول KPI", ["p", "فهرست شاخص‌ها"], ["y", "با جهت مطلوب و مسئول"], 0],
    ["اقدام با مسئول و قدم اول", ["p", "مسئول، بدون قدم اول"], ["y"], 1],
    ["راهکار عملی و برنامه اقدام", ["p", "۳ عارضه اصلی، ۵ اقدام فوری، برنامه ۳۰ روزه"], ["y", "ریشه‌یابی، RACI، نقشه ۳۰ تا ۳۶۵ روزه"], 1],
    ["حجم گزارش PDF", ["t", "حدود ۵ صفحه"], ["t", "حدود ۳۰ صفحه"], 1],
    ["قیمت", ["t", "رایگان"], ["price"], 1]
  ];
  const ICON = { y: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7"/></svg>', n: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17"/></svg>', p: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 12h12"/></svg>' };
  const WORD = { y: "دارد", n: "ندارد", p: "محدود" };
  function compareCell(c, price) {
    if (c[0] === "t") return `<span class="cmp-t">${c[1]}</span>`;
    if (c[0] === "price") return `<span class="cmp-t cmp-price" data-deep-price>${price || DEF.deepPrice}</span>`;
    return `<span class="cmp-${c[0]}">${ICON[c[0]]}<b>${WORD[c[0]]}</b>${c[1] ? `<small>${c[1]}</small>` : ""}</span>`;
  }
  function compareTable(opts) {
    const o = opts || {}, rows = COMPARE.filter(r => !o.compact || r[3]);
    return `<table class="lx-cmp${o.compact ? " lx-cmp-sm" : ""}"><caption class="lx-cmp-cap">${o.caption || "مقایسه Scan رایگان و Deep تخصصی"}</caption>
<thead><tr><th scope="col">ویژگی</th><th scope="col">Scan رایگان</th><th scope="col" class="cmp-deep">Deep تخصصی</th></tr></thead>
<tbody>${rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${compareCell(r[1], o.price)}</td><td class="cmp-deep">${compareCell(r[2], o.price)}</td></tr>`).join("")}</tbody></table>`;
  }
  /* ---------- intake + contact as Persian label/value rows (Telegram summary, PDF header, admin email) ---------- */
  const CONTACT = [["name", "نام و نام خانوادگی"], ["mobile", "موبایل"], ["email", "ایمیل"], ["city", "استان و شهر"]];
  const INTAKE = ["industry", "businessType", "employees", "branches", "units", "productionType", "role", "software", "targetLevel", "criticalNeeds"];
  function intakeRows(bank, intake, lead) {
    const I = intake || {}, L = lead || {}, B = (bank && bank.intake) || {}, rows = [];
    const lab = (k, v) => { const f = B[k], o = f && Array.isArray(f.options) ? f.options.find(x => x[0] === v) : null; return o ? o[1] : v; };
    const push = (k, label, v) => { v = Array.isArray(v) ? v.filter(Boolean).join("، ") : String(v == null ? "" : v).trim(); if (v) rows.push({ k, label, value: v }); };
    push("orgName", "نام سازمان", I.orgName || L.org);
    CONTACT.forEach(([k, label]) => push(k, label, L[k]));
    INTAKE.forEach(k => {
      const f = B[k], label = f ? f.label.replace(/\s*\(.*\)\s*$/, "") : k;
      if (k === "software") push(k, label, (I.softwareList || (I.software ? [I.software] : [])).map(v => lab(k, v)));
      else if (k === "productionType") push(k, label, ((Array.isArray(I.productionTypes) && I.productionTypes.length) ? I.productionTypes : (I.productionType ? [I.productionType] : [])).map(v => lab(k, v)));
      else if (k === "criticalNeeds") push(k, label, (I[k] || []).map(v => lab(k, v)));
      else push(k, label, I[k] ? lab(k, I[k]) : "");
    });
    push("concern", "مهم‌ترین دغدغه", I.concern);
    return rows;
  }
  const validEmail = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
  const faToEn = v => String(v || "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s-]/g, "");
  const validMobile = v => !v || /^(\+?[1-9]\d{9,14}|0?9\d{9})$/.test(faToEn(v));

  root.LX360Site = { config, submit, submitReport, reportSent, price, compareTable, intakeRows, validEmail, validMobile, faToEn, COMPARE, DEFAULTS: DEF };
})(typeof self !== "undefined" ? self : this);
