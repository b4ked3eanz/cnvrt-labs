/* The landing, the hold, and where the swap fires — in scroll px. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const col=document.getElementById('footCol');
const max=document.documentElement.scrollHeight-innerHeight;
const vh=innerHeight;
let landedAt=null, swapAt=null, revealAt=null;
const trace=[];
/* coarse jump to just before the footer, then fine-step */
let s1=0;
for(let s=0;s<=max;s+=500){ scrollTo(0,s); await raf();
  if(col.getBoundingClientRect().top < vh*1.3){ s1=Math.max(0,s-600); break; } }
for(let s=s1;s<=max;s+=25){
  scrollTo(0,s); await raf();
  const top=col.getBoundingClientRect().top;
  const st=window.FOOT.state();
  if(st.armed && revealAt===null) revealAt={scroll:s, panelTop:Math.round(top)};
  if(landedAt===null && top<=vh-1080+0.5) landedAt={scroll:s, panelTop:Math.round(top)};
  if(st.swap && swapAt===null) swapAt={scroll:s, panelTop:Math.round(top), held:st.held};
  if(landedAt && trace.length<9) trace.push({scroll:s, panelTop:Math.round(top), held:st.held});
}
scrollTo(0,max); await raf(); for(let i=0;i<20;i++) await raf();
const rB=col.getBoundingClientRect();
await new Promise(r=>setTimeout(r,7000));
return {vh, maxScroll:max, docHeight:document.documentElement.scrollHeight,
        revealAt, landedAt, swapAt,
        holdBetween: landedAt&&swapAt ? swapAt.scroll-landedAt.scroll : null,
        scrollLeftAfterSwap: swapAt ? max-swapAt.scroll : null,
        panelHoldsStill: trace,
        atBottom:{top:Math.round(rB.top), bottom:Math.round(rB.bottom)},
        end:window.FOOT.state()};
