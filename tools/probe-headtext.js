const raf=()=>new Promise(r=>requestAnimationFrame(r));
const off=document.getElementById('offerings');
const I=window.WK.ITEMS;
I[0].head='Product launch for the leading AI native software for accountants.';
document.getElementById('wkHead').textContent=I[0].head;
window.scrollTo(0,Math.round(off.getBoundingClientRect().top+scrollY+1800+500));
for(let i=0;i<120;i++) await raf();
const early={text:document.getElementById('wkHead').textContent.slice(0,30),
             h:+document.getElementById('wkHead').getBoundingClientRect().height.toFixed(1)};
await new Promise(r=>setTimeout(r,9000));
const h=document.getElementById('wkHead');
return { early, lateText:h.textContent.slice(0,80), lateH:+h.getBoundingClientRect().height.toFixed(1),
         mask:getComputedStyle(h).maskImage, TR3:window.TR3.state(), TR3f:window.TR3.get() };
