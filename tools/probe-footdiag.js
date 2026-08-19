while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const col=document.getElementById('footCol');
const max=document.documentElement.scrollHeight-innerHeight;
let best=0,be=9;
for(let s=0;s<=max;s+=40){scrollTo(0,s);await raf();
  const u=+getComputedStyle(col).getPropertyValue('--f-u');
  const e=Math.abs(u-0.85); if(e<be){be=e;best=s;}
  if(u>1.05) break;}
scrollTo(0,best); for(let i=0;i<40;i++) await raf();
await new Promise(r=>setTimeout(r,1500));
const r=col.getBoundingClientRect();
const cs=getComputedStyle(col);
function info(sel){const e=col.querySelector(sel); if(!e) return 'MISSING';
  const c=getComputedStyle(e), b=e.getBoundingClientRect();
  return {op:c.opacity, vis:c.visibility, disp:c.display, filter:c.filter.slice(0,30),
          transform:c.transform.slice(0,42), z:c.zIndex, blend:c.mixBlendMode,
          rect:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)]};}
/* what is actually on top at the CTA's centre? */
const stack=document.elementsFromPoint(960, Math.round(r.top+525)).slice(0,6).map(e=>{
  const c=getComputedStyle(e);
  return (e.id?'#'+e.id:e.tagName)+'.'+String(e.className||'').split(' ')[0]
       + ' op'+c.opacity+' bg'+c.backgroundColor.slice(0,20)+' z'+c.zIndex+' '+c.position;});
/* ancestors of the panel that could hide it */
const chain=[]; let n=col.parentNode;
while(n && n!==document.documentElement){const c=getComputedStyle(n);
  chain.push((n.id?'#'+n.id:n.tagName)+'.'+String(n.className||'').split(' ')[0]
    +' op'+c.opacity+' ovf'+c.overflow+' h'+Math.round(n.getBoundingClientRect().height)
    +' '+c.position+' z'+c.zIndex); n=n.parentNode;}
return {u:+cs.getPropertyValue('--f-u'), colTop:Math.round(r.top), colRect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],
        colBg:cs.backgroundColor, colOverflow:cs.overflow, classes:col.className,
        head:info('.footer__head'), lineA:info('.footer__line--a'), sky:info('.footer__sky'),
        cta:info('.footer__cta'), bar:info('.footer__bar'), hud:info('.footer__hud'),
        plus:info('.footer__plus'), stackAtCTA:stack, ancestors:chain};
