#!/usr/bin/env python3
"""LignoX v2 static build helper (no dependencies).

Usage:  python3 _tools/build.py            # build all pages from _src/pages + patch legacy pages
        python3 _tools/build.py --pages    # only build _src pages
        python3 _tools/build.py --pages consulting resources/do-i-need-erp   # only the named routes
META "v3": true → LignoX 3.0 template (assets/v3/lx3.css + motion.js + chrome.js; "page", "hero", "js", "css").
Folders starting with "_" are ignored by GitHub Pages/Jekyll, so _src/_tools/_docs-dev/_tests are not published.

* _src/pages/<route>.html : first line is  <!--META {json} -->  then the inner HTML of <main>.
  route "aeis" -> /aeis/index.html ; "resources/erp-need" -> /resources/erp-need/index.html
* Legacy pages (the 26 original pages) keep their own inline CSS/JS; only the <header>, the footer
  "pages" nav and two asset links are swapped so every page shares the same navigation.
"""
import json, os, re, sys, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://lignox.ir"
CHEV = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>'
ARROW = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
BURGER = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h16M4 15h16"/></svg>'

NAV = f'''<nav class="main-nav v2nav" id="mainNav" aria-label="ناوبری اصلی">
<div class="nv-item"><button type="button" class="nv-trigger" aria-expanded="false" aria-controls="nv-platform">پلتفرم {CHEV}</button>
<div class="nv-panel" id="nv-platform"><div class="nv-cols">
<div><p class="nv-h mono">LIGNOX CORE</p>
<a href="/production-control/"><span class="mono">FLOW</span>اجرا و کنترل تولید<small>جریان کار در ایستگاه‌ها و سالن</small></a>
<a href="/production-planning/"><span class="mono">PLAN</span>برنامه‌ریزی ظرفیت<small>تاریخ تحویل از ظرفیت واقعی</small></a>
<a href="/manufacturing-dashboard/"><span class="mono">VISION</span>داشبورد مدیریتی<small>تحلیل داده و دید مدیریتی</small></a>
<a href="/ai/"><span class="mono">AI</span>LignoX AI<small>دستیار هوشمند با تأیید انسانی</small></a>
</div>
<div><p class="nv-h mono">TECHNOLOGY · VISION</p>
<a href="/aeis/">چشم‌انداز AEIS<small>هوشمندی سازمانی مبتنی بر ایجنت</small></a>
<a href="/design-engine/">موتور طراحی و مهندسی محصول<span class="nv-tag">در حال توسعه</span></a>
<a href="/design-engine/#drawing">موتور نقشه‌ساز خودکار<span class="nv-tag">در حال توسعه</span></a>
<a href="/features/">همه قابلیت‌ها</a>
<a href="/docs/">مستندات</a>
</div></div></div></div>
<div class="nv-item"><button type="button" class="nv-trigger" aria-expanded="false" aria-controls="nv-solutions">راهکارها {CHEV}</button>
<div class="nv-panel" id="nv-solutions"><div class="nv-cols">
<div>
<a href="/production-control/">مدیریت تولید</a>
<a href="/production-planning/">برنامه‌ریزی و کنترل تولید</a>
<a href="/sales/">مدیریت فروش</a>
<a href="/warehouse/">مدیریت انبار</a>
<a href="/material-planning/">مدیریت خرید و تأمین</a>
</div><div>
<a href="/product-engineering/">مهندسی محصول</a>
<a href="/manufacturing-dashboard/">مدیریت داده و گزارش‌گیری</a>
<a href="/ai/">هوش مصنوعی سازمانی</a>
<a href="/consulting/#digital">تحول دیجیتال</a>
</div></div></div></div>
<a href="/agents/">ایجنت‌های هوشمند</a>
<a href="/360/">LignoX 360</a>
<a href="/consulting/">مشاوره</a>
<a href="/resources/">منابع</a>
<a href="/about/">درباره ما</a>
<a class="nav-demo" href="/contact/">درخواست دمو</a>
</nav>'''

HEADER = f'''<header class="site-header">
<div class="header-inner">
<a class="brand" href="/" aria-label="LignoX — صفحه اصلی"><img class="logo" src="/assets/p7/logo-white.webp" width="259" height="88" alt="LignoX" /></a>
{NAV}
<div class="header-cta">
<a class="btn btn-primary btn-sm" href="/contact/">درخواست دمو</a>
<button type="button" class="menu-toggle" id="menuToggle" aria-expanded="false" aria-controls="mainNav" aria-label="باز کردن منو">{BURGER}</button>
</div>
</div>
</header>'''

