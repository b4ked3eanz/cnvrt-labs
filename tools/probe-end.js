/* Does the page end at the footer's final state, and where does each beat fire? */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
await new Promise(r=>setTimeout(r,1600));           // let fitSpacer settle
const col=document.getElementById('footCol');
const vh=innerHeight;
const max0=document.documentElement.scrollHeight-innerHeight;
const fired={}; const field=[];
for(let s=0;s<=max0;s+=150){
  scrollTo(0,s); await raf();
  const u=+getComputedStyle(col).getPropertyValue('--f-u');
  const top=Math.round(col.getBoundingClientRect().top);
  const st=window.FOOT.state();
  if(u>0 && u<=0.72 && field.length<14){
    const m=new DOMMatrix(getComputedStyle(col.querySelector('.footer__plus')).transform);
    field.push({u:+u.toFixed(2), plusY:+m.f.toFixed(0)});
  }
  if(st.armed && !fired.arm)  fired.arm ={scroll:s,u:+u.toFixed(3),panelTop:top};
  if(st.swap  && !fired.swap) fired.swap={scroll:s,u:+u.toFixed(3),panelTop:top};
}
scrollTo(0, max0); await raf();
for(let i=0;i<20;i++) await raf();
const rB=col.getBoundingClientRect();
await new Promise(r=>setTimeout(r,2600));
return {maxScroll:max0, docHeight:document.documentElement.scrollHeight, vh,
        spacerHeight:getComputedStyle(document.querySelector('.footer')).height,
        firedAt:fired,
        atVeryBottom:{panelTop:Math.round(rB.top), panelBottom:Math.round(rB.bottom),
                      scrollLeftPastLanding:Math.round(rB.bottom-vh)},
        endState:window.FOOT.state(), fieldTravel:field};
