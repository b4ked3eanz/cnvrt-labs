/* Light regression sweep: console errors, whole-pixel stage, sections settle. */
const errs = [];
addEventListener('error', e => errs.push(String(e.message)));
const oe = console.error;
console.error = function(){ errs.push('console.error: '+[].slice.call(arguments).join(' ')); oe.apply(console, arguments); };
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const off=document.querySelector('.offerings');
const max=document.documentElement.scrollHeight-innerHeight;
const fracs=new Set();
for(let s=0;s<=max;s+=400){ scrollTo(0,s); await raf();
  const n=parseFloat(getComputedStyle(off).getPropertyValue('--sec2-y'));
  if(n!==Math.round(n)) fracs.add(n); }
const out={};
for(const id of ['wkCol','stCol','faqCol','footCol']){
  const el=document.getElementById(id); if(!el){out[id]='none';continue;}
  for(let s=0;s<=max;s+=250){ scrollTo(0,s); await raf();
    const r=el.getBoundingClientRect();
    if((Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/r.height>=0.6) break; }
  await new Promise(r=>setTimeout(r,4200));
  out[id]=el.className;
}
const f=document.getElementById('footCol');
return {consoleErrors:errs.slice(0,6), fractionalStage:[...fracs].slice(0,5), sections:out,
        footer: window.FOOT ? window.FOOT.state() : null,
        stageH: getComputedStyle(document.querySelector('.offerings__frame')).height,
        docH: document.documentElement.scrollHeight};
