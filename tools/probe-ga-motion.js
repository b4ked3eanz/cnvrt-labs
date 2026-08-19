/* The travel. Walks the page and checks three things that are easy to assert
   and easy to get wrong:

     1. the storyboard's OWN second frame is actually reproduced — at the scroll
        where --sec2-y is 1332.8 the asset must be at rotation -135 and its
        centre at frame y 1279.9, both to the tenth;
     2. the asset moves at 150% of the section, measured in SCREEN px, across
        the LANDED boundary as well as before it;
     3. it does not stop at the button — rotation keeps going positive and the
        centre keeps rising after the anchor.

   Geometry is read off getBoundingClientRect and the computed matrix, not off
   the custom properties, so it measures what actually rendered. */
const raf = () => new Promise(r => requestAnimationFrame(r));

const sec  = document.getElementById('offerings');
const base = document.querySelector('.glasset__l');
const frame = document.querySelector('.offerings__frame');
const secTop = Math.round(sec.getBoundingClientRect().top + scrollY);

// rotation out of the live transform matrix; the box is square so the bbox
// alone cannot tell -135 from +135.
function state() {
  const m = new DOMMatrix(getComputedStyle(base).transform);
  const rot = Math.atan2(m.b, m.a) * 180 / Math.PI;
  const b = base.getBoundingClientRect();          // rotated bbox, screen px
  const f = frame.getBoundingClientRect();
  return {
    sec2y: +getComputedStyle(sec).getPropertyValue('--sec2-y').trim().replace('px',''),
    rot: +rot.toFixed(3),
    cxScreen: +(b.left + b.width / 2).toFixed(2),
    cyScreen: +(b.top + b.height / 2).toFixed(2),
    frameTop: +f.top.toFixed(2),
    bboxSide: +b.width.toFixed(2)
  };
}
async function at(y) {
  scrollTo(0, y);
  for (let i = 0; i < 60; i++) await raf();       // let SY ease all the way out
  const s = state();
  s.scrollY = y;
  s.cyInFrame = +(s.cyScreen - s.frameTop).toFixed(2);
  return s;
}

const out = { secTop, samples: [] };

// the storyboard's second frame: sec2-y == 1332.8  =>  scrollY = secTop-1332.8
out.storyboardFrame2 = await at(Math.round(secTop - 1332.8));
// the anchor: sec2-y == 0
out.anchor = await at(secTop);
// past it, into the LANDED phase
out.past = await at(secTop + 900);
out.end  = await at(document.documentElement.scrollHeight - innerHeight);

for (const y of [0, 400, 800, 1200, secTop, secTop + 600, secTop + 1200, secTop + 1800]) {
  out.samples.push(await at(Math.min(y, document.documentElement.scrollHeight - innerHeight)));
}

/* The 150%: how far the asset moves on screen per px the SECTION moves on
   screen. Sampled inside the arrival phase and again inside LANDED, because
   the section changes speed at the boundary and the asset must change with it
   rather than against raw scroll. */
const a1 = await at(secTop - 600), a2 = await at(secTop - 200);
const b1 = await at(secTop + 400), b2 = await at(secTop + 800);
out.ratioArriving = +(((a2.cyScreen - a1.cyScreen) / (a2.frameTop - a1.frameTop))).toFixed(4);
out.ratioLanded   = +(((b2.cyScreen - b1.cyScreen) / (b2.frameTop - b1.frameTop))).toFixed(4);
return out;
