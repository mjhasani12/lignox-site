import os,re,sys,html,urllib.parse
import os as _o; ROOT=_o.path.dirname(_o.path.dirname(_o.path.abspath(__file__)))
bad=[];checked=0;ids={}
files=[]
for dp,dn,fn in os.walk(ROOT):
    dn[:]=[d for d in dn if not d.startswith(('.','_'))]
    for f in fn:
        if f.endswith('.html'): files.append(os.path.join(dp,f))
def resolve(path):
    p=urllib.parse.unquote(path.split('?')[0])
    fp=os.path.join(ROOT,p.lstrip('/'))
    if p.endswith('/'): fp=os.path.join(fp,'index.html')
    return fp
def idset(fp):
    if fp not in ids:
        s=open(fp,encoding='utf-8').read(); ids[fp]=set(re.findall(r'\sid="([^"]+)"',s))
    return ids[fp]
for f in files:
    s=open(f,encoding='utf-8').read()
    rel='/'+os.path.relpath(f,ROOT).replace('index.html','')
    for attr,u in re.findall(r'\s(href|src|srcset|imagesrcset)="([^"]+)"',s):
        for url in ([x.strip().split(' ')[0] for x in u.split(',')] if 'srcset' in attr else [u]):
            url=html.unescape(url)
            if url.startswith(('http','tel:','mailto:','data:','javascript:')) or '${' in url: continue
            if url.startswith('/account/'): continue  # served by the website service (_website/ui), not static files
            checked+=1
            if url.startswith('#'):
                if url!='#' and url[1:] not in idset(f) and url[1:] not in ('main',): bad.append((rel,url,'missing anchor'))
                continue
            path,_,frag=url.partition('#')
            if not path.startswith('/'): path=urllib.parse.urljoin(rel,path)
            fp=resolve(path)
            if not os.path.exists(fp): bad.append((rel,url,'404')); continue
            if frag and fp.endswith('.html') and frag not in idset(fp) and frag not in ('try','results','intake'): bad.append((rel,url,'missing anchor'))
print('pages',len(files),'refs',checked,'broken',len(bad))
for b in bad: print(b)
