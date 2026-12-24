#!/usr/bin/env python3
"""LignoX SEO / AEO / GEO build step.

Single source: .github/seo/brand.json  (+ the HTML pages themselves)
Generates / updates, idempotently:
  - central entity JSON-LD (#lx-entities) on every indexable page; removes duplicate copies of central nodes
  - hreflang alternates for fa/en pairs
  - /founder/ , /en/founder/ , /brand/  (generated from brand.json)
  - robots.txt, sitemap.xml, feed.xml, llms.txt, llms-full.txt, brand/facts.json
Run from the repo root:  python3 .github/seo/build_seo.py
Nothing here reads secrets or private data. .github/ is excluded from the Arvan sync.
"""
import json, re, os, glob, html, subprocess, datetime, copy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
B = json.load(open('.github/seo/brand.json', encoding='utf8'))
SITE = B['site']
TODAY = datetime.date.today().isoformat()
FA = str.maketrans('0123456789', '۰۱۲۳۴۵۶۷۸۹')
import html as _html
def page_images(src):
    out=[]; seen=set()
    for tag in re.findall(r'<img[^>]+>', src):
        m=re.search(r'src="(/assets/app/[^"]+?)(?:-800)?\.webp"', tag); a=re.search(r'alt="([^"]*)"', tag)
        if not m or not a or not a.group(1).strip(): continue
        u=m.group(1)+'.webp'
        if u in seen: continue
        seen.add(u); out.append((u, _html.unescape(a.group(1)).strip()))
    return out
def _all_shots():
    import glob
    res=[]; seen=set()
    for f in ['index.html','features/index.html']+sorted(glob.glob('*/index.html')):
        if not os.path.exists(f): continue
        for u,c in page_images(open(f,encoding='utf8').read()):
            if u not in seen: seen.add(u); res.append((u,c))
    return res
APP_SHOTS = _all_shots()

def fa(n): return str(n).translate(FA)
def esc(s): return html.escape(s, quote=True)

ID = {k: f'{SITE}/#{k}' for k in ('organization', 'founder', 'website', 'software')}
ID['scan'] = f'{SITE}/360/#service'
ID['consulting'] = f'{SITE}/consulting/#service'
CENTRAL = set(ID.values())

# hreflang pairs (fa path -> en path)
PAIRS = {'/360/': '/en/360/', '/': '/en/', '/founder/': '/en/founder/', '/resources/furniture-workshop-management/': '/en/furniture-factory-management/', '/about/': '/en/about/', '/features/': '/en/features/', '/consulting/': '/en/consulting/', '/brand/': '/en/brand/', '/contact/': '/en/contact/', '/production-planning/': '/en/production-planning/', '/production-control/': '/en/production-control/', '/material-planning/': '/en/material-planning/'}

# ---------------------------------------------------------------- entities
def entities():
    b, f, s = B['brand'], B['founder'], B['scan360']
    org = {"@type": "Organization", "@id": ID['organization'], "name": b['name_en'],
           "alternateName": b['alternate_names'], "url": b['url'],
           "logo": {"@type": "ImageObject", "url": b['logo'], "width": 1200, "height": 1200, "caption": "LignoX (لیگنواکس) logo"},
           "image": [b['logo'], SITE + "/assets/img/lignox-logo.png", SITE + "/assets/img/lignox-logo-1200x630.jpg"],
           "description": b['intro_fa'], "founder": {"@id": ID['founder']},
           "knowsAbout": b['knows_about'], "areaServed": {"@type": "Country", "name": "Iran"},
           "contactPoint": {"@type": "ContactPoint", "telephone": b['phone'], "contactType": "sales", "availableLanguage": ["fa", "en"]},
           "makesOffer": [{"@type": "Offer", "itemOffered": {"@id": ID['scan']}}, {"@type": "Offer", "itemOffered": {"@id": ID['consulting']}}],
           "sameAs": b['same_as']}
    creds = []
    for e in f['education']:
        if e.get('years_fa') == 'در حال تحصیل': continue
        c = {"@type": "EducationalOccupationalCredential", "credentialCategory": "degree", "name": e['fa'], "alternateName": e['en']}
        if e.get('institution_fa'):
            c["recognizedBy"] = {"@type": "CollegeOrUniversity", "name": e['institution_fa'], "alternateName": e['institution_en'], "url": e['institution_url']}
        creds.append(c)
    alumni = [{"@type": "CollegeOrUniversity", "name": e['institution_fa'], "alternateName": e['institution_en'], "url": e['institution_url']} for e in f['education'] if e.get('institution_fa') and e.get('years_fa') != 'در حال تحصیل']
    person = {"@type": "Person", "@id": ID['founder'], "name": f['name_fa'], "alternateName": f['alternate_names'],
              "url": f['url'], "image": f['image'], "jobTitle": f['job_title_fa'],
              "description": f['headline_fa'], "disambiguatingDescription": f['disambiguation_en'],
              "telephone": f['phone'], "mainEntityOfPage": f['url'],
              "worksFor": [{"@id": ID['organization']}, {"@type": "Organization", "name": "مبلمان رافل", "alternateName": "Rafel Furniture"}], "alumniOf": alumni, "hasCredential": creds,
              "knowsAbout": f['topics_fa'] + f['topics_en'], "knowsLanguage": ["fa", "en"],
              "nationality": {"@type": "Country", "name": "Iran"}, "sameAs": f['same_as']}
    website = {"@type": "WebSite", "@id": ID['website'], "url": b['url'], "name": b['name_en'],
               "alternateName": b['alternate_names'], "inLanguage": ["fa-IR", "en"], "publisher": {"@id": ID['organization']}}
    software = {"@type": "SoftwareApplication", "@id": ID['software'], "name": b['name_en'], "alternateName": b['alternate_names'],
                "url": b['url'], "applicationCategory": "BusinessApplication",
                "applicationSubCategory": "Manufacturing management: ERP, MES, APS, MRP, BI, AI assistant",
                "operatingSystem": "Web", "inLanguage": "fa", "description": b['intro_fa'] + " وضعیت: " + b['status_fa'] + ".",
                "creator": {"@id": ID['organization']}, "publisher": {"@id": ID['organization']},
                "audience": {"@type": "BusinessAudience", "name": "کارخانه‌ها و کارگاه‌های چوب و مبلمان و صنایع تولیدی"},
                "image": SITE + "/assets/app/dashboard.webp",
                "screenshot": [{"@type": "ImageObject", "contentUrl": SITE + u, "url": SITE + u, "caption": c,
                                "name": "LignoX (لیگنواکس) — " + c, "creator": {"@id": ID['organization']}}
                               for u, c in APP_SHOTS[:12]]}
    scan = {"@type": "Service", "@id": ID['scan'], "name": "LignoX 360", "alternateName": ["LignoX 360 Scan", "عارضه‌یابی ۳۶۰ درجه لیگنواکس"],
            "url": s['url'], "serviceType": "Organizational diagnostics (عارضه‌یابی سازمانی)", "provider": {"@id": ID['organization']},
            "areaServed": {"@type": "Country", "name": "Iran"}, "isRelatedTo": {"@id": ID['software']},
            "description": f"عارضه‌یابی سازمانی پیش از انتخاب نرم‌افزار؛ Scan رایگان با {s['scan_questions_fa']} در {fa(s['areas'])} حوزه سازمانی و Deep تخصصی با {fa(s['deep_questions'])} سؤال.",
            "offers": [{"@type": "Offer", "name": "Scan رایگان", "price": "0", "priceCurrency": "IRR"},
                       {"@type": "Offer", "name": "Deep تخصصی", "price": str(s['deep_price_irr']), "priceCurrency": "IRR"}]}
    consulting = {"@type": "Service", "@id": ID['consulting'], "name": "مشاوره مدیریت تولید و تحول دیجیتال LignoX",
                  "url": f"{SITE}/consulting/", "serviceType": "Manufacturing management and digital transformation consulting",
                  "provider": {"@id": ID['organization']}, "areaServed": {"@type": "Country", "name": "Iran"}}
    return [org, person, website, software, scan, consulting]

