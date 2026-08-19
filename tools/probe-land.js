/* Where does the footer land, and how far does the page run past it? */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const col=document.getElementById('footCol');
const max=document.documentElement.scrollHeight-innerHeight;
/* get close to the footer FIRST so the reading is past work.js's pin */
let s=0;
for(s=0;s<=max;s+=200){ scrollTo(0,s); await raf();
  if(col.getBoundingClientRect().top < innerHeight*1.5) break; }
for(let i=0;i<20;i++) await raf();
const a=window.FOOT.fit();
return {vh:innerHeight, measuredAt:s, ...a,
        spacers:{footer:getComputedStyle(document.querySelector('.footer')).height,
                 faq:getComputedStyle(document.querySelector('.faq')).height,
                 studio:getComputedStyle(document.querySelector('.studio')).height}};
