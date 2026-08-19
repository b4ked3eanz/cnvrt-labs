/* Watch the footer's three beats against the storyboard's own milliseconds. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const col=document.getElementById('footCol');
const max=document.documentElement.scrollHeight-innerHeight;
/* park just before the swap so the clock starts clean */
let s0=0;
for(let s=0;s<=max;s+=100){ scrollTo(0,s); await raf();
  const u=+getComputedStyle(col).getPropertyValue('--f-u');
  if(u>=0.30){ s0=s; break; } }
scrollTo(0,s0); for(let i=0;i<30;i++) await raf();
await new Promise(r=>setTimeout(r,2500));
const armedOK = window.FOOT.state();
/* now drive past the swap threshold and sample the classes on a clock */
for(let s=s0;s<=max;s+=60){ scrollTo(0,s); await raf();
  if(+getComputedStyle(col).getPropertyValue('--f-u')>=0.46) break; }
const t0=performance.now(); const trace=[];
while(performance.now()-t0<2600){
  const st=window.FOOT.state();
  const sky=getComputedStyle(col.querySelector('.footer__sky'));
  const head=getComputedStyle(col.querySelector('.footer__head'));
  trace.push({t:Math.round(performance.now()-t0), swap:st.swap, planet:st.planet, bar:st.bar,
              headScale:+(new DOMMatrix(head.transform).a).toFixed(3),
              headOp:+(+head.opacity).toFixed(2),
              skyScale:+(new DOMMatrix(sky.transform).a).toFixed(3)});
  await new Promise(r=>setTimeout(r,150));
}
return {beforeSwap:armedOK, reveals:{TRF:!!window.TRF, TRFB:!!window.TRFB, TR:!!window.TR},
        trfTotal: window.TRF&&window.TRF.total?Math.round(window.TRF.total()):null,
        trace:trace.filter((x,i)=>i%2===0), end:window.FOOT.state()};
