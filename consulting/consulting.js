/* Consulting preview — hero state morph, sticky journey, problem picker, paths, roadmap, interactive Gantt */
(function(){
'use strict';
var d=document,fa=LXP.fa,NS='http://www.w3.org/2000/svg';
var STAGES=[{"id": "s1", "t": "شناخت سازمان", "acts": [{"id": "a1", "ty": "m", "t": "مصاحبه با مدیرعامل و مدیران واحدها", "s": 1, "d": 2, "dep": []}, {"id": "a2", "ty": "p", "t": "بازدید از جریان واقعی سفارش در سالن", "s": 1, "d": 2, "dep": []}, {"id": "a3", "ty": "m", "t": "جمع‌آوری داده‌های سفارش، تحویل و موجودی سه ماه اخیر", "s": 2, "d": 2, "dep": ["a1"]}, {"id": "a4", "ty": "s", "t": "مرور ابزارها و نرم‌افزارهای فعلی", "s": 2, "d": 1, "dep": []}]}, {"id": "s2", "t": "کشف مشکلات", "acts": [{"id": "b1", "ty": "m", "t": "ارزیابی گسترده حوزه‌ها با LignoX 360", "s": 3, "d": 2, "dep": ["a3"]}, {"id": "b2", "ty": "p", "t": "ثبت نشانه‌ها همراه با شواهد", "s": 4, "d": 2, "dep": ["b1"]}, {"id": "b3", "ty": "m", "t": "اولویت‌بندی مسائل با تحلیل پارتو", "s": 5, "d": 1, "dep": ["b2"]}]}, {"id": "s3", "t": "تحلیل دلایل", "acts": [{"id": "c1", "ty": "m", "t": "ریشه‌یابی با ایشیکاوا و ۵ چرا", "s": 6, "d": 2, "dep": ["b3"]}, {"id": "c2", "ty": "p", "t": "شناسایی گلوگاه جریان تولید (TOC)", "s": 6, "d": 2, "dep": ["b3"]}, {"id": "c3", "ty": "m", "t": "اعتبارسنجی فرضیه‌ها با داده و گفت‌وگو", "s": 7, "d": 2, "dep": ["c1"]}]}, {"id": "s4", "t": "طراحی راهکار", "acts": [{"id": "d1", "ty": "m", "t": "تعریف ظرفیت واقعی و زمان استاندارد عملیات", "s": 9, "d": 2, "dep": ["c3"]}, {"id": "d2", "ty": "p", "t": "بازطراحی فرایند سفارش تا تحویل", "s": 9, "d": 3, "dep": ["c2"]}, {"id": "d3", "ty": "s", "t": "تصمیم ابزار: ابزار فعلی، نرم‌افزار تخصصی، ERP یا LignoX", "s": 10, "d": 2, "dep": ["c3"]}, {"id": "d4", "ty": "m", "t": "نقشه راه ۳۰ / ۹۰ / ۱۸۰ / ۳۶۵ روزه با مالک هر اقدام", "s": 11, "d": 1, "dep": ["d1", "d3"]}]}, {"id": "s5", "t": "اجرا", "acts": [{"id": "e1", "ty": "p", "t": "مستندسازی و استقرار فرایند جدید", "s": 12, "d": 4, "dep": ["d2"]}, {"id": "e2", "ty": "s", "t": "پاک‌سازی داده‌های پایه (کد کالا، BOM، مشتریان)", "s": 12, "d": 3, "dep": ["d3"]}, {"id": "e5", "ty": "m", "t": "جلسه هفتگی بازبینی سفارش‌های در خطر", "s": 13, "d": 8, "dep": ["d1"]}, {"id": "e4", "ty": "m", "t": "آموزش کاربران و مدیریت تغییر", "s": 14, "d": 6, "dep": []}, {"id": "e3", "ty": "s", "t": "استقرار مرحله‌ای نرم‌افزار انتخاب‌شده", "s": 15, "d": 6, "dep": ["e2"]}]}, {"id": "s6", "t": "اندازه‌گیری نتیجه", "acts": [{"id": "f1", "ty": "m", "t": "تعریف خط مبنا و هدف شاخص‌ها", "s": 12, "d": 1, "dep": ["d4"]}, {"id": "f2", "ty": "s", "t": "داشبورد پایش شاخص‌ها", "s": 17, "d": 3, "dep": ["e2"]}, {"id": "f3", "ty": "m", "t": "سنجش اثر و بازبینی نقشه راه", "s": 21, "d": 4, "dep": ["f2", "e1"]}]}];
function $(s,c){return (c||d).querySelector(s)}
function $$(s,c){return [].slice.call((c||d).querySelectorAll(s))}
function el(tag,attrs,parent){var e=d.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}

/* ---------- ORG STATE VISUAL (shared by hero + pinned journey) ---------- */
function makeState(svg){
  var names=['فروش','برنامه‌ریزی','تولید','انبار','خرید','کیفیت','مدیریت'];
  var chaos=[[120,70],[420,300],[300,95],[75,250],[470,150],[230,330],[350,215]];
  var cx=280,cy=200,R=150,order=names.map(function(_,i){var a=-Math.PI/2+i*2*Math.PI/names.length;return [cx+R*Math.cos(a)*1.18,cy+R*Math.sin(a)]});
  var cl=[[0,5],[1,3],[2,6],[4,0],[3,2],[5,1],[6,4],[0,2]];
  var gC=el('g',{},svg),gR=el('g',{},svg),gS=el('g',{},svg),gP=el('g',{},svg);
  var clines=cl.map(function(){return el('path',{class:'cl'},gC)});
  var ring=names.map(function(){return el('path',{class:'rg'},gR)});
  var spokes=names.map(function(){return el('line',{class:'sp'},gS)});
  var hub=el('g',{class:'hub'},svg);el('circle',{r:46},hub);var ht=el('text',{'text-anchor':'middle',dy:5},hub);ht.textContent='داده مشترک';
  var nodes=names.map(function(n){var g=el('g',{class:'nd'},svg);var w=n.length*9+34;var sc=el('rect',{class:'scan',x:-w/2-6,y:-25,width:w+12,height:50,rx:14,opacity:0},g);el('rect',{x:-w/2,y:-19,width:w,height:38,rx:10},g);var t=el('text',{'text-anchor':'middle',dy:5},g);t.textContent=n;var wv=el('circle',{class:'warn',r:5,cx:w/2-6,cy:-15},g);return {g:g,w:wv,sc:sc}});
  var packets=[0,2,4,5].map(function(){return el('circle',{class:'pk',r:4},gP)});
  var bad={0:1,2:1,4:1};
  // o: {t:0..1 morph, warn:0..1, scan:0..1 (index sweep), badLinks:0..1, wobble:bool, flow:bool}
  return function draw(o,now){
    var e=ease(Math.max(0,Math.min(1,o.t))),j=1-e;
    var pos=nodes.map(function(n,i){var wob=o.wobble?Math.sin(now/600+i*1.7)*5*j:0;return [chaos[i][0]+(order[i][0]-chaos[i][0])*e+wob,chaos[i][1]+(order[i][1]-chaos[i][1])*e+wob*.6]});
    nodes.forEach(function(n,i){n.g.setAttribute('transform','translate('+pos[i][0].toFixed(1)+','+pos[i][1].toFixed(1)+')');n.w.setAttribute('opacity',((i===2||i===3||i===6||i===0)?(o.warn===undefined?j:o.warn*j):0).toFixed(2));
      var sc=o.scan===undefined?0:Math.max(0,1-Math.abs(o.scan*7-i-.5)*1.2);n.sc.setAttribute('opacity',sc.toFixed(2))});
    cl.forEach(function(p,k){var a=pos[p[0]],b=pos[p[1]],mx=(a[0]+b[0])/2+(k%2?60:-60)*j,my=(a[1]+b[1])/2+(k%3?-40:40)*j;clines[k].setAttribute('d','M'+a[0]+','+a[1]+' Q'+mx+','+my+' '+b[0]+','+b[1]);clines[k].setAttribute('opacity',(j*.9).toFixed(2));clines[k].classList.toggle('bad',!!(bad[k]&&o.badLinks>.5))});
    spokes.forEach(function(s,i){s.setAttribute('x1',pos[i][0]);s.setAttribute('y1',pos[i][1]);s.setAttribute('x2',cx);s.setAttribute('y2',cy);s.setAttribute('opacity',Math.max(0,(e-.35)/.65).toFixed(2))});
    ring.forEach(function(r,i){var a=pos[i],b=pos[(i+1)%names.length];r.setAttribute('d','M'+a[0]+','+a[1]+' L'+b[0]+','+b[1]);r.setAttribute('opacity',Math.max(0,(e-.6)/.4).toFixed(2))});
    hub.setAttribute('transform','translate('+cx+','+cy+') scale('+(.2+.8*e).toFixed(3)+')');hub.setAttribute('opacity',(o.hub!==undefined?Math.max(o.hub,e):e).toFixed(2));
    packets.forEach(function(p,k){var i=[0,2,4,5][k];var f=((now/1400)+k*.25)%1;var a=pos[i];p.setAttribute('cx',a[0]+(cx-a[0])*f);p.setAttribute('cy',a[1]+(cy-a[1])*f);p.setAttribute('opacity',(e>.95&&o.flow)?1:0)});
    return e;
  };
}

/* ---------- HERO: autoplay morph + scrub ---------- */
(function(){
  var fig=$('#state'),svg=$('#state-svg');if(!svg)return;
  var draw=makeState(svg);
  var t=0,target=1,auto=!LXP.reduced(),hold=0,last=0,phaseEl=$('[data-now]',fig),rng=$('#state-range'),play=$('.play',fig),visible=true;
  if('IntersectionObserver' in window)new IntersectionObserver(function(es){visible=es[0].isIntersecting},{}).observe(fig);
  function loop(now){
    var dt=Math.min(64,now-(last||now));last=now;
    if(auto&&visible&&!d.hidden){if(hold>0)hold-=dt;else{t+=(target?1:-1)*dt/1700;if(t>=1){t=1;target=0;hold=3200}else if(t<=0){t=0;target=1;hold=2200}}}
    if(visible){draw({t:t,wobble:auto,flow:auto},now);var ph=t>.5?'b':'a';if(fig.dataset.phase!==ph){fig.dataset.phase=ph;phaseEl.textContent=ph==='b'?'وضعیت مطلوب':'وضعیت فعلی'}rng.value=Math.round(t*100)}
    requestAnimationFrame(loop);
  }
  function setAuto(v){auto=v;play.setAttribute('aria-pressed',v);play.setAttribute('aria-label',v?'توقف حرکت':'پخش حرکت')}
  play.addEventListener('click',function(){setAuto(!auto)});
  rng.addEventListener('input',function(){setAuto(false);t=rng.value/100});
  d.addEventListener('lx:motion',function(){if(LXP.reduced())setAuto(false)});
  if(LXP.reduced()){t=1;setAuto(false)}else hold=1600;
  requestAnimationFrame(loop);
  // magnetic primary CTA + cursor glow (pointer devices only)
  if(!LXP.reduced()&&matchMedia('(hover:hover) and (pointer:fine)').matches){
    $$('.c-hero .btn-primary:not([data-magnetic])').forEach(function(b){b.addEventListener('pointermove',function(e){var r=b.getBoundingClientRect();b.style.transform='translate('+((e.clientX-r.left-r.width/2)*.18).toFixed(1)+'px,'+((e.clientY-r.top-r.height/2)*.28).toFixed(1)+'px)'});b.addEventListener('pointerleave',function(){b.style.transform=''})});
    var hero=$('.c-hero');hero.addEventListener('pointermove',function(e){var r=hero.getBoundingClientRect();hero.style.setProperty('--mx',((e.clientX-r.left)/r.width*100).toFixed(1)+'%');hero.style.setProperty('--my',((e.clientY-r.top)/r.height*100).toFixed(1)+'%')});
  }
})();

/* ---------- JOURNEY: pinned cinematic (desktop) / sliding cards (mobile) ---------- */
(function(){
  var pin=$('#j-pin');if(!pin)return;
  function box(x,y,w,h,t,i,bad){return '<g class="a" style="--i:'+i+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="10" fill="#18232A" stroke="'+(bad?'#E07A62':'rgba(255,255,255,.2)')+'"/><text x="'+(x+w/2)+'" y="'+(y+h/2+5)+'" text-anchor="middle">'+t+'</text></g>'}
  function warn(x,y,i){return '<g class="a" style="--i:'+i+'"><circle class="pulse" cx="'+x+'" cy="'+y+'" r="11" fill="#B4442E"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="#fff" font-size="14">!</text></g>'}
  function lab(x,y,t,i){return '<text class="a" style="--i:'+i+'" x="'+x+'" y="'+y+'" text-anchor="middle" fill="#EEF0F0">'+t+'</text>'}
  function lane(x,t,c,i){return '<g class="a" style="--i:'+i+'"><rect x="'+x+'" y="40" width="120" height="260" rx="12" fill="rgba(255,255,255,.025)" stroke="rgba(255,255,255,.1)"/><rect x="'+x+'" y="40" width="120" height="40" rx="12" fill="'+c+'"/><text x="'+(x+60)+'" y="66" text-anchor="middle" fill="'+(c==='#BD9055'?'#0D1316':'#fff')+'">'+t+'</text></g>'}
  function cap(t){return '<text x="240" y="348" text-anchor="middle" fill="#98A4AA" font-size="12">'+t+'</text>'}
  var scenes=[
   '<path class="dr" style="--len:520" d="M240 74V110M90 110H390M90 110V140M240 110V140M390 110V140" stroke="#5D6870" stroke-width="1.5" fill="none"/>'+box(180,34,120,40,'مدیریت',0)+box(30,140,120,40,'فروش',1)+box(180,140,120,40,'تولید',2)+box(330,140,120,40,'انبار',3)+[60,120,210,270,360,420].map(function(x,i){return '<circle class="a" style="--i:'+(4+i)+'" cx="'+x+'" cy="232" r="11" fill="#18232A" stroke="#98A4AA"/>'}).join('')+'<g class="a" style="--i:9"><circle class="pulse" cx="300" cy="200" r="34" fill="none" stroke="#D9B98A" stroke-width="2.5"/><path d="M324 224l26 26" stroke="#D9B98A" stroke-width="5" stroke-linecap="round"/></g>'+cap('نقشه واحدها و جریان اطلاعات'),
   '<path d="M240 74V110M90 110H390M90 110V140M240 110V140M390 110V140" stroke="#5D6870" stroke-width="1.5" fill="none"/>'+box(180,34,120,40,'مدیریت',0)+box(30,140,120,40,'فروش',0)+box(180,140,120,40,'تولید',0,1)+box(330,140,120,40,'انبار',0,1)+'<path class="dr" style="--len:200" d="M150 196 Q 165 250 210 196" stroke="#E07A62" stroke-width="2" stroke-dasharray="5 5" fill="none"/>'+warn(300,140,1)+warn(450,140,2)+warn(180,258,3)+'<text class="a" style="--i:3" x="180" y="290" text-anchor="middle">اطلاعات سفارش نمی‌رسد</text><text class="a" style="--i:4" x="380" y="212" text-anchor="middle">کسری مواد</text><text class="a" style="--i:4" x="240" y="212" text-anchor="middle">تأخیر</text>'+cap('نشانه‌ها، همراه با شواهد'),
   '<path class="dr" style="--len:330" d="M50 180H370" stroke="#D9B98A" stroke-width="3" fill="none"/><path class="dr" style="--len:500" d="M110 90L160 180M250 90L300 180M110 270L160 180M250 270L300 180" stroke="#98A4AA" stroke-width="1.8" fill="none"/><g class="a" style="--i:2"><rect x="372" y="150" width="96" height="60" rx="12" fill="#B4442E" opacity=".9"/><text x="420" y="176" text-anchor="middle" fill="#fff">تأخیر</text><text x="420" y="198" text-anchor="middle" fill="#fff">تحویل</text></g>'+lab(110,78,'ظرفیت',3)+lab(250,78,'مواد',4)+lab(110,296,'اطلاعات',5)+lab(250,296,'روش',6)+'<text class="a" style="--i:7" x="215" y="164" text-anchor="middle" font-size="12">فرضیه ← شواهد</text>'+cap('ریشه‌ها فرضیه‌اند تا با داده تأیید شوند'),
   lane(330,'مدیریتی','#4F7385',0)+lane(180,'فرایندی','#7A8F6A',1)+lane(30,'نرم‌افزاری','#BD9055',2)+[[330,0],[330,1],[180,0],[180,1],[180,2],[30,1]].map(function(p,i){return '<rect class="a" style="--i:'+(3+i)+'" x="'+(p[0]+10)+'" y="'+(96+p[1]*52)+'" width="100" height="40" rx="8" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.18)"/>'}).join('')+'<text class="a" style="--i:9" x="90" y="186" text-anchor="middle" font-size="12">فقط اگر لازم باشد</text>'+cap('نقشه راه ۳۰ / ۹۰ / ۱۸۰ / ۳۶۵ روزه'),
   [[0,380,90,'#4F7385'],[1,330,110,'#7A8F6A'],[2,290,90,'#BD9055'],[3,240,150,'#4F7385'],[4,190,120,'#BD9055'],[5,120,110,'#4F7385']].map(function(b){return '<rect class="bar" style="--i:'+b[0]+'" x="'+(b[1]-b[2]+60)+'" y="'+(60+b[0]*38)+'" width="'+b[2]+'" height="22" rx="6" fill="'+b[3]+'"/>'}).join('')+'<path class="dr" style="--len:300" d="M60 40V290" stroke="#5D6870" stroke-dasharray="3 4" fill="none"/><text class="a" style="--i:6" x="60" y="34" text-anchor="middle" font-size="12">امروز</text>'+cap('اجرای مرحله‌ای، با پایش هفتگی'),
   '<path d="M40 280H450M40 280V50" stroke="#5D6870" fill="none"/><path d="M40 110H450" stroke="#D9B98A" stroke-dasharray="6 6" fill="none"/><text x="446" y="100" text-anchor="end" font-size="12" fill="#D9B98A">هدف</text><path class="dr" style="--len:520" d="M450 240L380 232L310 214L240 190L170 160L100 136L50 124" stroke="#BD9055" stroke-width="3" fill="none" stroke-linejoin="round"/>'+[[450,240],[380,232],[310,214],[240,190],[170,160],[100,136]].map(function(p,i){return '<circle class="a" style="--i:'+(3+i)+'" cx="'+p[0]+'" cy="'+p[1]+'" r="4.5" fill="#D9B98A"/>'}).join('')+'<text class="a" style="--i:8" x="250" y="306" text-anchor="middle" font-size="12">شاخص نمونه: درصد تحویل به‌موقع (داده نمایشی)</text>'+cap('اثر واقعی، سنجیده با شاخص')
  ];
  var minis=$$('.j-mini',pin);minis.forEach(function(s){s.innerHTML=scenes[+s.dataset.scene]});
  var steps=$$('.j-step',pin),stations=$$('.j-path li',pin),stateSvg=$('#j-state-svg'),name=$('.j-state-name',pin),meter=$('.j-meter',pin);
  var draw=makeState(stateSvg),H=d.documentElement,cur=-1,P=0;
  var desk=matchMedia('(min-width:960px)');
  function mode(){var pinned=desk.matches&&!LXP.reduced();H.classList.toggle('j-pinned',pinned);H.classList.toggle('js-motion',!LXP.reduced());return pinned}
  var pinned=mode();
  function setStep(i){if(i===cur)return;cur=i;steps.forEach(function(s,k){s.classList.toggle('on',k===i);s.classList.toggle('past',k<i)});minis.forEach(function(m,k){if(pinned)m.classList.toggle('on',k===i)});stations.forEach(function(s,k){s.classList.toggle('on',k===i);s.classList.toggle('done',k<i)})}
  // scroll progress p (0..1) → path draws, step changes, org state morphs
  function stateFor(p,now){
    var seg=p*6,t=Math.max(0,Math.min(1,(seg-3.2)/2.2));
    return draw({t:t,scan:seg<1.2?seg/1.2:undefined,warn:Math.min(1,Math.max(0,seg-0.8)*1.5),badLinks:seg>2&&seg<3.6?1:0,hub:seg>3?Math.min(1,(seg-3)*1.2)*.6:0,wobble:t<1,flow:true},now);
  }
  function render(p,now){P=p;pin.style.setProperty('--jp',p.toFixed(4));setStep(Math.min(5,Math.floor(p*6)));var e=stateFor(p,now||performance.now());name.textContent=e>.6?'وضعیت مطلوب':e>.05?'در حال گذار':'وضعیت فعلی';meter.style.setProperty('--jm',(.15+.85*Math.min(1,p*1.05)).toFixed(3))}
  function measure(){var r=pin.getBoundingClientRect(),span=r.height-innerHeight;return span>0?Math.max(0,Math.min(1,-r.top/span)):0}
  if(pinned){
    var onS=function(){render(measure())};addEventListener('scroll',onS,{passive:true});
    // upgrade to shared GSAP ScrollTrigger (synced with Lenis) once motion.js has loaded it
    if(window.LX&&LX.ready)LX.ready.then(function(o){if(o&&o.ScrollTrigger&&!o.reduced){removeEventListener('scroll',onS);o.ScrollTrigger.create({trigger:pin,start:'top top',end:'bottom bottom',scrub:true,onUpdate:function(st){render(st.progress)}});o.ScrollTrigger.refresh()}});
    // keep idle motion (packets, wobble) alive only while visible
    var vis=false;new IntersectionObserver(function(es){vis=es[0].isIntersecting}).observe(pin);
    (function tick(now){if(vis&&!d.hidden)stateFor(P,now);requestAnimationFrame(tick)})(0);
    render(measure());
  }else{
    setStep(-1);
    if('IntersectionObserver' in window&&!LXP.reduced()){
      var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var s=e.target;s.classList.add('seen');$('.j-mini',s).classList.add('on');io.unobserve(s)}})},{rootMargin:'0px 0px -15% 0px'});
      steps.forEach(function(s){io.observe(s)});
    }else{steps.forEach(function(s){s.classList.add('seen')});minis.forEach(function(m){m.classList.add('on')})}
  }
  desk.addEventListener('change',function(){location.reload()});
})();

