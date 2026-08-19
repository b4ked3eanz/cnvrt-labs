/* Fast: console errors on load, the stage's height against the last panel, and
   every panel's top in stage space so the seams are numbers. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
const oe = console.error;
console.error = function(){ errs.push('err: '+[].slice.call(arguments).join(' ')); oe.apply(console,arguments); };
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
for (let i=0;i<30;i++) await raf();
const P={};
[['work','wkCol'],['studio','stCol'],['faq','faqCol'],['footer','footCol']].forEach(([n,id])=>{
  const e=document.getElementById(id);
  P[n]= e ? {top:Math.round(e.offsetTop), h:Math.round(e.getBoundingClientRect().height)} : null;
});
const seams={
  'studio->faq': P.faq && P.studio ? P.faq.top-(P.studio.top+P.studio.h) : null,
  'faq->footer': P.footer && P.faq ? P.footer.top-(P.faq.top+P.faq.h) : null
};
const frame=document.querySelector('.offerings__frame');
const stageH=parseFloat(getComputedStyle(frame).height);
return {consoleErrors:errs.slice(0,6), panels:P, seams,
        stageHeight:stageH, lastPanelBottom:P.footer?P.footer.top+P.footer.h:null,
        stageCoversLastPanel: P.footer ? stageH >= P.footer.top+P.footer.h : null,
        modules:{FOOT:!!window.FOOT, FAQ:!!window.FAQ, ST:!!window.ST}};
