/* pxenv.js park/unpark churn past the end of the envelope beat.
   draw() gates on `raw <= 0` BEFORE resize(), but the alpha gate that actually
   ends the beat is checked AFTER unpark()+resize() — so once alpha hits 0 the
   canvas is un-parked, measured and re-parked on every single frame for the
   rest of the document. Counted here off the real display toggles. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
{ let last=-1, stable=0, t0=Date.now();
  while (Date.now()-t0 < 60000){ const h=document.documentElement.scrollHeight;
    const ok = window.PXE && window.SY && document.readyState==='complete'
      && !document.documentElement.classList.contains('is-loading') && h-innerHeight>15000;
    if (ok && h===last){ if(++stable>=6) break; } else stable=0;
    last=h; await new Promise(r=>setTimeout(r,250)); } }
const max = document.documentElement.scrollHeight - innerHeight;
if (max < 15000) return { ERROR:'not settled max='+max };

const cv = document.querySelector('#pxenv, canvas.pxenv, #pxEnv') ||
  [].slice.call(document.querySelectorAll('canvas')).find(c => /px/i.test(c.id || c.className));
const raf = () => new Promise(r => requestAnimationFrame(r));

async function band(from, to){
  let toggles = 0, frames = 0, lastDisp = null, live = 0;
  scrollTo(0, from); await raf(); await new Promise(r=>setTimeout(r,800));
  let stop = false;
  (function t(){ if (stop) return;
    frames++;
    const st = window.PXE.state();
    if (st.live) live++;
    if (lastDisp !== null && st.live !== lastDisp) toggles++;
    lastDisp = st.live;
    requestAnimationFrame(t); })();
  await new Promise(res => { let y = from;
    const iv = setInterval(() => { y += 24;
      if (y >= to) { scrollTo(0,to); clearInterval(iv); setTimeout(res,200); }
      else scrollTo(0,y); }, 16); });
  stop = true;
  return { from, to, frames, liveFrames: live, parkUnparkToggles: toggles,
           togglesPerFrame: +(toggles/frames).toFixed(2),
           stateAtEnd: window.PXE.state() };
}
const out = [];
out.push(await band(14087, 16400));   /* the envelope itself */
out.push(await band(16400, 19298));   /* faq + footer, well past it */
out.push(await band(0, 1217));        /* hero, well before it */
return { canvas: cv ? (cv.id || cv.className) : 'not found', bands: out };
