const raf=()=>new Promise(r=>requestAnimationFrame(r));
const off=document.getElementById('offerings');
window.scrollTo(0,Math.round(off.getBoundingClientRect().top+scrollY+1800+400));
for(let i=0;i<120;i++) await raf();
await new Promise(r=>setTimeout(r,6200));
const h=document.getElementById('wkHead');
h.textContent='Product launch for the leading AI native software for accountants.';
for(let i=0;i<4;i++) await raf();
const r=h.getBoundingClientRect(), p=h.parentElement.getBoundingClientRect();
const cs=getComputedStyle(h);
return { box:[+r.width.toFixed(1),+r.height.toFixed(1)], parent:[+p.width.toFixed(1),+p.height.toFixed(1)],
  font:cs.font, family:cs.fontFamily, size:cs.fontSize, weight:cs.fontWeight, ls:cs.letterSpacing,
  lines: Math.round(r.height/61.6) };
