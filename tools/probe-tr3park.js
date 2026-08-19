/* Park section 3's reveal at any fraction of its staggered timeline. #p=0..1 */
const raf = () => new Promise(r => requestAnimationFrame(r));
const H = new URLSearchParams(location.hash.slice(1));
const p = H.has('p') ? +H.get('p') : 0.45;
const off = document.getElementById('offerings');
const PIN = off.getBoundingClientRect().top + window.scrollY + 1800;
window.scrollTo(0, Math.round(PIN + 200));
for (let i = 0; i < 120; i++) await raf();
await new Promise(r => setTimeout(r, 2200));
for (let i = 0; i < 20; i++) await raf();
window.TR3.park(p);
for (let i = 0; i < 6; i++) await raf();
return { p, state: window.TR3.state(), get: +window.TR3.get().toFixed(3) };
