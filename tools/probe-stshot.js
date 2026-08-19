/* Park the panel top at screen 0 (so the band is at 252) and hold the ladder
   at a chosen focus, then wait for every transition to land. #u= picks the
   focus, #d= overrides the scroll. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const sp = document.getElementById('studio');
const top = sp.getBoundingClientRect().top + window.scrollY;
window.scrollTo(0, Math.round(top + (+(H.get('d') || -1080))));
for (let i = 0; i < 90; i++) await raf();
await new Promise(r => setTimeout(r, 3500));      // let the draw-on settle
window.ST.park(+(H.get('u') || 0));
await new Promise(r => setTimeout(r, 1400));      // let the re-pop land
for (let i = 0; i < 20; i++) await raf();
const col = document.getElementById('stCol');
return { u: +(H.get('u') || 0), state: window.ST.state(), hud: window.ST.hud(),
         panelTop: +col.getBoundingClientRect().top.toFixed(1),
         settled: col.classList.contains('is-settled') };
