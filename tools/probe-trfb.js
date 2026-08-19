/* Does the last step's reveal actually run? */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const col=document.getElementById('footCol');
const max=document.documentElement.scrollHeight-innerHeight;
for(let s=0;s<=max;s+=500){ scrollTo(0,s); await raf(); }
scrollTo(0,max); await raf(); for(let i=0;i<20;i++) await raf();
const t0=performance.now(); const trace=[];
while(performance.now()-t0<6000){
  const st=window.FOOT.state();
  const tb=window.TRFB;
  const el=col.querySelector('.footer__closer');
  const cs=getComputedStyle(el);
  trace.push({t:Math.round(performance.now()-t0), bar:st.bar,
              trfb: tb ? +tb.get().toFixed(3) : null,
              on: tb ? tb.state().on : null,
              barOp:+(+getComputedStyle(col.querySelector('.footer__bar')).opacity).toFixed(2),
              closerMask: cs.mask && cs.mask !== 'none' ? cs.mask.slice(0,28) : cs.webkitMaskImage ? cs.webkitMaskImage.slice(0,28) : 'none',
              filter: cs.filter.slice(0,26)});
  await new Promise(r=>setTimeout(r,400));
}
const tb=window.TRFB;
return {exists:!!tb, total: tb?Math.round(tb.total()):null, state: tb?tb.state():null,
        targetsFound: ['.footer__jump','.footer__reach','.footer__legal','.footer__addr','.footer__closer']
          .map(s=>({sel:s, found:!!col.querySelector(s)})),
        trace: trace.filter((x,i)=>i%2===0)};