FOOT_PAGES = ('<nav class="foot-caps" aria-label="صفحه‌ها"><a href="/features/">همه قابلیت‌ها</a><a href="/aeis/">چشم‌انداز AEIS</a>'
              '<a href="/agents/">ایجنت‌های هوشمند</a><a href="/design-engine/">موتور طراحی و نقشه‌ساز</a><a href="/360/">LignoX 360</a>'
              '<a href="/consulting/">خدمات مشاوره</a><a href="/resources/">منابع و دانشنامه</a><a href="/docs/">مستندات</a>'
              '<a href="/3d-ar/#try">نمایشگر سه‌بعدی</a><a href="/about/">درباره ما</a><a href="/contact/">تماس و درخواست دمو</a></nav>'
              '<nav class="foot-legal" aria-label="حقوقی"><a href="/privacy/">حریم خصوصی</a><a href="/privacy/#terms">شرایط استفاده</a></nav>')

FOOTER = f'''<footer class="site-footer dark">
<div class="foot">
<a class="brand" href="/" aria-label="LignoX — صفحه اصلی"><img class="logo" src="/assets/p7/logo-white.webp" width="259" height="88" alt="LignoX" loading="lazy" /></a>
<p>LignoX (لیگنوکس / لیگنواکس) — هوشمندی سازمانی، فراتر از ERP</p>
<nav class="foot-caps" aria-label="قابلیت‌ها"><a href="/manufacturing-dashboard/">داشبورد مدیریتی</a><a href="/sales/">پیش‌فاکتور، مشتری و لیست قیمت</a><a href="/order-management/">سفارش‌ها</a><a href="/product-engineering/">محصول، مسیر تولید و BOM</a><a href="/technical-documents/">مستندات فنی</a><a href="/3d-ar/">مدل سه‌بعدی و نمایش در محیط</a><a href="/production-planning/">برنامه‌ریزی ظرفیت (APS)</a><a href="/production-control/">مرکز تولید (MES)</a><a href="/shop-floor-display/">مانیتور سالن تولید</a><a href="/material-planning/">MRP، خرید و قیمت بازار</a><a href="/warehouse/">انبار</a><a href="/outsourcing/">برون‌سپاری</a><a href="/projects-time/">پروژه‌ها و ثبت زمان</a><a href="/communication/">ارتباطات</a><a href="/ai/">LignoX AI</a><a href="/hr/">منابع انسانی و بهره‌وری</a><a href="/workflow/">فرآیندها و فرم‌ها (BPMN)</a><a href="/print-templates/">قالب‌های چاپ و چیدمان منو</a><a href="/security/">دسترسی، استقرار و به‌روزرسانی</a></nav>
{FOOT_PAGES}
<nav aria-label="پیوندهای پایانی"><a href="tel:+989379196117">تماس</a><a href="https://www.linkedin.com/in/mjhasani12/" target="_blank" rel="noopener noreferrer">LinkedIn <span class="visually-hidden">(در پنجره جدید)</span></a><a href="https://instagram.com/mjhasani12" target="_blank" rel="noopener noreferrer">Instagram <span class="visually-hidden">(در پنجره جدید)</span></a></nav>
</div>
<p class="foot-note">© LignoX · تصاویر محصول از نسخه نمایشی LignoX با یک پایگاه داده کاملاً ساختگی گرفته شده‌اند. نمودارها و طرح‌های دارای برچسب «مفهومی» یا «نمایشی» تصویر واقعی نرم‌افزار نیستند.</p>
</footer>'''

MENU_JS = '''<script>(()=>{"use strict";document.documentElement.classList.add("js");const nav=document.getElementById("mainNav"),t=document.getElementById("menuToggle");const set=o=>{nav.classList.toggle("is-open",o);t.setAttribute("aria-expanded",String(o));t.setAttribute("aria-label",o?"بستن منو":"باز کردن منو");document.body.classList.toggle("menu-open",o)};t.addEventListener("click",()=>set(!nav.classList.contains("is-open")));nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>set(false)));document.addEventListener("keydown",e=>{if(e.key==="Escape"&&nav.classList.contains("is-open")){set(false);t.focus()}});addEventListener("scroll",()=>document.querySelector(".site-header").classList.toggle("scrolled",scrollY>10),{passive:true});const io="IntersectionObserver"in window,rv=[...document.querySelectorAll(".reveal")];if(!io)rv.forEach(e=>e.classList.add("in"));else{const o=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");o.unobserve(e.target)}}),{rootMargin:"0px 0px -6% 0px",threshold:.04});rv.forEach(e=>o.observe(e))}})();</script>'''


