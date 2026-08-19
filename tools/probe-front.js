while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const st = document.getElementById('stCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit=0;
for (let s=0;s<=max;s+=300){scrollTo(0,s);await raf();if(st.getBoundingClientRect().top<=0){hit=s;break;}}
for (let s=hit;s>=0;s-=20){scrollTo(0,s);await raf();if(st.getBoundingClientRect().top>=0){hit=s;break;}}
scrollTo(0,hit); for(let i=0;i<50;i++) await raf();
await new Promise(r=>setTimeout(r,2500));
const out={vh:innerHeight, scroll:hit};
['canvas','.hero__panel','#vig','.shaderspace','.px-front','.work__front'].forEach(sel=>{
  document.querySelectorAll(sel).forEach((e,i)=>{
    const cs=getComputedStyle(e), r=e.getBoundingClientRect();
    if (cs.display==='none'||cs.visibility==='hidden') return;
    out[sel+i]={op:cs.opacity, pos:cs.position, z:cs.zIndex, disp:cs.display,
                rect:[Math.round(r.top),Math.round(r.height)], bg:cs.backgroundColor.slice(0,24)};
  });
});
return out;
