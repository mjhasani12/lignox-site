/* LignoX 3.0 — shared chrome: floating glass header, animated mega menu with live previews,
   mobile/tablet sheet, footer.  Lives at /assets/v3/chrome.js (real repo layout, no /preview/).
   Usage on every page (see assets/v3/README.md):
     <body data-page="home|platform|modules|agents|360|consulting|resources|about|account" [data-hero="light"]>
       <main id="main">…</main>
       <script src="/assets/v3/motion.js" defer></script>
       <script src="/assets/v3/chrome.js" defer></script>
   - All links are built from the script URL (site root = two levels above this file), so the
     same file works at https://lignox.ir/ and on Staging.
   - CSP-safe: generated markup carries no inline style attributes or handlers (styles are applied
     through CSSOM), so it also runs under "default-src 'self'" on /account/ pages.
   - Optional: <body data-chrome="no-footer"> skips the footer; data-chrome="minimal" = header only, no mega.
   Exposes LX.chrome = { root, menus, statusLabels, viz, href }.  Keep this file name stable. */
(function () {
  "use strict";
  var doc = document;
  if (doc.getElementById("lx-hd")) return;
  var me = doc.currentScript || doc.querySelector('script[src*="v3/chrome.js"]');
  var ROOT = new URL("../../", me.src).href;       // site root
  var BASE = ROOT;
  var IMG = ROOT + "assets/";
  var page = doc.body.getAttribute("data-page") || "";
  var chromeMode = doc.body.getAttribute("data-chrome") || "";
  var STL = { live: "فعال", beta: "آزمایشی", dev: "در حال توسعه", vision: "چشم‌انداز", unverified: "تأییدنشده", demo: "نمایشی" };
  var arr = '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var chev = '<svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* ---------------- menu data — ONLY real routes (see _docs-dev/PAGE_INVENTORY.md) ----------------
     h: path relative to site root. st: status chip key. v: preview visual. img: real screenshot under /assets/. */
  var MENUS = [
    { id: "platform", label: "پلتفرم", href: "platform/", sub: "LignoX چگونه کار می‌کند",
      items: [
        { t: "چگونه کار می‌کند", d: "FLOW · PLAN · VISION · AI روی یک داده", h: "platform/", v: "layers" },
        { t: "نقشه اکوسیستم", d: "همه بخش‌ها و وضعیت واقعی هرکدام", h: "ecosystem/", v: "map" },
        { t: "FLOW — کنترل تولید", d: "اجرا و ثبت کار در ایستگاه‌ها", h: "production-control/", st: "live", v: "img", img: "app/mes-800.webp" },
        { t: "PLAN — برنامه‌ریزی", d: "ظرفیت و تاریخ تحویل (APS)", h: "production-planning/", st: "live", v: "img", img: "app/aps-800.webp" },
        { t: "VISION — داشبورد", d: "شاخص‌ها و تحلیل مدیریتی", h: "manufacturing-dashboard/", st: "live", v: "img", img: "app/dashboard-800.webp" },
        { t: "LignoX AI", d: "دستیار عملیاتی با تأیید انسانی", h: "ai/", st: "live", v: "img", img: "app/ai-800.webp" },
        { t: "موتور طراحی", d: "هسته طراحی و نقشه‌ساز", h: "design-engine/", st: "dev", v: "engine" },
        { t: "AEIS", d: "هوشمندی سازمانی مبتنی بر ایجنت", h: "aeis/", st: "vision", v: "loop" }
      ], foot: { t: "همه قابلیت‌ها", h: "features/" } },
    { id: "modules", label: "ماژول‌ها", href: "features/", sub: "هر بخش سازمان، روی یک داده مشترک", cols: 3,
      items: [
        { t: "فروش و پیش‌فاکتور", d: "مشتری، لیست قیمت", h: "sales/", v: "img", img: "app/sales-800.webp" },
        { t: "مدیریت سفارش", d: "مسیر هر سفارش", h: "order-management/", v: "img", img: "app/orders-800.webp" },
        { t: "مهندسی محصول و BOM", d: "محصول، مسیر تولید", h: "product-engineering/", v: "img", img: "app/bom-800.webp" },
        { t: "مستندات فنی", d: "نقشه و عکس فنی", h: "technical-documents/", v: "img", img: "app/tech-docs-800.webp" },
        { t: "سه‌بعدی و AR", d: "نمایشگر محصول", h: "3d-ar/", v: "img", img: "app/viewer-800.webp" },
        { t: "مواد و خرید (MRP)", d: "کسری و قیمت بازار", h: "material-planning/", v: "img", img: "app/mrp-800.webp" },
        { t: "انبار", d: "موجودی، رسید، تکمیل‌شده", h: "warehouse/", v: "img", img: "app/stock-control-800.webp" },
        { t: "مانیتور سالن", d: "نمایش وضعیت تولید", h: "shop-floor-display/", v: "img", img: "app/display-800.webp" },
        { t: "برون‌سپاری", d: "کار بیرون از کارخانه", h: "outsourcing/", v: "img", img: "app/outsourcing-800.webp" },
        { t: "پروژه و زمان", d: "ثبت زمان کار", h: "projects-time/", v: "img", img: "app/projects-800.webp" },
        { t: "منابع انسانی", d: "حضور، مرخصی، بهره‌وری", h: "hr/", v: "img", img: "app/attendance-800.webp" },
        { t: "فرآیند و فرم", d: "BPMN و کارتابل", h: "workflow/", v: "img", img: "app/workflow-800.webp" },
        { t: "ارتباطات داخلی", d: "گفت‌وگوی تیمی", h: "communication/", v: "img", img: "app/comms-800.webp" },
        { t: "قالب‌های چاپ", d: "برچسب و فرم چاپی", h: "print-templates/", v: "img", img: "app/print-templates-800.webp" }
      ], foot: { t: "مقایسه همه قابلیت‌ها", h: "features/" } },
    { id: "agents", label: "ایجنت‌ها", href: "agents/", sub: "ایجنت پیشنهاد می‌دهد، انسان تصمیم می‌گیرد",
      items: [
        { t: "ایجنت‌های LignoX", d: "تجربه تعاملی در Sandbox نمایشی", h: "agents/", st: "demo", v: "chat" },
        { t: "ایجنت فروش", d: "وضعیت سفارش مشتری", h: "agents/#sales", st: "beta", v: "chat2" },
        { t: "ایجنت تولید", d: "سفارش‌های در معرض تأخیر", h: "agents/#production", st: "dev", v: "gantt" },
        { t: "ایجنت انبار", d: "کسری مواد هفته آینده", h: "agents/#warehouse", st: "dev", v: "bars" },
        { t: "ایجنت تأمین", d: "اقلام لازم برای خرید", h: "agents/#procurement", st: "dev", v: "list" }
      ], foot: { t: "ورود به ایجنت‌ها", h: "agents/" } },
    { id: "360", label: "LignoX 360", href: "360/", sub: "عارضه‌یابی تطبیقی سازمان — رایگان",
      items: [
        { t: "شروع ارزیابی", d: "پرسش‌ها متناسب با نوع فعالیت شما", h: "360/", v: "ring" },
        { t: "عارضه‌یابی سازمانی", d: "راهنما: از نشانه تا علت", h: "resources/organizational-diagnosis/", v: "flow3" },
        { t: "ارزیابی در My LignoX", d: "ذخیره، ادامه و گزارش خصوصی", h: "account/scan.html", v: "radar" }
      ], foot: { t: "شروع ارزیابی", h: "360/" } },
    { id: "consulting", label: "مشاوره", href: "consulting/", sub: "از شناخت مسئله تا اجرای مسیر بهبود",
      items: [
        { t: "مشاوره تحول و بهبود", d: "تولید، فرایند، تحول دیجیتال", h: "consulting/", v: "journey" },
        { t: "درخواست جلسه", d: "از حساب My LignoX", h: "account/consulting.html", v: "cal" },
        { t: "تماس با ما", d: "گفت‌وگوی اولیه", h: "contact/", v: "finder" }
      ], foot: { t: "کشف مسیر تحول", h: "consulting/" } },
    { id: "resources", label: "منابع", href: "resources/", sub: "دانش مدیریت، تولید و فناوری",
      items: [
        { t: "مقاله‌ها و راهنماها", d: "همه منابع", h: "resources/", v: "doc" },
        { t: "آیا به ERP نیاز دارم؟", d: "راهنمای تصمیم", h: "resources/do-i-need-erp/", v: "finder2" },
        { t: "ERP، MES، APS، BI", d: "تفاوت‌ها به زبان ساده", h: "resources/erp-mes-aps-bi/", v: "glossary" },
        { t: "مستندات محصول", d: "راهنمای کار با LignoX", h: "docs/", v: "doc2" },
        { t: "نمایشگر سه‌بعدی (دمو)", d: "تجربه مستقیم در مرورگر", h: "docs/demo/", st: "demo", v: "engine" }
      ], foot: { t: "ورود به منابع", h: "resources/" } },
    { id: "about", label: "درباره ما", href: "about/", sub: "داستان و اصول LignoX",
      items: [
        { t: "داستان LignoX", d: "از دل کارخانه — از بهمن ۱۴۰۴", h: "about/", v: "timeline2" },
        { t: "امنیت و استقرار", d: "سرور داخلی، دسترسی، پشتیبان", h: "security/", v: "data" },
        { t: "حریم خصوصی", d: "داده شما چگونه نگه داشته می‌شود", h: "privacy/", v: "list" },
        { t: "تماس و درخواست دمو", d: "با ما در ارتباط باشید", h: "contact/", v: "cal" }
      ], foot: { t: "درباره LignoX", h: "about/" } }
  ];
  function href(h) { return ROOT + String(h || "").replace(/^\/+/, "").replace(/^@/, ""); }
  function chip(k) { return k ? '<span class="st st-' + k + '">' + STL[k] + "</span>" : ""; }
  /* CSP-safe styling: markup uses data-style, applied through CSSOM */
  function cssom(root) { [].slice.call(root.querySelectorAll("[data-style]")).forEach(function (el) { el.style.cssText += ";" + el.getAttribute("data-style"); el.removeAttribute("data-style"); }); }
  /* active section: data-page, else match current path against menu routes */
  var here = location.pathname.replace(/index\.html$/, "");
  var rootPath = new URL(ROOT).pathname;
  var rel = here.indexOf(rootPath) === 0 ? here.slice(rootPath.length) : here.replace(/^\//, "");
  if (page === "ecosystem") page = "platform";
  if (!MENUS.some(function (m) { return m.id === page; })) {
    MENUS.forEach(function (m) { if (page) return; if (rel && (m.href === rel || m.items.some(function (it) { return it.h.split("#")[0] === rel; }))) page = m.id; });
  }

  /* ---------------- mini preview visuals (SVG, 320×180) ---------------- */
  var G = "#BD9055", G3 = "#D9B98A", L = "rgba(255,255,255,.14)", T = "#C9D0D3";
  function svg(inner) { return '<svg viewBox="0 0 320 180" role="presentation" aria-hidden="true">' + inner + "</svg>"; }
  function node(x, y, r, lab, hot) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#141D22" stroke="' + (hot ? G : L) + '" stroke-width="1.5"/>' + (lab ? '<text x="' + x + '" y="' + (y + r + 13) + '" fill="' + T + '" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">' + lab + "</text>" : ""); }
  function line(a, b, c, d, hot) { return '<path d="M' + a + " " + b + " L" + c + " " + d + '" stroke="' + (hot ? G : L) + '" stroke-width="1.5" ' + (hot ? 'class="vz-pulse"' : "") + ' fill="none"/>'; }
  var VIZ = {
    map: function () { return svg(line(60,90,160,50,1)+line(160,50,260,90,1)+line(260,90,160,135,0)+line(160,135,60,90,0)+line(160,50,160,135,1)+node(60,90,14,"FLOW",1)+node(160,50,14,"PLAN",1)+node(260,90,14,"VISION")+node(160,135,12,"AI")+'<circle cx="160" cy="92" r="5" fill="'+G+'" class="vz-blink"/>'); },
    layers: function () { var s=""; ["AI","VISION","PLAN","FLOW"].forEach(function(n,i){var y=30+i*32;s+='<path d="M160 '+y+' l90 18 l-90 18 l-90 -18z" fill="'+(i==3?"rgba(189,144,85,.25)":"#141D22")+'" stroke="'+(i==3?G:L)+'"/><text x="160" y="'+(y+22)+'" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Inter, Vazirmatn, system-ui">'+n+"</text>";}); return svg(s); },
    gantt: function () { var s="",w=[150,90,200,120,170]; for(var i=0;i<5;i++){s+='<rect x="'+(290-w[i]-i*12)+'" y="'+(26+i*28)+'" width="'+w[i]+'" height="14" rx="4" fill="'+(i==2?G:"#4F7385")+'" class="vz-grow" data-style="animation-delay:'+(i*.2)+'s"/>';} return svg('<path d="M100 18v150" stroke="'+G3+'" stroke-dasharray="3 4"/>'+s); },
    kpi: function () { return svg('<g font-family="IRANSans, Vazirmatn" text-anchor="middle"><text x="60" y="70" fill="#EEF0F0" font-size="26" font-weight="800">۸۷٪</text><text x="60" y="92" fill="'+T+'" font-size="10">تحویل به‌موقع</text><text x="160" y="70" fill="#EEF0F0" font-size="26" font-weight="800">۱۲</text><text x="160" y="92" fill="'+T+'" font-size="10">سفارش باز</text><text x="260" y="70" fill="'+G3+'" font-size="26" font-weight="800">۹۴٪</text><text x="260" y="92" fill="'+T+'" font-size="10">بار رنگ‌کاری</text></g><rect x="30" y="122" width="260" height="6" rx="3" fill="'+L+'"/><rect x="60" y="122" width="230" height="6" rx="3" fill="'+G+'" class="vz-grow"/><text x="290" y="156" fill="#7F8B91" font-size="9" font-family="IRANSans, Vazirmatn">داده نمایشی</text>'); },
    chat: function () { return svg('<rect x="140" y="22" width="160" height="28" rx="12" fill="#203039"/><text x="290" y="40" fill="#EEF0F0" font-size="10" font-family="IRANSans, Vazirmatn" text-anchor="end">کدام سفارش‌ها در خطر تأخیرند؟</text><rect x="20" y="62" width="200" height="64" rx="12" fill="#141D22" stroke="'+L+'"/><rect x="34" y="76" width="140" height="6" rx="3" fill="'+L+'"/><rect x="34" y="90" width="170" height="6" rx="3" fill="'+L+'"/><rect x="34" y="104" width="90" height="6" rx="3" fill="'+G+'" class="vz-grow"/><circle cx="36" cy="146" r="4" fill="'+G+'" class="vz-blink"/><circle cx="50" cy="146" r="4" fill="'+G+'" class="vz-blink" data-style="animation-delay:.2s"/><circle cx="64" cy="146" r="4" fill="'+G+'" class="vz-blink" data-style="animation-delay:.4s"/>'); },
    chat2: function () { return svg('<rect x="150" y="24" width="150" height="26" rx="12" fill="#203039"/><text x="290" y="41" fill="#EEF0F0" font-size="10" font-family="IRANSans, Vazirmatn" text-anchor="end">وضعیت سفارش LX-1044؟</text><g font-family="IRANSans, Vazirmatn" font-size="9" fill="'+T+'"><rect x="20" y="62" width="230" height="92" rx="10" fill="#141D22" stroke="'+L+'"/><text x="236" y="82" text-anchor="end">برش ✓  اسکلت ✓  رنگ ●  رویه ○</text><rect x="36" y="96" width="200" height="6" rx="3" fill="'+L+'"/><rect x="96" y="96" width="140" height="6" rx="3" fill="'+G+'" class="vz-grow"/><text x="236" y="128" text-anchor="end">پیش‌بینی تحویل: ۲ روز بعد</text></g>'); },
    engine: function () { return svg('<g class="vz-spin" stroke="'+G3+'" fill="none" stroke-width="1.2"><path d="M120 70 l40 -22 l40 22 l-40 22z"/><path d="M120 70 v44 l40 22 v-44"/><path d="M200 70 v44 l-40 22"/></g><text x="160" y="170" fill="'+T+'" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">BOM ← مدل ← نقشه</text>'); },
    data: function () { var s=""; ["سفارش","تولید","انبار","خرید"].forEach(function(n,i){var x=40+i*80;s+='<rect x="'+(x-28)+'" y="24" width="56" height="26" rx="6" fill="#141D22" stroke="'+L+'"/><text x="'+x+'" y="41" fill="'+T+'" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">'+n+'</text>'+line(x,50,x,118,1);}); return svg(s+'<rect x="20" y="118" width="280" height="30" rx="8" fill="rgba(189,144,85,.18)" stroke="'+G+'"/><text x="160" y="138" fill="#EEF0F0" font-size="11" text-anchor="middle" font-family="IRANSans, Vazirmatn">یک داده مشترک</text>'); },
    loop: function () { return svg('<circle cx="160" cy="90" r="58" fill="none" stroke="'+G+'" stroke-dasharray="6 6" class="vz-spin"/><g font-family="IRANSans, Vazirmatn" font-size="11" fill="#EEF0F0" text-anchor="middle"><text x="160" y="28">داده</text><text x="236" y="122">تصمیم</text><text x="84" y="122">اقدام</text><text x="160" y="95" fill="'+G3+'">AEIS</text></g>'); },
    finder: function () { var lab=["نشانه","علت احتمالی","اقدام"],s=""; for(var i=0;i<3;i++){var x=260-i*100;s+='<rect x="'+(x-42)+'" y="70" width="84" height="40" rx="10" fill="'+(i==2?"rgba(189,144,85,.2)":"#141D22")+'" stroke="'+(i==2?G:L)+'"/><text x="'+x+'" y="94" fill="#EEF0F0" font-size="11" text-anchor="middle" font-family="IRANSans, Vazirmatn">'+lab[i]+"</text>"; if(i<2)s+=line(x-42,90,x-58,90,1);} return svg(s); },
    finder2: function () { return svg('<g font-family="IRANSans, Vazirmatn" font-size="10" fill="'+T+'" text-anchor="end"><text x="296" y="36" fill="#EEF0F0" font-size="12" font-weight="700">تأخیر در تحویل</text><text x="296" y="64">● ظرفیت واقعی تعریف نشده</text><text x="296" y="86">● کسری مواد دیر کشف می‌شود</text><text x="296" y="108">● قول تحویل بدون نگاه به بار سالن</text></g><rect x="24" y="130" width="150" height="26" rx="13" fill="'+G+'"/><text x="99" y="147" font-family="IRANSans, Vazirmatn" font-size="10" fill="#0D1316" text-anchor="middle">مسیر بهبود ←</text>'); },
    industry: function () { var n=["تولیدی","مبلمان","چوب","بازرگانی","توزیع","پروژه‌محور"],s=""; n.forEach(function(t,i){var x=262-(i%3)*100,y=50+Math.floor(i/3)*56;s+='<rect x="'+(x-40)+'" y="'+(y-18)+'" width="80" height="34" rx="17" fill="'+(i==1?"rgba(189,144,85,.22)":"#141D22")+'" stroke="'+(i==1?G:L)+'"/><text x="'+x+'" y="'+(y+3)+'" fill="#EEF0F0" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">'+t+"</text>";}); return svg(s); },
    roles: function () { var s=""; for(var i=0;i<4;i++){var x=268-i*72;s+='<circle cx="'+x+'" cy="74" r="20" fill="#141D22" stroke="'+(i==0?G:L)+'"/><circle cx="'+x+'" cy="68" r="6" fill="'+T+'"/><path d="M'+(x-10)+' 86 q10 -12 20 0" stroke="'+T+'" fill="none"/>';} return svg(s+'<text x="160" y="140" fill="'+T+'" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">دغدغه هر نقش ← مسئله‌ها</text>'); },
    bars: function () { var s="",v=[.9,.45,.7,.3,.8]; v.forEach(function(k,i){var h=k*110;s+='<rect x="'+(250-i*50)+'" y="'+(150-h)+'" width="26" height="'+h+'" rx="4" fill="'+(k<.5?"#B4442E":"#4F7385")+'"/>';}); return svg('<path d="M20 90h280" stroke="'+G+'" stroke-dasharray="4 4" class="vz-pulse"/>'+s); },
    scatter: function () { var s=["Excel","پیام","کاغذ","تلفن"],o=""; s.forEach(function(t,i){var x=[60,250,90,230][i],y=[40,50,140,140][i];o+='<rect x="'+(x-30)+'" y="'+(y-14)+'" width="60" height="26" rx="6" fill="#141D22" stroke="'+L+'" transform="rotate('+[-8,6,5,-6][i]+' '+x+' '+y+')"/><text x="'+x+'" y="'+(y+4)+'" fill="'+T+'" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">'+t+"</text>"+line(x,y,160,92,1);}); return svg(o+'<circle cx="160" cy="92" r="16" fill="rgba(189,144,85,.25)" stroke="'+G+'"/>'); },
    list: function () { var o=""; for(var i=0;i<4;i++){o+='<rect x="24" y="'+(28+i*32)+'" width="272" height="24" rx="6" fill="#141D22" stroke="'+L+'"/><rect x="'+(200-i*14)+'" y="'+(36+i*32)+'" width="'+(80+i*14)+'" height="8" rx="4" fill="'+(i==0?G:L)+'"/>';} return svg(o); },
    ring: function () { return svg('<circle cx="160" cy="88" r="52" fill="none" stroke="'+L+'" stroke-width="10"/><circle cx="160" cy="88" r="52" fill="none" stroke="'+G+'" stroke-width="10" stroke-dasharray="210 330" transform="rotate(-90 160 88)" class="vz-grow"/><text x="160" y="94" fill="#EEF0F0" font-size="16" font-weight="800" text-anchor="middle" font-family="IRANSans, Vazirmatn">۶۴٪</text><text x="160" y="164" fill="'+T+'" font-size="10" text-anchor="middle" font-family="IRANSans, Vazirmatn">پرسش‌ها متناسب با نوع فعالیت</text>'); },
    flow3: function () { var lab=["پروفایل","پرسش تطبیقی","تحلیل"],s=""; for(var i=0;i<3;i++){var x=260-i*100;s+=node(x,84,22,lab[i],i==1); if(i<2)s+=line(x-22,84,x-78,84,1);} return svg(s); },
    radar: function () { var pts=[],p2=[]; for(var i=0;i<6;i++){var a=Math.PI/3*i-Math.PI/2,r=[60,40,52,30,56,44][i];pts.push((160+Math.cos(a)*64).toFixed(0)+","+(90+Math.sin(a)*64).toFixed(0));p2.push((160+Math.cos(a)*r).toFixed(0)+","+(90+Math.sin(a)*r).toFixed(0));} return svg('<polygon points="'+pts.join(" ")+'" fill="none" stroke="'+L+'"/><polygon points="'+p2.join(" ")+'" fill="rgba(189,144,85,.25)" stroke="'+G+'"/>'); },
    journey: function () { var s='<path d="M290 90 H30" stroke="'+L+'" stroke-width="2"/><path d="M290 90 H30" stroke="'+G+'" stroke-width="2" class="vz-pulse"/>'; for(var i=0;i<6;i++){s+='<circle cx="'+(290-i*52)+'" cy="90" r="8" fill="'+(i<3?G:"#141D22")+'" stroke="'+G+'"/>';} return svg(s+'<text x="290" y="120" fill="'+T+'" font-size="9" text-anchor="middle" font-family="IRANSans, Vazirmatn">شناخت</text><text x="30" y="120" fill="'+T+'" font-size="9" text-anchor="middle" font-family="IRANSans, Vazirmatn">نتیجه</text>'); },
    cal: function () { var s=""; for(var r=0;r<3;r++)for(var c=0;c<6;c++){s+='<rect x="'+(250-c*40)+'" y="'+(36+r*38)+'" width="30" height="28" rx="6" fill="'+(r==1&&c==2?G:"#141D22")+'" stroke="'+L+'"/>';} return svg(s); },
    doc: function () { var s=""; for(var i=0;i<3;i++){var x=24+i*98;s+='<rect x="'+x+'" y="28" width="86" height="124" rx="8" fill="#141D22" stroke="'+L+'"/><rect x="'+(x+10)+'" y="40" width="66" height="36" rx="4" fill="'+(i==0?"rgba(189,144,85,.25)":L)+'"/><rect x="'+(x+10)+'" y="88" width="60" height="5" rx="2" fill="'+L+'"/><rect x="'+(x+10)+'" y="100" width="44" height="5" rx="2" fill="'+L+'"/>';} return svg(s); },
    doc2: function () { return svg('<rect x="70" y="20" width="180" height="140" rx="10" fill="#141D22" stroke="'+L+'"/><rect x="86" y="36" width="60" height="8" rx="3" fill="'+G+'"/><rect x="86" y="56" width="148" height="5" rx="2" fill="'+L+'"/><rect x="86" y="70" width="130" height="5" rx="2" fill="'+L+'"/><rect x="86" y="84" width="140" height="5" rx="2" fill="'+L+'"/><rect x="86" y="104" width="148" height="40" rx="6" fill="#203039"/>'); },
    glossary: function () { return svg('<g font-family="Inter, Vazirmatn, system-ui" font-size="14" font-weight="700" fill="#EEF0F0"><text x="40" y="60">ERP</text><text x="140" y="60" fill="'+G3+'">MES</text><text x="240" y="60">APS</text><text x="70" y="120" fill="'+G3+'">MRP</text><text x="190" y="120">OTD</text></g>'); },
    timeline: function () { var s='<path d="M160 20 V160" stroke="'+L+'" stroke-width="2"/><path d="M160 20 V110" stroke="'+G+'" stroke-width="2"/>'; for(var i=0;i<4;i++){s+='<circle cx="160" cy="'+(30+i*40)+'" r="7" fill="'+(i<3?G:"#141D22")+'" stroke="'+G+'"/>';} return svg(s+'<text x="176" y="34" fill="'+T+'" font-size="10" font-family="IRANSans, Vazirmatn">کارگاه</text><text x="144" y="114" fill="'+T+'" font-size="10" text-anchor="end" font-family="IRANSans, Vazirmatn">ساختن</text>'); },
    timeline2: function () { return svg('<path d="M290 90 H30" stroke="'+L+'" stroke-width="2"/><path d="M290 90 H120" stroke="'+G+'" stroke-width="2"/><circle cx="270" cy="90" r="7" fill="'+G+'"/><circle cx="140" cy="90" r="7" fill="'+G+'"/><circle cx="50" cy="90" r="7" fill="#141D22" stroke="'+G+'" stroke-dasharray="2 2"/><g font-family="IRANSans, Vazirmatn" font-size="10" fill="'+T+'" text-anchor="middle"><text x="270" y="72">بهمن ۱۴۰۴</text><text x="140" y="72">۳۱ خرداد ۱۴۰۵</text><text x="50" y="72">AEIS</text></g>'); },
    img: function (it) { return '<img data-src="' + IMG + it.img + '" alt="" width="800" height="500" decoding="async"><span class="tag">تصویر واقعی محصول</span>'; }
  };

  /* ---------------- build header ---------------- */
  var topHtml = "", panels = "";
  MENUS.forEach(function (m) {
    var cur = m.id === page ? ' aria-current="page"' : "";
    topHtml += '<li><button class="lx-top" type="button" aria-expanded="false" aria-controls="lx-mp-' + m.id + '" data-m="' + m.id + '"' + cur + ">" + (m.id === "360" ? '<span lang="en">LignoX 360</span>' : m.label) + chev + "</button></li>";
    var list = m.items.map(function (it, i) {
      return '<a class="lx-mi" data-style="--i:' + (i + 1) + '" href="' + href(it.h) + '" data-i="' + i + '"><span class="t">' + it.t + chip(it.st) + '</span><span class="d">' + it.d + "</span></a>";
    }).join("");
    panels += '<div class="lx-mpanel' + (m.cols === 3 ? " c3" : "") + '" id="lx-mp-' + m.id + '" data-m="' + m.id + '" role="region" aria-label="' + m.label + '">' +
      '<div class="lx-mlist"><div class="lx-mhead"><b>' + m.label + '</b><span>' + m.sub + '</span><a class="lx-mpage" href="' + href(m.href) + '">صفحه ' + m.label + ' ←</a></div>' + list +
      '<a class="lx-mfoot" data-style="--i:' + (m.items.length + 1) + '" href="' + href(m.foot.h) + '">' + m.foot.t + " ←</a></div>" +
      '<div class="lx-mprev" aria-hidden="true"></div></div>';
  });
  var LOGO = IMG + "p7/logo-white.webp";   /* original LignoX logo (white, for dark surfaces) — unchanged */
  var logo = '<img src="' + LOGO + '" width="259" height="88" alt="LignoX">';
  var demo = href("contact/"), acct = href("account/");
  var userIc = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
  var hd = doc.createElement("header");
  hd.className = "lx-hd" + (doc.body.getAttribute("data-hero") === "light" ? " is-light-top" : "");
  hd.id = "lx-hd";
  hd.innerHTML = '<div class="lx-bar"><a class="lx-logo" href="' + ROOT + '" aria-label="LignoX — صفحه اصلی">' + logo + "</a>" +
    (chromeMode === "minimal" ? '<span class="lx-nav"></span>' : '<nav class="lx-nav" aria-label="ناوبری اصلی"><ul class="lx-menu">' + topHtml + '<li class="lx-ind" aria-hidden="true"></li></ul></nav>') +
    '<div class="lx-actions"><a class="lx-acct" href="' + acct + '"' + (page === "account" ? ' aria-current="page"' : "") + '>' + userIc + '<span>My LignoX</span></a>' +
    '<a class="btn btn-primary btn-sm lx-demo-d" href="' + demo + '">درخواست دمو</a>' +
    '<button class="lx-burger" type="button" aria-expanded="false" aria-controls="lx-sheet" aria-label="باز کردن منو"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button></div>' +
    '<div class="lx-mega s-dark" id="lx-mega">' + (chromeMode === "minimal" ? "" : panels) + "</div></div>";
  cssom(hd);
  var skip = doc.createElement("a"); skip.className = "skip-link"; skip.href = "#main"; skip.textContent = "پرش به محتوای اصلی";
  var scrim = doc.createElement("div"); scrim.className = "lx-scrim"; scrim.setAttribute("aria-hidden", "true");
  doc.body.insertBefore(scrim, doc.body.firstChild);
  doc.body.insertBefore(hd, doc.body.firstChild);
  doc.body.insertBefore(skip, doc.body.firstChild);

  /* ---------------- mobile / tablet sheet ---------------- */
  var sh = doc.createElement("div");
  sh.className = "lx-sheet s-dark"; sh.id = "lx-sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-label", "منوی اصلی"); sh.inert = true;
  var sb = MENUS.map(function (m, k) {
    var cur = m.id === page ? ' aria-current="page"' : "";
    return '<details data-style="--k:' + k + '"' + (m.id === page ? " open" : "") + "><summary" + cur + "><span>" + m.label + '</span><small>' + m.sub + "</small></summary><ul" + (m.cols === 3 ? ' class="two"' : "") + ">" +
      '<li class="pg"><a href="' + href(m.href) + '"><b>صفحه ' + m.label + "</b><span aria-hidden=\"true\">←</span></a></li>" +
      m.items.map(function (it) { return '<li><a href="' + href(it.h) + '"><span>' + it.t + "</span>" + chip(it.st) + "</a></li>"; }).join("") + "</ul></details>";
  }).join("");
  sh.innerHTML = '<div class="lx-sheet-top"><a href="' + ROOT + '" aria-label="LignoX — صفحه اصلی"><img src="' + LOGO + '" width="259" height="88" alt="LignoX"></a><button class="lx-sheet-close" type="button" aria-label="بستن منو"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<nav class="lx-sheet-body" aria-label="ناوبری موبایل"><a class="lx-sl" href="' + ROOT + '"' + (page === "home" ? ' aria-current="page"' : "") + '>خانه</a>' + sb +
    '<a class="lx-sl lx-sl-acct" href="' + acct + '">' + userIc + "<span>ورود به My LignoX</span></a></nav>" +
    '<div class="lx-sheet-cta"><a class="btn btn-ghost" href="' + href("360/") + '">ارزیابی رایگان 360</a><a class="btn btn-primary" href="' + demo + '">درخواست دمو</a></div>';
  cssom(sh);
  doc.body.appendChild(sh);

  /* ---------------- footer ---------------- */
  var ft = null;
  if (chromeMode !== "no-footer" && chromeMode !== "minimal") {
    ft = doc.createElement("footer");
    ft.className = "lx-ft s-dark"; ft.setAttribute("role", "contentinfo");
    var col = function (title, links) { return "<div><h2>" + title + "</h2><ul>" + links.map(function (l) { return '<li><a href="' + href(l[1]) + '">' + l[0] + "</a></li>"; }).join("") + "</ul></div>"; };
    ft.innerHTML = '<div class="wrap wrap-wide"><div class="lx-ft-grid"><div class="lx-ft-brand"><img src="' + LOGO + '" width="259" height="88" alt="LignoX" loading="lazy"><p>هوشمندی سازمانی، فراتر از ERP — از دل کارخانه، برای سازمان‌هایی که می‌خواهند بر پایه داده تصمیم بگیرند.</p>' +
      '<div class="lx-ft-cta"><a class="btn btn-primary btn-sm" href="' + demo + '">درخواست دمو</a><a class="btn btn-ghost btn-sm" href="' + acct + '">My LignoX</a></div></div>' +
      col("پلتفرم", [["چگونه کار می‌کند", "platform/"], ["نقشه اکوسیستم", "ecosystem/"], ["همه قابلیت‌ها", "features/"], ["LignoX AI", "ai/"], ["ایجنت‌ها", "agents/"], ["AEIS (چشم‌انداز)", "aeis/"]]) +
      col("ماژول‌ها", [["فروش", "sales/"], ["سفارش", "order-management/"], ["برنامه‌ریزی", "production-planning/"], ["کنترل تولید", "production-control/"], ["مواد و خرید", "material-planning/"], ["انبار", "warehouse/"], ["داشبورد", "manufacturing-dashboard/"]]) +
      col("مسیرها", [["LignoX 360", "360/"], ["مشاوره", "consulting/"], ["منابع", "resources/"], ["مستندات", "docs/"]]) +
      col("شرکت", [["درباره ما", "about/"], ["تماس", "contact/"], ["امنیت", "security/"], ["حریم خصوصی", "privacy/"]]) +
      '</div><div class="lx-ft-bottom"><span>© LignoX · lignox.ir — قابلیت‌ها با برچسب وضعیت واقعی نمایش داده می‌شوند؛ داده‌های نمایشی ساختگی‌اند.</span>' +
      '<button class="lx-rm" type="button" aria-pressed="false"><i aria-hidden="true"></i>کاهش حرکت</button></div></div>';
    doc.body.appendChild(ft);
  }

  /* ---------------- behaviour ---------------- */
  var bar = hd.querySelector(".lx-bar"), mega = hd.querySelector(".lx-mega"), ind = hd.querySelector(".lx-ind"), ul = hd.querySelector(".lx-menu");
  var tops = [].slice.call(hd.querySelectorAll(".lx-top"));
  var curTop = hd.querySelector('.lx-top[aria-current="page"]');
  var openId = null, tOpen = 0, tClose = 0;

  function moveInd(el) {
    if (!ind) return;
    if (!el) { ind.classList.remove("on"); return; }
    var w = el.offsetWidth - 20, x = el.offsetLeft + 10;
    ind.style.setProperty("--x", x + "px"); ind.style.setProperty("--w", (w / 20).toFixed(3));
    ind.classList.add("on");
  }
  function homeInd() { moveInd(openId ? hd.querySelector('.lx-top[data-m="' + openId + '"]') : curTop); }

  function preview(panel, i) {
    var m = MENUS.filter(function (x) { return x.id === panel.getAttribute("data-m"); })[0], it = m.items[i];
    panel.querySelectorAll(".lx-mi").forEach(function (a, k) { a.classList.toggle("is-hl", k === i); });
    var pv = panel.querySelector(".lx-mprev");
    pv.innerHTML = '<div class="viz">' + (VIZ[it.v] || VIZ.map)(it) + "</div><h4>" + it.t + " " + chip(it.st) + "</h4><p>" + it.d + '</p><span class="go">ورود ←</span>';
    cssom(pv);
    var im = pv.querySelector("img[data-src]"); if (im) { im.src = im.getAttribute("data-src"); }
  }
  var order = MENUS.map(function (m) { return m.id; });
  function openMenu(id, focusFirst) {
    clearTimeout(tClose);
    if (openId === id) { if (focusFirst) focusItem(0); return; }
    var prev = openId; openId = id;
    var dirL = prev && order.indexOf(id) > order.indexOf(prev);   /* RTL: later items sit further left */
    tops.forEach(function (b) { b.setAttribute("aria-expanded", b.getAttribute("data-m") === id ? "true" : "false"); });
    mega.querySelectorAll(".lx-mpanel").forEach(function (p) {
      var on = p.getAttribute("data-m") === id; p.classList.toggle("is-on", on); p.classList.toggle("from-l", on && !!dirL); p.classList.toggle("from-r", on && !!prev && !dirL);
      if (on && !p.querySelector(".lx-mprev").innerHTML) preview(p, 0);
      if (on) {
        if (!prev) { mega.style.transition = "none"; mega.style.setProperty("--mh", p.offsetHeight + "px"); void mega.offsetHeight; mega.style.transition = ""; }
        else mega.style.setProperty("--mh", p.offsetHeight + "px");
      }
    });
    mega.classList.add("is-on"); hd.classList.add("is-open"); scrim.classList.add("is-on"); hd.classList.remove("is-hidden");
    homeInd();
    if (focusFirst) focusItem(0);
  }
  function closeMenu(returnFocus) {
    if (!openId) return;
    var b = hd.querySelector('.lx-top[data-m="' + openId + '"]');
    openId = null;
    tops.forEach(function (x) { x.setAttribute("aria-expanded", "false"); });
    mega.classList.remove("is-on"); hd.classList.remove("is-open"); scrim.classList.remove("is-on");
    mega.querySelectorAll(".lx-mpanel").forEach(function (p) { p.classList.remove("is-on"); });
    homeInd();
    if (returnFocus && b) b.focus();
  }
  function items() { return openId ? [].slice.call(hd.querySelectorAll("#lx-mp-" + CSS.escape(openId) + " .lx-mi, #lx-mp-" + CSS.escape(openId) + " .lx-mfoot")) : []; }
  function focusItem(i) { var a = items(); if (a.length) a[(i + a.length) % a.length].focus(); }

  tops.forEach(function (b, k) {
    b.addEventListener("mouseenter", function () {
      moveInd(b);
      clearTimeout(tOpen); clearTimeout(tClose);
      tOpen = setTimeout(function () { openMenu(b.getAttribute("data-m")); }, openId ? 0 : 80);
    });
    b.addEventListener("focus", function () { moveInd(b); });
    b.addEventListener("click", function () { var id = b.getAttribute("data-m"); if (openId === id) closeMenu(); else openMenu(id); });
    b.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); openMenu(b.getAttribute("data-m"), true); }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {           /* RTL: left = next */
        e.preventDefault(); var j = (k + (e.key === "ArrowLeft" ? 1 : -1) + tops.length) % tops.length; tops[j].focus(); if (openId) openMenu(tops[j].getAttribute("data-m"));
      }
      if (e.key === "Escape") closeMenu(true);
    });
  });
  hd.querySelectorAll(".lx-mpanel").forEach(function (p) {
    p.querySelectorAll(".lx-mi").forEach(function (a, i) {
      a.addEventListener("mouseenter", function () { preview(p, i); });
      a.addEventListener("focus", function () { preview(p, i); });
    });
  });
  mega.addEventListener("keydown", function (e) {
    var a = items(), i = a.indexOf(doc.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); focusItem(i + 1); }
    if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) { var b = hd.querySelector('.lx-top[data-m="' + openId + '"]'); if (b) b.focus(); } else focusItem(i - 1); }
    if (e.key === "Escape") { e.preventDefault(); closeMenu(true); }
  });
  hd.addEventListener("mouseleave", function () { clearTimeout(tOpen); tClose = setTimeout(function () { closeMenu(); }, 180); });
  hd.addEventListener("mouseenter", function () { clearTimeout(tClose); });
  if (ul) ul.addEventListener("mouseleave", function () { if (!openId) homeInd(); });
  hd.addEventListener("focusout", function (e) { if (!hd.contains(e.relatedTarget)) closeMenu(); });
  scrim.addEventListener("click", function () { closeMenu(); });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && openId) closeMenu(true); });

  bar.addEventListener("pointermove", function (e) { var r = bar.getBoundingClientRect(); bar.style.setProperty("--mx", (e.clientX - r.left) + "px"); bar.style.setProperty("--my", (e.clientY - r.top) + "px"); });
  var demoBtn = hd.querySelector(".lx-demo-d"); demoBtn.setAttribute("data-magnetic", ".22");
  if (window.LX && LX.magnetic) LX.magnetic(demoBtn, .22);
  /* header scroll state: floating capsule after scroll, hides on fast scroll down */
  var lastY = scrollY, ticking = false;
  function onScroll() {
    var y = scrollY;
    hd.classList.toggle("is-scrolled", y > 8);
    var down = y > lastY + 4, up = y < lastY - 4;
    if (down && y > 400 && !openId && !hd.contains(doc.activeElement)) hd.classList.add("is-hidden");
    if (up || y < 400) hd.classList.remove("is-hidden");
    if (Math.abs(y - lastY) > 4) lastY = y;
    var max = doc.documentElement.scrollHeight - innerHeight; bar.style.setProperty("--sp", max > 0 ? (y / max).toFixed(4) : 0);
    ticking = false;
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  hd.addEventListener("focusin", function () { hd.classList.remove("is-hidden"); });
  onScroll();
  addEventListener("resize", homeInd, { passive: true });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(homeInd); else setTimeout(homeInd, 300);
  setTimeout(homeInd, 60);

  /* mobile sheet: focus trap, Esc, staggered sections */
  var burger = hd.querySelector(".lx-burger"), closeB = sh.querySelector(".lx-sheet-close");
  function setSheet(on, noFocus) {
    sh.classList.toggle("is-on", on); sh.inert = !on;
    burger.setAttribute("aria-expanded", String(on)); burger.setAttribute("aria-label", on ? "بستن منو" : "باز کردن منو");
    doc.body.classList.toggle("lx-lock", on);
    [].slice.call(doc.body.children).forEach(function (el) { if (el !== sh && el.tagName !== "SCRIPT") el.inert = on; });
    if (on) { setTimeout(function () { closeB.focus(); }, 30); } else if (!noFocus) { burger.focus(); }
  }
  burger.addEventListener("click", function () { setSheet(true); });
  closeB.addEventListener("click", function () { setSheet(false); });
  sh.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { setSheet(false); return; }
    if (e.key !== "Tab") return;
    var f = [].slice.call(sh.querySelectorAll('a[href],button,summary')).filter(function (x) { return x.offsetParent !== null; });
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  /* one section open at a time (accordion) */
  sh.querySelectorAll("details").forEach(function (d) { d.addEventListener("toggle", function () { if (d.open) sh.querySelectorAll("details[open]").forEach(function (o) { if (o !== d) o.open = false; }); }); });
  sh.addEventListener("click", function (e) { if (e.target.closest("a[href]")) setSheet(false, true); });
  matchMedia("(min-width:1101px)").addEventListener("change", function (q) { if (q.matches && sh.classList.contains("is-on")) setSheet(false); });

  /* reduced-motion toggle */
  if (ft) {
    var rm = ft.querySelector(".lx-rm");
    var syncRm = function () { rm.setAttribute("aria-pressed", String(window.LX && LX.reduced ? LX.reduced() : false)); };
    rm.addEventListener("click", function () { if (window.LX && LX.setReduced) { LX.setReduced(!doc.documentElement.classList.contains("lx-reduce")); syncRm(); } });
    doc.addEventListener("lx:motion", syncRm); setTimeout(syncRm, 0);
  }

  window.LX = window.LX || {};
  window.LX.chrome = { base: BASE, root: ROOT, menus: MENUS, statusLabels: STL, viz: VIZ, href: href, page: page };
})();
