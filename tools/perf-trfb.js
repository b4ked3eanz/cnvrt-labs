while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const max=document.documentElement.scrollHeight-innerHeight;
scrollTo(0,max); for(let i=0;i<40;i++) await raf();
await new Promise(r=>setTimeout(r,3000));

function boxes(sel){ const e=document.querySelector(sel); if(!e) return null;
  const r=e.getBoundingClientRect(); const cs=getComputedStyle(e);
  return {rectW:+r.width.toFixed(1), rectH:+r.height.toFixed(1),
          offW:e.offsetWidth, offH:e.offsetHeight, transform:cs.transform.slice(0,60),
          mask:(e.style.mask||'').slice(0,40)}; }

const out = { stageTransform:{}, targets:{} };
for (const s of ['#footCol','.footer__closer','.footer__jump','.footer__legal','.footer__line--a'])
  out.targets[s]=boxes(s);
let p=document.querySelector('#footCol');
const chain=[]; while(p&&p!==document.body){ const t=getComputedStyle(p).transform;
  if(t&&t!=='none') chain.push({el:p.className||p.id, t:t.slice(0,70)}); p=p.parentElement; }
out.stageTransform=chain;

// cost of a rebake (what every resize event triggers, x5 instances)
const timings={};
for (const n of ['TR','TR3','TRST','TRF','TRFB']){
  const I=window[n]; if(!I||!I.tune) { timings[n]='absent'; continue; }
  const t0=performance.now(); I.tune({}); const t1=performance.now();
  timings[n]=+(t1-t0).toFixed(1);
}
// resize handler count: how many rebakes one resize fires
const t2=performance.now(); dispatchEvent(new Event('resize')); const t3=performance.now();
return { out, rebake_ms_each: timings, one_resize_event_ms:+(t3-t2).toFixed(1),
         raf_after: null, note:'ms measured on this page' };
