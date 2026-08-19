/* Land the STUDIO panel's top at screen 0, let the draw-on finish, and clip its
   own 824 for a diff against `ref/951-2879-figma.png`. Same walk probe-faq.js
   uses: the stage travels at 0.60, so a scroll step moves the panel 0.6 of it. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('stCol');
const max = document.documentElement.scrollHeight - innerHeight;
let hit = 0;
for (let s = 0; s <= max; s += 300) {
  scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top <= 0) { hit = s; break; }
}
for (let s = hit; s >= 0; s -= 20) {
  scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top >= 0) { hit = s; break; }
}
/* LAND ON A WHOLE PIXEL. The stage travels at 0.60 of scroll, so most scroll
   positions put the panel on a fractional viewport y — and a 1px construction
   stroke there renders across two rows at half strength. Measured that way a
   4px dash reads as 6 and every rule looks 1px thick and 1px low, which is a
   measurement artefact and not the build. Scan for the scroll whose panel top
   is closest to an integer before shooting anything. */
let best = hit, bestErr = 9;
for (let s = Math.max(0, hit - 30); s <= hit + 30; s++) {
  scrollTo(0, s); await raf();
  const t = col.getBoundingClientRect().top;
  const err = Math.abs(t - Math.round(t));
  if (t >= -1 && err < bestErr) { bestErr = err; best = s; }
}
hit = best;
scrollTo(0, hit);
for (let i = 0; i < 60; i++) await raf();
await new Promise(r => setTimeout(r, 3000));      // let the draw-on settle
for (let i = 0; i < 30; i++) await raf();

/* and then SNAP the last fraction off. The stage's 0.60 travel means the
   reachable panel tops are 0.2px apart, so no scroll lands it exactly on a
   whole pixel; the residual is pushed out with a translate on the panel itself
   so the shot measures the BUILD rather than the sampling. */
{ const t0 = col.getBoundingClientRect().top;
  col.style.transform = 'translateY(' + (Math.round(t0) - t0).toFixed(3) + 'px)';
  for (let i = 0; i < 4; i++) await raf(); }
/* PARK THE LADDER ON THE LINE FIGMA'S FRAME SHOWS. 951:2879 is authored with
   `Thinks like a partner.` focused — 35.2/47.52 against the other two at
   32/43.2 — so a diff taken at whatever focus the scroll happens to give
   compares two different states and reads as a type error. u=0.5 is the middle
   beat. */
if (window.ST && window.ST.park) { window.ST.park(0.5);
  await new Promise(r => setTimeout(r, 1200)); for (let i=0;i<20;i++) await raf(); }
const r = col.getBoundingClientRect();
window.__clip = { x: 0, y: Math.round(scrollY + Math.max(0, r.top)), w: 1920, h: 824 };
const paths = [...col.querySelectorAll('.stcons__line, .stcons__vert, [class*="stcons"]')]
  .filter(e => e.tagName === 'path')
  .map(p => { const b = p.getBBox();
    return [p.getAttribute('class'), Math.round(b.x), Math.round(b.y),
            Math.round(b.width), Math.round(b.height)]; });
return { scroll: hit, colTop: +r.top.toFixed(1), colH: +r.height.toFixed(1),
         settled: col.classList.contains('is-settled'),
         state: window.ST && window.ST.state ? window.ST.state() : null,
         paths };
