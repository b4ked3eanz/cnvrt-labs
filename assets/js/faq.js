/* ============================================================================
   SECTION 5 — FAQ: the construction, the draw-on, and the rows.

   The construction is GENERATED from the measured geometry, the way sections 2
   and 4 generate theirs — nothing here is a traced vector. Every coordinate is
   frame-local out of `ref/faq-probe.txt`:

     verticals   x 260,  y -60 .. 1166   (Line 261, 1226 tall: it starts ABOVE
                                          the frame and runs past its bottom)
                 x 720,  y -60 .. 1137   (Line 267, 1197 tall)
                 x 1660, y -60 .. 1086   (Line 284, 1146 tall)
     horizontals y 219, x  720 .. 1660   (Line 287, 940 wide)
                 y 221, x  260 ..  720   (Line 266, 460 wide)
                 y 276, x -310 ..  720   (Line 268, 1030 wide — off-frame left)
                 y 343, x  260 ..  720   (Line 265, 460 wide)
     marks       6x6 unions at (260,222) (260,276) (260,343)
                              (720,222) (720,276) (720,343)   — centres
     arc         Ellipse 30, 2130 diameter at (-344, 342)

   THE FIRST PASS BUILT THREE OF THE SEVEN LINES and the pixel-diff against
   Figma's own render found the other four. They are not decoration: every one
   of the six marks sits on a crossing, and three of those crossings only exist
   once Line 267 and Line 287 are present. A mark floating on nothing is what
   should have said the line was missing before the diff did.

   THE ARC'S CENTRE IS NOT TRANSCRIBED, it is derived and then checked: a 2130
   circle at (-344, 342) has its centre at (-344 + 1065, 342 + 1065) = (721,
   1407) with r = 1065. 721 is the inner vertical at x 720 to within a pixel,
   which is what says the circle was placed against the column and not by eye.

   THE DRAW-ON IS SECTION 2'S, in three phases and by the same mechanism:
   the strokes draw in behind a dash offset, the marks pop once the lines have
   arrived, and then the gradient field settles — the outer stop down to 8% and
   the inner one up, so the construction rests dim and lifts under the cursor.
   ==========================================================================*/
