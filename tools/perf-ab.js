/* A/B: does per-frame caching of --sec2-y (the 5 getComputedStyle readers) and
   of the two scroll-listener remeasures move real frame time? */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));

const offRoot = document.querySelector('.offerings');
const _gcs = window.getComputedStyle;
let PATCH = false, frameId = 0, cacheAt = -1, cacheVal = '';
const fakeCS = { getPropertyValue(p){ return p === '--sec2-y' ? cacheVal : _gcs(offRoot).getPropertyValue(p); } };
window.getComputedStyle = function(el){
  if (PATCH && el === offRoot) {
    if (cacheAt !== frameId) { cacheAt = frameId; cacheVal = _gcs(offRoot).getPropertyValue('--sec2-y'); }
    return fakeCS;
  }
  return _gcs.apply(window, arguments);
};

async function run(bandA, bandB, patch){
  PATCH = patch;
  scrollTo(0, bandA); for(let i=0;i<25;i++) await raf();
  let last = performance.now(), n=0, tot=0, worst=0, over50=0;
  const ds=[];
  for (let s=bandA; s<=bandB; s+=24){
    scrollTo(0,s); frameId++;
    await raf();
    const t=performance.now(), d=t-last; last=t;
    n++; tot+=d; ds.push(d); if(d>worst) worst=d; if(d>50) over50++;
  }
  ds.sort((a,b)=>a-b);
  return { avg:+(tot/n).toFixed(1), p50:+ds[n>>1].toFixed(1),
           p95:+ds[Math.floor(n*0.95)].toFixed(1), worst:+worst.toFixed(1), over50, frames:n };
}

const R = {};
for (const [name,a,b] of [['offerings',1217,3017],['work',3017,9137],['pricing',10037,14087],['faq',14200,17400]]){
  const base1 = await run(a,b,false);
  const pat1  = await run(a,b,true);
  const base2 = await run(a,b,false);
  const pat2  = await run(a,b,true);
  R[name] = { base:[base1,base2], cached:[pat1,pat2],
              avg_base:+(((base1.avg+base2.avg)/2)).toFixed(1),
              avg_cached:+(((pat1.avg+pat2.avg)/2)).toFixed(1) };
}
return R;
