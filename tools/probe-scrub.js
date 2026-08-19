/* The settle as a scrub: walk the scroll and report scale against position, so
   the curve can be read off rather than assumed. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const off = document.getElementById('offerings');
const col = document.getElementById('wkCol');
const secTop = off.getBoundingClientRect().top + window.scrollY;
const out = [];
for (let dy = -400; dy <= 2000; dy += 150) {
  window.scrollTo(0, Math.round(secTop + dy));
  for (let i = 0; i < 30; i++) await raf();
  const st = window.WK.state();
  const m = getComputedStyle(document.getElementById('wkDev')).transform.match(/matrix\(([\d.]+)/);
  out.push({ dy, colTop: Math.round(col.getBoundingClientRect().top),
             p: st.devP, scale: m ? +(+m[1]).toFixed(4) : null,
             drawn: st.drawn, revealed: st.revealed,
             clip: getComputedStyle(document.querySelector('.work__devclip')).clipPath.slice(0, 34) });
}
return { devStart: window.WK.state().devStart, rows: out };