(function () {
var root = document.getElementById('faqCol');
if (!root) return;

var NS = 'http://www.w3.org/2000/svg';
function mk(t, a) {
  var e = document.createElementNS(NS, t);
  for (var k in a) e.setAttribute(k, a[k]);
  return e;
}

var W = 1920, H = 1013;
/* Every line in the file, in the file's own names and its own frame-local
   numbers. Nothing here is rounded and nothing is inferred from the render. */
/* EMPTY UNDER FIN. 969:1075 ("studio + faq") draws Line 261, Line 283/267 and
   Line 284 as three SINGLE nodes 1778 tall, spanning the whole combined
   section, so studio.js now owns all three at full length — see the note beside
   its VERTS. Kept here for reference.html, where the two halves are still two
   sections and this panel still draws its own.

   They could not simply be left in place under FIN: this panel drew them SOLID
   while studio draws them dashed 4/5 and 4/6, on a separate reveal, a separate
   schedule and a separate opacity field. Overlaid on studio's full-length
   three, the bottom half of every vertical would be a solid line laid over a
   dashed one. */
var VLINES = document.documentElement.hasAttribute('data-fin') ? [] : [
  { x:  260, y0: -60, y1: 1166 },   /* Line 261 */
  { x:  720, y0: -60, y1: 1137 },   /* Line 267 */
  { x: 1660, y0: -60, y1: 1086 }    /* Line 284 */
];
var HLINES = [
  { y: 219, x0:  720, x1: 1660 },   /* Line 287 — reads as the rule over row 1,
                                       and is why the rows carry NO top border */
  { y: 221, x0:  260, x1:  720 },   /* Line 266 */
  { y: 276, x0: -310, x1:  720 },   /* Line 268 — runs off the frame's left edge */
  { y: 343, x0:  260, x1:  720 }    /* Line 265 */
];
var ARC  = { cx: 721, cy: 1407, r: 1065 };
var MARKS = [[260,222],[260,276],[260,343],[720,222],[720,276],[720,343]];
/* the file's own 6x6 union, top-left origin — the same path the hero tiles */
var CROSS_D = 'M3.42871 2.57227H6V3.42871H3.42871V6H2.57129V3.42871H0V2.57227H2.57129V0H3.42871V2.57227Z';

/* THE ELLIPSE IS AN ARC, AND ONLY THE REST API SAYS SO. `Ellipse 30` carries
   arcData { startingAngle: 3PI/2, endingAngle: PI, innerRadius: 1 } — a sweep
   from the circle's TOP (721, 342) round to its LEFT (-344, 1407), which is the
   upper-left quadrant and nothing else. The probe dump does not print arcData
   and the screenshot cannot show you an absence, so the first pass drew the
   whole visible circle and put a second branch straight across the accordion.
   Figma's own render has no ink there at all: sampled on the ideal circle at
   x = 800/1000/1200/1600 it reads 20, the panel's flat #141414.

   Only the visible span is emitted, for the reason section 4 records: a whole
   circle is thousands of px of path the rasteriser culls, and getTotalLength()
   on it makes the draw-on stagger meaningless. */
function arcPath() {
  var pts = [], x;
  for (x = -20; x <= ARC.cx; x += 8) {         /* x <= cx IS the quadrant */
    var dx = x - ARC.cx;
    if (Math.abs(dx) > ARC.r) continue;
    var y = ARC.cy - Math.sqrt(ARC.r * ARC.r - dx * dx);
    if (y < -80 || y > H + 80) continue;
    pts.push((pts.length ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1));
  }
  /* land exactly on the apex rather than 5px short of it */
  if (pts.length) pts.push('L' + ARC.cx.toFixed(1) + ' ' + (ARC.cy - ARC.r).toFixed(1));
  return pts.join(' ');
}

var svg = mk('svg', { 'class': 'faq__cons', id: 'faqCons',
                      viewBox: '0 0 ' + W + ' ' + H,
                      preserveAspectRatio: 'none', 'aria-hidden': 'true' });

/* THE FIELD. One gradient the whole construction is masked by, so the settle
   and the cursor lift are one value each rather than a rule per element. */
var defs = mk('defs', {});
/* r 460, not 760. Section 2's spot is 300 in a 1400-wide viewBox — 21% of the
   width — and at 760 in 1920 this was 40%, wide enough that the whole
   construction sat inside the inner stop and neither the settle to 8% nor the
   cursor read as anything. */
var grad = mk('radialGradient', { id: 'faqField', gradientUnits: 'userSpaceOnUse',
                                  cx: '960', cy: '500', r: '460' });
grad.appendChild(mk('stop', { offset: '0',   'class': 'faqcons__stop faqcons__stop--in' }));
grad.appendChild(mk('stop', { offset: '1',   'class': 'faqcons__stop faqcons__stop--out' }));
defs.appendChild(grad);
var mask = mk('mask', { id: 'faqFieldMask', maskUnits: 'userSpaceOnUse',
                        x: '-200', y: '-200', width: W + 400, height: H + 400 });
mask.appendChild(mk('rect', { x: '-200', y: '-200', width: W + 400, height: H + 400,
                              fill: 'url(#faqField)' }));
defs.appendChild(mask);
svg.appendChild(defs);

var geo = mk('g', { mask: 'url(#faqFieldMask)' });

/* ---- the strokes, in draw order ----------------------------------------- */
var STEPS = [];
function line(d, delay) {
  var p = mk('path', { d: d, 'class': 'faqcons__line' });
  geo.appendChild(p);
  STEPS.push({ el: p, delay: delay });
  return p;
}

/* Outward-in and overlapping on purpose, section 2's own order: the verticals
   carry the column, the horizontals grow off them, the arc lands last. */
/* THE HALF PIXEL, AND IT IS WHY THESE LOOKED DISPLACED AND SOFT.

   A 1px stroke centred on an integer coordinate straddles two device pixels and
   renders at half strength in both — measured, each vertical came out as two
   columns of 29 where Figma has one column of 67. Centred on x+0.5 it lands on
   exactly one column: 260.5 -> column 260, 720.5 -> 720, 1660.5 -> 1660, which
   is where Figma puts all three. The horizontals are the same story: 219.5 ->
   row 219, 276.5 -> row 276, both Figma's own.

   And it is the SAME convention studio.js uses for its verticals. It was not
   before, so the three columns the two frames share — 260, 720, 1660 — were
   half a pixel apart across the seam and visibly jogged where the panels meet. */
VLINES.forEach(function (v, i) {
  line('M' + (v.x + 0.5) + ' ' + v.y0 + 'L' + (v.x + 0.5) + ' ' + v.y1, i * 170);
});
HLINES.forEach(function (h, i) {
  line('M' + h.x0 + ' ' + (h.y + 0.5) + 'L' + h.x1 + ' ' + (h.y + 0.5), 560 + i * 190);
});
line(arcPath(), 1320);

/* ---- the marks ----------------------------------------------------------- */
var marksG = mk('g', { 'class': 'faqcons__marks' });
var marks = [];
MARKS.forEach(function (m) {
  /* the union's own path is drawn from a top-left origin, so the centre is -3 */
  var g = mk('g', { transform: 'translate(' + (m[0] - 3) + ' ' + (m[1] - 3) + ')' });
  var mp = mk('path', { d: CROSS_D, 'class': 'faqcons__mark' });
  g.appendChild(mp);
  marksG.appendChild(g);
  marks.push(mp);
});
svg.appendChild(geo);
/* AFTER geo and OUTSIDE its mask. In the file the marks are #D9D9D9 at full
   strength — they are not construction lines and do not carry the lines'
   20%/8%. Inside the field they measured 36 against Figma's 217 and read as
   absent. offerings.js records the same correction; this file had regressed it. */
svg.appendChild(marksG);
root.insertBefore(svg, root.firstChild);

/* ---- the draw-on --------------------------------------------------------- */
var LAST = 0;
STEPS.forEach(function (s) {
  var len = 0;
  try { len = s.el.getTotalLength(); } catch (e) { len = 2400; }
  if (!len || !isFinite(len)) len = 2400;
  /* SECTION 2'S PACE. This was briefly cut to ~980ms on the theory that the
     construction was arriving late; the lateness was the GATE, and a faster
     draw only made the growth harder to see. Long enough that each line
     visibly grows, and staggered above so they arrive one by one. */
  var dur = Math.max(700, Math.min(1500, len * 1.1));
  s.len = len;                       /* KEEP IT — see reset() */
  s.el.style.strokeDasharray  = len + ' ' + len;
  s.el.style.strokeDashoffset = len;
  s.trans = 'stroke-dashoffset ' + dur + 'ms cubic-bezier(.22,1,.36,1) ' +
            s.delay + 'ms';
  s.el.style.transition = s.trans;
  LAST = Math.max(LAST, dur + s.delay);
});

/* THE MARKS WAIT FOR THE LINES. `is-marked` is added the moment the draw
   starts — as it is in section 2 — and the per-element transition delay is what
   holds each one back. Without a delay they popped on frame one, before a
   single line had grown, and the whole point of a mark is that it lands on a
   crossing that already exists. Derived from the strokes' own tail so changing
   a duration above carries. */
marks.forEach(function (el, i) {
  var d = Math.max(300, LAST - 520) + i * 70;
  el.__trans = 'opacity 420ms ease ' + d + 'ms, transform 420ms ' +
               'cubic-bezier(.34,1.56,.64,1) ' + d + 'ms';
  el.style.transition = el.__trans;
  LAST = Math.max(LAST, d + 420);
});

var settleTimer = null, playing = false;
function play() {
  if (playing) return;
  playing = true;
  root.classList.remove('is-settled');
  root.classList.add('is-drawing');       /* the glow, while they grow */
  /* two frames, not one: the dash offset has to be committed as a style before
     the transition can run from it. Section 2 records the same pair. */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      STEPS.forEach(function (s) { s.el.style.strokeDashoffset = '0'; });
      root.classList.add('is-marked');
    });
  });
  clearTimeout(settleTimer);
  settleTimer = setTimeout(function () {
    root.classList.remove('is-drawing');
    root.classList.add('is-settled');
  }, LAST + 60);
}
function reset() {
  if (!playing) return;
  playing = false;
  clearTimeout(settleTimer);
  root.classList.remove('is-drawing', 'is-marked', 'is-settled');
  STEPS.forEach(function (s) {
    /* THIS IS WHY THE CONSTRUCTION ONLY EVER DREW ONCE.

       It used to read the length back out of the element's own style —
       `s.el.style.strokeDasharray.split(' ')[0]`. The value was written as
       "1226 1226" but the browser normalises the inline string to
       "1226, 1226", so the split returned **"1226,"** with the comma attached.
       That is not a valid <length>, the assignment was silently dropped, and
       the offset stayed at 0. So the rewind never rewound: the panel drew on
       its first arrival and every later approach found it already complete,
       with nothing to watch. Combined with a gate that opened while the panel
       was still a sliver at the bottom of the screen, the draw had already
       happened, off screen, once, forever.

       The length is kept on the step where it was computed. Nothing is parsed
       back out of a style string. studio.js already did it this way. */
    s.el.style.transition = 'none';
    s.el.style.strokeDashoffset = s.len;
  });
    /* THE MARKS HAVE TO LOSE THEIR DELAY TO REWIND. Their transition carries a
       long delay so they pop after the lines land — and that delay applies to
       the way OUT as well, so removing `is-marked` left them at full opacity
       for the whole delay, by which time the replay had already put the class
       back. They never visibly reset. Transition off, snap to 0, back on. */
  marks.forEach(function (el) { el.style.transition = 'none'; });
  /* Flush the "none" ONCE before the real transitions go back on, or the
     browser coalesces both writes and nothing re-animates. studio.js does the
     same and for the same reason; doing it per element would force eight
     layouts instead of one. */
  void svg.getBoundingClientRect().width;
  STEPS.forEach(function (s) { s.el.style.transition = s.trans; });
  marks.forEach(function (el, i) { el.style.transition = el.__trans; });
}

