/* LignoX 360 — background PDF of a finished report (Scan /360/report/ or Deep /360/deep/), for the founder's Telegram.
 * LX360Pdf.fromPage(url, opts) -> Promise<Blob>   (call from any page; never throws to the UI caller — reject is swallowed by callers)
 *   Loads `url` in an off-screen, inert iframe (A4 content width), waits until the page marks <html data-ready="1">,
 *   switches its @media print rules on (same layout as the browser's own "Save as PDF"), rasterizes it page by page
 *   with html2canvas-pro (so Persian RTL is shaped by the browser itself), and assembles a JPEG-compressed A4 PDF with jsPDF:
 *   logo in the top margin, “lignox.ir” + “Page n of m” in the bottom margin, like the print version.
 * opts: { margins:[top,right,bottom,left] mm, scale, maxBytes, title, timeout }
 * Vendored libraries (MIT): /assets/vendor/html2canvas-pro/, /assets/vendor/jspdf/ — loaded lazily, only inside the iframe.
 */
(function (root) {
  "use strict";
  const LIBS = ["/assets/vendor/html2canvas-pro/html2canvas-pro.min.js?v=2.6.6", "/assets/vendor/jspdf/jspdf.umd.min.js?v=4.2.1"];
  const SELF = "/assets/v2/360/en/report-pdf.js?v=3";
  const A4W = 210, A4H = 297, PX_PER_MM = 96 / 25.4;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const idle = () => new Promise(r => (root.requestIdleCallback ? root.requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 50)));
  const faNum = n => Number(n).toLocaleString("en-US", { useGrouping: false });

  function loadScript(doc, src) {
    return new Promise((res, rej) => { const s = doc.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src)); doc.head.appendChild(s); });
  }

  /* ---------- runs in the parent page ---------- */
  function fromPage(url, opts) {
    const o = Object.assign({ margins: [13, 12, 13, 12], timeout: 90000 }, opts || {});
    const cw = Math.round((A4W - o.margins[1] - o.margins[3]) * PX_PER_MM);
    const fr = document.createElement("iframe");
    fr.setAttribute("aria-hidden", "true"); fr.setAttribute("tabindex", "-1"); fr.setAttribute("inert", ""); fr.title = "";
    fr.style.cssText = `position:fixed;left:-12000px;top:0;width:${cw}px;height:1200px;border:0;opacity:0;pointer-events:none;z-index:-1`;
    const sep = url.includes("?") ? "&" : "?";
    fr.src = url + sep + "lxpdf=1&motion=off";
    const done = () => { try { fr.remove(); } catch (e) { /* noop */ } };
    const run = new Promise((res, rej) => {
      const t0 = Date.now();
      fr.addEventListener("error", () => rej(new Error("iframe")));
      document.body.appendChild(fr);
      (function wait() {
        let w = null, d = null; try { w = fr.contentWindow; d = fr.contentDocument; } catch (e) { return rej(e); }
        if (d && d.documentElement && d.documentElement.dataset.ready === "1" && d.readyState === "complete") return res(w);
        if (Date.now() - t0 > o.timeout) return rej(new Error("timeout"));
        setTimeout(wait, 400);
      })();
    }).then(async w => {
      const d = w.document;
      for (const src of LIBS.concat(w.LX360Pdf ? [] : [SELF])) await loadScript(d, src);
      await sleep(300);
      return w.LX360Pdf.capture(o);
    });
    return run.then(b => { done(); return b; }, e => { done(); throw e; });
  }

  /* ---------- runs inside the iframe ---------- */
  // Turn the page's print stylesheet on for the screen (link[media=print], @media print rules), screen-only rules off.
  function emulatePrint(doc) {
    doc.querySelectorAll('link[rel=stylesheet][media], style[media]').forEach(el => { if (/\bprint\b/.test(el.media) && !/\bscreen\b/.test(el.media)) el.media = "all"; });
    const walk = rules => {
      for (const r of Array.from(rules || [])) {
        if (r.type === 4 /* MEDIA */) {
          const m = r.media.mediaText || "";
          if (/^\s*print\s*$/i.test(m) || /^\s*print\s+and\s+/i.test(m)) r.media.mediaText = m.replace(/print/i, "all");
          else if (/^\s*(only\s+)?screen\s*$/i.test(m)) r.media.mediaText = "not all";
          walk(r.cssRules);
        } else if (r.cssRules) walk(r.cssRules);
      }
    };
    // html2canvas re-creates <link>/<style> nodes in its clone (CSSOM edits would be lost), so freeze each edited sheet as plain text
    Array.from(doc.styleSheets).forEach(s => {
      try {
        walk(s.cssRules);
        const node = s.ownerNode; if (!node || !node.parentNode) return;
        const st = doc.createElement("style");
        st.textContent = Array.from(s.cssRules).map(r => r.cssText).join("\n");
        node.parentNode.insertBefore(st, node); node.remove();
      } catch (e) { /* cross-origin sheet: leave as is */ }
    });
    const st = doc.createElement("style");
    doc.querySelectorAll("noscript").forEach(n => n.remove());
    // letter-spacing makes html2canvas paint glyph by glyph, which breaks Persian letter joining
    st.textContent = "*,*::before,*::after{transition:none!important;animation:none!important;letter-spacing:normal!important}html,body{background:#fff!important;overflow:visible!important}html{scroll-behavior:auto!important}";
    doc.head.appendChild(st);
  }

  // html2canvas paints list markers on the left even in RTL; replace visible markers with inline text at the start of each item.
  function fixListMarkers(doc, win) {
    const fa = n => Number(n).toLocaleString("en-US", { useGrouping: false });
    doc.querySelectorAll("li").forEach(li => {
      const cs = win.getComputedStyle(li);
      if (cs.display !== "list-item" || cs.listStyleType === "none" || !li.getBoundingClientRect().height) return;
      const list = li.parentElement, ordered = list && list.tagName === "OL";
      let txt = "•";
      if (ordered) { const items = Array.from(list.children).filter(x => x.tagName === "LI"); const start = Number(list.getAttribute("start")) || 1; const n = start + items.indexOf(li); txt = (/persian|arabic/.test(cs.listStyleType) || doc.documentElement.lang === "fa" ? fa(n) : String(n)) + "."; }
      const m = doc.createElement("span"); m.textContent = txt; m.setAttribute("aria-hidden", "true");
      m.style.cssText = `display:inline-block;min-width:${ordered ? "1.4em" : ".9em"};margin-inline-end:.25em;font-weight:inherit;color:${cs.color}`;
      li.style.listStyle = "none"; li.insertBefore(m, li.firstChild);
    });
  }
  const AVOID_TAGS = /^(P|LI|H[1-6]|TR|DT|DD|IMG|SVG|CANVAS|FIGCAPTION|BLOCKQUOTE|PRE|LEGEND|SUMMARY|TH|TD)$/;
  function layoutMarks(doc, win) {
    const forced = [], avoid = [], sy = win.scrollY;
    doc.body.querySelectorAll("*").forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.height) return;
      const cs = win.getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") return;
      const top = r.top + sy, bot = r.bottom + sy;
      if (cs.breakBefore === "page" || cs.pageBreakBefore === "always") forced.push(top);
      if (cs.breakAfter === "page" || cs.pageBreakAfter === "always") forced.push(bot);
      if (cs.breakInside === "avoid" || cs.pageBreakInside === "avoid" || AVOID_TAGS.test(el.tagName.toUpperCase())) avoid.push([top, bot]);
      if (cs.breakAfter === "avoid" || cs.pageBreakAfter === "avoid" || /^H[1-6]$/.test(el.tagName)) avoid.push([top, bot + 48]);
    });
    return { forced: forced.sort((a, b) => a - b), avoid };
  }
  function paginate(total, pageH, marks) {
    const pages = []; let start = 0, guard = 0;
    while (start < total - 4 && guard++ < 400) {
      const limit = start + pageH;
      const f = marks.forced.find(y => y > start + 4 && y <= limit + 1);
      let end;
      if (f != null) end = Math.min(f, limit);
      else if (limit >= total) end = total;
      else {
        end = limit; let changed = true, n = 0;
        while (changed && n++ < 200) {
          changed = false;
          for (const [a, b] of marks.avoid) if (a < end - 1 && b > end + 1 && a > start + 24 && b - a <= pageH * 0.92) { end = a; changed = true; }
        }
        if (end - start < pageH * 0.3) end = limit; // nothing sensible: cut at the page edge
      }
      if (end - start > 6) pages.push([start, end]);
      start = Math.max(end, start + 1);
    }
    return pages;
  }
  // Trim trailing near-white space so the last page does not end with an empty band.
  function contentHeight(doc) {
    const b = doc.body, de = doc.documentElement;
    return Math.max(b.scrollHeight, b.offsetHeight, de.scrollHeight);
  }
  function imgToJpeg(win, src, h) {
    return new Promise(res => {
      const im = new win.Image(); im.onload = () => {
        const c = win.document.createElement("canvas"); c.height = h; c.width = Math.round(im.naturalWidth * h / im.naturalHeight);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        res({ data: c.toDataURL("image/jpeg", 0.92), ratio: c.width / c.height });
      };
      im.onerror = () => res(null); im.src = src;
    });
  }
  function footerStrip(win, wmm, pageNo, pages) {
    const k = 8, c = win.document.createElement("canvas"); c.width = Math.round(wmm * k); c.height = Math.round(6 * k);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    const font = '"LX Sans", Roboto, "Segoe UI", Arial, sans-serif';
    x.textBaseline = "middle";
    x.font = `700 ${Math.round(2.9 * k)}px ${font}`; x.fillStyle = "#7d561c"; x.textAlign = "center"; x.direction = "ltr";
    x.fillText("lignox.ir", c.width / 2, c.height / 2);
    x.font = `400 ${Math.round(2.7 * k)}px ${font}`; x.fillStyle = "#6b5e4c"; x.textAlign = "right"; x.direction = "ltr";
    x.fillText(`Page ${faNum(pageNo)} of ${faNum(pages)}`, c.width, c.height / 2);
    return c.toDataURL("image/jpeg", 0.9);
  }

  async function capture(opts) {
    const o = Object.assign({ margins: [13, 12, 13, 12], scale: 1.6, maxBytes: 5.6 * 1024 * 1024, title: "LignoX 360" }, opts || {});
    const win = root, doc = win.document, H2C = win.html2canvas, JP = win.jspdf && win.jspdf.jsPDF;
    if (!H2C || !JP) throw new Error("libs");
    win.dispatchEvent(new win.Event("beforeprint"));
    emulatePrint(doc);
    await (doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve());
    win.dispatchEvent(new win.Event("resize"));
    await sleep(500); await idle();
    fixListMarkers(doc, win);
    win.scrollTo(0, 0);
    const [mt, mr, mb, ml] = o.margins, wmm = A4W - mr - ml, hmm = A4H - mt - mb;
    const W = doc.documentElement.clientWidth, pageH = Math.floor(W * hmm / wmm);
    const total = contentHeight(doc);
    const pages = paginate(total, pageH, layoutMarks(doc, win));
    if (!pages.length) throw new Error("empty");
    const pdf = new JP({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    pdf.setProperties({ title: o.title, creator: "LignoX 360 — lignox.ir", subject: o.title });
    const logo = await imgToJpeg(win, "/assets/p7/lignox-logo-sm.webp", 120);
    const budget = o.maxBytes / pages.length;
    let bytes = 0, i = 0;
    // group pages into chunks so html2canvas clones the document a few times, not once per page
    const chunks = []; let cur = null;
    pages.forEach(p => { if (!cur || p[1] - cur.top > 7000) { cur = { top: p[0], bot: p[1], pages: [] }; chunks.push(cur); } cur.bot = p[1]; cur.pages.push(p); });
    for (const ch of chunks) {
      await idle();
      const canvas = await H2C(doc.body, { scale: o.scale, backgroundColor: "#ffffff", useCORS: true, logging: false, x: 0, y: ch.top, width: W, height: Math.ceil(ch.bot - ch.top), windowWidth: W, scrollX: 0, scrollY: 0 });
      const k = canvas.width / W;
      for (const [a, b] of ch.pages) {
        const pc = doc.createElement("canvas"); pc.width = Math.round(W * k); pc.height = Math.round(pageH * k);
        const x = pc.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, pc.width, pc.height);
        const sh = Math.round((b - a) * k);
        x.drawImage(canvas, 0, Math.round((a - ch.top) * k), canvas.width, sh, 0, 0, pc.width, sh);
        let q = 0.8, data = pc.toDataURL("image/jpeg", q);
        while (data.length * 0.75 > budget && q > 0.42) { q -= 0.12; data = pc.toDataURL("image/jpeg", q); }
        bytes += data.length * 0.75; i++;
        if (i > 1) pdf.addPage("a4", "portrait");
        pdf.addImage(data, "JPEG", ml, mt, wmm, hmm, "p" + i, "NONE");
        if (logo) { const lh = 5.2, lw = lh * logo.ratio; pdf.addImage(logo.data, "JPEG", (A4W - lw) / 2, Math.max(2.5, (mt - lh) / 2), lw, lh, "logo", "NONE"); }
        pdf.addImage(footerStrip(win, wmm, i, pages.length), "JPEG", ml, A4H - mb + (mb - 6) / 2, wmm, 6, "f" + i, "NONE");
        pc.width = pc.height = 0;
        await sleep(0);
      }
      canvas.width = canvas.height = 0;
    }
    const blob = pdf.output("blob");
    return blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
  }

  root.LX360Pdf = { fromPage, capture, _paginate: paginate };
})(typeof self !== "undefined" ? self : this);
