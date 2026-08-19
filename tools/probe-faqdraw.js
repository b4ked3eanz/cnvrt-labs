while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const col=document.getElementById('faqCol');
const max=document.documentElement.scrollHeight-innerHeight;
for(let s=0;s<=max;s+=200){scrollTo(0,s);await raf();
  const r=col.getBoundingClientRect();
  if((Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/r.height>=0.75) break;}
await sleep(2600);
const L=[...col.querySelectorAll('.faqcons__line')];
const snap=()=>L.map(e=>{const cs=getComputedStyle(e);
  return {da:cs.strokeDasharray, dof:cs.strokeDashoffset, tr:cs.transition.slice(0,60),
          inlineOff:e.style.strokeDashoffset, inlineDa:e.style.strokeDasharray};});
const before=snap();
window.FAQ.reset();
const afterReset=snap();
window.FAQ.play();
await raf(); await raf(); await raf();
const afterPlay=snap();
await sleep(400);
const at400=L.map(e=>getComputedStyle(e).strokeDashoffset);
await sleep(800);
const at1200=L.map(e=>getComputedStyle(e).strokeDashoffset);
return {state: window.FAQ.state(),
        before: before[0], afterReset: afterReset.slice(0,3), afterPlay: afterPlay.slice(0,3),
        at400, at1200};