def head(meta, route):
    url = SITE + ("/" if route == "" else f"/{route}/")
    title = meta["title"]
    desc = meta["description"]
    robots = meta.get("robots", "index, follow, max-image-preview:large")
    img = meta.get("image", SITE + "/assets/og-image.jpg?v=2")
    extra_css = "".join(f'<link rel="stylesheet" href="{c}" />\n' for c in meta.get("css", []))
    crumbs = meta.get("crumbs")
    ld = [{"@type": "WebPage", "@id": url + "#webpage", "url": url, "name": title, "description": desc,
           "inLanguage": "fa-IR", "isPartOf": {"@id": SITE + "/#website"}, "publisher": {"@id": SITE + "/#organization"}}]
    if crumbs:
        items = [{"@type": "ListItem", "position": 1, "name": "LignoX", "item": SITE + "/"}]
        for i, (name, href) in enumerate(crumbs, start=2):
            items.append({"@type": "ListItem", "position": i, "name": name, "item": SITE + href})
        ld.append({"@type": "BreadcrumbList", "itemListElement": items})
    for extra in meta.get("ld", []):
        ld.append(extra)
    ldjson = json.dumps({"@context": "https://schema.org", "@graph": ld}, ensure_ascii=False, indent=1)
    return f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<script>if(location.protocol==="http:"&&location.hostname==="lignox.ir")location.replace("https://lignox.ir"+location.pathname+location.search+location.hash);</script>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}" />
