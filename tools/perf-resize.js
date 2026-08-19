while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
scrollTo(0,0); for(let i=0;i<20;i++) await raf();

// how many resize listeners exist
const _add = EventTarget.prototype.addEventListener;
let counted = {};

// cost of one synthetic resize dispatch (does NOT change innerWidth, so
// geometry-keyed rebakes early-out; this is the FLOOR)
let t0=performance.now(); dispatchEvent(new Event('resize')); let floor=performance.now()-t0;

// force a real geometry change instead: shrink the column via a style hack is
// read-only-unsafe, so instead force each reveal to rebake by nudging P.
const bake = {};
for (const n of ['TR','TR3','TRST','TRF','TRFB']){
  const I=window[n]; if(!I) { bake[n]='absent'; continue; }
  const t=performance.now(); I.tune({ warp: I.P.warp + 0.0001 }); bake[n]=+(performance.now()-t).toFixed(1);
}
const total = Object.values(bake).filter(v=>typeof v==='number').reduce((s,v)=>s+v,0);
return { synthetic_resize_floor_ms:+floor.toFixed(1), rebake_ms: bake,
         all_five_rebake_ms:+total.toFixed(1) };
