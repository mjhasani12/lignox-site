"""Install the final site presentation into tracked static pages without rebuilding product content."""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHANNEL = "https://www.youtube.com/@LignoXOfficial"
YOUTUBE = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M21.58 7.19a2.76 2.76 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.76 2.76 0 0 0-1.94 1.95A28.8 28.8 0 0 0 2 12a28.8 28.8 0 0 0 .42 4.81 2.76 2.76 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.76 2.76 0 0 0 1.94-1.95A28.8 28.8 0 0 0 22 12a28.8 28.8 0 0 0-.42-4.81ZM10 15.18V8.82L15.5 12 10 15.18Z"/></svg>'
SOCIAL = f'<a class="lx-social" href="{CHANNEL}" target="_blank" rel="noopener noreferrer" aria-label="کانال رسمی یوتیوب لیگنوکس (تب جدید)">{YOUTUBE}<span>یوتیوب</span></a>'
NEW_HEAD = '<link rel="stylesheet" href="/assets/design-v3/final.css?v=1">\n<script src="/assets/design-v3/experience.js?v=1" defer></script>\n'
HEADER = """<header class="lx-site-header" data-site-header>
<div class="lx-shell lx-topbar">
<a class="lx-logo" href="/" aria-label="لیگنوکس، صفحه اصلی"><img src="/assets/p7/logo-white.webp" width="120" height="41" alt="LignoX"></a>
<button class="lx-nav-toggle" type="button" aria-controls="lx-primary-nav" aria-expanded="false">منو</button>
<nav id="lx-primary-nav" aria-label="ناوبری اصلی" class="lx-nav">
<div class="lx-menu"><button aria-expanded="false" aria-controls="lx-platform-links" type="button">پلتفرم <span aria-hidden="true">⌄</span></button>
<div class="lx-mega" id="lx-platform-links" hidden><div><b>معماری LignoX</b><a href="/#product">نمای کلی پلتفرم</a><a href="/production-control/">FLOW · اجرای تولید</a><a href="/production-planning/">PLAN · برنامه‌ریزی</a><a href="/manufacturing-dashboard/">VISION · داشبورد</a><a href="/ai/">AI · دستیار سازمانی</a></div><div><b>جریان کارخانه</b><a href="/#lifecycle">مسیر یک سفارش</a><a href="/product-engineering/">مهندسی محصول</a><a href="/3d-ar/#try">نمایشگر سه‌بعدی</a><a href="/settings/" hidden></a></div></div></div>
<div class="lx-menu"><button aria-expanded="false" aria-controls="lx-solution-links" type="button">راهکارها <span aria-hidden="true">⌄</span></button>
<div class="lx-mega" id="lx-solution-links" hidden><div><b>عملیات</b><a href="/sales/">فروش و مشتریان</a><a href="/order-management/">مدیریت سفارش‌ها</a><a href="/warehouse/">انبار و موجودی</a><a href="/material-planning/">خرید و تأمین</a><a href="/outsourcing/">برون‌سپاری</a></div><div><b>تصمیم‌گیری</b><a href="/features/">تمام قابلیت‌ها</a><a href="/#industries">صنایع و تناسب</a><a href="/consulting/">مشاوره و تحول</a><a href="/resources/">دانشنامه و راهنما</a></div></div></div>
<a href="/agents/">ایجنت‌ها</a><a href="/360/">LignoX 360</a><a href="/resources/">منابع</a><a href="/about/">درباره ما</a>
</nav>
<div class="lx-top-actions"><button class="lx-theme" type="button" data-lx-theme-toggle>پوستهٔ روشن</button><a class="lx-account" href="/account/">حساب من</a><a class="lx-button" href="/contact/">درخواست دمو</a></div></div></header>""".replace('<a href="/settings/" hidden></a>', "")

VIDEOS = f"""<section class="lx-section lx-shell lx-video-section" id="videos" aria-labelledby="lx-video-title">
<div class="lx-video-frame" data-overview>
<img src="/assets/design-v3/overview-poster.webp" alt="نمایی از ویدیوی رسمی معرفی لیگنوکس" width="1280" height="720" loading="lazy">
<button class="lx-play" type="button" aria-label="پخش ویدیوی معرفی لیگنوکس" data-overview-play><span aria-hidden="true">▶</span></button>
<p data-video-status role="status"></p></div>
<div><p class="lx-eyebrow" dir="ltr">LIGNOX VIDEO</p><h2 id="lx-video-title">ویدیوها و معرفی لیگنوکس</h2><p>معرفی کامل محصول و گردش کار کارخانه با روایت بنیان‌گذار.</p>
<div class="lx-actions"><a class="lx-button lx-secondary" href="{CHANNEL}" target="_blank" rel="noopener noreferrer">{YOUTUBE} مشاهدهٔ کانال رسمی</a><a class="lx-inline" href="https://www.youtube.com/watch?v=DyhJRpUXa50" target="_blank" rel="noopener noreferrer">ویدیوی کانال در یوتیوب ↗</a></div><a class="lx-inline" href="{CHANNEL}/videos" target="_blank" rel="noopener noreferrer">ویدیوهای معرفی، دمو و آموزش در کانال ↗</a></div></section>"""

