/* Every studio box against its Figma coordinate, in PANEL-LOCAL space — so it
   is independent of where the stage happens to be scrolled. */
const col = document.getElementById('stCol');
if (!col) return { error: 'no #stCol' };
const base = col.getBoundingClientRect();
const T = 252;                       // the band's top inside the 1080 panel
const rel = el => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: +(r.x - base.x).toFixed(2),
           y: +(r.y - base.y - T).toFixed(2),   // band-local
           w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
};
const EXPECT = {
  head:  { x: 260, y: 116, w: 424, h: 67 },
  alert: { x: 965, y: 135, w: 36,  h: 36 },
  note:  { x: 965, y: 191, w: 109, h: 16 },
  list:  { x: 965, y: 221, w: 505, h: 163.2 },
  /* Figma's own row tops (221 / 283.5 / 341 — an irregular 62.5/57.5 pitch,
     not an even 60) PLUS the deliberate 1px baseline nudge. See the margin
     note in studio.css: node coordinates and Figma's render disagree by 1px on
     these baselines, and the render is the arbiter. */
  line0: { x: 965, y: 222,   h: 43.2 },
  line1: { x: 965, y: 284.5, h: 43.2 },
  line2: { x: 965, y: 342,   h: 43.2 },
};
const L = document.querySelectorAll('.studio__line');
/* Measure the RESTING geometry: one line is always focused, and a focused span
   is scaled 1.1 so its rect is legitimately 47.52 tall and starts 2.16 higher.
   Strip the focus, measure, put it back — and check the 1.1x delta separately
   below, since that IS the spec and not an error. */
const wasFocus = [...L].findIndex(el => el.classList.contains('is-focus'));
/* transitions OFF for the measurement, or removing the class starts a 420ms
   ease instead of snapping and every reading is mid-flight */
[...L].forEach(el => { el.firstElementChild.style.transition = 'none'; });
[...L].forEach(el => el.classList.remove('is-focus'));
void document.body.offsetWidth;
const got = {
  head:  rel(document.querySelector('.studio__head')),
  alert: rel(document.querySelector('.studio__alert')),
  note:  rel(document.querySelector('.studio__note')),
  list:  rel(document.getElementById('stList')),
  /* the SPAN, not the slot — the span is the box Figma specifies (221/281/341
     at 43.2 tall); the slot is a 48-tall implementation detail that exists so
     the reveal never measures a scaled element. See studio.css. */
  line0: rel(L[0].firstElementChild), line1: rel(L[1].firstElementChild),
  line2: rel(L[2].firstElementChild),
};
const miss = {};
for (const k in EXPECT) {
  if (!got[k]) { miss[k] = 'MISSING'; continue; }
  for (const f in EXPECT[k]) {
    const d = got[k][f] - EXPECT[k][f];
    if (Math.abs(d) > 1) (miss[k] = miss[k] || {})[f] = { want: EXPECT[k][f], got: got[k][f], off: +d.toFixed(2) };
  }
}
/* the focus delta itself: every value in Figma's is exactly 1.1x */
const span = L[0].firstElementChild;
const restW = span.getBoundingClientRect().width;
L[wasFocus < 0 ? 0 : wasFocus].classList.add('is-focus');
void document.body.offsetWidth;
const f = L[0];
f.classList.add('is-focus');
void document.body.offsetWidth;
const focusW = span.getBoundingClientRect().width;
if (wasFocus !== 0) f.classList.remove('is-focus');
[...L].forEach(el => { el.firstElementChild.style.transition = ''; });

/* the panel's own placement on the stage, which is the other thing that can be
   wrong without any single box being wrong */
const frame = document.querySelector('.offerings__frame');
return {
  panel: { w: +base.width.toFixed(1), h: +base.height.toFixed(1),
           topOnStage: +(base.y - frame.getBoundingClientRect().y).toFixed(1) },
  stageH: +frame.getBoundingClientRect().height.toFixed(1),
  focusDelta: { rest: +restW.toFixed(2), focused: +focusW.toFixed(2),
                ratio: +(focusW / restW).toFixed(4), want: 1.1 },
  got, miss, ok: Object.keys(miss).length === 0,
};