/* ---------- SERVICES: symptom picker ---------- */
(function(){
  var grid=$('.svc-grid');if(!grid)return;
  var chips=$$('.sym-list .chip'),cards=$$('.svc',grid),cnt=$('[data-count]'),clr=$('[data-clear]');
  function flip(mut){var f=cards.map(function(c){return c.getBoundingClientRect()});mut();if(LXP.reduced())return;cards.forEach(function(c,i){var l=c.getBoundingClientRect(),dx=f[i].left-l.left,dy=f[i].top-l.top;if(!dx&&!dy)return;c.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.7,.15,1)'})})}
  function upd(){
    var sel=chips.filter(function(c){return c.getAttribute('aria-pressed')==='true'});
    var keys={},txt={};sel.forEach(function(c){keys[c.dataset.s]=(keys[c.dataset.s]||0)+1;txt[c.textContent]=1});
    flip(function(){
      cards.forEach(function(c){var m=!!keys[c.dataset.k];c.classList.toggle('match',m);$$('.svc-sym li',c).forEach(function(li){li.classList.toggle('hit',!!txt[li.textContent])})});
      var order=cards.slice().sort(function(a,b){return (keys[b.dataset.k]||0)-(keys[a.dataset.k]||0)||cards.indexOf(a)-cards.indexOf(b)});
      order.forEach(function(c){grid.appendChild(c)});
      grid.classList.toggle('filtering',sel.length>0);
    });
    var n=Object.keys(keys).length;
    cnt.textContent=sel.length?fa(sel.length)+' نشانه انتخاب شد · '+fa(n)+' خدمت مرتبط در ابتدای فهرست':'هنوز نشانه‌ای انتخاب نشده است.';
    clr.hidden=!sel.length;
  }
  chips.forEach(function(c){c.addEventListener('click',function(){c.setAttribute('aria-pressed',c.getAttribute('aria-pressed')!=='true');upd()})});
  clr.addEventListener('click',function(){chips.forEach(function(c){c.setAttribute('aria-pressed','false')});upd()});
  $$('.svc-tg',grid).forEach(function(b){b.addEventListener('click',function(){var o=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',o);d.getElementById(b.getAttribute('aria-controls')).hidden=!o})});
})();

/* ---------- GANTT ---------- */
var G=(function(){
  var g=$('#g');if(!g)return null;
  var data=STAGES,W=24;
  var TY={m:'مدیریتی',p:'فرایندی',s:'نرم‌افزاری'},COL={m:'var(--d2)',p:'var(--d4)',s:'var(--gold)'};
  var acts={},stageOf={},types={m:true,p:true,s:true},open={},chainOn=null;
  data.forEach(function(s){open[s.id]=true;s.acts.forEach(function(a){acts[a.id]=a;stageOf[a.id]=s.id})});
  function wk(a){return 'هفته '+fa(a.s)+(a.d>1?' تا '+fa(a.s+a.d-1):'')}
  function deps(a){return a.dep.map(function(x){return acts[x].t}).join('، ')}
  var cells='<div class="cells" aria-hidden="true">'+Array.from({length:W},function(_,i){return '<i'+(i%4===0?' class="mo"':'')+'></i>'}).join('')+'</div>';
  var html='<div class="g-row g-hd" aria-hidden="true"><div class="lab">اقدام</div><div class="mos">'+[1,2,3,4,5,6].map(function(m){return '<span>ماه '+fa(m)+'</span>'}).join('')+'</div><div class="wks">'+Array.from({length:W},function(_,i){return '<span>'+fa(i+1)+'</span>'}).join('')+'</div></div>';
  data.forEach(function(s,si){
    var st=Math.min.apply(0,s.acts.map(function(a){return a.s})),en=Math.max.apply(0,s.acts.map(function(a){return a.s+a.d-1}));
    html+='<div class="g-row g-grp" data-sid="'+s.id+'"><div class="lab"><button type="button" class="gt" aria-expanded="true" data-sid="'+s.id+'"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>'+fa(si+1)+'. '+s.t+'</span><span class="cnt">'+fa(s.acts.length)+' اقدام</span></button></div>'+cells+'<span class="bar sum" data-sum="'+s.id+'" style="grid-column:'+(st+1)+' / span '+(en-st+1)+'" title="'+s.t+' — هفته '+fa(st)+' تا '+fa(en)+'"></span></div>';
    s.acts.forEach(function(a,ai){
      html+='<div class="g-row g-act" data-aid="'+a.id+'" data-sid="'+s.id+'" data-ty="'+a.ty+'" style="--c:'+COL[a.ty]+'"><div class="lab"><span class="tb t-'+a.ty+'">'+TY[a.ty]+'</span><span>'+a.t+'</span></div>'+cells+'<button type="button" class="bar t-'+a.ty+'" data-aid="'+a.id+'" style="grid-column:'+(a.s+1)+' / span '+a.d+';transition-delay:'+((si*3+ai)*40)+'ms" aria-label="'+a.t+'؛ '+TY[a.ty]+'؛ '+wk(a)+(a.dep.length?'؛ پس از: '+deps(a):'')+'"></button></div>';
    });
  });
  g.innerHTML=html;
  var svg=el('svg',{class:'g-dep','aria-hidden':'true'},g);
  var defs=el('defs',{},svg),mk=el('marker',{id:'arr',viewBox:'0 0 8 8',refX:'7',refY:'4',markerWidth:'7',markerHeight:'7',orient:'auto-start-reverse'},defs);el('path',{d:'M0 0L8 4L0 8z',fill:'#2C363C'},mk);
  var mk2=el('marker',{id:'arr2',viewBox:'0 0 8 8',refX:'7',refY:'4',markerWidth:'7',markerHeight:'7',orient:'auto-start-reverse'},defs);el('path',{d:'M0 0L8 4L0 8z',fill:'#86622F'},mk2);
  function endpoint(id){var a=acts[id],sid=stageOf[id];if(!types[a.ty])return null;if(!open[sid])return g.querySelector('[data-sum="'+sid+'"]');return g.querySelector('.bar[data-aid="'+id+'"]')}
  function drawDeps(anim){
    var gr=g.getBoundingClientRect();svg.setAttribute('width',g.scrollWidth);svg.setAttribute('height',g.scrollHeight);
    var out='';
    Object.keys(acts).forEach(function(id){var a=acts[id];a.dep.forEach(function(p){
      var A=endpoint(p),B=endpoint(id);if(!A||!B||A===B||!A.offsetParent||!B.offsetParent)return;
      var ra=A.getBoundingClientRect(),rb=B.getBoundingClientRect();
      var x1=ra.left-gr.left,y1=ra.top+ra.height/2-gr.top,x2=rb.right-gr.left,y2=rb.top+rb.height/2-gr.top,path;
      if(x2<=x1-14){var mx=x1-8;path='M'+x1+' '+y1+'H'+mx+'V'+y2+'H'+(x2+1)}
      else{var ym=rb.top-gr.top-8;path='M'+x1+' '+y1+'h-8V'+ym+'H'+(x2+12)+'V'+y2+'H'+(x2+1)}
      var on=chainOn&&chainOn[p]&&chainOn[id];
      out+='<path d="'+path+'" class="'+(on?'on':'')+'" marker-end="url(#'+(on?'arr2':'arr')+')"/>';
    })});
    $$('path:not(defs path)',svg).forEach(function(p){if(p.parentNode===svg)p.remove()});
    svg.insertAdjacentHTML('beforeend',out);
    if(anim&&!LXP.reduced()&&svg.animate){$$('path',svg).forEach(function(p,i){if(p.parentNode!==svg)return;var L=p.getTotalLength();p.style.strokeDasharray=L;p.animate([{strokeDashoffset:L},{strokeDashoffset:0}],{duration:520,delay:i*35,easing:'cubic-bezier(.2,.7,.15,1)',fill:'backwards'})})}
  }
  function chain(id){
    var set={};set[id]=1;
    (function up(x){acts[x].dep.forEach(function(p){if(!set[p]){set[p]=1;up(p)}})})(id);
    (function down(x){Object.keys(acts).forEach(function(k){if(acts[k].dep.indexOf(x)>-1&&!set[k]){set[k]=1;down(k)}})})(id);
    return set;
  }
  function setChain(id){
    if(!id||(chainOn&&chainOn.__id===id)){chainOn=null;g.classList.remove('chain');$$('.bar',g).forEach(function(b){b.classList.remove('inchain','sel')})}
    else{chainOn=chain(id);chainOn.__id=id;g.classList.add('chain');$$('.bar[data-aid]',g).forEach(function(b){b.classList.toggle('inchain',!!chainOn[b.dataset.aid]);b.classList.toggle('sel',b.dataset.aid===id)})}
    drawDeps();
  }
  var tip=$('#g-tip');
  function showTip(b){var a=acts[b.dataset.aid];if(!a)return;tip.innerHTML='<b>'+a.t+'</b>'+TY[a.ty]+' · '+wk(a)+(a.dep.length?'<br><span>پس از: '+deps(a)+'</span>':'');tip.hidden=false;var r=b.getBoundingClientRect();var tw=tip.offsetWidth;var x=Math.min(innerWidth-tw-8,Math.max(8,r.left+r.width/2-tw/2));var y=r.top-tip.offsetHeight-10;if(y<70)y=r.bottom+10;tip.style.left=x+'px';tip.style.top=y+'px'}
  function hideTip(){tip.hidden=true}
  g.addEventListener('click',function(e){var b=e.target.closest('.bar[data-aid]');if(b){setChain(b.dataset.aid);return}var t=e.target.closest('.gt');if(t)toggle(t.dataset.sid)});
  g.addEventListener('mouseover',function(e){var b=e.target.closest('.bar[data-aid]');b?showTip(b):hideTip()});
  g.addEventListener('mouseleave',hideTip);
  g.addEventListener('focusin',function(e){var b=e.target.closest('.bar[data-aid]');b?showTip(b):hideTip()});
  g.addEventListener('focusout',hideTip);
  $('.g-scroll').addEventListener('scroll',hideTip,{passive:true});
  addEventListener('scroll',hideTip,{passive:true});
  d.addEventListener('keydown',function(e){if(e.key==='Escape'){hideTip();if(chainOn)setChain(null)}});
  function applyRows(){
    var rows=$$('.g-act',g),leaving=[],entering=[];
    rows.forEach(function(r){var want=!(!open[r.dataset.sid]||!types[r.dataset.ty]),is=!r.classList.contains('hid');if(want&&!is)entering.push(r);if(!want&&is)leaving.push(r)});
    $$('.gt',g).forEach(function(b){b.setAttribute('aria-expanded',!!open[b.dataset.sid])});
    renderList();
    var R=LXP.reduced()||!g.animate;
    $$('path',svg).forEach(function(p){if(p.parentNode===svg)p.style.opacity=0});
    function finish(){leaving.forEach(function(r){r.classList.add('hid')});entering.forEach(function(r){r.classList.remove('hid')});
      if(!R)entering.forEach(function(r,i){r.animate([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'none'}],{duration:320,delay:i*35,easing:'cubic-bezier(.3,0,0,1)',fill:'backwards'});var b=$('.bar',r);b&&b.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:520,delay:120+i*35,easing:'cubic-bezier(.3,0,0,1)',fill:'backwards'})});
      drawDeps(true)}
    if(R||!leaving.length){finish();return}
    var n=leaving.length;leaving.forEach(function(r,i){var a=r.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-8px)'}],{duration:200,delay:(n-1-i)*20,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});a.onfinish=function(){a.cancel();if(--n===0)finish()}});
  }
  function toggle(sid,v){open[sid]=v===undefined?!open[sid]:v;applyRows()}
  $$('[data-all]').forEach(function(b){b.addEventListener('click',function(){var v=b.dataset.all==='open';Object.keys(open).forEach(function(k){open[k]=v});applyRows()})});
  function setTypes(t){types=t;$$('.lg').forEach(function(b){b.setAttribute('aria-pressed',!!types[b.dataset.t])});applyRows()}
  $$('.lg').forEach(function(b){b.addEventListener('click',function(){var t=Object.assign({},types);t[b.dataset.t]=!t[b.dataset.t];if(!t.m&&!t.p&&!t.s)return;setTypes(t)})});
  // list view
  var list=$('#g-list'),wrap=$('#g-wrap');
  function renderList(){
    list.innerHTML=data.map(function(s,si){var as=s.acts.filter(function(a){return types[a.ty]});if(!as.length)return '';var st=Math.min.apply(0,s.acts.map(function(a){return a.s})),en=Math.max.apply(0,s.acts.map(function(a){return a.s+a.d-1}));
      return '<section><h3>'+fa(si+1)+'. '+s.t+' <small>هفته '+fa(st)+' تا '+fa(en)+'</small></h3><ol>'+as.map(function(a){return '<li><span class="tb t-'+a.ty+'">'+TY[a.ty]+'</span><span>'+a.t+'</span><small>'+wk(a)+(a.dep.length?' · پس از: '+deps(a):'')+'</small></li>'}).join('')+'</ol></section>'}).join('');
  }
  $$('.seg button').forEach(function(b){b.addEventListener('click',function(){$$('.seg button').forEach(function(x){x.setAttribute('aria-checked',x===b)});var l=b.dataset.view==='list';list.hidden=!l;wrap.hidden=l;$('.g-hint').hidden=l;if(!l)drawDeps()})});
  renderList();
  // grow-in
  if(!LXP.reduced()&&'IntersectionObserver' in window){g.classList.add('pre');var io=new IntersectionObserver(function(es){if(es[0].isIntersecting){g.classList.remove('pre');io.disconnect();setTimeout(function(){drawDeps(true)},900)}},{threshold:.15});io.observe(g)}
  addEventListener('resize',function(){clearTimeout(G._r);G._r=setTimeout(drawDeps,120)});
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(drawDeps);
  setTimeout(drawDeps,50);
  return {setTypes:setTypes,open:function(sid){open[sid]=true;applyRows()},highlight:function(sid){$$('.g-grp',g).forEach(function(r){r.classList.toggle('hl',r.dataset.sid===sid)})},_r:0};
})();

/* ---------- PATHS ---------- */
(function(){
  var lanes=$('.lanes');if(!lanes)return;var say=$('[data-say]');
  var S={consult:'مسیر مشاوره: اقدام‌های مدیریتی و فرایندی. نرم‌افزار جدید فقط اگر تحلیل نشان دهد لازم است. گانت پایین صفحه فقط همین اقدام‌ها را نشان می‌دهد.',
         both:'مسیر ترکیبی: اول فرایند و داده پایه، سپس استقرار مرحله‌ای نرم‌افزار؛ هر دو با یک مجموعه شاخص سنجیده می‌شوند.',
         soft:'مسیر نرم‌افزار به‌تنهایی: استقرار روی فرایند نامشخص و داده ناپاک، بی‌نظمی را دیجیتال می‌کند؛ دست‌کم آماده‌سازی داده پایه لازم است.'};
  var T={consult:{m:true,p:true,s:false},both:{m:true,p:true,s:true},soft:{m:false,p:false,s:true}};
  var bs=$$('.path-pick .chip');
  function set(p){lanes.dataset.path=p;bs.forEach(function(b){b.setAttribute('aria-checked',b.dataset.path===p);b.tabIndex=b.dataset.path===p?0:-1});say.textContent=S[p];if(G)G.setTypes(Object.assign({},T[p]))}
  bs.forEach(function(b,i){b.addEventListener('click',function(){set(b.dataset.path)});b.addEventListener('keydown',function(e){var k=e.key==='ArrowLeft'?1:e.key==='ArrowRight'?-1:0;if(!k)return;e.preventDefault();var n=bs[(i+k+bs.length)%bs.length];n.focus();set(n.dataset.path)})});
  say.textContent=S.both;bs.forEach(function(b){b.tabIndex=b.dataset.path==='both'?0:-1});
})();

/* ---------- ROADMAP tabs ---------- */
(function(){
  var tabs=$$('.rm-tabs [role=tab]');if(!tabs.length)return;
  function sel(t,focus){tabs.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;d.getElementById(x.getAttribute('aria-controls')).hidden=!on});if(focus)t.focus();t.scrollIntoView({block:'nearest',inline:'nearest',behavior:LXP.reduced()?'auto':'smooth'});if(G)G.highlight(t.dataset.sid)}
  tabs.forEach(function(t,i){t.addEventListener('click',function(){sel(t)});t.addEventListener('keydown',function(e){var k={ArrowLeft:1,ArrowRight:-1,Home:-99,End:99}[e.key];if(k===undefined)return;e.preventDefault();var n=k===-99?0:k===99?tabs.length-1:(i+k+tabs.length)%tabs.length;sel(tabs[n],true)})});
  $$('[data-goto]').forEach(function(b){b.addEventListener('click',function(){var sid=b.dataset.goto;if(G){G.open(sid);G.highlight(sid)}var r=d.querySelector('.g-grp[data-sid="'+sid+'"]')||d.getElementById('gantt');(d.getElementById('gantt')).scrollIntoView({behavior:LXP.reduced()?'auto':'smooth'});var gt=r&&r.querySelector('.gt');if(gt)setTimeout(function(){gt.focus({preventScroll:true})},500)})});
  if(G)G.highlight(tabs[0].dataset.sid);
})();

/* ---------- REQUEST card: status rail demo of the real request lifecycle (labels only) ---------- */
(function(){
  var ems=$$('.req-states em');if(!ems.length)return;var k=0;
  function step(){ems.forEach(function(e,i){e.classList.toggle('on',i===k)});k=(k+1)%ems.length}
  step();if(LXP.reduced())return;
  var t=null,card=$('.req-card');
  new IntersectionObserver(function(es){if(es[0].isIntersecting){if(!t)t=setInterval(step,1600)}else{clearInterval(t);t=null}}).observe(card);
})();

/* ---------- entrance choreography via shared GSAP (static when reduced) ---------- */
if(window.LX&&LX.motion)LX.motion(function(gsap,ST){
  var tl=gsap.timeline({defaults:{ease:'power3.out'}});
  tl.from('.c-hero .eyebrow',{y:16,opacity:0,duration:.5})
    .from('.c-hero h1',{y:40,opacity:0,clipPath:'inset(0 0 100% 0)',duration:.9},'-=.25')
    .from('.c-hero .lead',{y:20,opacity:0,duration:.6},'-=.5')
    .from('.c-hero .btn-row > *',{y:18,opacity:0,stagger:.08,duration:.5},'-=.35')
    .from('#state',{y:40,scale:.94,opacity:0,duration:1},'-=.9')
    .from('#state .sr',{x:30,opacity:0,stagger:.08,duration:.5},'-=.5');
  if(ST){
    gsap.from('.req-flow li',{x:40,opacity:0,stagger:.12,duration:.6,scrollTrigger:{trigger:'.req-card',start:'top 80%'}});
    ST.batch('.svc',{start:'top 88%',once:true,onEnter:function(b){gsap.from(b,{y:46,rotate:-1.5,opacity:0,stagger:.07,duration:.7,ease:'power3.out'})}});
    gsap.from('.lane-c',{x:60,opacity:0,duration:.8,scrollTrigger:{trigger:'.lanes',start:'top 80%'}});
    gsap.from('.lane-s',{x:-60,opacity:0,duration:.8,scrollTrigger:{trigger:'.lanes',start:'top 80%'}});
    gsap.from('.stations li',{x:24,opacity:0,stagger:.06,duration:.45,scrollTrigger:{trigger:'.lanes',start:'top 75%'}});
    gsap.from('.rm-tabs button',{y:24,opacity:0,stagger:.06,duration:.5,scrollTrigger:{trigger:'.rm-tabs',start:'top 85%'}});
  }
});
})();
