/* Knowledge Hub — search, category filter, sort with animated FLIP reflow; glossary; knowledge-graph hero */
(function(){
'use strict';
var d=document,fa=LXP.fa,norm=LXP.norm;
function $(s,c){return (c||d).querySelector(s)}
function $$(s,c){return [].slice.call((c||d).querySelectorAll(s))}
var ARTS=window.LX_ARTICLES||[],CATS=window.LX_CATS||[];
var grid=$('#kh-grid'),cards=$$('.ac',grid),q=$('#q'),cnt=$('#kh-count'),empty=$('#kh-empty'),sortSel=$('#sort'),catBtns=$$('.cat');
var byslug={};ARTS.forEach(function(a,i){a.i=i;a.text=norm(a.text+' '+a.tags.join(' '));byslug[a.slug]=a});
cards.forEach(function(c){var t=$('.ac-t',c),l=$('.ac-l',c);c._t=t.textContent;c._l=l.textContent});
var state={cat:'all',q:'',sort:'new'};
// read URL state
try{var u=new URLSearchParams(location.search);if(u.get('cat'))state.cat=u.get('cat');if(u.get('q'))state.q=u.get('q');}catch(e){}
q.value=state.q;

function esc(s){return s.replace(/[&<>]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]})}
function mark(text,terms){if(!terms.length)return esc(text);var out=esc(text);terms.forEach(function(t){if(t.length<2)return;var re=new RegExp('('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');out=out.replace(re,'<mark>$1</mark>')});return out}

function flip(mutate){
  var F=window.Flip;
  if(F&&window.gsap&&!LXP.reduced()){var st=F.getState(cards);mutate();F.from(st,{duration:.6,ease:'power3.inOut',stagger:.04,absolute:true,onEnter:function(e){return gsap.fromTo(e,{opacity:0,scale:.9,y:24},{opacity:1,scale:1,y:0,duration:.5,ease:'power3.out'})},onLeave:function(e){return gsap.to(e,{opacity:0,scale:.9,duration:.3})}});return}
  if(LXP.reduced()||!grid.animate){mutate();return}
  var first=new Map();cards.forEach(function(c){if(!c.classList.contains('hide'))first.set(c,c.getBoundingClientRect())});
  mutate();
  cards.forEach(function(c,i){if(c.classList.contains('hide'))return;var l=c.getBoundingClientRect(),f=first.get(c);
    if(f){var dx=f.left-l.left,dy=f.top-l.top;if(dx||dy)c.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:520,easing:'cubic-bezier(.3,0,0,1)'})}
    else c.animate([{opacity:0,transform:'translateY(24px) scale(.94)'},{opacity:1,transform:'none'}],{duration:460,delay:i*50,easing:'cubic-bezier(.3,0,0,1)',fill:'backwards'})});
}

function apply(push){
  var terms=norm(state.q).split(' ').filter(Boolean);
  var list=ARTS.filter(function(a){var inCat=state.cat==='all'||a.cat===state.cat||a.also.indexOf(state.cat)>-1;var hit=terms.every(function(t){return a.text.indexOf(t)>-1});return inCat&&hit});
  list.sort(function(a,b){return state.sort==='short'?a.minutes-b.minutes||a.i-b.i:state.sort==='long'?b.minutes-a.minutes||a.i-b.i:a.i-b.i});
  var show={};list.forEach(function(a,k){show[a.slug]=k});
  flip(function(){
    cards.forEach(function(c){var s=c.dataset.slug,on=s in show;c.classList.toggle('hide',!on);$('.ac-t',c).innerHTML=mark(c._t,terms);$('.ac-l',c).innerHTML=mark(c._l,terms)});
    list.forEach(function(a){grid.appendChild(grid.querySelector('[data-slug="'+a.slug+'"]'))});
  });
  catBtns.forEach(function(b){b.setAttribute('aria-pressed',b.dataset.cat===state.cat)});
  var cat=CATS.filter(function(c){return c.k===state.cat})[0];
  if(!list.length){
    empty.hidden=false;
    if(cat&&!terms.length){$('#kh-empty-t').textContent='در دسته «'+cat.n+'» هنوز مقاله‌ای منتشر نشده است.';$('#kh-empty-p').innerHTML=cat.soon.length?'در دست نگارش: <b>'+cat.soon.join('، ')+'</b>':'موضوعات این دسته پس از آماده‌شدن محتوای دقیق اعلام می‌شوند.'}
    else{$('#kh-empty-t').textContent='نتیجه‌ای برای «'+state.q+'» پیدا نشد.';$('#kh-empty-p').textContent='واژه کوتاه‌تر یا دسته دیگری را امتحان کنید.'}
    if(window.gsap&&!LXP.reduced())gsap.fromTo(empty,{opacity:0,y:20},{opacity:1,y:0,duration:.5,ease:'power3.out'});
  }else empty.hidden=true;
  cnt.textContent=(terms.length||state.cat!=='all')?fa(list.length)+' مقاله از '+fa(ARTS.length)+(cat?' · '+cat.n:''):fa(ARTS.length)+' مقاله منتشرشده';
  graphFocus(list.length);
  if(push!==false){try{var p=new URLSearchParams();if(state.cat!=='all')p.set('cat',state.cat);if(state.q)p.set('q',state.q);history.replaceState(null,'',location.pathname+(p.toString()?'?'+p:''))}catch(e){}}
}
catBtns.forEach(function(b){b.addEventListener('click',function(){state.cat=b.dataset.cat;apply()})});
var tq;q.addEventListener('input',function(){clearTimeout(tq);tq=setTimeout(function(){state.q=q.value.trim();apply()},140)});
sortSel.addEventListener('change',function(){state.sort=sortSel.value;apply()});
$('[data-reset]').addEventListener('click',function(){state.cat='all';state.q='';q.value='';apply();catBtns[0].focus()});
d.addEventListener('keydown',function(e){if(e.key==='/'&&d.activeElement!==q&&!/input|textarea|select/i.test(d.activeElement.tagName)){e.preventDefault();q.focus()}});

/* knowledge graph hero (decorative): nodes drift; links light up with search/filter */
var gsvg=$('#kh-graph'),NS='http://www.w3.org/2000/svg',nodes=[],links=[];
function graphInit(){
  var seed=7;function rnd(){seed=(seed*9301+49297)%233280;return seed/233280}
  for(var i=0;i<34;i++){var x=rnd()*1200,y=rnd()*420;if(x>260&&x<940&&y>60&&y<380&&rnd()<.75){x=x<600?rnd()*240:960+rnd()*240}nodes.push({x:x,y:y,ox:x,oy:y,r:3+rnd()*5,ph:rnd()*6})}
  nodes.forEach(function(n,i){nodes.forEach(function(m,j){if(j>i&&Math.hypot(n.x-m.x,n.y-m.y)<170&&links.length<60)links.push([i,j])})});
  links.forEach(function(l){l.el=d.createElementNS(NS,'line');gsvg.appendChild(l.el)});
  nodes.forEach(function(n){n.el=d.createElementNS(NS,'circle');n.el.setAttribute('r',n.r.toFixed(1));gsvg.appendChild(n.el)});
  draw(0);
  if(!LXP.reduced()){var vis=true;new IntersectionObserver(function(e){vis=e[0].isIntersecting}).observe(gsvg);(function t(now){if(vis&&!d.hidden)draw(now);requestAnimationFrame(t)})(0)}
}
function draw(now){nodes.forEach(function(n){n.x=n.ox+Math.sin(now/2600+n.ph)*10;n.y=n.oy+Math.cos(now/3100+n.ph)*8;n.el.setAttribute('cx',n.x.toFixed(1));n.el.setAttribute('cy',n.y.toFixed(1))});links.forEach(function(l){var a=nodes[l[0]],b=nodes[l[1]];l.el.setAttribute('x1',a.x.toFixed(1));l.el.setAttribute('y1',a.y.toFixed(1));l.el.setAttribute('x2',b.x.toFixed(1));l.el.setAttribute('y2',b.y.toFixed(1))})}
function graphFocus(n){if(!nodes.length)return;var k=(state.q.length*7+state.cat.length*3)%nodes.length;nodes.forEach(function(x,i){x.el.classList.toggle('hot',n>0&&(i-k+nodes.length)%nodes.length<n*3)});links.forEach(function(l){l.el.classList.toggle('hot',l[0]>=k&&l[0]<k+n*3)})}
if(gsvg)graphInit();
apply(false);

/* glossary tabs with sliding indicator + horizon span */
var tabs=$$('.gl-terms [role=tab]'),ind=$('.gl-ind'),span=$('.gl-span');
var HZ=[[10,230],[150,170],[300,90],[10,150]];
function sel(i,focus){tabs.forEach(function(t,k){var on=k===i;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;d.getElementById(t.getAttribute('aria-controls')).hidden=!on});ind.style.setProperty('--k',i);span.setAttribute('x',HZ[i][0]);span.setAttribute('width',HZ[i][1]);if(focus)tabs[i].focus()}
tabs.forEach(function(t,i){t.addEventListener('click',function(){sel(i)});t.addEventListener('keydown',function(e){var k={ArrowLeft:1,ArrowRight:-1}[e.key];if(!k)return;e.preventDefault();sel((i+k+tabs.length)%tabs.length,true)})});
sel(0);

/* entrance choreography (shared GSAP; static when reduced) */
if(window.LX&&LX.motion)LX.motion(function(gsap,ST){
  gsap.from('.kh-hero h1',{y:36,opacity:0,duration:.8,ease:'power3.out'});
  gsap.from('.kh-search',{scaleX:.86,opacity:0,duration:.8,delay:.15,ease:'power3.out',transformOrigin:'right center'});
  gsap.from('.cat',{y:16,opacity:0,stagger:.04,duration:.4,delay:.3});
  gsap.from('.ac:not(.hide)',{y:60,rotateX:-12,opacity:0,stagger:.1,duration:.8,delay:.35,ease:'power3.out',transformPerspective:900});
  if(ST){gsap.from('.gl-app',{y:60,opacity:0,duration:.8,scrollTrigger:{trigger:'.kh-gloss',start:'top 75%'}});gsap.from('.ref-grid li',{y:30,opacity:0,stagger:.08,duration:.5,scrollTrigger:{trigger:'.ref-grid',start:'top 85%'}})}
});

/* card → article: shared-element View Transition (cover + title morph into the article hero) */
d.addEventListener('click',function(e){var a=e.target.closest('a[data-vt-card]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey)return;var s=a.getAttribute('data-vt-card');var cv=a.querySelector('.cv'),t=a.querySelector('.ac-t');if(cv)cv.style.viewTransitionName='vt-cv-'+s;if(t)t.style.viewTransitionName='vt-t-'+s});
addEventListener('pageshow',function(){$$('[data-vt-card] .cv,[data-vt-card] .ac-t').forEach(function(x){x.style.viewTransitionName=''})});
})();
