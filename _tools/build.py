#!/usr/bin/env python3
"""LignoX v3 static build (no dependencies).

  python3 _tools/build.py          # build _src/v3 pages + move legacy module pages onto the v3 chrome

* _src/v3/<route>.html : first line  <!--META {json} -->  then the inner HTML of <main>.
  "index" -> /index.html, "aeis" -> /aeis/index.html, "360/report" -> /360/report/index.html
  Placeholders: {{i:name}} inline SVG icon, {{arrow}} arrow icon.
* Legacy pages (original module pages) keep their own inline CSS; their header/footer are swapped for the
  v3 chrome (lx-chrome.css, classes lx-*), plus /assets/v3/css/lx-compat.css. AR wording is removed.
Folders starting with "_" are not published by GitHub Pages.
"""
import json, os, re, sys, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://lignox.ir"
V = "3"  # asset cache-buster

def svg(d, sw="1.8", vb="0 0 24 24"):
    return f'<svg aria-hidden="true" viewBox="{vb}" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{d}</svg>'

ICONS = {
    "chev": svg('<path d="M6 9l6 6 6-6"/>', "2.2"),
    "arrow": svg('<path d="M19 12H5M11 6l-6 6 6 6"/>', "2"),
    "menu": svg('<path d="M4 8h16M4 16h16"/>'),
    "x": svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    "sun": svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    "moon": svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
    "flow": svg('<path d="M3 7h6l3 5 3-5h6M3 17h6l3-5"/><circle cx="20" cy="17" r="1.5"/>'),
    "plan": svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7 13h5M7 17h9"/>'),
    "vision": svg('<path d="M3 20V10M9 20V4M15 20v-7M21 20v-11"/>'),
    "ai": svg('<path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
    "agent": svg('<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6"/>'),
    "cube": svg('<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/>'),
    "drawing": svg('<path d="M3 21h18M5 17l9.5-9.5 3 3L8 20H5z"/><path d="M13 6l3-3 3 3-3 3"/>'),
    "scan": svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="2.5"/>'),
    "consult": svg('<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'),
    "book": svg('<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>'),
    "factory": svg('<path d="M3 21V10l6 4V10l6 4V6l6 3v12z"/><path d="M7 17h2M12 17h2M17 17h2"/>'),
    "sales": svg('<path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 7H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>'),
    "box": svg('<path d="M21 8l-9-5-9 5 9 5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>'),
    "truck": svg('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>'),
    "layers": svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
    "chart": svg('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/>'),
    "shield": svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    "target": svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    "org": svg('<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>'),
    "process": svg('<circle cx="5" cy="12" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 12h5l5-6M12 12l5 6"/>'),
    "speed": svg('<path d="M12 14l4-4"/><path d="M3.3 17a9 9 0 1 1 17.4 0"/>'),
    "kpi": svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 18h7M17.5 14.5v7"/>'),
    "digital": svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 10l2 2 4-4"/>'),
    "erp": svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'),
    "check": svg('<path d="M5 12l5 5L20 7"/>', "2.4"),
    "lock": svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    "clock": svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    "doc": svg('<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>'),
    "mail": svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
    "phone": svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
    "download": svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
    "info": svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'),
    "users": svg('<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.5 4 2.8 4 6"/>'),
    "play": svg('<path d="M7 4l13 8-13 8z"/>'),
    "grid": svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    "spark": svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
    "eye": svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
}

def I(name):
    return ICONS[name]

def mlink(href, title, desc="", mi="", tag=""):
    t = f' <span class="lx-tag{" " + tag[1] if tag and len(tag) > 1 else ""}">{tag[0]}</span>' if tag else ""
    return f'<a href="{href}"><span class="lx-mi">{mi}</span><b>{title}{t}</b><small>{desc}</small></a>'

DEV = ("در حال توسعه",)
MEGA_PLATFORM = (
    '<div class="lx-mcol"><p class="lx-mh">LIGNOX CORE</p>'
    + mlink("/production-control/", "FLOW · اجرا و کنترل تولید", "جریان کار در ایستگاه‌ها و سالن", I("flow"))
    + mlink("/production-planning/", "PLAN · برنامه‌ریزی ظرفیت", "تاریخ تحویل از ظرفیت واقعی", I("plan"))
    + mlink("/manufacturing-dashboard/", "VISION · داشبورد مدیریتی", "تحلیل داده و دید مدیریتی", I("vision"))
    + mlink("/ai/", "AI · LignoX AI", "دستیار هوشمند با تأیید انسانی", I("ai"))
    + '</div><div class="lx-mcol"><p class="lx-mh">TECHNOLOGY</p>'
    + mlink("/aeis/", "چشم‌انداز AEIS", "Agentic Enterprise Intelligence System", I("layers"), ("چشم‌انداز", "v"))
    + mlink("/agents/", "ایجنت‌های هوشمند", "فروش، تولید، انبار و تأمین", I("agent"))
    + mlink("/design-engine/", "موتور طراحی سه‌بعدی", "از ابعاد تا قطعه و BOM", I("cube"), DEV)
    + mlink("/design-engine/#drawing", "موتور نقشه‌سازی خودکار", "نقشه ساخت از مدل محصول", I("drawing"), DEV)
    + mlink("/3d-ar/", "نمایشگر سه‌بعدی", "مشاهده مدل محصول در مرورگر", I("eye"))
    + '</div><div class="lx-mfoot"><span>همه قابلیت‌های نسخه فعلی را یکجا ببینید.</span><a href="/features/">همه قابلیت‌ها ←</a></div>'
)
MEGA_SOLUTIONS = (
    '<div class="lx-mcol"><p class="lx-mh">BY FUNCTION</p>'
    + mlink("/production-control/", "مدیریت تولید", "MES و کنترل اجرای سفارش‌ها", I("factory"))
    + mlink("/production-planning/", "برنامه‌ریزی و کنترل تولید", "APS، ظرفیت و گانت", I("plan"))
    + mlink("/sales/", "فروش و سفارش", "پیش‌فاکتور، مشتری، لیست قیمت", I("sales"))
    + '</div><div class="lx-mcol"><p class="lx-mh">&nbsp;</p>'
    + mlink("/warehouse/", "مدیریت انبار", "موجودی، ورود و خروج", I("box"))
    + mlink("/material-planning/", "خرید و تأمین", "MRP و قیمت بازار", I("truck"))
    + mlink("/product-engineering/", "مهندسی محصول", "محصول، مسیر تولید و BOM", I("layers"))
    + '</div><div class="lx-mfoot"><span>نمی‌دانید از کجا شروع کنید؟</span><a href="/360/">عارضه‌یابی رایگان LignoX 360 ←</a></div>'
)

HEADER = f'''<header class="lx-header lx-chrome" id="lx-top">
<div class="lx-wrap lx-hdr">
<a class="lx-brand" href="/" aria-label="LignoX — صفحه اصلی"><img class="lx-logo-d" src="/assets/v3/img/logo-dark.webp" width="200" height="60" alt="LignoX" /><img class="lx-logo-l" src="/assets/v3/img/logo-light.webp" width="200" height="60" alt="LignoX" /></a>
<nav class="lx-nav" aria-label="ناوبری اصلی">
<div class="lx-item"><button type="button" class="lx-trigger" aria-expanded="false" aria-controls="mm-platform">پلتفرم {I("chev")}</button><div class="lx-mega" id="mm-platform">{MEGA_PLATFORM}</div></div>
<div class="lx-item"><button type="button" class="lx-trigger" aria-expanded="false" aria-controls="mm-sol">راهکارها {I("chev")}</button><div class="lx-mega" id="mm-sol">{MEGA_SOLUTIONS}</div></div>
<a href="/agents/">ایجنت‌ها</a>
<a href="/360/">LignoX 360</a>
<a href="/consulting/">مشاوره</a>
<a href="/resources/">منابع</a>
<a href="/about/">درباره ما</a>
</nav>
<div class="lx-actions">
<button type="button" class="lx-ibtn lx-theme" aria-label="حالت تیره"><span class="i-moon">{I("moon")}</span><span class="i-sun">{I("sun")}</span></button>
<a class="lx-cta ghost" href="/360/">عارضه‌یابی رایگان</a>
<a class="lx-cta" href="/contact/">درخواست دمو</a>
<button type="button" class="lx-ibtn lx-burger" aria-expanded="false" aria-controls="lx-drawer" aria-label="باز کردن منو"><span class="i-m">{I("menu")}</span><span class="i-x" style="display:none">{I("x")}</span></button>
</div>
</div>
</header>
<div class="lx-drawer lx-chrome" id="lx-drawer">
<details><summary>پلتفرم {I("chev")}</summary><div><a href="/production-control/">FLOW · اجرا و کنترل تولید</a><a href="/production-planning/">PLAN · برنامه‌ریزی ظرفیت</a><a href="/manufacturing-dashboard/">VISION · داشبورد مدیریتی</a><a href="/ai/">AI · LignoX AI</a><a href="/aeis/">چشم‌انداز AEIS <span class="lx-tag v">چشم‌انداز</span></a><a href="/design-engine/">موتور طراحی سه‌بعدی <span class="lx-tag">در حال توسعه</span></a><a href="/design-engine/#drawing">موتور نقشه‌سازی <span class="lx-tag">در حال توسعه</span></a><a href="/3d-ar/">نمایشگر سه‌بعدی</a><a href="/features/">همه قابلیت‌ها</a></div></details>
<details><summary>راهکارها {I("chev")}</summary><div><a href="/production-control/">مدیریت تولید</a><a href="/production-planning/">برنامه‌ریزی و کنترل تولید</a><a href="/sales/">فروش و سفارش</a><a href="/warehouse/">مدیریت انبار</a><a href="/material-planning/">خرید و تأمین</a><a href="/product-engineering/">مهندسی محصول</a></div></details>
<a href="/agents/">ایجنت‌های هوشمند</a>
<a href="/360/">LignoX 360 · عارضه‌یابی</a>
<a href="/consulting/">خدمات مشاوره</a>
<a href="/resources/">منابع و دانشنامه</a>
<a href="/about/">درباره ما</a>
<div class="lx-drow"><a class="lx-cta" href="/contact/">درخواست دمو</a><a class="lx-cta ghost" href="/360/">شروع عارضه‌یابی</a></div>
</div>'''

FOOTER = f'''<footer class="lx-footer lx-chrome">
<div class="lx-wrap">
<div class="lx-ft-top">
<div class="lx-ft-brand"><a href="/" aria-label="LignoX"><img src="/assets/v3/img/logo-light.webp" width="200" height="60" alt="LignoX" loading="lazy" /></a>
<p>هوشمندی سازمانی، فراتر از ERP — پلتفرم مدیریت تولید و عملیات با چشم‌انداز AEIS.</p><p class="lx-en">LignoX — Intelligence Beyond ERP</p>
<div class="lx-ft-contact"><a href="tel:+989379196117" dir="ltr">+98 937 919 6117</a><a href="mailto:mjhasani12@gmail.com">mjhasani12@gmail.com</a></div></div>
<div class="lx-ft-col"><h4>PLATFORM</h4><ul><li><a href="/production-control/">FLOW · کنترل تولید</a></li><li><a href="/production-planning/">PLAN · برنامه‌ریزی</a></li><li><a href="/manufacturing-dashboard/">VISION · داشبورد</a></li><li><a href="/ai/">LignoX AI</a></li><li><a href="/features/">همه قابلیت‌ها</a></li><li><a href="/3d-ar/">نمایشگر سه‌بعدی</a></li></ul></div>
<div class="lx-ft-col"><h4>INTELLIGENCE</h4><ul><li><a href="/aeis/">چشم‌انداز AEIS</a></li><li><a href="/agents/">ایجنت‌های هوشمند</a></li><li><a href="/design-engine/">موتور طراحی</a></li><li><a href="/design-engine/#drawing">موتور نقشه‌سازی</a></li></ul></div>
<div class="lx-ft-col"><h4>SERVICES</h4><ul><li><a href="/360/">LignoX 360</a></li><li><a href="/consulting/">خدمات مشاوره</a></li><li><a href="/resources/">منابع و دانشنامه</a></li><li><a href="/docs/">مستندات</a></li></ul></div>
<div class="lx-ft-col"><h4>COMPANY</h4><ul><li><a href="/about/">درباره ما</a></li><li><a href="/contact/">تماس و درخواست دمو</a></li><li><a href="https://www.linkedin.com/in/mjhasani12/" target="_blank" rel="noopener noreferrer">LinkedIn</a></li><li><a href="https://instagram.com/mjhasani12" target="_blank" rel="noopener noreferrer">Instagram</a></li></ul></div>
</div>
<div class="lx-ft-bottom"><span>© LignoX · تصاویر محصول از نسخه نمایشی LignoX با داده ساختگی است؛ تصاویر دارای برچسب «مفهومی» یا «نمایشی» تصویر واقعی نرم‌افزار نیستند.</span><nav><a href="/privacy/">حریم خصوصی</a><a href="/privacy/#terms">شرایط استفاده</a></nav></div>
</div>
</footer>'''

THEME_INIT = '<script>(function(){try{var t=localStorage.getItem("lx-theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}document.documentElement.classList.add("js")})();</script>'


def head(meta, route):
    url = SITE + ("/" if route in ("", "index") else f"/{route}/")
    title, desc = meta["title"], meta["description"]
    robots = meta.get("robots", "index, follow, max-image-preview:large")
    img = meta.get("image", SITE + "/assets/og-image.jpg?v=2")
    extra_css = "".join(f'<link rel="stylesheet" href="{c}" />\n' for c in meta.get("css", []))
    ld = [{"@type": "WebPage", "@id": url + "#webpage", "url": url, "name": title, "description": desc, "inLanguage": "fa-IR",
           "isPartOf": {"@id": SITE + "/#website"}, "publisher": {"@id": SITE + "/#organization"}}]
    if meta.get("crumbs"):
        items = [{"@type": "ListItem", "position": 1, "name": "LignoX", "item": SITE + "/"}]
        for i, (n, h) in enumerate(meta["crumbs"], start=2):
            items.append({"@type": "ListItem", "position": i, "name": n, "item": SITE + h})
        ld.append({"@type": "BreadcrumbList", "itemListElement": items})
    ld += meta.get("ld", [])
    ldjson = json.dumps({"@context": "https://schema.org", "@graph": ld}, ensure_ascii=False)
    preload = "".join(f'<link rel="preload" href="{p}" as="image" />\n' for p in meta.get("preload", []))
    return f'''<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="{meta.get('theme','light')}">
<head>
<meta charset="UTF-8" />
<!--lx3-->
<script>if(location.protocol==="http:"&&location.hostname==="lignox.ir")location.replace("https://lignox.ir"+location.pathname+location.search+location.hash);</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}" />
<meta name="robots" content="{robots}" />
<link rel="canonical" href="{url}" />
<meta name="theme-color" content="#F6F5F1" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0D1316" media="(prefers-color-scheme: dark)" />
<meta property="og:type" content="{meta.get('og_type','website')}" />
<meta property="og:site_name" content="LignoX" />
<meta property="og:locale" content="fa_IR" />
<meta property="og:url" content="{url}" />
<meta property="og:title" content="{html.escape(title)}" />
<meta property="og:description" content="{html.escape(desc)}" />
<meta property="og:image" content="{img}" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.ico?v=3" sizes="16x16 32x32 48x48" />
<link rel="icon" href="/assets/img/favicon-32.png?v=3" type="image/png" sizes="32x32" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
<link rel="manifest" href="/site.webmanifest" />
<link rel="preload" href="/assets/fonts/Vazirmatn-Variable.woff2" as="font" type="font/woff2" crossorigin />
{preload}{THEME_INIT}
<script type="application/ld+json">{ldjson}</script>
<link rel="stylesheet" href="/assets/v3/css/lx.css?v={V}" />
<link rel="stylesheet" href="/assets/v3/css/lx-chrome.css?v={V}" />
{extra_css}</head>'''


MEDIA = os.path.join(ROOT, "assets", "v3", "media")
_dims = {}


def dims(path):
    if path not in _dims:
        try:
            from PIL import Image
            _dims[path] = Image.open(path).size
        except Exception:
            _dims[path] = (1600, 909)
    return _dims[path]


def pic(m):
    name, alt, *rest = m.group(1).split("|")
    eager = rest and "eager" in rest[0]
    w, h = dims(os.path.join(MEDIA, f"{name}-1600.webp"))
    srcset = ", ".join(f"/assets/v3/media/{name}-{x}.webp {x}w" for x in (800, 1600, 2400) if os.path.exists(os.path.join(MEDIA, f"{name}-{x}.webp")))
    sizes = "(max-width: 760px) 100vw, (max-width: 1400px) 70vw, 1200px"
    avif = f'<source type="image/avif" srcset="/assets/v3/media/{name}-1600.avif 1600w" sizes="{sizes}" />' if os.path.exists(os.path.join(MEDIA, f"{name}-1600.avif")) else ""
    load = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'
    return f'<picture>{avif}<source type="image/webp" srcset="{srcset}" sizes="{sizes}" /><img src="/assets/v3/media/{name}-1600.webp" width="{w}" height="{h}" alt="{alt}" {load} /></picture>'


def cpic(m):
    name, alt = m.group(1).split("|")[:2]
    return (f'<img src="/assets/v3/img/c-{name}-1400.webp" srcset="/assets/v3/img/c-{name}-800.webp 800w, /assets/v3/img/c-{name}-1400.webp 1400w" '
            f'sizes="(max-width: 760px) 100vw, 50vw" width="1400" height="{dims(os.path.join(ROOT, "assets/v3/img", f"c-{name}-1400.webp"))[1]}" alt="{alt}" loading="lazy" decoding="async" /><span class="label-concept">تصویر مفهومی</span>')


def clip(m):
    name, alt = m.group(1).split("|")[:2]
    w, h = dims(os.path.join(MEDIA, f"clip-{name}-poster.webp"))
    return (f'<video data-lazy muted loop playsinline preload="none" width="{w}" height="{h}" poster="/assets/v3/media/clip-{name}-poster.webp" aria-label="{alt}">'
            f'<source data-src="/assets/v3/media/clip-{name}.webm" type="video/webm" /><source data-src="/assets/v3/media/clip-{name}.mp4" type="video/mp4" /></video>')


def expand(body):
    body = re.sub(r"\{\{pic:([^}]+)\}\}", pic, body)
    body = re.sub(r"\{\{cpic:([^}]+)\}\}", cpic, body)
    body = re.sub(r"\{\{clip:([^}]+)\}\}", clip, body)
    body = re.sub(r"\{\{i:([a-z]+)\}\}", lambda m: I(m.group(1)), body)
    return body.replace("{{arrow}}", ICONS["arrow"].replace("<svg ", '<svg class="arr" '))


def build_pages():
    src = os.path.join(ROOT, "_src", "v3")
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
            body = expand(raw[m.end():])
            scripts = "".join(f'<script src="{s}"></script>\n' for s in meta.get("js", []))
            chrome = not meta.get("no_chrome")
            page = (head(meta, route) + f'\n<body class="{meta.get("body_class","")}">\n<a class="skip-link" href="#main">رفتن به محتوای اصلی</a>\n'
                    + (HEADER + "\n" if chrome else "") + '<main id="main" tabindex="-1">\n' + body.strip() + '\n</main>\n'
                    + (FOOTER + "\n" if chrome else "") + f'<script src="/assets/v3/js/site.js?v={V}" defer></script>\n' + scripts + '</body>\n</html>\n')
            out = os.path.join(ROOT, "index.html") if route == "index" else os.path.join(ROOT, route, "index.html")
            if route == "404":
                out = os.path.join(ROOT, "404.html")
            os.makedirs(os.path.dirname(out), exist_ok=True)
            open(out, "w", encoding="utf-8").write(page)
            built.append(route)
    return built


# AR removal on legacy pages (AR is no longer offered on the website)
AR_SUBS = [
    (r"مدل سه‌بعدی و نمایش در محیط", "مدل و نمایشگر سه‌بعدی"),
    (r"3D · AR", "3D"),
    (r"مدل سه‌بعدی و AR", "مدل سه‌بعدی"),
    (r"، دانلود و AR", " و دانلود"),
    (r" و AR\b", ""),
    (r"\bAR\b ?", ""),
    (r"برای وب و واقعیت افزوده", "برای وب"),
    (r"واقعیت افزوده", "نمایش سه‌بعدی"),
]


def strip_ar(s):
    # remove whole AR blocks marked in legacy markup
    s = re.sub(r'<section[^>]*id="(?:ar|ar-view|arx)"[^>]*>.*?</section>', "", s, flags=re.S)
    s = re.sub(r'<div class="arx-fig">.*?</div>\s*</div>', "", s, flags=re.S)
    s = re.sub(r'<img[^>]*m-ar\.webp[^>]*>', "", s)
    text_parts = re.split(r"(<[^>]+>)", s)
    in_skip = False
    for i, part in enumerate(text_parts):
        if part.startswith("<"):
            low = part.lower()
            if low.startswith("<script") or low.startswith("<style"):
                in_skip = True
            elif low.startswith("</script") or low.startswith("</style"):
                in_skip = False
            continue
        if in_skip:
            continue
        for a, b in AR_SUBS:
            part = re.sub(a, b, part)
        text_parts[i] = part
    return "".join(text_parts)


def patch_legacy():
    patched = []
    for dirpath, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not d.startswith((".", "_")) and d not in ("assets", "node_modules")]
        for fn in files:
            if fn not in ("index.html", "404.html"):
                continue
            p = os.path.join(dirpath, fn)
            s = open(p, encoding="utf-8").read()
            if "<!--lx3-->" in s:
                continue
            if '<header class="site-header"' not in s and "lx-header" not in s:
                continue
            s2 = re.sub(r'<header class="(?:site-header|lx-header lx-chrome)".*?</header>(\s*<div class="lx-drawer lx-chrome".*?</div>\s*(?=<))?', lambda m: HEADER, s, count=1, flags=re.S)
            s2 = re.sub(r'<footer class="(?:site-footer[^"]*|lx-footer lx-chrome)">.*?</footer>', lambda m: FOOTER, s2, count=1, flags=re.S)
            s2 = re.sub(r'<script>\(\(\)=>\{"use strict";document\.documentElement\.classList\.add\("js"\);const nav=document\.getElementById\("mainNav"\).*?</script>\n?', "", s2, flags=re.S)
            s2 = re.sub(r'<link rel="stylesheet" href="/assets/v2/nav\.css[^"]*" />\n?', "", s2)
            s2 = re.sub(r'<script src="/assets/v2/nav\.js[^"]*" defer></script>\n?', "", s2)
            if "lx-chrome.css" not in s2:
                s2 = s2.replace("</head>", f'<link rel="stylesheet" href="/assets/v3/css/lx-chrome.css?v={V}" />\n<link rel="stylesheet" href="/assets/v3/css/lx-compat.css?v={V}" />\n</head>', 1)
            if "/assets/v3/js/site.js" not in s2:
                s2 = s2.replace("</body>", f'<script src="/assets/v3/js/site.js?v={V}" defer></script>\n</body>', 1)
            s2 = re.sub(r"<html([^>]*)>", lambda m: m.group(0) if "lx-legacy" in m.group(0) else f'<html{m.group(1)} class="lx-legacy">', s2, count=1)
            s2 = strip_ar(s2)
            if s2 != s:
                open(p, "w", encoding="utf-8").write(s2)
                patched.append(os.path.relpath(p, ROOT))
    return patched


if __name__ == "__main__":
    print("built:", ", ".join(build_pages()))
    if "--pages" not in sys.argv:
        print("legacy:", ", ".join(sorted(patch_legacy())))