PLAYGROUND = """<section id="agent-playground" class="lx-section lx-shell lx-playground-live" data-playground>
<div><p class="lx-eyebrow" dir="ltr">AGENT PLAYGROUND</p><h2>از ایجنت دربارهٔ سفارش بپرسید</h2><p>واکنش‌ها از سناریوهای مشخص و دادهٔ آزمایشی ساخته می‌شوند. داده‌ای به سرویس بیرونی ارسال نمی‌شود.</p>
<div class="lx-tabs" role="group" aria-label="انتخاب ایجنت"><button type="button" aria-pressed="true" data-agent-choice="sales">فروش</button><button type="button" aria-pressed="false" data-agent-choice="production">تولید</button><button type="button" aria-pressed="false" data-agent-choice="warehouse">انبار</button><button type="button" aria-pressed="false" data-agent-choice="procurement">تأمین</button></div></div>
<div class="lx-chat"><div class="lx-window-head"><span class="lx-signal"></span><b data-agent-name>ایجنت فروش</b><span>سناریوی نمایشی</span></div><blockquote data-agent-prompt>سفارش نمونه در چه مرحله‌ای است؟</blockquote><p aria-live="polite" data-agent-answer>این سناریو سفارش LX-2048 را از ثبت تا تحویل دنبال می‌کند.</p><button class="lx-button" type="button" data-agent-run>اجرای سناریو</button></div></section>"""

ROUTES = {
    "features": ("PLATFORM", (("کنترل تولید", "/production-control/"), ("برنامه تولید", "/production-planning/"), ("داشبورد مدیریت", "/manufacturing-dashboard/"))),
    "production-control": ("FLOW / MES", (("دستور و صف کار", "#page-title"), ("برنامه‌ریزی ظرفیت", "/production-planning/"), ("مانیتور سالن", "/shop-floor-display/"))),
    "production-planning": ("PLAN / APS", (("ظرفیت ایستگاه", "#page-title"), ("نیاز مواد", "/material-planning/"), ("اجرای برنامه", "/production-control/"))),
    "manufacturing-dashboard": ("VISION / BI", (("دادهٔ تولید", "/production-control/"), ("بهره‌وری", "/hr/"), ("دید وضعیت سازمان", "/360/"))),
    "product-engineering": ("ENGINEERING / BOM", (("مدل سه‌بعدی", "/3d-ar/#try"), ("نقشه و مستندات", "/technical-documents/"), ("ساختار محصول", "/design-engine/"))),
    "design-engine": ("DESIGN / CAD", (("نمای سه‌بعدی", "/3d-ar/#try"), ("نقشه‌ساز", "#drawing"), ("فهرست مواد", "/product-engineering/"))),
    "sales": ("SALES / CRM", (("سفارش‌ها", "/order-management/"), ("ظرفیت تحویل", "/production-planning/"), ("ایجنت فروش", "/agents/#sales"))),
    "warehouse": ("WAREHOUSE", (("تأمین و خرید", "/material-planning/"), ("مصرف تولید", "/production-control/"), ("ایجنت انبار", "/agents/#warehouse"))),
    "consulting": ("CONSULTING", (("تحول دیجیتال", "#digital"), ("ارزیابی سازمان", "/360/"), ("درخواست جلسه", "/account/consulting.html"))),
    "about": ("ABOUT LIGNOX", (("معرفی محصول", "/#videos"), ("صنایع", "/#industries"), ("گفت‌وگو با ما", "/contact/"))),
    "contact": ("PRODUCT DEMO", (("درخواست دمو", "tel:+989379196117"), ("تماشای معرفی", "/#videos"), ("مشاهدهٔ سه‌بعدی", "/3d-ar/#try"))),
    "resources": ("KNOWLEDGE CENTER", (("مقاله‌ها", "#h-articles"), ("ویدیوهای معرفی", "#videos"), ("راهنمای محصول", "/docs/"))),
    "360": ("ASSESSMENT", (("Scan رایگان", "/account/scan.html"), ("Deep و سفارش", "/account/orders.html"), ("نمونه گزارش", "/360/?demo=1#results"))),
}

