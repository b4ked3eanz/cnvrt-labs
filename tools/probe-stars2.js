const raf  = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const de = document.documentElement;

/* THE LOADER PINS THE DOCUMENT TO ONE VIEWPORT while it runs (5s floor), so a
   scroll issued before it lets go goes nowhere and the page reads as "never
   landed". Wait it out, then settle, THEN scroll — and re-assert, because the
   loader's own completion can reset scroll a frame after the class drops. */
while (de.classList.contains('is-loading')) await wait(100);
await wait(1200);
for (let i = 0; i < 6; i++) { scrollTo(0, de.scrollHeight); await raf(); await wait(120); }
for (let i = 0; i < 30; i++) await raf();
await wait(7000);                        /* swap 600 + gap 300 + planet 1200 + bar */

const zone = document.getElementById('footZone');
const cta  = document.getElementById('footCta');
const o = { scrollY: Math.round(scrollY), docH: de.scrollHeight, vh: innerHeight,
            foot: window.FOOT.state() };
const zr = zone.getBoundingClientRect(), cr = cta.getBoundingClientRect();
o.boxes = { zone: [zr.x, zr.y, zr.width, zr.height].map(n => +n.toFixed(1)),
            cta:  [cr.x, cr.y, cr.width, cr.height].map(n => +n.toFixed(1)),
            zonePE: getComputedStyle(zone).pointerEvents };

/* REAL HIT TEST — is the zone actually the thing under the cursor there? */
const at = (x, y) => { const e = document.elementFromPoint(x, y); return e ? (e.id || e.className || e.tagName) : null; };
o.hit = { zoneCentre: at(zr.x + zr.width / 2, zr.y + zr.height / 2),
          zoneCorner: at(zr.x + 12, zr.y + 12),
          ctaCentre:  at(cr.x + cr.width / 2, cr.y + cr.height / 2) };

const snap = t => ({ t, html: de.className,
  stars: window.FTR_STARS.state(), lens: window.FTR_LENS.state() });
const ev = (el, type) => el.dispatchEvent(new PointerEvent(type,
  { bubbles: false, cancelable: true, pointerType: 'mouse' }));

o.rest = snap('rest');
ev(zone, 'pointerenter'); await wait(1400); o.open = snap('zone 1.4s');
ev(cta,  'pointerenter'); await wait(1600); o.warp = snap('cta 1.6s');
ev(cta,  'pointerleave'); await wait(2000); o.relax = snap('cta out 2.0s');
ev(zone, 'pointerleave'); await wait(2500); o.closed = snap('zone out 2.5s');
return o;
