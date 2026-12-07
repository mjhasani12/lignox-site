/* LignoX 3.0 — editorial/public-page helpers (D7). Loads after /assets/v3/motion.js.
   window.LXP = { reduced(), fa(n), norm(s) }  ·  .rv reveal  ·  [data-toc] scrollspy  ·  [data-progress-read] bar
   No inline handlers; safe under a strict CSP. */
(function () {
  "use strict";
  var d = document, h = d.documentElement;
  h.classList.add("js");
  var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  window.LXP = {
    reduced: function () { return (window.LX && LX.reduced) ? LX.reduced() : (mq.matches || h.classList.contains("lx-reduce")); },
    fa: function (n) { return String(n).replace(/\d/g, function (c) { return "۰۱۲۳۴۵۶۷۸۹"[c]; }); },
    norm: function (s) { return String(s || "").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200f\u200e]/g, " ").replace(/[ًٌٍَُِّْ]/g, "").replace(/\s+/g, " ").trim().toLowerCase(); }
  };
  function ready(fn) { d.readyState !== "loading" ? fn() : d.addEventListener("DOMContentLoaded", fn); }
  ready(function () {
    /* secondary reveal */
    var els = [].slice.call(d.querySelectorAll(".rv"));
    if ("IntersectionObserver" in window && !LXP.reduced()) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
      els.forEach(function (el) { io.observe(el); });
    } else els.forEach(function (el) { el.classList.add("in"); });

    /* reading progress */
    var bar = d.querySelector("[data-progress-read]");
    if (bar) {
      var tgt = d.querySelector(bar.getAttribute("data-progress-read")) || d.body, raf = 0;
      var upd = function () { raf = 0; var r = tgt.getBoundingClientRect(), span = r.height - innerHeight * .6; var p = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 1; bar.style.setProperty("--p", p.toFixed(4)); };
      addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
      addEventListener("resize", upd); upd();
    }

    /* TOC scrollspy with sliding indicator */
    [].slice.call(d.querySelectorAll("[data-toc]")).forEach(function (toc) {
      var links = [].slice.call(toc.querySelectorAll("a[href^='#']")), ol = toc.querySelector("ol");
      if (!links.length) return;
      var ind = d.createElement("i"); ind.className = "ind"; ind.setAttribute("aria-hidden", "true"); ol.appendChild(ind);
      var secs = links.map(function (a) { return d.getElementById(a.getAttribute("href").slice(1)); });
      var cur = -1;
      function set(i) {
        if (i === cur) return; cur = i;
        links.forEach(function (a, k) { a.setAttribute("aria-current", k === i ? "true" : "false"); });
        var a = links[i]; if (!a) return;
        ind.style.transform = "translateY(" + a.offsetTop + "px)"; ind.style.height = a.offsetHeight + "px";
      }
      function spy() {
        var line = innerHeight * .3, best = 0;
        secs.forEach(function (s, k) { if (s && s.getBoundingClientRect().top - line <= 0) best = k; });
        set(best);
      }
      addEventListener("scroll", spy, { passive: true }); addEventListener("resize", function () { cur = -1; spy(); });
      links.forEach(function (a) {
        a.addEventListener("click", function (e) {
          var t = d.getElementById(a.getAttribute("href").slice(1)); if (!t) return;
          e.preventDefault();
          if (window.LX && LX.lenis) LX.lenis.scrollTo(t, { offset: -100 });
          else t.scrollIntoView({ behavior: LXP.reduced() ? "auto" : "smooth", block: "start" });
          history.replaceState(null, "", "#" + t.id);
          t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true });
        });
      });
      spy();
    });
  });
})();
