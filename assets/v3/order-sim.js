/* LignoX 3.0 — order simulator (logic restored from lignox-site@7939a34 docs/demo, new UI).
   Fictional furniture factory, runs only in the browser. Mount: LXSim.mount(element). */
(function () {
  "use strict";
  var fa = function (n, d) { return Number(n).toLocaleString("fa-IR", { maximumFractionDigits: d == null ? 1 : d }); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var PRODUCTS = {
    sofa: { name: "مبل راحتی «آرامیس» ۳نفره", bom: { beech: .18, foam: .42, fabric: 11, legs: 4 }, route: [["cut", .75], ["frame", 2], ["foam", .85], ["uph", 3], ["pack", .35]] },
    chair: { name: "صندلی ناهارخوری «ونوس»", bom: { beech: .05, foam: .04, fabric: 1.2, paint: .4 }, route: [["cut", .3], ["frame", .6], ["paint", .5], ["uph", .6], ["pack", .15]] },
    table: { name: "میز ناهارخوری «لوتوس» ۶نفره", bom: { beech: .22, ply: 1, paint: 1.2, legs: 4 }, route: [["cut", 1], ["frame", 1.5], ["paint", 1.5], ["pack", .4]] }
  };
  var MATS = { beech: ["چوب راش", "مترمکعب"], foam: ["فوم ۳۵ کیلویی", "مترمکعب"], fabric: ["پارچه مبلی", "متر"], legs: ["پایه چوبی", "عدد"], paint: ["رنگ پلی‌اورتان", "لیتر"], ply: ["تخته چندلایی", "برگ"] };
  var STATIONS = [["cut", "برش و CNC", 12], ["frame", "اسکلت‌سازی", 12], ["foam", "فوم‌گذاری", 8], ["paint", "رنگ‌کاری", 6], ["uph", "رویه‌کوبی", 10], ["pack", "بسته‌بندی", 8]];
  var SNAME = {}; STATIONS.forEach(function (s) { SNAME[s[0]] = s[1]; });
  var COLORS = ["#BD9055", "#4F7385", "#7A8F6A", "#8FA9B5", "#C9B28A", "#86622F", "#3A4A54", "#D9B98A"];
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  function newOrder(st, customer, product, qty, due) {
    var code = "SP-" + (st.seq++);
    return { code: code, customer: customer, product: product, qty: qty, due: due, released: false, finished: null, color: COLORS[(st.seq - 2) % COLORS.length],
      ops: PRODUCTS[product].route.map(function (r) { return { st: r[0], total: +(r[1] * qty).toFixed(2), rem: +(r[1] * qty).toFixed(2), done: null }; }) };
  }
  function seed() {
    var st = { day: 0, seq: 1001, stock: { beech: 2.5, foam: 2, fabric: 120, legs: 30, paint: 20, ply: 10 }, incoming: [], orders: [], overtime: {}, used: {}, log: [] };
    st.orders.push(newOrder(st, "گالری مبل آوا", "sofa", 6, 5));
    st.orders.push(newOrder(st, "هتل ساحلی مروارید", "chair", 24, 4));
    st.orders.push(newOrder(st, "خانه‌آرای پرنیان", "table", 4, 7));
    st.log.unshift("روز ۰: سه سفارش نمونه ثبت شد.");
    return st;
  }
  var prio = function (a, b) { return a.due - b.due || a.code.localeCompare(b.code); };
  var open = function (st) { return st.orders.filter(function (o) { return o.finished === null; }); };
  var need = function (o) { var r = {}, b = PRODUCTS[o.product].bom; for (var m in b) r[m] = b[m] * o.qty; return r; };
  var cap = function (st, s) { return STATIONS.filter(function (x) { return x[0] === s; })[0][2] + (st.overtime[s] ? 4 : 0); };
  function mrp(st) {
    var free = clone(st.stock), res = {}, short = {}, tot = {}, toBuy = {};
    open(st).filter(function (o) { return !o.released; }).sort(prio).forEach(function (o) {
      var n = need(o), ok = Object.keys(n).every(function (m) { return free[m] + 1e-9 >= n[m]; });
      res[o.code] = ok; if (ok) for (var m in n) free[m] -= n[m];
      for (var k in n) tot[k] = (tot[k] || 0) + n[k];
    });
    var inc = {}; st.incoming.forEach(function (p) { inc[p.mat] = (inc[p.mat] || 0) + p.qty; });
    for (var m in tot) { var s = tot[m] - st.stock[m]; if (s > 1e-9) short[m] = s; var r = s - (inc[m] || 0); if (r > 1e-9) toBuy[m] = r; }
    return { free: free, ready: res, short: short, toBuy: toBuy, tot: tot, inc: inc };
  }
  function canStart(st, o) { return o.released || !!mrp(st).ready[o.code]; }
  function release(st, o) { if (o.released) return; var n = need(o); for (var m in n) st.stock[m] = +(st.stock[m] - n[m]).toFixed(3); o.released = true; }
  function eligible(st, o, i) {
    if (o.finished !== null) return false; var op = o.ops[i];
    if (op.done !== null) return false; if (i > 0 && o.ops[i - 1].done === null) return false;
    return i > 0 || canStart(st, o);
  }
  function receive(st) { st.incoming = st.incoming.filter(function (p) { if (p.arrive <= st.day) { st.stock[p.mat] = +(st.stock[p.mat] + p.qty).toFixed(3); return false; } return true; }); }
  function runDay(st, logs) {
    var d = st.day; receive(st);
    STATIONS.forEach(function (S) {
      var s = S[0], c = cap(st, s) - (st.used[s] || 0);
      while (c > 1e-9) {
        var cand = open(st).sort(prio).map(function (o) { return { o: o, i: o.ops.findIndex(function (op) { return op.st === s; }) }; }).filter(function (x) { return x.i >= 0 && eligible(st, x.o, x.i); });
        if (!cand.length) break;
        var o = cand[0].o, i = cand[0].i; if (i === 0) release(st, o);
        var op = o.ops[i], w = Math.min(c, op.rem); op.rem = +(op.rem - w).toFixed(3); c -= w;
        if (logs) logs.push({ d: d, s: s, code: o.code, h: w, color: o.color });
        if (op.rem <= 1e-6) { op.rem = 0; op.done = d; if (o.ops.every(function (x) { return x.done !== null; })) o.finished = d; }
      }
    });
    st.used = {}; st.day = d + 1; receive(st);
  }
  function forecast(S) {
    var f = clone(S), logs = [];
    for (var k = 0; k < 30 && open(f).length; k++) runDay(f, logs);
    var fin = {}; f.orders.forEach(function (o) { fin[o.code] = o.finished; });
    return { logs: logs, fin: fin };
  }
  var progress = function (o) { var t = 0, r = 0; o.ops.forEach(function (x) { t += x.total; r += x.rem; }); return t ? Math.round((t - r) / t * 100) : 0; };
  function status(o, m) {
    if (o.finished !== null) return ["تکمیل شد", "live"];
    if (o.released) return ["در حال تولید", "dev"];
    return m.ready[o.code] ? ["آماده شروع", "beta"] : ["منتظر مواد", "demo"];
  }
  var chip = function (t, k) { return '<span class="st st-' + k + '">' + t + "</span>"; };

  function mount(root) {
    var S = seed();
    root.innerHTML =
      '<div class="sim">' +
      '<div class="sim-top"><div class="sim-kpis" aria-live="polite"></div>' +
      '<div class="sim-ctl"><button type="button" class="btn btn-primary btn-sm" data-a="day">اجرای یک روز کاری</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-a="buy">خرید کسری‌ها</button>' +
      '<button type="button" class="btn btn-quiet btn-sm" data-a="reset">بازنشانی</button></div></div>' +
      '<div class="tabs sim-tabs" role="tablist" aria-label="نماهای شبیه‌ساز">' +
      '<button class="tab" role="tab" id="sim-t1" aria-controls="sim-p1" aria-selected="true">سفارش‌ها</button>' +
      '<button class="tab" role="tab" id="sim-t2" aria-controls="sim-p2">مواد <span lang="en">MRP</span></button>' +
      '<button class="tab" role="tab" id="sim-t3" aria-controls="sim-p3">برنامه ۱۰ روزه <span lang="en">APS</span></button>' +
      '<button class="tab" role="tab" id="sim-t4" aria-controls="sim-p4">ایستگاه‌ها <span lang="en">MES</span></button></div>' +
      '<div class="sim-body">' +
      '<div role="tabpanel" id="sim-p1" aria-labelledby="sim-t1" class="sim-pane"></div>' +
      '<div role="tabpanel" id="sim-p2" aria-labelledby="sim-t2" class="sim-pane" hidden></div>' +
      '<div role="tabpanel" id="sim-p3" aria-labelledby="sim-t3" class="sim-pane" hidden></div>' +
      '<div role="tabpanel" id="sim-p4" aria-labelledby="sim-t4" class="sim-pane" hidden></div>' +
      '<aside class="sim-alerts" aria-label="هشدارها"><h4>هشدارها و رویدادها</h4><ul class="sim-al"></ul><ol class="sim-log"></ol></aside>' +
      "</div>" +
      '<p class="sr-only" aria-live="polite" id="sim-live"></p></div>';
    var $ = function (s) { return root.querySelector(s); };
    var say = function (t) { $("#sim-live").textContent = t; };
    if (window.LX && LX.tabs) LX.tabs(root.querySelector(".sim-tabs"));

    function render() {
      var m = mrp(S), fc = forecast(S), o = open(S);
      var ontime = o.length ? Math.round(o.filter(function (x) { return fc.fin[x.code] !== null && fc.fin[x.code] <= x.due; }).length / o.length * 100) : 100;
      var nBuy = Object.keys(m.toBuy).length;
      $(".sim-kpis").innerHTML =
        k("روز کاری", fa(S.day), "") + k("سفارش‌های باز", fa(o.length), "") +
        k("پیش‌بینی تحویل به‌موقع", fa(ontime) + "٪", ontime < 100 ? "warn" : "ok") + k("کسری بدون خرید", fa(nBuy), nBuy ? "bad" : "ok");
      // orders
      $("#sim-p1").innerHTML = '<div class="sim-scroll"><table class="sim-tbl"><thead><tr><th>سفارش</th><th>مشتری / محصول</th><th>موعد</th><th>وضعیت</th><th>پیشرفت</th><th>پیش‌بینی پایان</th></tr></thead><tbody>' +
        S.orders.map(function (x) {
          var s = status(x, m), f = x.finished !== null ? x.finished : fc.fin[x.code], late = f === null || f === undefined || f > x.due, p = progress(x);
          return '<tr><td><span class="sim-dot" style="background:' + x.color + '"></span><span class="mono">' + x.code + "</span></td><td><b>" + esc(x.customer) + '</b><br><span class="xs muted">' + fa(x.qty, 0) + " × " + PRODUCTS[x.product].name + "</span></td><td>روز " + fa(x.due, 0) + "</td><td>" + chip(s[0], s[1]) +
            '</td><td><div class="sim-bar" role="img" aria-label="پیشرفت ' + fa(p, 0) + ' درصد"><i style="transform:scaleX(' + p / 100 + ')"></i></div><span class="xs num">' + fa(p, 0) + "٪</span></td><td>" +
            (f === null || f === undefined ? '<span class="sim-late">نامشخص (کسری)</span>' : "روز " + fa(f, 0) + (x.finished === null && late ? ' <span class="sim-late">+' + fa(f - x.due, 0) + " روز</span>" : ' <span class="sim-ok">به‌موقع</span>')) + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        '<form class="sim-form" novalidate><b class="small">ثبت سفارش جدید</b>' +
        '<label>مشتری<input name="c" maxlength="40" value="مشتری نمونه" autocomplete="off"></label>' +
        '<label>محصول<select name="p">' + Object.keys(PRODUCTS).map(function (k) { return '<option value="' + k + '">' + PRODUCTS[k].name + "</option>"; }).join("") + "</select></label>" +
        '<label>تعداد<input name="q" type="number" min="1" max="200" value="5" inputmode="numeric"></label>' +
        '<label>موعد (روز بعد)<input name="d" type="number" min="1" max="30" value="5" inputmode="numeric"></label>' +
        '<button class="btn btn-ink btn-sm" type="submit">ثبت و محاسبه دوباره</button></form>';
      // MRP
      var needAll = {}; open(S).filter(function (x) { return !x.released; }).forEach(function (x) { var n = need(x); for (var q in n) needAll[q] = (needAll[q] || 0) + n[q]; });
      $("#sim-p2").innerHTML = '<div class="sim-scroll"><table class="sim-tbl"><thead><tr><th>ماده</th><th>نیاز سفارش‌های شروع‌نشده</th><th>موجودی</th><th>در راه</th><th>کسری</th><th>باید خرید</th></tr></thead><tbody>' +
        Object.keys(MATS).map(function (q) {
          var nd = needAll[q] || 0, sh = m.short[q] || 0, tb = m.toBuy[q] || 0;
          return "<tr" + (tb ? ' class="is-bad"' : "") + "><td><b>" + MATS[q][0] + '</b> <span class="xs muted">' + MATS[q][1] + '</span></td><td class="num">' + fa(nd, 2) + '</td><td class="num">' + fa(S.stock[q], 2) + '</td><td class="num">' + fa(m.inc[q] || 0, 2) + '</td><td class="num">' + (sh ? fa(sh, 2) : "—") + "</td><td>" + (tb ? chip(fa(tb, 2), "demo") : chip("کافی", "live")) + "</td></tr>";
        }).join("") + '</tbody></table></div><p class="xs muted mt-2">سفارش‌ها به ترتیب موعد، مواد را رزرو می‌کنند؛ خرید یک روز بعد می‌رسد.</p>';
      // APS gantt
      var days = 10, start = S.day;
      var head = '<div class="g-row g-head"><div class="g-st">ایستگاه</div>' + Array.from({ length: days }, function (_, i) { return '<div class="g-d">روز ' + fa(start + i, 0) + "</div>"; }).join("") + "</div>";
      var rows = STATIONS.map(function (St) {
        var s = St[0], c = cap(S, s);
        return '<div class="g-row"><div class="g-st"><b>' + St[1] + '</b><label class="g-ot"><input type="checkbox" data-ot="' + s + '"' + (S.overtime[s] ? " checked" : "") + '> اضافه‌کار ۴ ساعت</label><span class="xs muted">ظرفیت ' + fa(c, 0) + " ساعت</span></div>" +
          Array.from({ length: days }, function (_, i) {
            var L = fc.logs.filter(function (l) { return l.s === s && l.d === start + i; }), used = L.reduce(function (a, l) { return a + l.h; }, 0);
            return '<div class="g-d g-cell" title="' + fa(used, 1) + " از " + fa(c, 0) + ' ساعت">' + L.map(function (l) { return '<i style="background:' + l.color + ";flex:" + l.h + '"><span class="sr-only">' + l.code + "</span></i>"; }).join("") + (used < c - .01 ? '<i class="g-free" style="flex:' + (c - used) + '"></i>' : "") + "</div>";
          }).join("") + "</div>";
      }).join("");
      $("#sim-p3").innerHTML = '<div class="sim-scroll"><div class="gantt" style="--days:' + days + '">' + head + rows + "</div></div>" +
        '<div class="g-legend">' + open(S).sort(prio).map(function (x) { var f = fc.fin[x.code]; return '<span><i style="background:' + x.color + '"></i><span class="mono">' + x.code + "</span> " + (f === null || f === undefined ? "نامشخص" : "پایان روز " + fa(f, 0)) + "</span>"; }).join("") + "</div>";
      // MES
      $("#sim-p4").innerHTML = '<div class="mes">' + STATIONS.map(function (St) {
        var s = St[0], c = cap(S, s), u = S.used[s] || 0;
        var q = open(S).sort(prio).map(function (x) { return { o: x, i: x.ops.findIndex(function (op) { return op.st === s; }) }; }).filter(function (x) { return x.i >= 0 && x.o.ops[x.i].done === null; });
        var can = u < c && q.some(function (x) { return eligible(S, x.o, x.i); });
        return '<div class="mes-st"><div class="mes-h"><b>' + St[1] + '</b><span class="xs num">' + fa(u, 1) + "/" + fa(c, 0) + ' ساعت امروز</span></div><div class="sim-bar"><i style="transform:scaleX(' + Math.min(1, u / c) + ')"></i></div><ul>' +
          (q.length ? q.slice(0, 3).map(function (x) { var ok = eligible(S, x.o, x.i); return '<li><span class="sim-dot" style="background:' + x.o.color + '"></span><span class="mono">' + x.o.code + "</span> " + (ok ? chip("آماده", "live") : chip(x.i === 0 ? "منتظر مواد" : "منتظر مرحله قبل", "beta")) + ' <span class="xs muted num">' + fa(x.o.ops[x.i].rem, 1) + " ساعت</span></li>"; }).join("") : '<li class="xs muted">صف خالی است</li>') +
          '</ul><button type="button" class="btn btn-ghost btn-sm" data-scan="' + s + '"' + (can ? "" : " disabled") + ">ثبت ۱ ساعت کار (اسکن QR)</button></div>";
      }).join("") + "</div>";
      // alerts
      var al = [];
      o.forEach(function (x) { var f = fc.fin[x.code]; if (f === null || f === undefined) al.push(["demo", "سفارش " + x.code + " به‌دلیل کسری مواد شروع نمی‌شود."]); else if (f > x.due) al.push(["demo", "سفارش " + x.code + " حدود " + fa(f - x.due, 0) + " روز تأخیر خواهد داشت."]); });
      if (nBuy) al.push(["beta", "برای " + fa(nBuy, 0) + " ماده کسری بدون خرید وجود دارد."]);
      var loads = STATIONS.map(function (St) { var h = fc.logs.filter(function (l) { return l.s === St[0] && l.d >= S.day && l.d < S.day + 5; }).reduce(function (a, l) { return a + l.h; }, 0); return [St[1], Math.round(h / (cap(S, St[0]) * 5) * 100)]; }).sort(function (a, b) { return b[1] - a[1]; });
      if (loads[0] && loads[0][1] >= 80) al.push(["beta", "گلوگاه پنج روز آینده: " + loads[0][0] + " (" + fa(loads[0][1], 0) + "٪ بار)"]);
      if (!al.length) al.push(["live", "همه سفارش‌های باز طبق برنامه تحویل می‌شوند."]);
      $(".sim-al").innerHTML = al.map(function (a) { return '<li class="al-' + a[0] + '">' + a[1] + "</li>"; }).join("");
      $(".sim-log").innerHTML = S.log.slice(0, 5).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("");
    }
    function k(l, v, c) { return '<div class="sim-k ' + c + '"><b class="num">' + v + "</b><span>" + l + "</span></div>"; }
    render();

    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a],[data-scan]"); if (!b) return;
      var a = b.getAttribute("data-a");
      if (a === "day") { var before = S.orders.filter(function (o) { return o.finished !== null; }).length; runDay(S, null); var done = S.orders.filter(function (o) { return o.finished !== null; }).length - before; S.log.unshift("روز " + fa(S.day - 1, 0) + " اجرا شد" + (done ? "؛ " + fa(done, 0) + " سفارش تکمیل شد" : "") + "."); render(); say("روز " + fa(S.day - 1, 0) + " شبیه‌سازی شد."); }
      if (a === "buy") { var m = mrp(S), n = 0; for (var q in m.toBuy) { S.incoming.push({ mat: q, qty: +(Math.ceil(m.toBuy[q] * 10) / 10).toFixed(1), arrive: S.day + 1 }); n++; } S.log.unshift(n ? "روز " + fa(S.day, 0) + ": درخواست خرید " + fa(n, 0) + " ماده ثبت شد (رسید فردا)." : "کسری بدون خرید وجود ندارد."); render(); say(n ? "خرید ثبت شد؛ برنامه دوباره محاسبه شد." : "کسری‌ای برای خرید نیست."); }
      if (a === "reset") { S = seed(); render(); say("شبیه‌ساز بازنشانی شد."); }
      var s = b.getAttribute("data-scan");
      if (s) {
        var c = cap(S, s); if ((S.used[s] || 0) >= c) return;
        var cand = open(S).sort(prio).map(function (o) { return { o: o, i: o.ops.findIndex(function (op) { return op.st === s; }) }; }).filter(function (x) { return x.i >= 0 && eligible(S, x.o, x.i); });
        if (!cand.length) return;
        var o = cand[0].o, i = cand[0].i; if (i === 0) release(S, o);
        var op = o.ops[i], w = Math.min(1, op.rem, c - (S.used[s] || 0)); op.rem = +(op.rem - w).toFixed(3); S.used[s] = (S.used[s] || 0) + w;
        if (op.rem <= 1e-6) { op.rem = 0; op.done = S.day; if (o.ops.every(function (x) { return x.done !== null; })) o.finished = S.day; }
        S.log.unshift(SNAME[s] + ": " + fa(w, 1) + " ساعت کار روی " + o.code + " ثبت شد."); render(); say("کار ثبت شد.");
      }
    });
    root.addEventListener("change", function (e) { var s = e.target.getAttribute && e.target.getAttribute("data-ot"); if (!s) return; S.overtime[s] = e.target.checked; S.log.unshift("اضافه‌کار " + SNAME[s] + " " + (e.target.checked ? "فعال" : "غیرفعال") + " شد."); render(); say("برنامه دوباره محاسبه شد."); var cb = root.querySelector('[data-ot="' + s + '"]'); if (cb) cb.focus(); });
    root.addEventListener("submit", function (e) {
      e.preventDefault(); var f = e.target;
      var c = (f.c.value || "").trim().slice(0, 40) || "مشتری نمونه", p = f.p.value, q = Math.max(1, Math.min(200, parseInt(f.q.value, 10) || 1)), d = Math.max(1, Math.min(30, parseInt(f.d.value, 10) || 5));
      var o = newOrder(S, c, p, q, S.day + d); S.orders.push(o); S.log.unshift("روز " + fa(S.day, 0) + ": سفارش " + o.code + " ثبت شد."); render(); say("سفارش " + o.code + " ثبت شد؛ مواد و برنامه دوباره محاسبه شد.");
    });
  }
  window.LXSim = { mount: mount };
})();
