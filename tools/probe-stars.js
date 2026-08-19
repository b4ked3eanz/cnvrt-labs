while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));
const out = { errors: [] };

/* land the footer */
scrollTo(0, document.documentElement.scrollHeight); await raf();
for (let i = 0; i < 20; i++) await raf();
await wait(7000);                       /* the beats: swap 600 + gap 300 + planet */

const zone = document.getElementById('footZone');
const cta  = document.getElementById('footCta');
const stars = document.querySelector('#ftrStars') || document.querySelector('canvas[id*="tar"]');
const lens  = document.querySelector('#ftrLens')  || document.querySelector('canvas[id*="ens"]');
out.present = { zone: !!zone, cta: !!cta, stars: !!stars, lens: !!lens,
                ctaParentIsZone: !!(cta && zone && cta.parentElement === zone),
                STARS: typeof window.FTR_STARS, LENS: typeof window.FTR_LENS };
if (!zone) return out;

const zr = zone.getBoundingClientRect(), cr = cta.getBoundingClientRect();
out.boxes = { zone: [zr.x, zr.y, zr.width, zr.height].map(n => +n.toFixed(1)),
              cta:  [cr.x, cr.y, cr.width, cr.height].map(n => +n.toFixed(1)),
              zonePE: getComputedStyle(zone).pointerEvents };

const snap = tag => ({ tag,
  html: document.documentElement.className,
  stars: window.FTR_STARS ? window.FTR_STARS.state() : null,
  lens:  window.FTR_LENS  ? window.FTR_LENS.state()  : null });

out.rest = snap('rest');

/* pixels actually lit on the starfield canvas */
function lit(cv) {
  if (!cv) return null;
  try {
    const g = cv.getContext('webgl2', { preserveDrawingBuffer: true }) ||
              cv.getContext('webgl',  { preserveDrawingBuffer: true });
    if (!g) return 'no-ctx';
    const w = cv.width, h = cv.height, px = new Uint8Array(w * h * 4);
    g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
    let n = 0;
    for (let i = 0; i < px.length; i += 4)
      if (px[i] > 8 || px[i + 1] > 8 || px[i + 2] > 8) n++;
    return n;
  } catch (e) { return 'err:' + e.message; }
}

const ev = (el, t) => el.dispatchEvent(new PointerEvent(t, {
  bubbles: false, cancelable: true, clientX: 0, clientY: 0, pointerType: 'mouse' }));

/* ---- enter the zone ---- */
ev(zone, 'pointerenter');
await wait(60);  out.zone060 = snap('zone+60ms');
await wait(500); out.zone560 = snap('zone+560ms');
await wait(700); out.zoneSettled = snap('zone settled ~1.2s');
out.litOnHover = lit(stars);

/* ---- arm the warp ---- */
ev(cta, 'pointerenter');
await wait(1200);
out.warp = snap('cta held 1.2s');

/* ---- release the CTA, stay in the zone ---- */
ev(cta, 'pointerleave');
await wait(1600);
out.relax = snap('cta released 1.6s');

/* ---- leave the zone ---- */
ev(zone, 'pointerleave');
await wait(1600);
out.closed = snap('zone left 1.6s');
await wait(2500);
out.idle = snap('idle +2.5s');
out.litAfter = lit(stars);
return out;
