/* LignoX language switch: points [data-lang-switch] links at this page's counterpart.
   Markup already carries the right href; this only corrects pages generated from a shared template. */
(() => {
  "use strict";
  const FA_EN = {
    "/": "/en/", "/about/": "/en/about/", "/features/": "/en/features/", "/consulting/": "/en/consulting/",
    "/brand/": "/en/brand/", "/contact/": "/en/contact/", "/production-planning/": "/en/production-planning/",
    "/production-control/": "/en/production-control/", "/material-planning/": "/en/material-planning/",
    "/founder/": "/en/founder/", "/360/": "/en/360/",
    "/resources/furniture-workshop-management/": "/en/furniture-factory-management/"
  };
  const EN_FA = Object.fromEntries(Object.entries(FA_EN).map(([fa, en]) => [en, fa]));
  const path = location.pathname.replace(/index\.html$/, "").replace(/([^/])$/, "$1/");
  const isEn = (document.documentElement.lang || "").toLowerCase().startsWith("en");
  const target = isEn ? (EN_FA[path] || "/") : (FA_EN[path] || "/en/");
  document.querySelectorAll("a[data-lang-switch]").forEach(link => {
    if (link.getAttribute("href") === target) return;
    link.setAttribute("href", target);
    if (!isEn && FA_EN[path]) link.setAttribute("aria-label", "EN – English version of this page");
  });
})();
