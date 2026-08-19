/* Lean end-state check: console errors, every panel reaches its state, the
   stage is tall enough for the last one, and the seams are all zero. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
const oe = console.error;
console.error = function(){ errs.push('console.error: '+[].slice.call(arguments).join(' ')); oe.apply(console,arguments); };
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const max=document.documentElement.scrollHeight-innerHeight;
const out={};
for(const id of ['wkCol','stCol','faqCol','footCol']){
  const el=document.getElementById(id); if(!el){out[id]='MISSING';continue;}
  for(let s=0;s<=max;s+=300){ scrollTo(0,s); await raf();
    const r=el.getBoundingClientRect();
    if((Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/r.height>=0.7) break; }
  await new Promise(r=>setTimeout(r,3400));
  out[id]=el.className;
}
/* the seams, all in stage space */
const tops={};
['stCol','faqCol','footCol'].forEach(id=>{
  const e=document.getElementById(id);
  tops[id]= e ? Math.round(e.offsetTop) : null;
});
const frame=document.querySelector('.offerings__frame');
return {consoleErrors:errs.slice(0,6), sections:out, stageTops:tops,
        stageHeight:getComputedStyle(frame).height,
        lastPanelBottom: tops.footCol+1080,
        footer: window.FOOT ? window.FOOT.state() : null};