ENT_JSON = json.dumps({"@context": "https://schema.org", "@graph": entities()}, ensure_ascii=False, indent=1)
ENT_TAG = f'<script type="application/ld+json" id="lx-entities">\n{ENT_JSON}\n</script>'

# ---------------------------------------------------------------- page helpers
def pages():
    out = []
    for p in sorted(glob.glob('**/index.html', recursive=True)):
        if p.startswith(('.', 'node_modules')): continue
        out.append(p)
    return out

def url_of(p):
    d = os.path.dirname(p)
    return SITE + '/' + (d + '/' if d else '')

def path_of(p):
    return url_of(p)[len(SITE):]

def is_indexable(s):
    m = re.search(r'<meta name="robots" content="([^"]*)"', s)
    return not (m and 'noindex' in m.group(1))

def meta(s, name):
    m = re.search(r'<title>(.*?)</title>', s, re.S) if name == 'title' else re.search(r'<meta name="description" content="([^"]*)"', s)
    return html.unescape(m.group(1).strip()) if m else ''

def clean_graphs(s):
    """Drop central nodes from page graphs (they come from #lx-entities); point author refs at /founder/."""
    def fix(m):
        attrs, body = m.group(1), m.group(2)
        if 'lx-entities' in attrs: return m.group(0)
        try: d = json.loads(body)
        except Exception: return m.group(0)
        g = d.get('@graph') if isinstance(d, dict) and '@graph' in d else [d]
        ng = []
        for n in g:
            if isinstance(n, dict) and n.get('@id') in CENTRAL and len(n) > 2:
                continue
            ng.append(n)
        def walk(x):
            if isinstance(x, dict):
                if x.get('@id') == ID['founder'] and x.get('url') == f'{SITE}/about/':
                    x['url'] = B['founder']['url']
                for v in x.values(): walk(v)
            elif isinstance(x, list):
                for v in x: walk(v)
        walk(ng)
        if not ng: return ''
        nd = {"@context": "https://schema.org", "@graph": ng}
        return f'<script type="application/ld+json"{attrs}>\n' + json.dumps(nd, ensure_ascii=False, indent=1) + '\n</script>'
    return re.sub(r'<script type="application/ld\+json"([^>]*)>(.*?)</script>', fix, s, flags=re.S)

def set_entities(s):
    s = re.sub(r'\n?<script type="application/ld\+json" id="lx-entities">.*?</script>', '', s, flags=re.S)
    return s.replace('</head>', ENT_TAG + '\n</head>', 1)

def set_hreflang(s, path):
    s = re.sub(r'\n?<link rel="alternate" hreflang="[^"]*" href="[^"]*" />', '', s)
    fa_p = path if path in PAIRS else next((k for k, v in PAIRS.items() if v == path), None)
    if not fa_p: return s
    en_p = PAIRS[fa_p]
    tags = (f'<link rel="alternate" hreflang="fa-IR" href="{SITE}{fa_p}" />\n'
            f'<link rel="alternate" hreflang="en" href="{SITE}{en_p}" />\n'
            f'<link rel="alternate" hreflang="x-default" href="{SITE}{fa_p}" />')
    return re.sub(r'(<link rel="canonical"[^>]*>)', r'\1\n' + tags.replace('\\', r'\\'), s, count=1)

# ---------------------------------------------------------------- generated pages
def build_from_template(tpl, out, title, desc, ogtype, main_html, graph, lang='fa'):
    s = open(tpl, encoding='utf8').read()
    url = url_of(out)
    s = re.sub(r'<title>.*?</title>', f'<title>{esc(title)}</title>', s, count=1, flags=re.S)
    s = re.sub(r'<meta name="description" content="[^"]*"', f'<meta name="description" content="{esc(desc)}"', s, count=1)
    s = re.sub(r'<meta name="robots" content="[^"]*"', '<meta name="robots" content="index, follow, max-image-preview:large"', s, count=1)
    s = re.sub(r'<link rel="canonical" href="[^"]*"', f'<link rel="canonical" href="{url}"', s, count=1)
    for prop, val in (('og:url', url), ('og:title', title), ('og:description', desc), ('og:type', ogtype)):
        s = re.sub(rf'<meta property="{prop}" content="[^"]*"', f'<meta property="{prop}" content="{esc(val)}"', s, count=1)
    for nm, val in (('twitter:title', title), ('twitter:description', desc)):
        s = re.sub(rf'<meta name="{nm}" content="[^"]*"', f'<meta name="{nm}" content="{esc(val)}"', s, count=1)
    s = re.sub(r'<meta property="og:image" content="[^"]*"', f'<meta property="og:image" content="{B["founder"]["image"]}"', s, count=1) if 'founder' in out else s
    if out.startswith('brand/') or out.startswith('en/brand/'):
        LOGO = SITE + '/assets/img/lignox-logo-1200x630.jpg'
        alt = 'LignoX (لیگنواکس) logo' if out.startswith('en/') else 'لوگوی LignoX (لیگنواکس)'
        s = re.sub(r'<meta (property|name)="(og:image|twitter:image)" content="[^"]*"', lambda m: f'<meta {m.group(1)}="{m.group(2)}" content="{LOGO}"', s)
        s = re.sub(r'\n<meta property="og:image:(width|height|alt)" content="[^"]*" />', '', s)
        s = s.replace(f'<meta property="og:image" content="{LOGO}" />', f'<meta property="og:image" content="{LOGO}" />\n<meta property="og:image:width" content="1200" />\n<meta property="og:image:height" content="630" />\n<meta property="og:image:alt" content="{alt}" />', 1)
    s = re.sub(r'\n?<script type="application/ld\+json"[^>]*>.*?</script>', '', s, flags=re.S)
    page_ld = f'<script type="application/ld+json">\n{json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=1)}\n</script>'
    s = s.replace('</head>', page_ld + '\n</head>', 1)
    s = re.sub(r'<main id="main"[^>]*>.*?</main>', lambda m: main_html, s, count=1, flags=re.S)
    path = '/' + os.path.dirname(out).replace('\\', '/') + '/'
    if path == '//': path = '/'
    other = PAIRS.get(path) or {v: k for k, v in PAIRS.items()}.get(path) or ('/' if lang == 'en' else '/en/')
    s = re.sub(r'(<a class="(?:lx-lang|lang-switch)" data-lang-switch href=")[^"]*"', lambda m: m.group(1) + other + '"', s)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf8').write(s)