/* THE TRIGGER IS THE PANEL'S OWN TOP EDGE, read off --sec2-y rather than an
   observer: this panel is inside a position:fixed stage, so an IntersectionObserver
   reports the stage's intersection, not the panel's. Section 4 hit exactly this
   and records it. A quarter of the panel on screen starts the draw; fully gone
   rewinds it, so a nudge inside the section never restarts a draw mid-flight. */
var STAGE_Y = 3274;                  /* 2450 + studio's own 824 — see faq.css */
var offRoot = document.querySelector('.offerings');
function stageY() {
  /* offerings.js publishes this every frame alongside the CSS write. Reading
     it back with getComputedStyle forces a full style recalc, per reader, per
     frame — see the note at the top of offerings.js. */
  return (window.SEC2 && window.SEC2.y) || 0;
}
/* FIN: studio's mark has been taken and this panel has not yet gone past. See
   the listener at the bottom of the file. */

function onScroll() {
  var v = stageY(), vh = window.innerHeight || 1080;
  var top = v + STAGE_Y, bottom = top + 1013;
  var shown = Math.min(bottom, vh) - Math.max(top, 0);
  /* 40% of the panel on screen — section 2's own rule, and studio.js records
     why at length: 25% fired late, 8% fired while the panel was still a sliver
     at the bottom of the screen and the whole draw was over before it was in
     front of anyone. */
  /* ONCE PER RELOAD, AND THERE IS NO REWIND AT ALL. "make sure the construction
     animations load only once per reload."

     What was here was a two-part rewind — `bottom <= 0` for the panel having
     gone past and `top >= vh && !marked` for it not having arrived — and the
     split existed to stop the second half undoing studio's broadcast on the
     frame it fired. Both halves are gone with the rewind, and so is `marked`,
     which had no other reader.

     THE HISTORY IS WORTH KEEPING even though the code is not, because it is
     what the gate below is shaped by: under FIN studio's mark lands while this
     panel is still a whole viewport below the fold — measured, its top at 1333
     against a 900 viewport — so an undivided rewind called reset() on the next
     SY frame and every frame after, and the construction still first appeared
     at scroll 16120 against the 16200 it was supposed to. There is nothing left
     to undo it now, from here or from studio.

     offerings.js made the same change first and its note carries the
     instruction verbatim; studio.js's onScroll carries it too. Three panels,
     one rule: the construction draws when the section arrives and stays drawn. */
  if (shown > 1013 * 0.40) play();
}
/* ONE DRIVER, NOT TWO. SY already runs this every frame while the page is
   moving — a scroll event kicks its loop — so a native scroll listener beside
   it ran the whole handler a second and third time per frame at trackpad
   rates. The listener stays as the fallback for a page without scroll.js. */
