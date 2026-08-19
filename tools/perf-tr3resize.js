while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
// get into section 3 and let TR3 finish
for (let s=0;s<=4200;s+=200){ scrollTo(0,s); await raf(); }
await new Promise(r=>setTimeout(r,3000));
const head=document.querySelector('#wkHead');
function snap(tag){
  const f=document.querySelector('#tr3-f0 feFuncR');
  return { tag, inlineMask: head.style.mask||'(none)',
           computedMaskImage: getComputedStyle(head).maskImage,
           slope: f?f.getAttribute('slope'):'no-filter',
           intercept: f?f.getAttribute('intercept'):'-',
           trState: window.TR3 && window.TR3.state() };
}
const before = snap('after reveal completed');
// force a geometry change so build()'s key differs, then fire a real resize event
const col=document.querySelector('#wkCol');
const prev=col.style.letterSpacing; col.style.letterSpacing='0.4px';
await raf();
dispatchEvent(new Event('resize'));
await raf(); await raf();
const after = snap('after resize with changed boxes');
col.style.letterSpacing=prev;
return { before, after };