PREVIEW_360 = """<aside class="lx-preview360" data-preview360 aria-label="پیش‌نمایش تعاملی گزارش Scan">
<div class="lx-preview360-head"><span class="lx-signal"></span><b dir="ltr">LIGNOX 360 / SCAN</b><span>داده مصنوعی</span></div>
<div class="lx-preview360-core"><strong>سه شاخص، سه پرسش متفاوت</strong><dl data-preview360-metrics></dl><p>شاخص آمادگی به تنهایی تصمیم خرید یا استقرار را تعیین نمی‌کند.</p></div>
<div class="lx-tabs" role="group" aria-label="سناریوی نمونه"><button type="button" aria-pressed="true" data-preview-case="small">سازمان کوچک</button><button type="button" aria-pressed="false" data-preview-case="large">سازمان بزرگ</button></div>
<a class="lx-inline" href="/360/?demo=1#results">دیدن داشبورد نمونه ←</a></aside>"""

ROUTES.update({
    "order-management": ("ORDERS", (("فروش", "/sales/"), ("ایستگاه تولید", "/production-control/"), ("تحویل سفارش", "/#lifecycle"))),
    "material-planning": ("MATERIAL", (("گردش مواد", "/warehouse/"), ("زمان‌بندی ظرفیت", "/production-planning/"), ("کنترل صف کار", "/production-control/"))),
    "outsourcing": ("SUPPLIER", (("برنامه‌ریزی", "/production-planning/"), ("گردش مواد", "/warehouse/"), ("سفارش‌ها", "/order-management/"))),
    "technical-documents": ("DOCUMENT CONTROL", (("مهندسی محصول", "/product-engineering/"), ("نمای سه‌بعدی", "/3d-ar/"), ("چرخه سفارش", "/#lifecycle"))),
    "3d-ar": ("MODEL VIEWER", (("امتحان نمایشگر", "#try"), ("مسیر مهندسی", "/product-engineering/"), ("نقشه‌های فنی", "/design-engine/"))),
    "shop-floor-display": ("WORKSTATIONS", (("عملیات تولید", "/production-control/"), ("شاخص‌های مدیریت", "/manufacturing-dashboard/"), ("ایستگاه و ظرفیت", "/production-planning/"))),
    "hr": ("PEOPLE", (("بهره‌وری", "/manufacturing-dashboard/"), ("پروژه‌ها و زمان", "/projects-time/"), ("جریان سالن", "/production-control/"))),
    "communication": ("COMMUNICATION", (("فرایندها", "/workflow/"), ("مسیر سفارش", "/order-management/"), ("راهنمای محصول", "/docs/"))),
    "workflow": ("PROCESS", (("ثبت زمان", "/projects-time/"), ("چاپ و فرم‌ها", "/print-templates/"), ("امنیت و دسترسی", "/security/"))),
    "projects-time": ("OPERATIONS", (("مدیریت کارکنان", "/hr/"), ("فرآیندها", "/workflow/"), ("تحلیل عملیات", "/manufacturing-dashboard/"))),
    "print-templates": ("OUTPUT", (("اسناد فنی", "/technical-documents/"), ("گردش فرم", "/workflow/"), ("راهنما", "/docs/"))),
    "security": ("SECURITY", (("امنیت حساب", "/account/"), ("حریم خصوصی", "/privacy/"), ("درخواست دمو", "/contact/"))),
    "ai": ("AI / ASSISTANT", (("شبیه‌ساز ایجنت", "/agents/#agent-playground"), ("چشم‌انداز AEIS", "/aeis/"), ("دید مدیریتی", "/manufacturing-dashboard/"))),
    "aeis": ("AEIS / VISION", (("ایجنت‌ها", "/agents/"), ("معماری پلتفرم", "/#product"), ("ارزیابی سازمان", "/360/"))),
})

def compact_hero(page, source, route):
    if route not in ROUTES or "lx-split-hero" in source:
        return source
    tag, links = ROUTES[route]
    if route == "360":
        plate = PREVIEW_360
    else:
        items = "".join(f'<a href="{href}"><span>{name}</span><b aria-hidden="true">↖</b></a>' for name, href in links)
        plate = f'<aside class="lx-route-plate" aria-label="گام‌های مرتبط"><div class="lx-window-head"><span class="lx-signal"></span><b dir="ltr">{tag}</b></div>{items}</aside>'
    return re.sub(r'(<section class="(?:v2-hero|sp-hero|xhero)[^"]*"[^>]*>)(.*?)(</section>)',
                  lambda m: m[1]+f'<div class="lx-shell lx-split-hero"><div>{m[2]}</div>{plate}</div>'+m[3],
                  source,count=1,flags=re.S)

