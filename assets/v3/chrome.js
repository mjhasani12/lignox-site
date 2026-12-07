/* LignoX 3.0 — shared chrome: floating header, mega menu with live previews, mobile sheet, footer.
   Usage on every preview page:
     <body data-page="home|platform|solutions|agents|360|results|consulting|resources|about" [data-hero="light"]>
       <main id="main">…</main>
       <script src="<rel>/assets/motion.js" defer></script>
       <script src="<rel>/assets/chrome.js" defer></script>
   Header is position:fixed (no layout shift). Footer is appended at the end of <body>.
   Exposes LX.chrome = { base, root, menus }.  Keep this file name stable. */
(function () {
  "use strict";
  var doc = document;
  var me = doc.currentScript || doc.querySelector('script[src*="chrome.js"]');
  var BASE = new URL("../", me.src).href;          // …/preview/
  var ROOT = new URL("../../", me.src).href;       // site root (…/lignox-site-staging/)
  var A = BASE + "assets/", IMG = ROOT + "assets/";
  var page = doc.body.getAttribute("data-page") || "";
  var STL = { live: "فعال", beta: "آزمایشی", dev: "در حال توسعه", vision: "چشم‌انداز", unverified: "نیازمند تأیید", demo: "نمایشی" };
  var arr = '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var chev = '<svg class="chev" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* ---------------- menu data (8 sections) ---------------- */
  var MENUS = [
    { id: "home", label: "خانه", href: "" },
    { id: "platform", label: "پلتفرم", href: "platform/", sub: "LignoX چگونه کار می‌کند",
      items: [
        { t: "نقشه اکوسیستم", d: "روابط بخش‌ها روی یک داده مشترک", h: "platform/#map", v: "map" },
        { t: "لایه‌های پلتفرم", d: "FLOW · PLAN · VISION · AI", h: "platform/#stack", v: "layers" },
        { t: "FLOW", d: "اجرا و کنترل تولید در ایستگاه‌ها", h: "platform/#node-flow", st: "live", v: "img", img: "app/mes-800.webp" },
        { t: "PLAN", d: "برنامه‌ریزی ظرفیت و تاریخ تحویل", h: "platform/#node-plan", st: "live", v: "gantt" },
        { t: "VISION", d: "داشبورد و تحلیل مدیریتی", h: "platform/#node-vision", st: "live", v: "kpi" },
        { t: "LignoX AI", d: "دستیار عملیاتی با تأیید انسانی", h: "platform/#node-ai", st: "live", v: "chat" },
        { t: "موتور طراحی و مهندسی محصول", d: "BOM، مستندات، نمایشگر؛ هسته طراحی در حال توسعه", h: "platform/#node-design", v: "engine" },
        { t: "لایه یکپارچه‌سازی داده", d: "داده مشترک، دسترسی، استقرار", h: "platform/#node-data", st: "unverified", v: "data" },
        { t: "AEIS", d: "هوشمندی سازمانی مبتنی بر ایجنت", h: "platform/#node-aeis", st: "vision", v: "loop" }
      ], foot: { t: "ورود به نقشه اکوسیستم", h: "platform/#map" } },
    { id: "solutions", label: "راهکارها", href: "solutions/", sub: "از مسئله شروع کنید",
      items: [
        { t: "بر اساس مسئله", d: "۸ مسئله رایج سازمان‌ها", h: "solutions/?tab=problem#finder", v: "finder" },
        { t: "بر اساس صنعت", d: "تولیدی، مبلمان، صنایع چوب و…", h: "solutions/?tab=industry#finder", v: "industry" },
        { t: "بر اساس نقش", d: "مدیرعامل، تولید، فروش، انبار…", h: "solutions/?tab=role#finder", v: "roles" },
        { t: "تأخیر در تحویل سفارش", d: "علت‌ها و مسیر بهبود", h: "solutions/?p=delay#finder", v: "finder2" },
        { t: "کسری موجودی", d: "پیش از توقف تولید ببینید", h: "solutions/?p=shortage#finder", v: "bars" },
        { t: "اطلاعات پراکنده", d: "از Excel و پیام به یک داده", h: "solutions/?p=scattered#finder", v: "scatter" }
      ], foot: { t: "Solution Finder را امتحان کنید", h: "solutions/#finder" } },
    { id: "agents", label: "ایجنت‌ها", href: "agents/", sub: "ایجنت پیشنهاد می‌دهد، انسان تصمیم می‌گیرد",
      items: [
        { t: "Agent Playground", d: "تجربه تعاملی در Sandbox نمایشی", h: "agents/#playground", st: "demo", v: "chat" },
        { t: "ایجنت فروش", d: "وضعیت سفارش مشتری", h: "agents/?agent=sales#playground", st: "beta", v: "chat2" },
        { t: "ایجنت تولید", d: "سفارش‌های در معرض تأخیر", h: "agents/?agent=production#playground", st: "dev", v: "gantt" },
        { t: "ایجنت انبار", d: "کسری مواد هفته آینده", h: "agents/?agent=warehouse#playground", st: "dev", v: "bars" },
        { t: "ایجنت تأمین", d: "اقلام لازم برای خرید", h: "agents/?agent=procurement#playground", st: "dev", v: "list" }
      ], foot: { t: "ورود به Playground", h: "agents/#playground" } },
    { id: "360", label: "LignoX 360", href: "360/", sub: "عارضه‌یابی تطبیقی سازمان",
      items: [
        { t: "شروع ارزیابی", d: "پرسش‌ها متناسب با نوع فعالیت شما", h: "360/", v: "ring" },
        { t: "چگونه کار می‌کند", d: "پروفایل ← پرسش تطبیقی ← تحلیل", h: "360/#how", v: "flow3" },
        { t: "نمونه نتایج", d: "نمای مدیریتی و کارشناسی", h: "results/", st: "demo", v: "radar" }
      ], foot: { t: "شروع ارزیابی", h: "360/" } },
    { id: "consulting", label: "مشاوره", href: "consulting/", sub: "از شناخت مسئله تا اجرای مسیر بهبود",
      items: [
        { t: "مسیر تحول", d: "شش مرحله از شناخت تا اندازه‌گیری", h: "consulting/#journey", v: "journey" },
        { t: "خدمات بر اساس مسئله", d: "برنامه‌ریزی تولید، فرایند، KPI…", h: "consulting/#services", v: "finder" },
        { t: "نقشه راه و گانت", d: "اقدام، مسئول، خروجی، شاخص", h: "consulting/#roadmap", v: "gantt" },
        { t: "درخواست جلسه مشاوره", d: "گفت‌وگوی اولیه", h: "consulting/#contact", v: "cal" }
      ], foot: { t: "کشف مسیر تحول", h: "consulting/#journey" } },
    { id: "resources", label: "منابع", href: "resources/", sub: "دانش مدیریت، تولید و فناوری",
      items: [
        { t: "مقاله‌ها و راهنماها", d: "جست‌وجو و فیلتر بر اساس دسته", h: "resources/", v: "doc" },
        { t: "واژه‌نامه", d: "ERP، MES، APS، MRP و…", h: "resources/#glossary", v: "glossary" },
        { t: "مستندات محصول", d: "راهنمای کار با LignoX", h: "@docs/", v: "doc2" }
      ], foot: { t: "ورود به منابع", h: "resources/" } },
    { id: "about", label: "درباره ما", href: "about/", sub: "داستان و چشم‌انداز",
      items: [
        { t: "داستان LignoX", d: "از دل کارخانه", h: "about/#story", v: "timeline" },
        { t: "مسیر توسعه", d: "از بهمن ۱۴۰۴ تا امروز", h: "about/#timeline", v: "timeline2" },
        { t: "فلسفه محصول", d: "اصولی که LignoX بر آن ساخته شده", h: "about/#philosophy", v: "layers" },
        { t: "چشم‌انداز AEIS", d: "آینده‌ای که به سمتش می‌رویم", h: "about/#vision", st: "vision", v: "loop" }
      ], foot: { t: "درباره LignoX", h: "about/" } }
  ];
  function href(h) { return h.indexOf("@") === 0 ? ROOT + h.slice(1) : BASE + h; }
  function chip(k) { return k ? '<span class="st st-' + k + '">' + STL[k] + "</span>" : ""; }

  /* ---------------- mini preview visuals (SVG, 320×180) ---------------- */
  var G = "#BD9055", G3 = "#D9B98A", L = "rgba(255,255,255,.14)", T = "#C9D0D3";
  function svg(inner) { return '<svg viewBox="0 0 320 180" role="presentation" aria-hidden="true">' + inner + "</svg>"; }
  function node(x, y, r, lab, hot) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#141D22" stroke="' + (hot ? G : L) + '" stroke-width="1.5"/>' + (lab ? '<text x="' + x + '" y="' + (y + r + 13) + '" fill="' + T + '" font-size="10" text-anchor="middle" font-family="Vazirmatn">' + lab + "</text>" : ""); }
  function line(a, b, c, d, hot) { return '<path d="M' + a + " " + b + " L" + c + " " + d + '" stroke="' + (hot ? G : L) + '" stroke-width="1.5" ' + (hot ? 'class="vz-pulse"' : "") + ' fill="none"/>'; }
  var VIZ = {
    map: function () { return svg(line(60,90,160,50,1)+line(160,50,260,90,1)+line(260,90,160,135,0)+line(160,135,60,90,0)+line(160,50,160,135,1)+node(60,90,14,"FLOW",1)+node(160,50,14,"PLAN",1)+node(260,90,14,"VISION")+node(160,135,12,"AI")+'<circle cx="160" cy="92" r="5" fill="'+G+'" class="vz-blink"/>'); },
    layers: function () { var s=""; ["AI","VISION","PLAN","FLOW"].forEach(function(n,i){var y=30+i*32;s+='<path d="M160 '+y+' l90 18 l-90 18 l-90 -18z" fill="'+(i==3?"rgba(189,144,85,.25)":"#141D22")+'" stroke="'+(i==3?G:L)+'"/><text x="160" y="'+(y+22)+'" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Inter">'+n+"</text>";}); return svg(s); },
    gantt: function () { var s="",w=[150,90,200,120,170]; for(var i=0;i<5;i++){s+='<rect x="'+(290-w[i]-i*12)+'" y="'+(26+i*28)+'" width="'+w[i]+'" height="14" rx="4" fill="'+(i==2?G:"#4F7385")+'" class="vz-grow" style="animation-delay:'+(i*.2)+'s"/>';} return svg('<path d="M100 18v150" stroke="'+G3+'" stroke-dasharray="3 4"/>'+s); },
    kpi: function () { return svg('<g font-family="Vazirmatn" text-anchor="middle"><text x="60" y="70" fill="#EEF0F0" font-size="26" font-weight="800">۸۷٪</text><text x="60" y="92" fill="'+T+'" font-size="10">تحویل به‌موقع</text><text x="160" y="70" fill="#EEF0F0" font-size="26" font-weight="800">۱۲</text><text x="160" y="92" fill="'+T+'" font-size="10">سفارش باز</text><text x="260" y="70" fill="'+G3+'" font-size="26" font-weight="800">۹۴٪</text><text x="260" y="92" fill="'+T+'" font-size="10">بار رنگ‌کاری</text></g><rect x="30" y="122" width="260" height="6" rx="3" fill="'+L+'"/><rect x="60" y="122" width="230" height="6" rx="3" fill="'+G+'" class="vz-grow"/><text x="290" y="156" fill="#7F8B91" font-size="9" font-family="Vazirmatn">داده نمایشی</text>'); },
    chat: function () { return svg('<rect x="140" y="22" width="160" height="28" rx="12" fill="#203039"/><text x="290" y="40" fill="#EEF0F0" font-size="10" font-family="Vazirmatn" text-anchor="end">کدام سفارش‌ها در خطر تأخیرند؟</text><rect x="20" y="62" width="200" height="64" rx="12" fill="#141D22" stroke="'+L+'"/><rect x="34" y="76" width="140" height="6" rx="3" fill="'+L+'"/><rect x="34" y="90" width="170" height="6" rx="3" fill="'+L+'"/><rect x="34" y="104" width="90" height="6" rx="3" fill="'+G+'" class="vz-grow"/><circle cx="36" cy="146" r="4" fill="'+G+'" class="vz-blink"/><circle cx="50" cy="146" r="4" fill="'+G+'" class="vz-blink" style="animation-delay:.2s"/><circle cx="64" cy="146" r="4" fill="'+G+'" class="vz-blink" style="animation-delay:.4s"/>'); },
    chat2: function () { return svg('<rect x="150" y="24" width="150" height="26" rx="12" fill="#203039"/><text x="290" y="41" fill="#EEF0F0" font-size="10" font-family="Vazirmatn" text-anchor="end">وضعیت سفارش LX-1044؟</text><g font-family="Vazirmatn" font-size="9" fill="'+T+'"><rect x="20" y="62" width="230" height="92" rx="10" fill="#141D22" stroke="'+L+'"/><text x="236" y="82" text-anchor="end">برش ✓  اسکلت ✓  رنگ ●  رویه ○</text><rect x="36" y="96" width="200" height="6" rx="3" fill="'+L+'"/><rect x="96" y="96" width="140" height="6" rx="3" fill="'+G+'" class="vz-grow"/><text x="236" y="128" text-anchor="end">پیش‌بینی تحویل: ۲ روز بعد</text></g>'); },
    engine: function () { return svg('<g class="vz-spin" stroke="'+G3+'" fill="none" stroke-width="1.2"><path d="M120 70 l40 -22 l40 22 l-40 22z"/><path d="M120 70 v44 l40 22 v-44"/><path d="M200 70 v44 l-40 22"/></g><text x="160" y="170" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Vazirmatn">BOM ← مدل ← نقشه</text>'); },
    data: function () { var s=""; ["سفارش","تولید","انبار","خرید"].forEach(function(n,i){var x=40+i*80;s+='<rect x="'+(x-28)+'" y="24" width="56" height="26" rx="6" fill="#141D22" stroke="'+L+'"/><text x="'+x+'" y="41" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Vazirmatn">'+n+'</text>'+line(x,50,x,118,1);}); return svg(s+'<rect x="20" y="118" width="280" height="30" rx="8" fill="rgba(189,144,85,.18)" stroke="'+G+'"/><text x="160" y="138" fill="#EEF0F0" font-size="11" text-anchor="middle" font-family="Vazirmatn">یک داده مشترک</text>'); },
    loop: function () { return svg('<circle cx="160" cy="90" r="58" fill="none" stroke="'+G+'" stroke-dasharray="6 6" class="vz-spin"/><g font-family="Vazirmatn" font-size="11" fill="#EEF0F0" text-anchor="middle"><text x="160" y="28">داده</text><text x="236" y="122">تصمیم</text><text x="84" y="122">اقدام</text><text x="160" y="95" fill="'+G3+'">AEIS</text></g>'); },
    finder: function () { var lab=["نشانه","علت احتمالی","اقدام"],s=""; for(var i=0;i<3;i++){var x=260-i*100;s+='<rect x="'+(x-42)+'" y="70" width="84" height="40" rx="10" fill="'+(i==2?"rgba(189,144,85,.2)":"#141D22")+'" stroke="'+(i==2?G:L)+'"/><text x="'+x+'" y="94" fill="#EEF0F0" font-size="11" text-anchor="middle" font-family="Vazirmatn">'+lab[i]+"</text>"; if(i<2)s+=line(x-42,90,x-58,90,1);} return svg(s); },
    finder2: function () { return svg('<g font-family="Vazirmatn" font-size="10" fill="'+T+'" text-anchor="end"><text x="296" y="36" fill="#EEF0F0" font-size="12" font-weight="700">تأخیر در تحویل</text><text x="296" y="64">● ظرفیت واقعی تعریف نشده</text><text x="296" y="86">● کسری مواد دیر کشف می‌شود</text><text x="296" y="108">● قول تحویل بدون نگاه به بار سالن</text></g><rect x="24" y="130" width="150" height="26" rx="13" fill="'+G+'"/><text x="99" y="147" font-family="Vazirmatn" font-size="10" fill="#0D1316" text-anchor="middle">مسیر بهبود ←</text>'); },
    industry: function () { var n=["تولیدی","مبلمان","چوب","بازرگانی","توزیع","پروژه‌محور"],s=""; n.forEach(function(t,i){var x=262-(i%3)*100,y=50+Math.floor(i/3)*56;s+='<rect x="'+(x-40)+'" y="'+(y-18)+'" width="80" height="34" rx="17" fill="'+(i==1?"rgba(189,144,85,.22)":"#141D22")+'" stroke="'+(i==1?G:L)+'"/><text x="'+x+'" y="'+(y+3)+'" fill="#EEF0F0" font-size="10" text-anchor="middle" font-family="Vazirmatn">'+t+"</text>";}); return svg(s); },
    roles: function () { var s=""; for(var i=0;i<4;i++){var x=268-i*72;s+='<circle cx="'+x+'" cy="74" r="20" fill="#141D22" stroke="'+(i==0?G:L)+'"/><circle cx="'+x+'" cy="68" r="6" fill="'+T+'"/><path d="M'+(x-10)+' 86 q10 -12 20 0" stroke="'+T+'" fill="none"/>';} return svg(s+'<text x="160" y="140" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Vazirmatn">دغدغه هر نقش ← مسئله‌ها</text>'); },
    bars: function () { var s="",v=[.9,.45,.7,.3,.8]; v.forEach(function(k,i){var h=k*110;s+='<rect x="'+(250-i*50)+'" y="'+(150-h)+'" width="26" height="'+h+'" rx="4" fill="'+(k<.5?"#B4442E":"#4F7385")+'"/>';}); return svg('<path d="M20 90h280" stroke="'+G+'" stroke-dasharray="4 4" class="vz-pulse"/>'+s); },
    scatter: function () { var s=["Excel","پیام","کاغذ","تلفن"],o=""; s.forEach(function(t,i){var x=[60,250,90,230][i],y=[40,50,140,140][i];o+='<rect x="'+(x-30)+'" y="'+(y-14)+'" width="60" height="26" rx="6" fill="#141D22" stroke="'+L+'" transform="rotate('+[-8,6,5,-6][i]+' '+x+' '+y+')"/><text x="'+x+'" y="'+(y+4)+'" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Vazirmatn">'+t+"</text>"+line(x,y,160,92,1);}); return svg(o+'<circle cx="160" cy="92" r="16" fill="rgba(189,144,85,.25)" stroke="'+G+'"/>'); },
    list: function () { var o=""; for(var i=0;i<4;i++){o+='<rect x="24" y="'+(28+i*32)+'" width="272" height="24" rx="6" fill="#141D22" stroke="'+L+'"/><rect x="'+(200-i*14)+'" y="'+(36+i*32)+'" width="'+(80+i*14)+'" height="8" rx="4" fill="'+(i==0?G:L)+'"/>';} return svg(o); },
    ring: function () { return svg('<circle cx="160" cy="88" r="52" fill="none" stroke="'+L+'" stroke-width="10"/><circle cx="160" cy="88" r="52" fill="none" stroke="'+G+'" stroke-width="10" stroke-dasharray="210 330" transform="rotate(-90 160 88)" class="vz-grow"/><text x="160" y="94" fill="#EEF0F0" font-size="16" font-weight="800" text-anchor="middle" font-family="Vazirmatn">۶۴٪</text><text x="160" y="164" fill="'+T+'" font-size="10" text-anchor="middle" font-family="Vazirmatn">پرسش‌ها متناسب با نوع فعالیت</text>'); },
    flow3: function () { var lab=["پروفایل","پرسش تطبیقی","تحلیل"],s=""; for(var i=0;i<3;i++){var x=260-i*100;s+=node(x,84,22,lab[i],i==1); if(i<2)s+=line(x-22,84,x-78,84,1);} return svg(s); },
    radar: function () { var pts=[],p2=[]; for(var i=0;i<6;i++){var a=Math.PI/3*i-Math.PI/2,r=[60,40,52,30,56,44][i];pts.push((160+Math.cos(a)*64).toFixed(0)+","+(90+Math.sin(a)*64).toFixed(0));p2.push((160+Math.cos(a)*r).toFixed(0)+","+(90+Math.sin(a)*r).toFixed(0));} return svg('<polygon points="'+pts.join(" ")+'" fill="none" stroke="'+L+'"/><polygon points="'+p2.join(" ")+'" fill="rgba(189,144,85,.25)" stroke="'+G+'"/>'); },
    journey: function () { var s='<path d="M290 90 H30" stroke="'+L+'" stroke-width="2"/><path d="M290 90 H30" stroke="'+G+'" stroke-width="2" class="vz-pulse"/>'; for(var i=0;i<6;i++){s+='<circle cx="'+(290-i*52)+'" cy="90" r="8" fill="'+(i<3?G:"#141D22")+'" stroke="'+G+'"/>';} return svg(s+'<text x="290" y="120" fill="'+T+'" font-size="9" text-anchor="middle" font-family="Vazirmatn">شناخت</text><text x="30" y="120" fill="'+T+'" font-size="9" text-anchor="middle" font-family="Vazirmatn">نتیجه</text>'); },
    cal: function () { var s=""; for(var r=0;r<3;r++)for(var c=0;c<6;c++){s+='<rect x="'+(250-c*40)+'" y="'+(36+r*38)+'" width="30" height="28" rx="6" fill="'+(r==1&&c==2?G:"#141D22")+'" stroke="'+L+'"/>';} return svg(s); },
    doc: function () { var s=""; for(var i=0;i<3;i++){var x=24+i*98;s+='<rect x="'+x+'" y="28" width="86" height="124" rx="8" fill="#141D22" stroke="'+L+'"/><rect x="'+(x+10)+'" y="40" width="66" height="36" rx="4" fill="'+(i==0?"rgba(189,144,85,.25)":L)+'"/><rect x="'+(x+10)+'" y="88" width="60" height="5" rx="2" fill="'+L+'"/><rect x="'+(x+10)+'" y="100" width="44" height="5" rx="2" fill="'+L+'"/>';} return svg(s); },
    doc2: function () { return svg('<rect x="70" y="20" width="180" height="140" rx="10" fill="#141D22" stroke="'+L+'"/><rect x="86" y="36" width="60" height="8" rx="3" fill="'+G+'"/><rect x="86" y="56" width="148" height="5" rx="2" fill="'+L+'"/><rect x="86" y="70" width="130" height="5" rx="2" fill="'+L+'"/><rect x="86" y="84" width="140" height="5" rx="2" fill="'+L+'"/><rect x="86" y="104" width="148" height="40" rx="6" fill="#203039"/>'); },
    glossary: function () { return svg('<g font-family="Inter" font-size="14" font-weight="700" fill="#EEF0F0"><text x="40" y="60">ERP</text><text x="140" y="60" fill="'+G3+'">MES</text><text x="240" y="60">APS</text><text x="70" y="120" fill="'+G3+'">MRP</text><text x="190" y="120">OTD</text></g>'); },
    timeline: function () { var s='<path d="M160 20 V160" stroke="'+L+'" stroke-width="2"/><path d="M160 20 V110" stroke="'+G+'" stroke-width="2"/>'; for(var i=0;i<4;i++){s+='<circle cx="160" cy="'+(30+i*40)+'" r="7" fill="'+(i<3?G:"#141D22")+'" stroke="'+G+'"/>';} return svg(s+'<text x="176" y="34" fill="'+T+'" font-size="10" font-family="Vazirmatn">کارگاه</text><text x="144" y="114" fill="'+T+'" font-size="10" text-anchor="end" font-family="Vazirmatn">ساختن</text>'); },
    timeline2: function () { return svg('<path d="M290 90 H30" stroke="'+L+'" stroke-width="2"/><path d="M290 90 H120" stroke="'+G+'" stroke-width="2"/><circle cx="270" cy="90" r="7" fill="'+G+'"/><circle cx="140" cy="90" r="7" fill="'+G+'"/><circle cx="50" cy="90" r="7" fill="#141D22" stroke="'+G+'" stroke-dasharray="2 2"/><g font-family="Vazirmatn" font-size="10" fill="'+T+'" text-anchor="middle"><text x="270" y="72">بهمن ۱۴۰۴</text><text x="140" y="72">۳۱ خرداد ۱۴۰۵</text><text x="50" y="72">AEIS</text></g>'); },
    img: function (it) { return '<img data-src="' + IMG + it.img + '" alt="" width="800" height="500"><span class="tag">تصویر واقعی · داده نمایشی</span>'; }
  };

  /* ---------------- build header ---------------- */
  var active = MENUS.filter(function (m) { return m.id === page; })[0];
  var topHtml = "", panels = "";
  MENUS.forEach(function (m) {
    var cur = m.id === page ? ' aria-current="page"' : "";
    if (!m.items) { topHtml += '<li><a class="lx-top" href="' + href(m.href) + '"' + cur + ">" + m.label + "</a></li>"; return; }
    topHtml += '<li><button class="lx-top" type="button" aria-expanded="false" aria-controls="lx-mp-' + m.id + '" data-m="' + m.id + '"' + cur + ">" + (m.id === "360" ? '<span lang="en">LignoX 360</span>' : m.label) + chev + "</button></li>";
    var list = m.items.map(function (it, i) {
      return '<a class="lx-mi" style="--i:' + (i + 1) + '" href="' + href(it.h) + '" data-i="' + i + '"><span class="t">' + it.t + chip(it.st) + '</span><span class="d">' + it.d + "</span></a>";
    }).join("");
    panels += '<div class="lx-mpanel" id="lx-mp-' + m.id + '" data-m="' + m.id + '" role="region" aria-label="' + m.label + '">' +
      '<div class="lx-mlist"><div class="lx-mhead"><b>' + m.label + '</b><a class="xs" href="' + href(m.href) + '" style="color:#D9B98A">صفحه ' + m.label + ' ←</a></div>' + list +
      '<a class="lx-mfoot" style="--i:' + (m.items.length + 1) + '" href="' + href(m.foot.h) + '">' + m.foot.t + " ←</a></div>" +
      '<div class="lx-mprev" aria-hidden="true"></div></div>';
  });
  var logo = '<img class="l-light" src="' + IMG + 'v3/img/logo-light.webp" width="320" height="104" alt="LignoX">' +
    '<img class="l-dark" src="' + IMG + 'v3/img/logo-dark.webp" width="320" height="104" alt="">';
  var demo = ROOT + "contact/";
  var hd = doc.createElement("header");
  hd.className = "lx-hd" + (doc.body.getAttribute("data-hero") === "light" ? " is-light-top" : "");
  hd.id = "lx-hd";
  hd.innerHTML = '<div class="lx-bar"><a class="lx-logo" href="' + BASE + '" aria-label="LignoX — خانه">' + logo + "</a>" +
    '<nav class="lx-nav" aria-label="ناوبری اصلی"><ul class="lx-menu">' + topHtml + '<span class="lx-ind" aria-hidden="true"></span></ul></nav>' +
    '<div class="lx-actions"><a class="btn btn-primary btn-sm lx-demo-d" href="' + demo + '">درخواست دمو</a>' +
    '<button class="lx-burger" type="button" aria-expanded="false" aria-controls="lx-sheet" aria-label="باز کردن منو"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button></div>' +
    '<div class="lx-mega s-dark" id="lx-mega">' + panels + "</div></div>";
  var skip = doc.createElement("a"); skip.className = "skip-link"; skip.href = "#main"; skip.textContent = "پرش به محتوای اصلی";
  var scrim = doc.createElement("div"); scrim.className = "lx-scrim"; scrim.setAttribute("aria-hidden", "true");
  doc.body.insertBefore(scrim, doc.body.firstChild);
  doc.body.insertBefore(hd, doc.body.firstChild);
  doc.body.insertBefore(skip, doc.body.firstChild);

  /* ---------------- mobile sheet ---------------- */
  var sh = doc.createElement("div");
  sh.className = "lx-sheet s-dark"; sh.id = "lx-sheet"; sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-label", "منوی اصلی"); sh.inert = true;
  var sb = MENUS.map(function (m) {
    var cur = m.id === page ? ' aria-current="page"' : "";
    if (!m.items) return '<a class="lx-sl" href="' + href(m.href) + '"' + cur + ">" + m.label + "</a>";
    return "<details" + (m.id === page ? " open" : "") + "><summary" + cur + ">" + m.label + "</summary><ul>" +
      '<li><a href="' + href(m.href) + '"><b>صفحه ' + m.label + "</b><span aria-hidden=\"true\">←</span></a></li>" +
      m.items.map(function (it) { return '<li><a href="' + href(it.h) + '"><span>' + it.t + "</span>" + chip(it.st) + "</a></li>"; }).join("") + "</ul></details>";
  }).join("");
  sh.innerHTML = '<div class="lx-sheet-top"><img src="' + IMG + 'v3/img/logo-light.webp" width="320" height="104" alt="LignoX"><button class="lx-sheet-close" type="button" aria-label="بستن منو"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<nav class="lx-sheet-body" aria-label="ناوبری موبایل">' + sb + "</nav>" +
    '<div class="lx-sheet-cta"><a class="btn btn-ghost" href="' + BASE + '360/">ارزیابی سازمان</a><a class="btn btn-primary" href="' + demo + '">درخواست دمو</a></div>';
  doc.body.appendChild(sh);

  /* ---------------- footer ---------------- */
  var ft = doc.createElement("footer");
  ft.className = "lx-ft s-dark"; ft.setAttribute("role", "contentinfo");
  function col(title, links) { return "<div><h2>" + title + "</h2><ul>" + links.map(function (l) { return '<li><a href="' + href(l[1]) + '">' + l[0] + "</a></li>"; }).join("") + "</ul></div>"; }
  ft.innerHTML = '<div class="wrap wrap-wide"><div class="lx-ft-grid"><div class="lx-ft-brand"><img src="' + IMG + 'v3/img/logo-light.webp" width="320" height="104" alt="LignoX" loading="lazy"><p>هوشمندی سازمانی، فراتر از ERP — از دل کارخانه، برای سازمان‌هایی که می‌خواهند بر پایه داده تصمیم بگیرند.</p></div>' +
    col("محصول", [["پلتفرم", "platform/"], ["نقشه اکوسیستم", "platform/#map"], ["ایجنت‌ها", "agents/"]]) +
    col("مسیرها", [["راهکارها", "solutions/"], ["LignoX 360", "360/"], ["مشاوره", "consulting/"]]) +
    col("دانش", [["منابع", "resources/"], ["واژه‌نامه", "resources/#glossary"], ["مستندات محصول", "@docs/"]]) +
    col("شرکت", [["درباره ما", "about/"], ["تماس و درخواست دمو", "@contact/"], ["حریم خصوصی", "@privacy/"]]) +
    '</div><div class="lx-ft-bottom"><span>پیش‌نمایش تعاملی LignoX 3.0 — برای بازبینی طراحی؛ نسخه نهایی نیست. داده‌های نمایشی ساختگی‌اند.</span>' +
    '<button class="lx-rm" type="button" aria-pressed="false"><i aria-hidden="true"></i>کاهش حرکت</button></div></div>';
  doc.body.appendChild(ft);

  /* ---------------- behaviour ---------------- */
  var bar = hd.querySelector(".lx-bar"), mega = hd.querySelector(".lx-mega"), ind = hd.querySelector(".lx-ind"), ul = hd.querySelector(".lx-menu");
  var tops = [].slice.call(hd.querySelectorAll(".lx-top"));
  var curTop = hd.querySelector('.lx-top[aria-current="page"]');
  var openId = null, tOpen = 0, tClose = 0;

  function moveInd(el) {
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
    var im = pv.querySelector("img[data-src]"); if (im) { im.src = im.getAttribute("data-src"); }
  }
  var order = MENUS.map(function (m) { return m.id; });
  function openMenu(id, focusFirst) {
    clearTimeout(tClose);
    if (openId === id) { if (focusFirst) focusItem(0); return; }
    var prev = openId; openId = id;
    var dirL = prev && order.indexOf(id) < order.indexOf(prev);
    tops.forEach(function (b) { if (b.hasAttribute("data-m")) b.setAttribute("aria-expanded", b.getAttribute("data-m") === id ? "true" : "false"); });
    mega.querySelectorAll(".lx-mpanel").forEach(function (p) {
      var on = p.getAttribute("data-m") === id; p.classList.toggle("is-on", on); p.classList.toggle("from-l", on && !!dirL);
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
    tops.forEach(function (x) { if (x.hasAttribute("data-m")) x.setAttribute("aria-expanded", "false"); });
    mega.classList.remove("is-on"); hd.classList.remove("is-open"); scrim.classList.remove("is-on");
    mega.querySelectorAll(".lx-mpanel").forEach(function (p) { p.classList.remove("is-on"); });
    homeInd();
    if (returnFocus && b) b.focus();
  }
  function items() { return openId ? [].slice.call(hd.querySelectorAll("#lx-mp-" + CSS.escape(openId) + " .lx-mi")) : []; }
  function focusItem(i) { var a = items(); if (a.length) a[(i + a.length) % a.length].focus(); }

  tops.forEach(function (b) {
    b.addEventListener("mouseenter", function () {
      moveInd(b);
      if (!b.hasAttribute("data-m")) { clearTimeout(tOpen); tClose = setTimeout(function () { closeMenu(); }, 140); return; }
      clearTimeout(tOpen); clearTimeout(tClose);
      tOpen = setTimeout(function () { openMenu(b.getAttribute("data-m")); }, openId ? 0 : 70);
    });
    b.addEventListener("focus", function () { moveInd(b); });
    if (!b.hasAttribute("data-m")) return;
    b.addEventListener("click", function () { var id = b.getAttribute("data-m"); if (openId === id) closeMenu(); else openMenu(id); });
    b.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); openMenu(b.getAttribute("data-m"), true); }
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
    if (e.key === "ArrowUp") { e.preventDefault(); focusItem(i - 1); }
    if (e.key === "Escape") { e.preventDefault(); closeMenu(true); }
  });
  hd.addEventListener("mouseleave", function () { clearTimeout(tOpen); tClose = setTimeout(function () { closeMenu(); }, 160); });
  hd.addEventListener("mouseenter", function () { clearTimeout(tClose); });
  ul.addEventListener("mouseleave", function () { if (!openId) homeInd(); });
  hd.addEventListener("focusout", function (e) { if (!hd.contains(e.relatedTarget)) closeMenu(); });
  scrim.addEventListener("click", function () { closeMenu(); });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && openId) closeMenu(true); });

  bar.addEventListener("pointermove", function (e) { var r = bar.getBoundingClientRect(); bar.style.setProperty("--mx", (e.clientX - r.left) + "px"); bar.style.setProperty("--my", (e.clientY - r.top) + "px"); });
  var demoBtn = hd.querySelector(".lx-demo-d"); demoBtn.setAttribute("data-magnetic", ".22");
  if (window.LX && LX.magnetic) LX.magnetic(demoBtn, .22);
  /* header scroll state (P8) */
  var lastY = scrollY, ticking = false;
  function onScroll() {
    var y = scrollY;
    hd.classList.toggle("is-scrolled", y > 8);
    var down = y > lastY + 4, up = y < lastY - 4;
    if (down && y > 400 && !openId && !hd.contains(doc.activeElement)) hd.classList.add("is-hidden");
    if (up || y < 400) hd.classList.remove("is-hidden");
    if (Math.abs(y - lastY) > 4) lastY = y;
    ticking = false;
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  hd.addEventListener("focusin", function () { hd.classList.remove("is-hidden"); });
  onScroll();
  addEventListener("resize", homeInd, { passive: true });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(homeInd); else setTimeout(homeInd, 300);
  setTimeout(homeInd, 60);

  /* mobile sheet: focus trap, Esc, back */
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
  sh.addEventListener("click", function (e) { if (e.target.closest("a[href]")) setSheet(false, true); });
  matchMedia("(min-width:1041px)").addEventListener("change", function (q) { if (q.matches && sh.classList.contains("is-on")) setSheet(false); });

  /* reduced-motion toggle */
  var rm = ft.querySelector(".lx-rm");
  function syncRm() { rm.setAttribute("aria-pressed", String(window.LX && LX.reduced ? LX.reduced() : false)); }
  rm.addEventListener("click", function () { if (window.LX && LX.setReduced) { LX.setReduced(!doc.documentElement.classList.contains("lx-reduce")); syncRm(); } });
  doc.addEventListener("lx:motion", syncRm); setTimeout(syncRm, 0);

  window.LX = window.LX || {};
  window.LX.chrome = { base: BASE, root: ROOT, menus: MENUS, statusLabels: STL, viz: VIZ };
})();
