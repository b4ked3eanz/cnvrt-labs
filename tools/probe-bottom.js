/* The very bottom of the page — the final state, with nothing after it. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const max=document.documentElement.scrollHeight-innerHeight;
for(let s=0;s<=max;s+=400){ scrollTo(0,s); await raf(); }
scrollTo(0,max); await raf();
for(let i=0;i<30;i++) await raf();
await new Promise(r=>setTimeout(r,7000));      // beats 1650ms + the bar's own ~2.7s reveal
const col=document.getElementById('footCol');
const r=col.getBoundingClientRect();
const trfb = window.TRFB ? {total:Math.round(window.TRFB.total()), at:+window.TRFB.get().toFixed(2)} : null;
return {trfb, maxScroll:max, scrollY:Math.round(scrollY),
        panel:{top:Math.round(r.top),bottom:Math.round(r.bottom)},
        state:window.FOOT.state(), fit:window.FOOT.fit()};