def add_presentation(page, source):
    route = page.relative_to(ROOT).as_posix().removesuffix("/index.html")
    if "<header class=\"site-header\">" in source:
        source = re.sub(r'<header class="site-header">.*?</header>', lambda _: HEADER, source, count=1, flags=re.S)
        source = re.sub(r'<script>\(\(\)=>\{"use strict";document\.documentElement\.classList\.add\("js"\);const nav=.*?</script>', "", source, flags=re.S)
        source = re.sub(r'<script src="/assets/(?:v2/nav\.js[^"]*|design-v3/(?:public|home)\.js)" defer></script>', "", source)
    if 'assets/design-v3/final.css' not in source:
        if 'assets/design-v3/theme.js' not in source:
            source = source.replace("</head>", '<link rel="stylesheet" href="/assets/design-v3/tokens.css"><script src="/assets/design-v3/theme.js"></script>\n</head>', 1)
        source = source.replace("</head>", NEW_HEAD + "</head>", 1)
    if "lx-route-page" not in source and "lx-site-header" in source and route != "index.html":
        source = source.replace("<body", '<body data-lx-route="' + route.split("/")[0] + '" class="lx-route-page"', 1) if "<body>" in source else re.sub(r"<body([^>]*?)>", lambda m: "<body" + (m[1].replace('class="', 'class="lx-route-page ', 1) if 'class="' in m[1] else m[1]+' class="lx-route-page"') + ">", source, count=1)
    if route == "index.html":
        source = re.sub(r"<script>\s*\(\(\)\s*=>\s*\{(?:(?!</script>).)*?(?:setMenu|selectedStep)(?:(?!</script>).)*?</script>", "", source, flags=re.S)
        home = (ROOT / "_src/final_home.html").read_text(encoding="utf-8-sig")
        source = re.sub(r'(<main\b[^>]*>).*?(</main>)', lambda m: m[1] + "\n" + home + VIDEOS + "\n" + m[2], source, count=1, flags=re.S)
        source = re.sub(r'<link[^>]+assets/design-v3/home\.css[^>]+>\s*','',source)
    if route in ROUTES:
        source = compact_hero(page, source, route)
    if route in ROUTES and "lx-route-jump" not in source:
        tag, links = ROUTES[route]
        buttons = "".join(f'<a href="{href}">{name}<span aria-hidden="true">↖</span></a>' for name, href in links)
        extra = f'<nav class="lx-route-jump" aria-label="ادامه مسیر"><span dir="ltr">{tag}</span>{buttons}</nav>'
        source = re.sub(r'(<main\b[^>]*>.*?</section>)', lambda m:m[1]+extra, source, count=1, flags=re.S)
    if route == "agents" and 'data-playground' not in source:
        source = source.replace('<section class="light sec-s"', PLAYGROUND+'\n<section class="light sec-s"', 1)
    if route == "resources" and 'data-overview' not in source:
        source = source.replace('</main>', VIDEOS+'\n</main>', 1)
    if route == "contact" and CHANNEL not in source:
        source = source.replace('<a href="/"><small>وب‌سایت', f'<a href="{CHANNEL}" target="_blank" rel="noopener noreferrer"><small>کانال رسمی یوتیوب</small><b dir="ltr">@LignoXOfficial</b></a>\n<a href="/"><small>وب‌سایت', 1)
    if "lx-social" not in source:
        if "پیوندهای پایانی" in source:
            source = source.replace('<nav aria-label="پیوندهای پایانی">', '<nav aria-label="پیوندهای پایانی">' + SOCIAL, 1)
        else:
            source = source.replace('</body>', '<footer class="lx-compact-footer" aria-label="شبکه‌های اجتماعی">' + SOCIAL + '</footer></body>', 1)
    if route == "index.html":
        source = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', update_organization, source, flags=re.S)
    return source

def update_organization(match):
    try:
        data = json.loads(match[2])
    except ValueError:
        return match[0]
    entries = data if isinstance(data, list) else data.get("@graph", [data])
    organization = next((entry for entry in entries if entry.get("@type") == "Organization"), None)
    if organization is None or CHANNEL in organization.get("sameAs", []):
        return match[0]
    organization.setdefault("sameAs", []).append(CHANNEL)
    return match[1] + "\n" + json.dumps(data, ensure_ascii=False, indent=2) + "\n" + match[3]

def apply():
    files = subprocess.check_output(["git", "ls-files", "*.html"], cwd=ROOT, text=True).splitlines()
    for path in files:
        if path.startswith("_") and not path.startswith("_website/ui/"):
            continue
        page = ROOT / path
        source = page.read_text(encoding="utf-8")
        revised = add_presentation(page, source)
        if revised != source:
            page.write_text(revised, encoding="utf-8")

if __name__ == "__main__":
    apply()