if (window.SY && window.SY.sub) window.SY.sub(onScroll);
else addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ------------------------------------------------------ STUDIO'S MARK, TAKEN --
   `<html data-fin>` only. Studio and this panel are one section in the file, so
   this construction draws on STUDIO's gate rather than on its own — the same
   arrangement work takes from offerings, and the note in studio.js's play()
   states the geometry.

   THE GATE ABOVE IS KEPT, and deliberately, in two directions:

     play()  early-returns while `playing`, so studio's mark and this panel's
             own 40% test cannot double-fire. The local test is then a FALLBACK
             — a reload that lands the page already below studio never sees the
             broadcast, and without it this construction would never draw at
             all.

     NEITHER PANEL REWINDS ANY MORE, which retires the second half of this note
             rather than contradicting it. It used to read "reset() stays LOCAL"
             — studio rewinds when studio is fully gone, which is while this
             panel is centre screen, so following studio's reset would have
             rewound a construction you were looking at. Both rewinds are gone;
             the constructions draw once per reload. */
if (document.documentElement.hasAttribute('data-fin')) {
  document.addEventListener('cnvrt:cons2', play);
}

/* ---- the rows ------------------------------------------------------------
   ONE OPEN AT A TIME. The height is the only animated value; the answer is laid
   out at full size from the first frame and the row's own overflow is what
   hides it, which is the pricing stack's construction and the file's own. */