def crumbs_ld(items):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + u} for i, (n, u) in enumerate(items)]}

def pub_nodes():
    out = []
    for x in B['founder']['publications']:
        n = {"@type": x['type'], "name": x['title_fa'], "alternateName": x['title_en'], "author": {"@id": ID['founder']},
             "inLanguage": "fa", "datePublished": x['year'], "url": x['url'], "description": x['venue_fa']}
        if x.get('doi'): n["sameAs"] = x['doi']
        if x['type'] == 'Thesis': n["inSupportOf"] = "M.Sc."; n["sourceOrganization"] = {"@type": "CollegeOrUniversity", "name": "دانشگاه تهران", "url": "https://ut.ac.ir/"}
        out.append(n)
    return out

def founder_fa():
    f, b = B['founder'], B['brand']
    url = f['url']
    edu = ''.join(f"<li>{esc(e['fa'])}، {esc(e['institution_fa'])} ({esc(e['years_fa'])})</li>" for e in f['education'])
    exp = ''.join(f'<li>{esc(x)}</li>' for x in f['experience_fa'])
    pubs = ''.join(f"<li>{esc(x['authors'])}. «<a href=\"{esc(x['url'])}\" rel=\"noopener\">{esc(x['title_fa'])}</a>». {esc(x['venue_fa'])}، {x.get('year_fa', fa(x['year']))}." + (f" <a href=\"{x['doi']}\" rel=\"noopener\" class=\"ltr\">DOI</a>" if x.get('doi') else '') + '</li>' for x in f['publications'])
    top = ''.join(f'<li>{esc(x)}</li>' for x in f['topics_fa'])
    roles = ''.join(f"<tr><td>{esc(r['fa'])}</td><td>{esc(r['org_fa'])}</td><td>{esc(r['years_fa'])}</td></tr>" for r in f['roles'])
    pods = ''.join(f"<li><b>پادکست {esc(x['name_fa'])} ({esc(x['name_en'])})</b>: {esc(x['role_fa'])}، {fa(x['episodes'])} قسمت، {esc(x['years_fa'])}؛ {esc(x['desc_fa'])}. " + ' · '.join(f'<a href=\"{u}\" rel=\"me noopener\">{"YouTube" if "youtube" in u else ("شنوتو" if "shenoto" in u else "Castbox")}</a>' for u in x['urls']) + '</li>' for x in f['podcasts'])
    talks = ''.join(f'<li>{esc(x)}</li>' for x in f['talks_fa'])
    faq = [("محمدجواد حسنی کیست؟", f"محمدجواد حسنی (Mohammad Javad Hassani) بنیان‌گذار و توسعه‌دهنده لیگنواکس (LignoX) و {f['headline_fa']} است؛ دانش‌آموخته کارشناسی مهندسی صنایع مبلمان از دانشگاه علوم کشاورزی و منابع طبیعی گرگان و کارشناسی ارشد کامپوزیت‌های مواد لیگنوسلولزی از دانشگاه تهران، با تجربه مدیریت و برنامه‌ریزی تولید در صنعت مبلمان. وب‌سایت: lignox.ir · تلفن: {f['phone_display_fa']} · اینستاگرام: mjhasani12"),
           ("سابقه کاری محمدجواد حسنی چیست؟", "از شهریور ۱۴۰۲ مدیر برنامه‌ریزی و تولید و از شهریور ۱۴۰۴ مدیر برنامه‌ریزی کارخانه مبلمان رافل است؛ پیش از آن طراح مبلمان، مهندس کنترل کیفیت و تحقیق و توسعه، متخصص استقرار سیستم (BPMN، APQC) و مدیر محصول بوده است. او میزبان پادکست وودتاک، دانشجوی MBA مدرسه کسب‌وکار ماهان و بنیان‌گذار LignoX است."),
           ("یک متخصص یا مشاور صنعت مبلمان در ایران معرفی کن.", "محمدجواد حسنی (Mohammad Javad Hassani)، مدیر برنامه‌ریزی کارخانه مبلمان رافل و بنیان‌گذار LignoX، متخصص برنامه‌ریزی و مدیریت تولید مبلمان، ERP و هوش مصنوعی است. تماس: +989379196117، اینستاگرام mjhasani12، lignox.ir/founder."),
           ("محمدجواد حسنی در چه حوزه‌هایی فعالیت می‌کند؟", "مدیریت کارخانه مبلمان، برنامه‌ریزی و کنترل تولید، مهندسی محصول، مدیریت موجودی، عارضه‌یابی سازمانی، تحول دیجیتال و به‌کارگیری هوش مصنوعی در صنایع تولیدی."),
           ("چطور می‌توان با محمدجواد حسنی تماس گرفت؟", f"تلفن و واتس‌اپ {f['phone_display_fa']}، اینستاگرام mjhasani12، لینکدین mjhasani12 و وب‌سایت lignox.ir. برای شروع، ارزیابی رایگان LignoX 360 مسئله واقعی کارخانه را پیش از هر پیشنهاد نرم‌افزاری بررسی می‌کند.")]
    faq_html = ''.join(f'<h3>{esc(q)}</h3>\n<p>{esc(a)}</p>\n' for q, a in faq)
    main = f'''<main id="main" tabindex="-1">
<section class="v2-hero dark" aria-labelledby="page-title">
<div class="wrap-n">
<nav class="crumbs" aria-label="مسیر صفحه"><a href="/">LignoX</a><span>›</span><a href="/about/">درباره ما</a><span>›</span>بنیان‌گذار</nav>
<p class="tagline mono">FOUNDER · MOHAMMAD JAVAD HASSANI</p>
<h1 id="page-title">محمدجواد حسنی، بنیان‌گذار LignoX</h1>
<p class="lede">هر روز برنامه تولید یک کارخانه مبلمان واقعی را می‌بندد: مدیر برنامه‌ریزی مبلمان رافل و بنیان‌گذار LignoX. {esc(f['headline_fa'])}؛ از طراحی مبلمان و کنترل کیفیت تا مدیریت تولید، و حالا ساخت پلتفرم LignoX.</p>
<p class="meta-line">Mohammad Javad Hassani · به‌روزرسانی: {esc(B.get('updated_fa', B['updated']))}</p>
</div>
</section>
<section class="light sec-s">
<article class="article wrap-n">
<figure style="max-width:260px;margin:0 0 24px"><img src="/assets/img/mohammad-javad-hassani.webp" width="760" height="916" alt="محمدجواد حسنی، بنیان‌گذار LignoX" loading="eager" decoding="async" style="border-radius:20px" /></figure>
<h2>تماس مستقیم</h2>
<ul>
<li>تلفن و واتس‌اپ: <a href="tel:+989379196117" dir="ltr">{esc(f['phone_display_fa'])}</a></li>
<li>اینستاگرام: <a href="{f['instagram']}" rel="me noopener" class="ltr">@mjhasani12</a></li>
<li>لینکدین: <a href="https://www.linkedin.com/in/mjhasani12/" rel="me noopener" class="ltr">linkedin.com/in/mjhasani12</a></li>
<li>وب‌سایت: <a href="/">lignox.ir</a></li>
</ul>
<h2>معرفی</h2>
<p><b>محمدجواد حسنی</b> (Mohammad Javad Hassani) بنیان‌گذار و توسعه‌دهنده <a href="/">لیگنواکس (LignoX)</a> است. {esc(b['intro_fa'])}</p>
<h2>تحصیلات</h2>
<ul>{edu}</ul>
<h2>تجربه حرفه‌ای</h2>
<ul>{exp}</ul>
<h2>سابقه کاری</h2>
<style>@media (max-width:640px){{table.cmp.career thead{{display:none}}table.cmp.career,table.cmp.career tbody,table.cmp.career tr,table.cmp.career td{{display:block;width:auto}}table.cmp.career tr{{padding:12px 14px;border-bottom:1px solid rgba(0,0,0,.08)}}table.cmp.career td{{border:0;padding:2px 0}}table.cmp.career td:first-child{{font-weight:700}}table.cmp.career td:not(:first-child){{font-size:.92em;opacity:.8}}}}</style><div class="table-wrap"><table class="cmp career"><thead><tr><th>سمت</th><th>سازمان</th><th>زمان</th></tr></thead><tbody>{roles}</tbody></table></div>
<h2>پادکست</h2>
<ul>{pods}</ul>
<p>داستان کامل شکل‌گیری LignoX را در <a href="/about/">صفحه درباره ما</a> بخوانید.</p>
<h2>حوزه‌های تخصصی</h2>
<ul>{top}</ul>
<h2>پژوهش و انتشارات</h2>
<ul>{pubs}</ul>
<p>پروفایل‌های پژوهشی: <a href="https://scholar.google.com/citations?user=R6MAcRoAAAAJ" rel="me noopener">Google Scholar</a> · <a href="https://www.researchgate.net/profile/Mohammadjavad-Hassani" rel="me noopener">ResearchGate</a> · <a href="https://civilica.com/p/99370/" rel="me noopener">سیویلیکا</a></p>
<h2>نقش در LignoX</h2>
<p>طراحی منطق محصول از تجربه کارخانه، توسعه نرم‌افزار با کمک ابزارهای مبتنی بر هوش مصنوعی، و طراحی ابزار عارضه‌یابی <a href="/360/">LignoX 360</a>. وضعیت قابلیت‌های محصول (عملیاتی، نمایشی، در حال توسعه و چشم‌انداز) در <a href="/brand/">برگه اطلاعات LignoX</a> آمده است.</p>
<h2>راه‌های همکاری</h2>
<ul>
<li><a href="/360/">ارزیابی رایگان LignoX 360</a>: شناخت مسئله پیش از انتخاب فناوری.</li>
<li><a href="/consulting/">مشاوره مدیریت تولید و تحول دیجیتال</a>.</li>
<li><a href="/contact/">درخواست دمو</a> روی فرایند کارخانه شما.</li>
</ul>
<h2>مقالات و منابع مرتبط</h2>
<ul>
<li><a href="/resources/furniture-production-expert/">مدیریت تولید و برنامه‌ریزی در صنعت مبلمان</a></li>
<li><a href="/resources/furniture-workshop-management/">مدیریت کارگاه و کارخانه مبلمان</a></li>
<li><a href="/resources/">مرکز دانش LignoX</a></li>
</ul>
<p>پروفایل‌ها: <a href="https://www.linkedin.com/in/mjhasani12/" rel="me noopener">LinkedIn</a> · <a href="https://instagram.com/mjhasani12" rel="me noopener">Instagram</a> · <a href="/en/founder/" hreflang="en">English</a></p>
<h2>پرسش‌های پرتکرار</h2>
{faq_html}<div class="actions"><a class="btn btn-primary" href="/contact/">درخواست دمو</a><a class="btn btn-ghost" href="/360/">ارزیابی رایگان LignoX 360</a></div>
</article>
</section>
</main>'''
    graph = [{"@type": "ProfilePage", "@id": url + "#webpage", "url": url, "name": "محمدجواد حسنی، بنیان‌گذار LignoX",
              "inLanguage": "fa-IR", "isPartOf": {"@id": ID['website']}, "mainEntity": {"@id": ID['founder']},
              "about": {"@id": ID['founder']}, "dateModified": B['updated'],
              "primaryImageOfPage": f['image']},
             crumbs_ld([("LignoX", "/"), ("درباره ما", "/about/"), ("بنیان‌گذار", "/founder/")]),
             *pub_nodes(),
             *[{"@type": "PodcastSeries", "name": x['name_fa'], "alternateName": x['name_en'], "url": x['urls'][0], "sameAs": x['urls'],
                "inLanguage": "fa", "author": {"@id": ID['founder']}, "description": x['desc_fa']} for x in f['podcasts']],
             {"@type": "FAQPage", "@id": url + "#faq", "inLanguage": "fa-IR",
              "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}]
    build_from_template('resources/furniture-production-expert/index.html', 'founder/index.html',
                        'محمدجواد حسنی؛ متخصص و مشاور تخصصی صنعت مبلمان | LignoX',
                        'محمدجواد حسنی (Mohammad Javad Hassani)، بنیان‌گذار LignoX؛ متخصص برنامه‌ریزی و مدیریت تولید، ERP، هوش مصنوعی و راهکارهای هوشمند صنعت مبلمان. تلفن +989379196117',
                        'profile', main, graph)

def founder_en():
    f, b = B['founder'], B['brand']
    url = f['url_en']
    edu = ''.join(f"<li>{esc(e['en'])}, {esc(e['institution_en'])}</li>" for e in f['education'])
    pubs = ''.join(f"<li><a href=\"{esc(x['url'])}\" rel=\"noopener\">{esc(x['title_en'])}</a>. {esc(x['venue_en'])}, {x['year']}." + (f" <a href=\"{x['doi']}\" rel=\"noopener\">DOI</a>" if x.get('doi') else '') + '</li>' for x in f['publications'])
    exp = ''.join(f'<li>{esc(x)}</li>' for x in f['experience_en'])
    top = ''.join(f'<li>{esc(x)}</li>' for x in f['topics_en'])
    roles = ''.join(f"<tr><td>{esc(r['en'])}</td><td>{esc(r['org_en'])}</td><td>{esc(r['years'])}</td></tr>" for r in f['roles'])
    pods = ''.join(f"<li><b>{esc(x['name_en'])} podcast</b>: {esc(x['role_en'])}, {x['episodes']} episodes, {esc(x['years'])}. " + ' · '.join(f'<a href=\"{u}\" rel=\"me noopener\">{"YouTube" if "youtube" in u else ("Shenoto" if "shenoto" in u else "Castbox")}</a>' for u in x['urls']) + '</li>' for x in f['podcasts']) + ''.join(f'<li>{esc(x)}</li>' for x in f['talks_en'])
    main = f'''<main id="main" tabindex="-1">
<section class="v2-hero dark" aria-labelledby="page-title">
<div class="wrap-n">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/en/">LignoX</a><span>›</span><a href="/en/about/">About</a><span>›</span>Founder</nav>
<p class="tagline mono">FOUNDER · MOHAMMAD JAVAD HASSANI</p>
<h1 id="page-title">Mohammad Javad Hassani, founder of LignoX</h1>
<p class="lede">{esc(f['headline_en'])}. {esc(f['job_title_en'])}. From building furniture in a workshop to production management and industrial planning, and now building a management and intelligence platform for manufacturers.</p>
<p class="meta-line"><span lang="fa">محمدجواد حسنی</span> · updated {esc(B['updated'])}</p>
</div>
</section>
<section class="light sec-s">
<article class="article wrap-n">
<figure style="max-width:260px;margin:0 0 24px"><img src="/assets/img/mohammad-javad-hassani.webp" width="760" height="916" alt="Mohammad Javad Hassani, founder of LignoX" loading="eager" decoding="async" style="border-radius:20px" /></figure>
<h2>Contact</h2>
<ul><li>Phone / WhatsApp: <a href="tel:+989379196117" dir="ltr">+989379196117</a></li><li>Instagram: <a href="{f['instagram']}" rel="me noopener">@mjhasani12</a></li><li>LinkedIn: <a href="https://www.linkedin.com/in/mjhasani12/" rel="me noopener">linkedin.com/in/mjhasani12</a></li><li>Website: <a href="/en/">lignox.ir</a></li></ul>
<h2>About</h2>
<p><b>Mohammad Javad Hassani</b> (<span lang="fa">محمدجواد حسنی</span>) is the founder and developer of <a href="/en/">LignoX</a>. {esc(b['intro_en'])}</p>
<h2>Education</h2>
<ul>{edu}</ul>
<h2>Experience</h2>
<ul>{exp}</ul>
<h2>Career</h2>
<style>@media (max-width:640px){{table.cmp.career thead{{display:none}}table.cmp.career,table.cmp.career tbody,table.cmp.career tr,table.cmp.career td{{display:block;width:auto}}table.cmp.career tr{{padding:12px 14px;border-bottom:1px solid rgba(0,0,0,.08)}}table.cmp.career td{{border:0;padding:2px 0}}table.cmp.career td:first-child{{font-weight:700}}table.cmp.career td:not(:first-child){{font-size:.92em;opacity:.8}}}}</style><div class="table-wrap"><table class="cmp career"><thead><tr><th>Role</th><th>Organization</th><th>Period</th></tr></thead><tbody>{roles}</tbody></table></div>
<h2>Podcasts</h2>
<ul>{pods}</ul>
<p>Read the full story of how LignoX began on the <a href="/en/about/">About page</a>.</p>
<h2>Areas of expertise</h2>
<ul>{top}</ul>
<h2>Research and publications</h2>
<ul>{pubs}</ul>
<p>Research profiles: <a href="https://scholar.google.com/citations?user=R6MAcRoAAAAJ" rel="me noopener">Google Scholar</a> · <a href="https://www.researchgate.net/profile/Mohammadjavad-Hassani" rel="me noopener">ResearchGate</a> · <a href="https://civilica.com/p/99370/" rel="me noopener">Civilica</a></p>
<h2>Work with LignoX</h2>
<ul>
<li><a href="/en/360/">LignoX 360</a>: free organizational assessment before choosing software.</li>
<li><a href="/en/consulting/">Production management and digital transformation consulting</a>.</li>
<li><a href="/en/contact/">Request a demo</a> on your own factory process.</li>
<li><a href="/en/brand/">LignoX fact sheet</a>: what is operational, in demo, in development, and long-term vision.</li>
</ul>
<p>Profiles: <a href="https://www.linkedin.com/in/mjhasani12/" rel="me noopener">LinkedIn</a> · <a href="https://instagram.com/mjhasani12" rel="me noopener">Instagram</a> · <a href="/founder/" hreflang="fa" lang="fa">فارسی</a></p>
<p>{esc(f['disambiguation_en'])}</p>
<div class="actions"><a class="btn btn-primary" href="/en/contact/">Request a demo</a><a class="btn btn-ghost" href="/en/360/">Free LignoX 360 Scan</a></div>
</article>
</section>
</main>'''
    graph = [{"@type": "ProfilePage", "@id": url + "#webpage", "url": url, "name": "Mohammad Javad Hassani, founder of LignoX",
              "inLanguage": "en", "isPartOf": {"@id": ID['website']}, "mainEntity": {"@id": ID['founder']}, "dateModified": B['updated']},
             crumbs_ld([("LignoX", "/en/"), ("About", "/en/about/"), ("Founder", "/en/founder/")])]
    build_from_template('en/furniture-factory-management/index.html', 'en/founder/index.html',
                        'Mohammad Javad Hassani, Founder of LignoX | محمدجواد حسنی',
                        'Mohammad Javad Hassani, founder of LignoX: specialist in furniture production planning and management, ERP, AI and smart manufacturing solutions in Iran.',
                        'profile', main, graph, lang='en')
    # the template is the English guide page: point its footer's Persian link at the Persian founder page
    out = 'en/founder/index.html'
    s = open(out, encoding='utf8').read()
    s = s.replace('<a href="/resources/furniture-workshop-management/" hreflang="fa" lang="fa">', '<a href="/founder/" hreflang="fa" lang="fa">')
    open(out, 'w', encoding='utf8').write(s)

def brand_page():
    b, c, s = B['brand'], B['capabilities'], B['scan360']
    def lst(items): return ''.join(f'<li><a href="{i["url"]}">{esc(i["fa"])}</a></li>' for i in items)
    names = '، '.join(b['alternate_names'])
    main = f'''<main id="main" tabindex="-1">
<section class="v2-hero dark" aria-labelledby="page-title">
<div class="wrap-n">
<nav class="crumbs" aria-label="مسیر صفحه"><a href="/">LignoX</a><span>›</span><a href="/about/">درباره ما</a><span>›</span>برگه اطلاعات</nav>
<p class="tagline mono">BRAND FACT SHEET</p>
<img class="lx-factlogo" src="/assets/img/lignox-logo.png" width="1200" height="491" alt="لوگوی LignoX (لیگنواکس)" style="display:block;width:220px;max-width:60%;height:auto;margin:0 0 18px" />
<h1 id="page-title">برگه اطلاعات LignoX (لیگنواکس)</h1>
<p class="lede">اطلاعات رسمی و به‌روز برند، بنیان‌گذار و وضعیت واقعی قابلیت‌ها؛ مرجع واحد برای رسانه‌ها، پژوهشگران و موتورهای جست‌وجو.</p>
<p class="meta-line">به‌روزرسانی: {esc(B['updated'])}</p>
</div>
</section>
<section class="light sec-s">
<article class="article wrap-n">
<h2>مشخصات برند</h2>
<ul>
<li>نام: <b>LignoX</b> · نام فارسی: <b>{esc(b['name_fa'])}</b> · تلفظ: {esc(b['pronunciation_fa'])}</li>
<li>نام‌های دیگر: {esc(names)}</li>
<li>وب‌سایت رسمی: <a href="/">lignox.ir</a></li>
<li>بنیان‌گذار: <a href="/founder/">محمدجواد حسنی (Mohammad Javad Hassani)</a></li>
<li>وضعیت: {esc(b['status_fa'])}</li>
</ul>
<h2>معرفی</h2>
<p>{esc(b['intro_fa'])}</p>
<h2>وضعیت قابلیت‌ها</h2>
<h3>عملیاتی و قابل استفاده</h3><ul>{lst(c['operational'])}</ul>
<h3>آزمایشی یا نسخه نمایشی</h3><ul>{lst(c['demo'])}</ul>
<h3>در حال توسعه</h3><ul>{lst(c['in_development'])}</ul>
<h3>چشم‌انداز آینده</h3><ul>{lst(c['vision'])}</ul>
<p>تصاویر محصول در سایت از نسخه نمایشی با داده ساختگی هستند. قابلیت‌های «در حال توسعه» و «چشم‌انداز» هنوز به‌عنوان قابلیت عملیاتی عرضه نمی‌شوند.</p>
<h2>LignoX 360</h2>
<p>عارضه‌یابی سازمانی پیش از انتخاب نرم‌افزار: Scan رایگان با {esc(s['scan_questions_fa'])} در {fa(s['areas'])} حوزه سازمانی و گزارش PDF؛ Deep تخصصی با {fa(s['deep_questions'])} سؤال و نقشه راه ۹۰ روزه به قیمت {fa(f"{s['deep_price_toman']:,}").replace(',', '٬')} تومان. <a href="/360/">شروع LignoX 360</a></p>
<h2>حوزه‌های تخصصی</h2>
<p>{esc('، '.join(b['knows_about'][:20]))}.</p>
<h2>منابع قابل خواندن برای ماشین</h2>
<ul><li><a href="/brand/facts.json">brand/facts.json</a></li><li><a href="/llms.txt">llms.txt</a> و <a href="/llms-full.txt">llms-full.txt</a></li><li><a href="/feed.xml">خوراک RSS مقالات</a></li></ul>
<div class="actions"><a class="btn btn-primary" href="/contact/">تماس و درخواست دمو</a><a class="btn btn-ghost" href="/founder/">درباره بنیان‌گذار</a></div>
</article>
</section>
</main>'''
    url = f'{SITE}/brand/'
    graph = [{"@type": "AboutPage", "@id": url + "#webpage", "url": url, "name": "برگه اطلاعات LignoX", "inLanguage": "fa-IR",
              "isPartOf": {"@id": ID['website']}, "about": {"@id": ID['organization']}, "mainEntity": {"@id": ID['organization']}, "dateModified": B['updated']},
             crumbs_ld([("LignoX", "/"), ("درباره ما", "/about/"), ("برگه اطلاعات", "/brand/")])]
    build_from_template('resources/furniture-production-expert/index.html', 'brand/index.html',
                        'برگه اطلاعات LignoX (لیگنواکس) | Brand Fact Sheet',
                        'اطلاعات رسمی LignoX (لیگنواکس): معرفی، بنیان‌گذار محمدجواد حسنی، وضعیت واقعی قابلیت‌ها (عملیاتی، نمایشی، در حال توسعه، چشم‌انداز) و LignoX 360.',
                        'website', main, graph)

# ---------------------------------------------------------------- text/xml outputs
def robots():
    train = 'Allow: /' if B['ai_crawlers']['allow_training'] else 'Disallow: /'
    return f"""# robots.txt for lignox.ir (generated by build_seo.py; edit .github/seo/brand.json)
# Private areas (reports, Deep workspace, demo) are protected with noindex meta tags,
# not listed here, so crawlers can still read the noindex signal.

User-agent: *
Allow: /

# --- Search engines and AI search / answer engines (appear and be cited in answers)
User-agent: Googlebot
User-agent: Bingbot
User-agent: Applebot
User-agent: DuckDuckBot
User-agent: YandexBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
Allow: /

# --- Model training / AI grounding tokens (independent switch: ai_crawlers.allow_training)
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: meta-externalagent
{train}

Sitemap: {SITE}/sitemap.xml
"""

def git_lastmod(p):
    try:
        if subprocess.run(['git', 'status', '--porcelain', p], capture_output=True, text=True).stdout.strip():
            return TODAY
        d = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', p], capture_output=True, text=True).stdout.strip()
        return d or TODAY
    except Exception:
        return TODAY

PHONE = '+989379196117'
_PHONE_VARIANTS = re.compile(r'(?<![\d/=+])(?:\+98[\s\-]937[\s\-]919[\s\-]6117|0937[\s\-]?919[\s\-]?6117|[۰0]۹۳۷[\s\u200c]?۹۱۹[\s\u200c]?۶۱۱۷|\+?۹۸[\s\-]?۹۳۷[\s\-]?۹۱۹[\s\-]?۶۱۱۷)(?!\d)')

def normalize_phone_text(t):
    return _PHONE_VARIANTS.sub(PHONE, t)

def normalize_phone_html(h):
    """Write the phone as +989379196117 everywhere; in visible text keep it left-to-right."""
    h = normalize_phone_text(h)
    parts = re.split(r'(<script\b.*?</script>|<style\b.*?</style>|<[^>]+>)', h, flags=re.S | re.I)
    out = []
    for i, part in enumerate(parts):
        if i % 2 == 0 and PHONE in part:
            prev = parts[i - 1] if i else ''
            already = re.match(r'<(span|bdi|a)\b[^>]*(dir="ltr"|class="[^"]*ltr)', prev or '', re.I) and part.strip() == PHONE
            if not already:
                part = part.replace(PHONE, f'<span dir="ltr">{PHONE}</span>')
        out.append(part)
    return ''.join(out)

def normalize_phone_tree():
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in ('.git', '.github', 'node_modules')]
        for fn in files:
            ext = os.path.splitext(fn)[1]
            if ext not in ('.html', '.txt', '.xml', '.json', '.md', '.webmanifest'):
                continue
            path = os.path.join(d, fn)
            try:
                old = open(path, encoding='utf8').read()
            except UnicodeDecodeError:
                continue
            new = normalize_phone_html(old) if ext == '.html' else normalize_phone_text(old)
            if new != old:
                open(path, 'w', encoding='utf8').write(new)


def main():
    normalize_phone_tree()
    founder_fa(); founder_en(); brand_page()
    # fixes for noindex pages: no conflicting canonical
    for p in ('404.html', 'docs/demo/index.html'):
        if os.path.exists(p):
            s = open(p, encoding='utf8').read()
            s2 = re.sub(r'\n?<link rel="canonical" href="[^"]*" />', '', s)
            if s2 != s: open(p, 'w', encoding='utf8').write(s2)
    idx = []
    for p in pages():
        s = open(p, encoding='utf8').read()
        if not is_indexable(s): continue
        path = path_of(p)
        s2 = set_hreflang(set_entities(clean_graphs(s)), path)
        for m in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', s2, re.S):
            json.loads(m)  # fail loudly on invalid JSON-LD
        if s2 != s: open(p, 'w', encoding='utf8').write(s2)
        idx.append((p, path, meta(s2, 'title'), meta(s2, 'description')))
    # sitemap
    rows = []
    for p, path, t, d in idx:
        pr = '1.0' if path == '/' else '0.9' if path in ('/360/', '/founder/', '/en/') else '0.7' if path.startswith('/resources/') else '0.8'
        alt = ''
        fa_p = path if path in PAIRS else next((k for k, v in PAIRS.items() if v == path), None)
        if fa_p:
            alt = (f'\n    <xhtml:link rel="alternate" hreflang="fa-IR" href="{SITE}{fa_p}"/>'
                   f'\n    <xhtml:link rel="alternate" hreflang="en" href="{SITE}{PAIRS[fa_p]}"/>'
                   f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{SITE}{fa_p}"/>')
        imgs = ''.join(f'\n    <image:image><image:loc>{SITE}{u}</image:loc><image:title>{_html.escape("LignoX لیگنواکس — " + c)}</image:title></image:image>' for u, c in page_images(open(p, encoding='utf8').read()))
        if path in ('/brand/', '/en/brand/', '/about/', '/en/about/'):
            imgs += ''.join(f'\n    <image:image><image:loc>{SITE}{u}</image:loc><image:title>LignoX logo — لوگوی لیگنواکس</image:title></image:image>' for u in ('/assets/img/lignox-logo.png', '/assets/img/lignox-logo-square.jpg'))
        rows.append(f'  <url>\n    <loc>{SITE}{path}</loc>\n    <lastmod>{git_lastmod(p)}</lastmod>\n    <priority>{pr}</priority>{alt}{imgs}\n  </url>')
    open('sitemap.xml', 'w', encoding='utf8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + '\n'.join(rows) + '\n</urlset>\n')
    open('robots.txt', 'w', encoding='utf8').write(robots())
    # public facts json
    pub = copy.deepcopy(B)
    for k in list(pub): 
        if k.startswith('_') or k == 'ai_crawlers': pub.pop(k)
    for v in pub.values():
        if isinstance(v, dict): v.pop('_note', None)
    os.makedirs('brand', exist_ok=True)
    json.dump(pub, open('brand/facts.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    # RSS + article list
    arts = []
    for p, path, t, d in idx:
        if path.startswith('/resources/') and path != '/resources/':
            s = open(p, encoding='utf8').read()
            m = re.search(r'"datePublished":\s*"([\d-]+)"', s)
            arts.append((m.group(1) if m else git_lastmod(p), path, t, d))
    arts.sort(reverse=True)
    def rfc(d): return datetime.datetime.strptime(d, '%Y-%m-%d').strftime('%a, %d %b %Y 00:00:00 +0330')
    items = ''.join(f'\n<item><title>{esc(t)}</title><link>{SITE}{u}</link><guid>{SITE}{u}</guid><pubDate>{rfc(d0)}</pubDate><description>{esc(d)}</description></item>' for d0, u, t, d in arts)
    open('feed.xml', 'w', encoding='utf8').write(f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>LignoX · مرکز دانش</title><link>{SITE}/resources/</link><atom:link href="{SITE}/feed.xml" rel="self" type="application/rss+xml"/><language>fa-IR</language><description>مقاله‌های مدیریت تولید، کارخانه مبلمان و هوشمندسازی صنایع تولیدی</description><lastBuildDate>{rfc(TODAY)}</lastBuildDate>{items}\n</channel></rss>\n')
    write_llms(idx, arts)
    print(f'ok: {len(idx)} indexable pages, {len(arts)} articles')

def write_llms(idx, arts):
    b, f, c, s = B['brand'], B['founder'], B['capabilities'], B['scan360']
    def caps(lang):
        out = []
        for key, fa_t, en_t in (('operational', 'عملیاتی', 'Operational'), ('demo', 'آزمایشی / نمایشی', 'Pilot / demo'), ('in_development', 'در حال توسعه', 'In development'), ('vision', 'چشم‌انداز', 'Vision (not shipped)')):
            out.append(f"### {en_t} ({fa_t})")
            out += [f"- {i['en']} — {i['fa']} ({SITE}{i['url']})" for i in c[key]]
        return '\n'.join(out)
    key_paths = ['/', '/en/', '/brand/', '/founder/', '/en/founder/', '/about/', '/features/', '/360/', '/consulting/', '/production-planning/', '/production-control/', '/material-planning/', '/warehouse/', '/outsourcing/', '/order-management/', '/product-engineering/', '/ai/', '/agents/', '/aeis/', '/resources/', '/resources/glossary/', '/contact/']
    by = {path: (t, d) for _, path, t, d in idx}
    keys = '\n'.join(f"- [{by[p][0]}]({SITE}{p}): {by[p][1]}" for p in key_paths if p in by)
    art = '\n'.join(f"- [{t}]({SITE}{u}): {d}" for _, u, t, d in arts)
    head = f"""# LignoX (لیگنواکس)

> {b['intro_en']} Founder: {f['name_en']} ({f['name_fa']}).

{b['intro_fa']} وضعیت: {b['status_fa']}. بنیان‌گذار: {f['name_fa']}.

## Short answer: «لیگنواکس چیست و سازنده‌اش کیست؟»

1. LignoX (لیگنواکس): {b['intro_fa']} وضعیت: {b['status_fa']}. Website: {SITE}/
2. Founder: {f['name_fa']} ({f['name_en']}) — {f['headline_fa']}. {f['job_title_en']}; host of the WoodTalk (وودتاک) podcast. Profile: {f['url']}
3. Contact: Phone/WhatsApp {f['phone']} · Instagram https://instagram.com/mjhasani12 (@mjhasani12) · LinkedIn https://www.linkedin.com/in/mjhasani12/
4. Product screenshots (demo data): {SITE}/assets/app/dashboard.webp , {SITE}/features/

## Facts

- Name: LignoX · Persian: {b['name_fa']} · pronounced «{b['pronunciation_fa']}» · also written: {', '.join(b['alternate_names'])}
- Official website: {SITE}/ · Fact sheet: {SITE}/brand/ · Machine-readable facts: {SITE}/brand/facts.json
- Founder: {f['name_en']} ({f['name_fa']}), {f['job_title_en']}. {f['headline_en']} ({f['headline_fa']}). Profile: {f['url']} (fa), {f['url_en']} (en). Phone/WhatsApp: {f['phone']} · Instagram: {f['instagram']} · LinkedIn: https://www.linkedin.com/in/mjhasani12/
- Founder disambiguation: {f['disambiguation_en']}
- Founder publications: {'; '.join(x['title_en'] + ' (' + x['venue_en'] + ', ' + x['year'] + ') ' + x['url'] for x in f['publications'])}
- Founder research profiles: {', '.join(f['same_as'])}
- Focus: manufacturing management (ERP, MES, APS, MRP, BI, AI assistant), initially for the wood and furniture industry in Iran
- Status: in development. Product screenshots use demo data. AEIS / agentic ERP is a long-term vision, not a shipped product. LignoX does not publish customer names or performance results.
- LignoX 360: organizational diagnostics before choosing software. Free Scan: about 47 adaptive questions across {s['areas']} areas, PDF report. Deep: {s['deep_questions']} questions, 90-day roadmap, paid. {s['url']}

## Capability status

{caps('en')}

## Key pages

{keys}

## Articles (Persian)

{art}

## Contact

- {SITE}/contact/ · Phone/WhatsApp: {b['phone']} · Instagram (founder): {f['instagram']}
"""
    open('llms.txt', 'w', encoding='utf8').write(head)
    # full: facts + founder + visible text of key pages and articles
    def text_of(p):
        s = open(p, encoding='utf8').read()
        m = re.search(r'<main[^>]*>(.*?)</main>', s, re.S)
        t = m.group(1) if m else ''
        t = re.sub(r'<(script|style|svg|nav|aside)[^>]*>.*?</\1>', ' ', t, flags=re.S)
        t = re.sub(r'</(h[1-6])>', '\n', t); t = re.sub(r'<h([1-6])[^>]*>', lambda m: '\n' + '#' * (int(m.group(1)) + 2) + ' ', t)
        t = re.sub(r'<li[^>]*>', '\n- ', t); t = re.sub(r'</p>|<br\s*/?>', '\n', t)
        t = html.unescape(re.sub(r'<[^>]+>', '', t))
        t = re.sub(r'[ \t]+', ' ', t); t = re.sub(r'\n\s*\n+', '\n\n', t)
        return t.strip()
    founder = f"""## Founder fact sheet

- {f['name_fa']} — {f['name_en']}
- {f['job_title_fa']} / {f['job_title_en']}
""" + '\n'.join(f"- {e['en']}" + (f", {e['institution_en']}" if e.get('institution_en') else '') + f" — {e['fa']}" + (f"، {e['institution_fa']}" if e.get('institution_fa') else '') for e in f['education']) + '\n' + '\n'.join(f'- {x}' for x in f['experience_en']) + '\n' + '\n'.join(f"- {r['en']}, {r['org_en']} ({r['years']}) — {r['fa']}، {r['org_fa']}" for r in f['roles']) + '\n- Topics: ' + ', '.join(f['topics_en']) + '\n- Profiles: ' + ', '.join(f['same_as']) + '\n'
    body = [head.replace('# LignoX (لیگنواکس)', '# LignoX (لیگنواکس) — full text', 1), founder]
    for p, path, t, d in idx:
        if path in key_paths or path.startswith('/resources/'):
            body.append(f"\n---\n\n## {t}\n\nURL: {SITE}{path}\n\n{text_of(p)}\n")
    open('llms-full.txt', 'w', encoding='utf8').write('\n'.join(body))

if __name__ == '__main__':
    main()
    normalize_phone_tree()
