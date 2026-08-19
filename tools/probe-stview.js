/* Scroll so studio's panel is centred on screen, then report where it landed.
   Used as the eval step for band screenshots. */
const raf = () => new Promise(r => requestAnimationFrame(r));
const sp = document.getElementById('studio');
const off = document.querySelector('.offerings');
const top = sp.getBoundingClientRect().top + window.scrollY;
const H = new URLSearchParams(location.hash.slice(1));
const d = +(H.get('d') || 0);
window.scrollTo(0, Math.round(top + d));
for (let i = 0; i < 120; i++) await raf();
await new Promise(r => setTimeout(r, 1200));
for (let i = 0; i < 30; i++) await raf();
const col = document.getElementById('stCol');
const r = col.getBoundingClientRect();
return { scrollY: window.scrollY, spacerTop: Math.round(top), d,
         sec2y: getComputedStyle(off).getPropertyValue('--sec2-y').trim(),
         panelOnScreen: { top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1) },
         bandTopOnScreen: +(r.top + 252).toFixed(1) };
