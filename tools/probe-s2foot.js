while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf=()=>new Promise(r=>requestAnimationFrame(r));
const max=document.documentElement.scrollHeight-innerHeight;
const off=document.querySelector('.offerings');
/* section 2 draws on its own IntersectionObserver at 40% of .offerings__col */
for(let s=0;s<=max;s+=200){ scrollTo(0,s); await raf();
  if(off.classList.contains('is-marked')) break; }
await new Promise(r=>setTimeout(r,3200));
const s2={classes:off.className,
  lines:document.querySelectorAll('.cons__line').length,
  marks:document.querySelectorAll('.cons__cross').length,
  markOpacity:+getComputedStyle(document.querySelector('.cons__cross')).opacity};
/* the footer's three states, by driving to each u */
const col=document.getElementById('footCol');
const seen={};
for(let s=0;s<=max;s+=120){ scrollTo(0,s); await raf();
  const u=+getComputedStyle(col).getPropertyValue('--f-u');
  if(u>0.05 && !seen.s1) seen.s1={u:+u.toFixed(2), cls:col.className};
  if(col.classList.contains('is-step2') && !seen.s2) seen.s2={u:+u.toFixed(2), cls:col.className};
  if(col.classList.contains('is-step3') && !seen.s3){ seen.s3={u:+u.toFixed(2), cls:col.className}; break; } }
return {section2:s2, footerSteps:seen, footer:window.FOOT?window.FOOT.state():null};
