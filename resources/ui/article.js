/* Article page — cover morph target, scroll-linked heading underline, cover parallax, related-card shared transition */
(function(){
  'use strict';
  var d=document;
  d.addEventListener('click',function(e){var a=e.target.closest('a[data-vt-card]');if(!a)return;var s=a.getAttribute('data-vt-card');var cv=a.querySelector('.cv'),t=a.querySelector('.ac-t');
    var hc=d.querySelector('.ar-cover .cv'),ht=d.getElementById('page-title');if(hc)hc.style.viewTransitionName='';if(ht)ht.style.viewTransitionName='';
    if(cv)cv.style.viewTransitionName='vt-cv-'+s;if(t)t.style.viewTransitionName='vt-t-'+s});
  if(!window.LX||!LX.motion)return;
  LX.motion(function(gsap,ST){
    gsap.from('.ar-tags li',{y:14,opacity:0,stagger:.05,duration:.4,delay:.3});
    gsap.to('.ar-cover',{yPercent:-10,rotate:-1.2,ease:'none',scrollTrigger:{trigger:'.ar-hero',start:'top top',end:'bottom top',scrub:true}});
    gsap.utils.toArray('.ar-body h2').forEach(function(h){
      gsap.fromTo(h,{x:40,opacity:0},{x:0,opacity:1,duration:.7,scrollTrigger:{trigger:h,start:'top 85%'}});
      gsap.fromTo(h,{'--u':0},{'--u':1,duration:.9,ease:'power3.inOut',scrollTrigger:{trigger:h,start:'top 80%'}});
    });
    gsap.utils.toArray('.ar-body .callout').forEach(function(c){gsap.from(c,{clipPath:'inset(0 0 0 100%)',duration:.9,ease:'power3.inOut',scrollTrigger:{trigger:c,start:'top 85%'}})});
    gsap.utils.toArray('.ar-body .tbl tr').forEach(function(r,i){gsap.from(r,{x:30,opacity:0,duration:.45,delay:i*.06,scrollTrigger:{trigger:r,start:'top 92%'}})});
    gsap.from('.ar-next .ac',{y:60,rotateX:-10,opacity:0,stagger:.12,duration:.8,transformPerspective:900,scrollTrigger:{trigger:'.ar-next',start:'top 75%'}});
  });
})();