var rows = [].slice.call(root.querySelectorAll('.faq__row'));
function openRow(row) {
  rows.forEach(function (r) {
    var on = r === row;
    r.classList.toggle('is-open', on && !r.classList.contains('is-open'));
  });
  /* the toggle above flips the clicked row and clears the rest; re-read so the
     aria state cannot disagree with the class */
  rows.forEach(function (r) {
    var on = r.classList.contains('is-open');
    var b = r.querySelector('.faq__q');
    if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
  });
}
rows.forEach(function (r) {
  r.addEventListener('click', function () { openRow(r); });
  r.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openRow(r); }
  });
  /* THE HOVER REVEAL. The site's own text reveal, fired per row rather than
     per section: the question re-resolves under the cursor. textreveal.js owns
     the effect; this only says when. */
  r.addEventListener('pointerenter', function () {
    if (window.TR && window.TR.play) window.TR.play(r.querySelector('.faq__q'));
  });
});

/* ---- the cursor spotlight -----------------------------------------------
   Section 2's, and the faq had the field but nothing moving it. Lazy on
   purpose: scroll and resize only invalidate the cached rect and the read
   happens inside pointermove, which is not the scroll path. */
var spotBox = null;
function spotInvalidate() { spotBox = null; }
addEventListener('resize', spotInvalidate, { passive: true });
addEventListener('scroll', spotInvalidate, { passive: true });
root.addEventListener('pointermove', function (e) {
  if (!spotBox || !spotBox.width) spotBox = svg.getBoundingClientRect();
  if (!spotBox.width || !spotBox.height) return;
  grad.setAttribute('cx', ((e.clientX - spotBox.left) * (W / spotBox.width)).toFixed(1));
  grad.setAttribute('cy', ((e.clientY - spotBox.top) * (H / spotBox.height)).toFixed(1));
}, { passive: true });

/* the usual debug hook, the shape every module here has */
window.FAQ = {
  state: function () {
    return { playing: playing, marked: root.classList.contains('is-marked'),
             settled: root.classList.contains('is-settled'),
             open: rows.map(function (r) { return r.classList.contains('is-open'); }),
             top: +(stageY() + STAGE_Y).toFixed(1) };
  },
  play: play, reset: reset
};
})();
