/* Park in the warp state so the screenshot catches it. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
scrollTo(0, document.documentElement.scrollHeight);
let n=0; while (window.FOOT.state().u < 0.999 && n<3000) { await raf(); n++; }
await new Promise(r=>setTimeout(r,2500));
const pe=(el,t)=>el.dispatchEvent(new PointerEvent(t,{bubbles:false}));
pe(document.getElementById('footZone'),'pointerenter');
await new Promise(r=>setTimeout(r,1600));
pe(document.getElementById('footCta'),'pointerenter');
await new Promise(r=>setTimeout(r,1600));
return { html: document.documentElement.className, state: window.FOOT.state() };
