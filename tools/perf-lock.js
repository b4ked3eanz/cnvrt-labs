const H=document.documentElement;
const log=[];
const t0=performance.now();
function snap(tag){ log.push({tag, t:Math.round(performance.now()-t0), y:Math.round(scrollY),
  loading:H.classList.contains('is-loading'), ovf:getComputedStyle(H).overflowY,
  bodyOvf:getComputedStyle(document.body).overflowY,
  htmlH:getComputedStyle(H).height, sh:H.scrollHeight, loaderEl:!!document.getElementById('loader'),
  behavior:getComputedStyle(H).scrollBehavior}); }
while (H.classList.contains('is-loading')) await new Promise(r=>setTimeout(r,50));
snap('is-loading cleared');
await new Promise(r=>setTimeout(r,1500));
snap('+1500');
scrollTo(0,600); await new Promise(r=>requestAnimationFrame(r)); snap('after scrollTo 600');
await new Promise(r=>setTimeout(r,400)); snap('+400');
scrollTo(0,1217); await new Promise(r=>setTimeout(r,400)); snap('after scrollTo 1217');
await new Promise(r=>setTimeout(r,3000)); snap('+3000');
scrollTo(0,1217); await new Promise(r=>setTimeout(r,400)); snap('retry 1217');
return log;
