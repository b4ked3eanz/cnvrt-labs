/* eval body for tools/shot.js — scheduler follow-ups, no pre-injection needed */
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function settle(){ let t=Date.now(); const H=document.documentElement;
  while(!H.classList.contains('is-loading')&&Date.now()-t<8000&&document.readyState!=='complete') await sleep(20);
  while(H.classList.contains('is-loading')&&Date.now()-t<40000) await sleep(50);
  while(document.documentElement.scrollHeight<=innerHeight&&Date.now()-t<20000) await sleep(50); }
await settle(); window.scrollTo(0,0); await sleep(1200);
const cv = document.querySelector('#pxenv, canvas#pxenv, .pxenv, canvas[id*="px"]') ||
           [].find.call(document.querySelectorAll('canvas'), c=>/px/i.test(c.id||c.className||''));
const maxScroll = (function(){ const y=scrollY; scrollTo(0,1e7); const p=scrollY; scrollTo(0,y); return p; })();
function canvases(){ return [].map.call(document.querySelectorAll('canvas'), c=>({id:c.id,cls:String(c.className).slice(0,30),display:getComputedStyle(c).display,w:c.width,h:c.height})); }
/* count display flips on every canvas over N frames at a given y */
async function sample(y, frames){
  scrollTo(0,y); await sleep(700);
  const cs=[].slice.call(document.querySelectorAll('canvas'));
  const prev=cs.map(c=>c.style.display), flips=cs.map(()=>0);
  let n=0, t0=performance.now();
  await new Promise(res=>{ (function tick(){ 
      cs.forEach((c,i)=>{ const d=c.style.display; if(d!==prev[i]){flips[i]++;prev[i]=d;} });
      if(++n>=frames) return res(); requestAnimationFrame(tick); })(); });
  const ms=performance.now()-t0;
  return { y, frames:n, ms:Math.round(ms),
           flips: cs.map((c,i)=>({id:c.id||c.className||c.tagName, flips:flips[i], display:getComputedStyle(c).display})).filter(o=>o.flips>0||o.display!=='none'),
           pxe: window.PXE&&window.PXE.state?window.PXE.state():null };
}
const out={ maxScroll, canvases:canvases(), samples:[] };
for (const y of [0, 2000, 5000, 9000, 11000, 13000, 15000, 17000, maxScroll]) out.samples.push(await sample(y,90));
/* footer loops: do they stop after scrolling away? */
scrollTo(0,maxScroll); await sleep(1500);
out.footerApis = { stars: !!window.FTR_STARS, lens: !!window.FTR_LENS,
                   starsState: window.FTR_STARS&&window.FTR_STARS.state?window.FTR_STARS.state():null,
                   lensState: window.FTR_LENS&&window.FTR_LENS.state?window.FTR_LENS.state():null };
return out;