<meta name="robots" content="{robots}" />
<link rel="canonical" href="{url}" />
<meta name="theme-color" content="#070b14" />
<meta property="og:type" content="{meta.get('og_type','website')}" />
<meta property="og:site_name" content="LignoX" />
<meta property="og:locale" content="fa_IR" />
<meta property="og:url" content="{url}" />
<meta property="og:title" content="{html.escape(title)}" />
<meta property="og:description" content="{html.escape(desc)}" />
<meta property="og:image" content="{img}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{html.escape(title)}" />
<meta name="twitter:description" content="{html.escape(desc)}" />
<meta name="twitter:image" content="{img}" />
<link rel="icon" href="/favicon.ico?v=3" sizes="16x16 32x32 48x48" />
<link rel="icon" href="/assets/img/favicon-32.png?v=3" type="image/png" sizes="32x32" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
<link rel="manifest" href="/site.webmanifest" />
<link rel="preload" href="/assets/fonts/Vazirmatn-Variable.woff2" as="font" type="font/woff2" crossorigin />
<script>document.documentElement.classList.add("js");</script>
<script type="application/ld+json">
{ldjson}
</script>
<link rel="stylesheet" href="/assets/v2/v2.css?v=1" />
<link rel="stylesheet" href="/assets/v2/nav.css?v=1" />
{extra_css}</head>'''


V3_SCRIPTS = '<script src="/assets/v3/motion.js" defer></script>\n<script src="/assets/v3/chrome.js" defer></script>\n'


def v3_page(meta, route, body):
    """LignoX 3.0 template (META "v3": true): v3 design system + shared chrome.js (header/footer are
    injected by /assets/v3/chrome.js). Same SEO head as v2; no inline handlers in the body."""
    h = head(meta, route)
    h = h.replace('<link rel="stylesheet" href="/assets/v2/v2.css?v=1" />\n<link rel="stylesheet" href="/assets/v2/nav.css?v=1" />\n',
                  '<link rel="stylesheet" href="/assets/v3/lx3.css" />\n')
    h = h.replace('<meta name="theme-color" content="#070b14" />', '<meta name="theme-color" content="#0D1316" />')
    attrs = f' data-page="{meta.get("page", "")}"'
    if meta.get("hero"):
        attrs += f' data-hero="{meta["hero"]}"'
    if meta.get("body_class"):
        attrs += f' class="{meta["body_class"]}"'
    scripts = "".join(f'<script src="{s}" defer></script>\n' for s in meta.get("js", []))
    return (h + "\n<body" + attrs + ">\n<!--v3-generated-->\n" + '<main id="main" tabindex="-1">\n' + body.strip()
            + "\n</main>\n" + V3_SCRIPTS + scripts + "</body>\n</html>\n")


def build_pages(only=None):
    src = os.path.join(ROOT, "_src", "pages")
    built = []
    for dirpath, _, files in os.walk(src):
        for fn in sorted(files):
            if not fn.endswith(".html"):
                continue
            p = os.path.join(dirpath, fn)
            route = os.path.relpath(p, src)[:-5].replace(os.sep, "/")
            if route.endswith("/index"):
                route = route[:-6]
            raw = open(p, encoding="utf-8").read()
            m = re.match(r"<!--META (.*?) -->\n", raw, re.S)
            meta = json.loads(m.group(1))
            body = raw[m.end():]
            if only and (route or "/") not in only:
                continue
            if meta.get("v3"):
                out = os.path.join(ROOT, route, "index.html") if route else os.path.join(ROOT, "index.html")
                os.makedirs(os.path.dirname(out), exist_ok=True)
                open(out, "w", encoding="utf-8").write(v3_page(meta, route, body))
                built.append(route or "/")
                continue
            scripts = "".join(f'<script src="{s}"></script>\n' for s in meta.get("js", []))
            page = (head(meta, route) + '\n<body' + (f' class="{meta["body_class"]}"' if meta.get("body_class") else '') + '>\n<a class="skip-link" href="#main">رفتن به محتوای اصلی</a>\n'
                    + ("" if meta.get("no_chrome") else HEADER + "\n") + '<main id="main" tabindex="-1">\n' + body.strip() + '\n</main>\n'
                    + ("" if meta.get("no_chrome") else FOOTER + "\n") + MENU_JS.replace('const nav=', 'const nav=') + "\n"
                    + '<script src="/assets/v2/nav.js?v=1" defer></script>\n' + scripts + '</body>\n</html>\n')
            if meta.get("no_chrome"):
                page = page.replace(MENU_JS, "")
            out = os.path.join(ROOT, route, "index.html") if route else os.path.join(ROOT, "index.html")
            os.makedirs(os.path.dirname(out), exist_ok=True)
            open(out, "w", encoding="utf-8").write(page)
            built.append(route or "/")
    return built


LEGACY_SKIP = {"index.html", "docs/demo/index.html"}


def patch_legacy():
    """Swap header + footer page-nav on the original pages; idempotent."""
    patched = []
    for dirpath, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not d.startswith((".", "_")) and d != "assets"]
        for fn in files:
            if fn != "index.html" and fn != "404.html":
                continue
            p = os.path.join(dirpath, fn)
            rel = os.path.relpath(p, ROOT)
            s = open(p, encoding="utf-8").read()
            if 'class="main-nav"' not in s and "v2nav" not in s:
                continue  # not a legacy chrome page (redirect stub etc.)
            if "<!--v2-generated-->" in s or "<!--v3-generated-->" in s:
                continue
            s2 = re.sub(r'<header class="site-header">.*?</header>', HEADER, s, count=1, flags=re.S)
            s2 = re.sub(r'<nav class="foot-caps" aria-label="صفحه‌ها">.*?</nav>(<nav class="foot-legal".*?</nav>)?', FOOT_PAGES, s2, count=1, flags=re.S)
            if "/assets/v2/nav.css" not in s2:
                s2 = s2.replace("</head>", '<link rel="stylesheet" href="/assets/v2/nav.css?v=1" />\n</head>', 1)
            if "/assets/v2/nav.js" not in s2:
                s2 = s2.replace("</body>", '<script src="/assets/v2/nav.js?v=1" defer></script>\n</body>', 1)
            if s2 != s:
                open(p, "w", encoding="utf-8").write(s2)
                patched.append(rel)
    return patched


if __name__ == "__main__":
    only = [a.strip("/") or "/" for a in sys.argv[1:] if not a.startswith("--")]
    b = build_pages(set(only) if only else None)
    print("built:", ", ".join(b))
    if "--pages" not in sys.argv:
        print("patched legacy:", ", ".join(sorted(patch_legacy())))
