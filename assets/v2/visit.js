/* LignoX — anonymous page-view counter (no cookie, no personal data).
 * Sends {p: path, u: first view today on this browser, n: first visit ever} to the bot Worker (/api/visit).
 * Tries workers.dev, then pages.dev (filtered separately in Iran). Silent on any failure. */
(function () {
  "use strict";
  try {
    if (navigator.webdriver || location.protocol !== "https:") return;
    var EPS = ["https://lignox-bot.mjhasani12.workers.dev/api/visit", "https://lignox-api.pages.dev/api/visit"];
    var day; try { day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date()); } catch (e) { day = new Date(Date.now() + 126e5).toISOString().slice(0, 10); }
    var ls = null; try { ls = window.localStorage; } catch (e) {}
    var get = function (k) { try { return ls && ls.getItem(k); } catch (e) { return null; } };
    var set = function (k, v) { try { ls && ls.setItem(k, v); } catch (e) {} };
    var n = !get("lx.v.first"), u = get("lx.v.day") !== day;
    var last = get("lx.v.ep"), eps = last && EPS.indexOf(last) >= 0 ? [last].concat(EPS.filter(function (x) { return x !== last; })) : EPS;
    var body = JSON.stringify({ p: location.pathname, u: u ? 1 : 0, n: n ? 1 : 0 });
    var mark = function (ep) { set("lx.v.ep", ep); if (n) set("lx.v.first", day); if (u) set("lx.v.day", day); };
    var send = function (i) {
      if (i >= eps.length || typeof fetch !== "function") return;
      fetch(eps[i], { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: body, mode: "cors", credentials: "omit", cache: "no-store", keepalive: true })
        .then(function (r) { if (r.ok) mark(eps[i]); else if (r.status >= 500 || r.status === 429) send(i + 1); }, function () { send(i + 1); });
    };
    var go = function () { setTimeout(function () { send(0); }, 800); };
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
  } catch (e) {}
})();
