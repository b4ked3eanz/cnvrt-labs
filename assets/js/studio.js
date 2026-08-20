/* ============================================================================
   SECTION 4 — "studio", Figma 903:15880.

   Two jobs, deliberately independent:

     1. the CONSTRUCTION — section 2's treatment with studio's coordinates.
        Same generator shape as offerings.js: reveal masks for the dashed lines
        (their dash channel is already spoken for), strokeDashoffset for the
        solid ones, an overlapping stagger, a glow while drawing, a settle.

     2. the FOCUS LADDER — which line of the list is focused, as a pure
        function of the stage's own position. NO PIN. Nothing here publishes to
        WORK_PIN and nothing clamps; studio is carried past by the same travel
        that carries every other panel, and the ladder just reads it.

   The ease pic (`image 11164`, cubic-bezier(0, .93, .15, 1.14)) belongs to job
   2 ONLY. The brief says so explicitly, and the construction uses the same
   curve section 2 uses.
   ==========================================================================*/
(function () {
  'use strict';

  var root = document.getElementById('stCol');
  if (!root) return;
  var NS = 'http://www.w3.org/2000/svg';

  /* ---- the math ----------------------------------------------------------
     Band-local coordinates throughout — the same numbers Figma shows inside
     903:15746 — lifted into panel space by T at the last moment. */
  /* THE BAND'S TOP. 252 was the old frame's; the file's studio frame is 824
     tall now (952:2990 / 951:2879) and the construction moved up 21px with it.
     MEASURED rather than nudged: the two horizontals land at absolute 324 and
     681, and HY below is band-local [93, 450], so T is 324 - 93 = 231 and 681 -
     450 = 231 agrees. The arcs agree independently — their measured centres are
     (960, -2981) and (960, 3983), so with r = 3304 the tangents fall at 323 and
     679, which is those same two rules. Three numbers, one answer, nothing
     dialled. Everything else here is band-local and rides T. */
  var T     = 231;                     // the band's top inside the panel
  var X0    = 260, X1 = 1660;          // the column, 1400 centred
  var HY    = [93, 450];               // the two horizontals
  /* THE THREE VERTICALS — and the file replaced a dashed RECT with them.
     `Line 261` at x 260 and `Line 284` at x 1660 both run y 59..824 dashed
     **4/5**; `Line 283` at x 720 runs y 59..917 dashed **4/6**, which is 93px
     PAST the frame's own bottom. That overrun is the point: the faq frame
     starts at 824 with its own x 720 vertical authored from y -60, so with the
     two frames flush the middle column is ONE unbroken line through the seam.

     There is no rectangle in the file any more. The old RECT put a horizontal
     at y 207 and another at 843 that Figma's render has no ink on at all, and
     its left and right edges ran 207..843 where the file's verticals run
     59..824. Band-local: 59 - 231 = -172, 824 - 231 = 593, 917 - 231 = 686. */
  /* FINHOPEFULLY: THE VERTICALS RUN THE WHOLE COMBINED SECTION.

     969:1075 is one frame, "studio + faq", 1920 x 1837, and it hoists Line 261
     (x 260), Line 283 (x 720) and Line 284 (x 1660) OUT of both sub-frames —
     each one a single node 1778 tall, y 59 to 1837, crossing the 824 seam.

     They were two halves before, and the halves did not match on any axis:
     this panel drew them dashed 4/5 and 4/6 while faq.js drew its own SOLID,
     with a separate reveal on a separate schedule and a separate opacity field.
     Even parked, the pattern changed where the panels met. So the faq's three
     are gone (see faq.js) and these are the only ones left — one path, one
     dash phase, one wipe, no seam to line up.

     1606 is band-local: the frame's own 1837 less T. */
  var FIN = document.documentElement.hasAttribute('data-fin');
  var VBOT = FIN ? 1606 : null;
  var VERTS = [
    { x:  260, y0: -172, y1: VBOT || 593, cls: 'stcons__vert--edge' },  /* Line 261 */
    { x:  720, y0: -172, y1: VBOT || 686, cls: ''                   },  /* Line 283 */
    { x: 1660, y0: -172, y1: VBOT || 593, cls: 'stcons__vert--edge' }   /* Line 284 */
  ];
  var ARC_R = 3304, ARC_CX = 960;      // the SAME circles section 3 uses

  /* Ellipse 29 sits ABOVE and touches y=92 with its lowest point; Ellipse 28
     sits BELOW and touches y=448 with its highest. The centres FOLLOW from the
     tangent, so neither is a transcribed number:

       A: centre (960,  92 - 3304) = (960, -3212), visible near its bottom
       B: centre (960, 448 + 3304) = (960,  3752), visible near its top

     AND THE TANGENTS ARE NOT THE HORIZONTALS. It is tempting to reuse HY, and
     the first pass did for B: 450 gives a centre of 3754, i.e. 3985 in panel
     space against the file's own 3983, and the arc came out 2px low right
     across the frame — the single reddest thing left in the studio diff after
     the geometry was fixed. The file's two centres are (960, -2981) and
     (960, 3983) with r 3304, so the tangents are at 323 and 679 where the
     rules are at 324 and 681. Two of those four numbers happen to differ by 1
     and two by 2; none of them are the same number.

     Only the visible span is emitted. A 6608px circle drawn whole is ~14000px
     of path the rasteriser then culls, and getTotalLength() on it would make
     the draw-on stagger meaningless — the visible part would appear in a blink
     at one end of a very long dash. */
  var ARCS  = [{ cy: 92 - ARC_R, dir: +1 }, { cy: 448 + ARC_R, dir: -1 }];
  var BLEED = 20;                      // a little past each edge, so no end shows

  /* SIX PLUS MARKS, TRANSCRIBED — a departure from section 2 that earns its
     reason. There, the computed lattice reproduced all five hand-placed marks
     exactly, and that agreement is what validated the rule. Here no such rule
     exists: the file marks x = 720 (the dashed vertical), 960 (where both arcs
     are tangent, which is not an edge of anything) and 1660 (the column's
     right edge) — and pointedly NOT 260, which IS an edge. Computing the
     lattice would add marks the design does not have and still miss 960. So
     these are the file's own six, at the file's own coordinates. */
  var CROSS_D = 'M3.42871 2.57227H6V3.42871H3.42871V6H2.57129V3.42871H0V2.57227H2.57129V0H3.42871V2.57227Z';
  var CROSSES = [];
  [720, 960, 1660].forEach(function (x) {
    [92, 450].forEach(function (y) { CROSSES.push([x, y]); });
  });

  /* ---- helpers ------------------------------------------------------------ */
  function mk(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  /* An arc as its visible span. dir +1 = the circle is above us and we draw
     its underside (bulges down); -1 = below, we draw its top (bulges up).

     The sweep flag is DERIVED from dir rather than typed. Drawing left to
     right along the BOTTOM of a circle runs counterclockwise on a y-down
     screen (sweep 0); along the TOP it runs clockwise (sweep 1). Getting it
     backwards yields the circle's other side — a wildly wrong arc that still
     passes a bounding-box check, which is why probe-stcons.js samples the
     tangent point rather than the box. */
  function arcPath(a) {
    var x0 = -BLEED, x1 = 1920 + BLEED;
    function y(x) {
      var dx = x - ARC_CX;
      return a.cy + a.dir * Math.sqrt(ARC_R * ARC_R - dx * dx) + T;
    }
    return 'M ' + x0 + ' ' + y(x0).toFixed(3) +
           ' A ' + ARC_R + ' ' + ARC_R + ' 0 0 ' + (a.dir > 0 ? 0 : 1) +
           ' ' + x1 + ' ' + y(x1).toFixed(3);
  }

  /* ---- build -------------------------------------------------------------- */
  var svg  = mk('svg', { 'class': 'stcons', id: 'stCons',
                         viewBox: '0 0 1920 824', preserveAspectRatio: 'none',
                         'aria-hidden': 'true' });
  var defs = mk('defs', {});
  var geo  = mk('g', { 'class': 'stcons__geo' });

  /* A dashed line cannot be drawn with stroke-dashoffset — that channel is
     already carrying the 4/4 (and 4/6) pattern. Each gets a reveal MASK
     instead: a fat stroked copy of the same path, dash-animated, wiping the
     dashed line in. Section 2 nests a second fade mask inside this one;
     studio has no gradient on either stroke (the pre-flight found none), so
     one mask is enough and the wrapping <g> is not needed. */
  /* TWO PATHS, TWO DIRECTIONS, AND THE DASH PHASE IS WHY.

     A dash pattern starts at the path's START. The file authors every vertical
     top-down from y 59, so its dashes are on where (y - 59) mod 9 < 4. Drawing
     the visible line bottom-up — which is what the wipe wants — starts the same
     pattern from the other end and every dash lands 3px out; the run measures
     4-on-5-off in both, in the right columns, and still diffs red the whole way
     down. So the VISIBLE line is authored top-down like the file, and only the
     reveal mask runs bottom-up, which is the half that actually carries the
     animation. */
  /* SHED THE WIPES ONCE THEY HAVE WIPED — AND ARM THEM AGAIN TO REWIND.

     A reveal mask is a fat stroked copy of its own path, dash-animated to
     uncover the line under it. At the end of the draw it covers everything it
     could ever cover, so taking it OFF changes nothing visible — and stops it
     costing a mask compositing pass per stroke on every frame for the rest of
     the document. Ablated with tools/ablate-gpu.mjs, canary steady: every
     per-stroke wipe mask on the page is worth -48.6 ms of frame and -52.6 ms of
     GPU per tick. The FIELD masks on the wrapping groups, measured in the same
     run, are -1.4 — noise.

     ONLY THE ATTRIBUTE COMES OFF. THE <mask> STAYS IN <defs>, and that is the
     whole difference between this and work.js's version, which deletes the node
     outright. work REBUILDS — every replay there goes through buildCons(),
     which constructs the masks from nothing — and studio does not. This
     section rewinds on scroll (see the bottom <= 0 branch below) and reset()
     rewinds by writing strokeDashoffset back onto the REVEAL paths, which live
     inside these mask nodes. Deleting them made reset() write to detached
     elements, so the second pass arrived already drawn: measured with
     tools/probe-shedreplay.js, masked 3 -> 0 at the settle and 0 through the
     rewind and the replay, seven lines simply present instead of constructing.

     Keeping the node costs nothing. A <mask> sitting unreferenced in <defs> is
     never rendered; it is being APPLIED that is expensive, and that is exactly
     what the attribute controls. The whole saving survives.

     offerings.js may delete outright and does: it has no reset() and play() is
     guarded, so its construction is drawn once and never rewound. */
  var wipes = [];
  function shedWipes() {
    for (var i = 0; i < wipes.length; i++) wipes[i][0].removeAttribute('mask');
  }
  function armWipes() {
    for (var i = 0; i < wipes.length; i++)
      wipes[i][0].setAttribute('mask', 'url(#' + wipes[i][1].id + ')');
  }

  function dashedLine(d, dRev, id, cls) {
    var rev = mk('path', { d: dRev || d, 'class': 'stcons__reveal' });
    /* The mask box CLIPS the wipe, so it has to contain the longest path in it.
       Under FIN the verticals run to 1606 band-local and a 1160-tall box would
       cut the wipe at 1120 — the line would draw down to there and stop, which
       is the exact artefact this change exists to remove. */
    var m = mk('mask', { id: 'stRev' + id, maskUnits: 'userSpaceOnUse',
                         x: -40, y: -40, width: 2000, height: FIN ? 1900 : 1160 });
    m.appendChild(rev);
    defs.appendChild(m);
    var line = mk('path', { d: d, mask: 'url(#stRev' + id + ')',
                            'class': 'stcons__line ' + cls });
    geo.appendChild(line);
    wipes.push([line, m]);
    return rev;
  }

  /* Authored bottom-to-top, so each wipe grows UP out of the construction the
     way section 2's vertical does. */
  var revVerts = VERTS.map(function (v, i) {
    var x = v.x + 0.5, top = v.y0 + T, bot = v.y1 + T;
    return dashedLine('M ' + x + ' ' + top + ' V ' + bot,   /* line: top-down  */
                      'M ' + x + ' ' + bot + ' V ' + top,   /* wipe: bottom-up */
                      'V' + i, ('stcons__vert ' + v.cls).trim());
  });

  var strokes = [];
  HY.forEach(function (y) {
    /* MINUS a half pixel, not plus. These are LINE nodes with a CENTER-aligned
       stroke, not the old rect's INSIDE one: Figma renders `Line 260` at y 324
       on pixel row 323 and `Line 254` at 681 on row 680, i.e. the stroke covers
       [y-1, y]. Drawn at y+0.5 both rules sat one row low against Figma's own
       render. faq.js draws its horizontals on the coordinate itself and lands
       right; this is the same correction. */
    var p = mk('path', { d: 'M ' + X0 + ' ' + (y + T - 0.5) + ' H ' + X1,
                         'class': 'stcons__line stcons__h' });
    geo.appendChild(p); strokes.push(p);
  });
  var arcEls = ARCS.map(function (a) {
    var p = mk('path', { d: arcPath(a), 'class': 'stcons__line stcons__arc' });
    geo.appendChild(p); strokes.push(p);
    return p;
  });

  /* The marks go in their OWN group, outside the opacity field. In the file
     they are #D9D9D9 at full strength — they are not construction lines and do
     not carry the lines' 20%. Section 2 records that leaving them inside the
     field sank them to 8% and they all but vanished. */
  var marksG = mk('g', { 'class': 'stcons__marks' });
  var marks  = [];
  CROSSES.forEach(function (c) {
    /* The translate goes on a WRAPPER, not on the path: .stcons__cross carries
       a CSS transform for its pop-in scale, and a CSS transform OVERRIDES the
       SVG transform ATTRIBUTE outright rather than composing with it. Two
       elements, one transform each. See offerings.js:336. */
    var g = mk('g', { 'class': 'stcons__crossg',
                      transform: 'translate(' + (c[0] - 3) + ',' + (c[1] + T - 3) + ')' });
    var p = mk('path', { d: CROSS_D, 'class': 'stcons__cross' });
    g.appendChild(p); marksG.appendChild(g); marks.push(p);
  });


  /* ---- the opacity field and the cursor spotlight ------------------------
     SECTION 2'S, and this section never had one. One geometry layer whose
     alpha is painted by a radial gradient: the inner stop is the hover boost
     and the outer stop is the resting level, so the spotlight is exact at both
     ends with nothing drawn twice. While the lines are still drawing both stops
     sit at the file's own .20 and the field is flat.

     The box is measured LAZILY. offerings.js re-reads its rect on every scroll
     event, which is the layout-thrash pattern PERF-FINDINGS.md calls out; here
     scroll and resize only mark it dirty and the read happens inside
     pointermove, which is not the scroll path. */
  var grad = mk('radialGradient', { id: 'stSpot', gradientUnits: 'userSpaceOnUse',
                                    cx: 960, cy: 412, r: 460 });
  grad.appendChild(mk('stop', { offset: '0', 'class': 'stcons__stop stcons__stop--in' }));
  grad.appendChild(mk('stop', { offset: '1', 'class': 'stcons__stop stcons__stop--out' }));
  defs.appendChild(grad);
  /* Same reach as the reveal masks, and for the same reason — the field is a
     mask on the whole geometry group, so anything outside its box is erased. */
  var FH2 = FIN ? 2100 : 1400;
  var field = mk('mask', { id: 'stField', maskUnits: 'userSpaceOnUse',
                           x: -80, y: -280, width: 2080, height: FH2,
                           style: 'mask-type:alpha' });
  field.appendChild(mk('rect', { x: -80, y: -280, width: 2080, height: FH2,
                                 fill: 'url(#stSpot)' }));
  defs.appendChild(field);
  /* The strokes already carry their own reveal masks, and an element takes only
     ONE mask attribute — so the field goes on the group and the two nest, which
     is exactly what offerings.js does for the same reason. */
  geo.setAttribute('mask', 'url(#stField)');

  svg.appendChild(defs);
  svg.appendChild(geo);
  svg.appendChild(marksG);        // after geo, so the marks sit over the lines
  root.insertBefore(svg, root.firstChild);

  /* ---- the draw ----------------------------------------------------------
     Delays overlap on purpose: each line starts well before the one before it
     lands, so the construction assembles as one motion rather than as a queue.
     Order runs outward-in — the dashed frame, the dashed vertical, the two
     horizontals, then the arcs, which are the longest paths here and get the
     longest durations. */
  /* TIMED TO ARRIVE, and the old numbers did not. Measured end to end on the
     page, the construction took 2373ms from trigger to settled — the two arcs
     alone were 1800ms each starting at 420 and 520 — which at 1200px/s is 580
     scroll px and at a wheel flick is the whole section. The shape of the
     motion is unchanged: still outward-in, still heavily overlapped so it
     reads as one assembly rather than a queue. It is just under half as long.
     Live-tunable through window.ST_DRAW for dialling without a reload. */
  var D = window.ST_DRAW = window.ST_DRAW || {};
  if (D.scale == null) D.scale = 1;
  function t(n) { return Math.round(n * D.scale); }
  /* SECTION 2'S PACE — it draws over 2820ms and this is the same order of
     magnitude, deliberately. An earlier pass cut this to ~1.1s on the theory
     that the construction was arriving late; the lateness was the GATE, not the
     duration, and shortening it only made the growth harder to see. Separated
     enough to read one-by-one — the column's own verticals, then the two rules
     off them, then the arcs, which are the longest paths here and get the
     longest durations. */
  /* THE VERTICALS GOT 2.3x LONGER, so their duration does too — 765 units in
     1100ms is 0.70/ms, and 1778 units at that rate is 2540. Left at 1100 the
     front would cross the combined section at more than twice the speed of the
     horizontals and arcs beside it, which is the opposite of one assembly.
     LAST is still set by the arcs at 2980, so the marks do not move. */
  var VD = FIN ? t(2540) : t(1100);
  var STEPS = [{ el: revVerts[0], delay: t(0),    dur: VD },
               { el: revVerts[2], delay: t(170),  dur: VD },
               { el: revVerts[1], delay: t(340),  dur: VD },
               { el: strokes[0],  delay: t(560),  dur: t(1200) },
               { el: strokes[1],  delay: t(760),  dur: t(1200) },
               { el: arcEls[0],   delay: t(980),  dur: t(1800) },
               { el: arcEls[1],   delay: t(1180), dur: t(1800) }];

  var LAST = 0;
  STEPS.forEach(function (s) {
    s.len = s.el.getTotalLength();
    s.el.style.strokeDasharray  = s.len + ' ' + s.len;
    s.el.style.strokeDashoffset = s.len;
    s.el.style.transition = 'stroke-dashoffset ' + s.dur +
                            'ms cubic-bezier(.22,.61,.36,1) ' + s.delay + 'ms';
    LAST = Math.max(LAST, s.delay + s.dur);
  });
  /* The marks pop as the lines LAND rather than at a fixed 1500 — derived from
     the strokes' own tail so a change to the durations above carries. */
  var LINES_LAST = LAST;
  marks.forEach(function (el, i) {
    var d = Math.max(200, LINES_LAST - 420) + i * 40;
    el.__trans = 'opacity 420ms ease ' + d + 'ms, transform 420ms ' +
                 'cubic-bezier(.34,1.56,.64,1) ' + d + 'ms';
    el.style.transition = el.__trans;
    LAST = Math.max(LAST, d + 420);
  });

  /* ---- state -------------------------------------------------------------- */
  var settleTimer = null, playing = false;

  function play() {
    if (playing) return;
    playing = true;
    root.classList.remove('is-settled');
    root.classList.add('is-drawing');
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
      shedWipes();
    }, LAST + 60);

    /* THE MARK IS BROADCAST, exactly as offerings.js publishes `cnvrt:cons` for
       work. Studio and the faq are panels 3 and 4 of the same shared stage —
       2450 and 3274, 824 apart — and the file now draws them as one section, so
       the two constructions take one moment between them rather than one each.

       Fired unconditionally; nothing listens unless the document carries
       `data-fin`, so reference.html is unaffected by this line existing. */
    document.dispatchEvent(new CustomEvent('cnvrt:cons2'));
  }

  function reset() {
    if (!playing) return;
    playing = false;
    clearTimeout(settleTimer);
    root.classList.remove('is-drawing', 'is-settled', 'is-marked');
    /* BEFORE the dashoffsets go back, so the lines are masked by a retracted
       wipe rather than standing fully drawn for a frame. Nothing is on screen
       when this runs — reset() only fires once the section is wholly past or
       wholly ahead — but the order is the one that is correct anyway. */
    armWipes();
    STEPS.forEach(function (s) {
      s.el.style.transition = 'none';
      s.el.style.strokeDashoffset = s.len;
    });
    /* THE MARKS HAVE TO LOSE THEIR DELAY TO REWIND. Their transition carries a
       long delay so they pop after the lines land — and that delay applies to
       the way OUT as well, so removing `is-marked` left them at full opacity
       for the whole delay, by which time the replay had already put the class
       back. They never visibly reset. Transition off, snap to 0, back on. */
    marks.forEach(function (el) { el.style.transition = 'none'; });
    /* flush the "none" before the real transition goes back on, or the browser
       coalesces both writes and nothing re-animates */
    void svg.getBoundingClientRect().width;
    STEPS.forEach(function (s) {
      s.el.style.transition = 'stroke-dashoffset ' + s.dur +
                              'ms cubic-bezier(.22,.61,.36,1) ' + s.delay + 'ms';
    });
    marks.forEach(function (el) { el.style.transition = el.__trans; });
  }

  /* ---- the trigger -------------------------------------------------------
     NOT an IntersectionObserver, and the first pass here got that wrong.

     The panel is position:fixed inside the stage, so its own rect never leaves
     the viewport and observing it is meaningless. Observing the SPACER instead
     is what the first pass did, and it fires 1080px too LATE: at a 1080
     viewport the panel is dead centre on screen at scroll 12434 while the
     spacer's top edge is still at 13514. The construction stayed invisible
     through the whole section and only drew once you had scrolled past it.

     The stage position IS the clock, exactly as it is for the focus ladder
     below. `--sec2-y` is written by offerings.js every frame and has already
     had WORK_PIN applied to it, so it is the one value that knows where this
     panel actually is. Script order guarantees it is current: offerings.js
     subscribes to SY before this file does. */
  /* studio's top in the stage. THE SPLICE POINT, and it moved 2160 -> 2450 so
     the pricing envelope's front has its HERO_GAP of lead. Paired with
     `.studio__col`'s top and the stage height in offerings.css — see the note
     in studio.css. The focus ladder's v0 is derived from this, so the three
     beats move with it rather than needing to be re-dialled. */
  /* MEASURED, not carried. work.js writes this panel's top from the envelope's
     lead, which is viewport-derived, so a constant here would be a second copy
     that is wrong on every window but 1080. offsetTop is the splice. */
  var stColSelf = document.querySelector('.studio__col');
  var STAGE_3 = stColSelf ? stColSelf.offsetTop : 2450;
  var PANEL_H = 824;                   /* the frame's own height — see studio.css */
  var offRoot = document.querySelector('.offerings');
  /* work.js's own resize handler rewrites the splice; this re-reads it after.
     Registered here rather than folded into `measure` because it has to run
     even if the rows have not changed. */
  addEventListener('resize', function () {
    if (stColSelf) STAGE_3 = stColSelf.offsetTop;
  }, { passive: true });

  function stageY() {
    /* offerings.js publishes this every frame alongside the CSS write. Reading
       it back with getComputedStyle forces a full style recalc, per reader, per
       frame — see the note at the top of offerings.js. */
    return (window.SEC2 && window.SEC2.y) || 0;
  }

  /* ==========================================================================
     THE FOCUS LADDER — no pin.

     The brief's first answer was a pinned three-beat panel; it was changed to
     no pin, so nothing here clamps and nothing is published to WORK_PIN. The
     focus index is a pure function of where the stage is, which means the beats
     happen as the section travels and the page never stops.

     u runs 0..1 across a window of W stage px centred on the moment the LIST
     is centred on screen. That centre is DERIVED from the list's own measured
     offset inside the panel, not from the panel's — 14.6px apart at a 1080
     viewport, which is 2% of the run, and deriving it means a copy change that
     moves the list moves the beats with it.
     ======================================================================= */
  var K = window.ST_TUNE = window.ST_TUNE || {};
  if (K.W    == null) K.W    = 700;    /* stage px for the whole three-beat run */
  if (K.hyst == null) K.hyst = 0.04;   /* deadband at each threshold */

  var listEl  = document.getElementById('stList');
  var lines   = [].slice.call(root.querySelectorAll('.studio__line'));
  var listMid = 0;                     /* the list's centre inside the panel */
  function measure() {
    var r = listEl.getBoundingClientRect(), p = root.getBoundingClientRect();
    listMid = (r.top - p.top) + r.height / 2;
  }
  measure();
  addEventListener('resize', measure, { passive: true });

  var index = 0, parked = null, revealed = false;
  /* assigned by the HUD block below. Declared here because apply() calls it
     and a bare reference to an undeclared name is a ReferenceError, not a
     falsy check. */
  var hudTo = null;

  function uFromV(v) {
    var vh = window.innerHeight || 1080;
    var v0 = vh / 2 - STAGE_3 - listMid;     /* v at which the list is centred */
    return Math.max(0, Math.min(1, (v0 - v) / K.W + 0.5));
  }

  /* A three-step ladder with a deadband. Without the hysteresis a trackpad
     resting on a threshold retriggers the whole re-pop every frame — which
     matters more here than it would behind a pin, because nothing is holding
     the page still at the moment of the change. */
  function ladder(u, cur) {
    var t = [1 / 3, 2 / 3], next = cur, i;
    for (i = 0; i < 2; i++) {
      if (cur <= i     && u > t[i] + K.hyst) next = i + 1;
      if (cur >= i + 1 && u < t[i] - K.hyst) next = i;
    }
    return next;
  }

  function apply(i) {
    if (i === index) return;
    index = i;
    lines.forEach(function (el, n) { el.classList.toggle('is-focus', n === i); });
    if (hudTo) hudTo(i);
  }
  lines[0].classList.add('is-focus');

  /* ==========================================================================
     THE HUD — full re-pop, as chosen over a travelling rail.

     It never slides between rows: it leaves the old one and arrives at the new
     one. `top` is therefore NOT transitioned — the move happens while the
     thing is invisible, which is the entire point.

     ROW CENTRES ARE DERIVED. The rows sit on an even 60px pitch and their
     centres are measured off the live elements, so a copy change that moves
     the list moves the HUD with it. Figma's two hand-placed HUD positions are
     55px apart against that 60px pitch, which would drift 10px by line three —
     see ref/studio-spec.md §5.
     ======================================================================= */
  var hud = document.getElementById('stHud');
  var RETRACT = 140, EMERGE = 420;
  var hudRow = 0, hudPhase = 'rest', hudTimer = null, rowMid = [];

  function measureRows() {
    var p = root.getBoundingClientRect();
    rowMid = lines.map(function (el) {
      /* the UNFOCUSED box: a focused row is scaled, and scale(1.1) about
         `left center` leaves the centre where it was, so either is safe — but
         reading the rect of a mid-transition row would not be. Use the slot,
         which never moves. */
      var r = el.getBoundingClientRect();
      return (r.top - p.top) + el.offsetHeight / 2;
    });
  }
  measureRows();
  addEventListener('resize', function () { measureRows(); place(hudRow); }, { passive: true });

  function place(i) { hudRow = i; hud.style.top = rowMid[i].toFixed(2) + 'px'; }
  place(0);

  function emerge() {
    clearTimeout(hudTimer);
    hud.classList.remove('is-out');
    hudPhase = 'emerge';
    hudTimer = setTimeout(function () { hudPhase = 'rest'; }, EMERGE);
  }

  hudTo = function (i) {
    clearTimeout(hudTimer);
    /* A jump of more than one row is a fast flick. There is nothing meaningful
       to retract from — the row it was on is already two away — so snap to the
       out state at the DESTINATION with transitions off for one frame, then
       emerge from there. Without the snap class, adding and removing `is-out`
       in the same task coalesces into no change at all and the HUD teleports
       with no animation. */
    if (Math.abs(i - hudRow) > 1) {
      hud.classList.add('is-snap', 'is-out');
      place(i);
      void hud.offsetWidth;                 /* commit the out state at the new row */
      hud.classList.remove('is-snap');
      emerge();
      return;
    }
    hudPhase = 'retract';
    hud.classList.add('is-out');
    hudTimer = setTimeout(function () {
      place(i);
      void hud.offsetWidth;
      emerge();
    }, RETRACT);
  };

  /* FORTY PERCENT — section 2's own rule, and the number matters twice.

     It was 25%, which fired 343 scroll px after the panel's top had crossed the
     viewport bottom while the draw ran 2373ms on top of that: the construction
     was still assembling as the panel finished arriving. The correction went to
     8%, and that was worse in the other direction — the draw then ran while the
     panel was still a sliver at the bottom of the screen and was over before
     anyone was looking at it, which is the "I don't see any construction line
     happening" this fixes.

     40% of the panel on screen is the same test `offerings.js` uses (40% of its
     own 802 box), and it means the same thing here: the section is properly in
     front of you before anything starts. Fully gone still rewinds, so a nudge
     inside the section never restarts a draw mid-flight. */
  var GATE = 0.40;

  function onScroll() {
    var v = stageY(), vh = window.innerHeight || 1080;
    var top = v + STAGE_3, bottom = top + PANEL_H;
    var shown = Math.min(bottom, vh) - Math.max(top, 0);
    /* ONCE PER RELOAD. "make sure the construction animations load only once
       per reload" — this is the path that replayed them.

       `else if (bottom <= 0 || top >= vh) reset()` rewound whenever the panel
       was wholly past or wholly ahead, and reset() re-arms the wipes, so every
       approach from either direction drew the whole 2.8-second construction
       again. offerings.js has already made this change for its own — its
       observer disconnects on the first play and there is no rewind path at all
       — and its note records the same instruction ("that is gone by request").

       reset() is KEPT, because ST.redraw() is the debug hook that wants it and
       because a function that is only ever called from a place that should not
       call it is better deleted at the call site. Nothing else rebuilds these
       strokes: studio's SVG is in user units behind a viewBox, so a resize
       rescales rather than re-authoring, and there is no rebuild site here that
       would need the draw re-applied the way work.js's three do. */
    if (shown > PANEL_H * GATE) play();

    /* The type reveal rides the same trigger. textreveal.js's own observer
       watches the anchor's rect, and this panel is position:fixed — the same
       thing that made the construction fire 1080px late. One opinion about
       when the section arrived, not two. It drains on the way out (studio's
       copy is static, unlike work's), so this is a two-way flag. */
    if (window.TRST) {
      var want = shown > PANEL_H * 0.25;
      if (want !== revealed) { revealed = want; TRST.run(want); }
    }

    apply(ladder(parked != null ? parked : uFromV(v), index));
  }
  SY.sub(onScroll);
  onScroll();

  /* ---- the cursor spotlight ----------------------------------------------
     Lazy: scroll and resize only invalidate, the rect is read inside
     pointermove. See the note where the field is built. */
  var spotBox = null;
  function spotInvalidate() { spotBox = null; }
  addEventListener('resize', spotInvalidate, { passive: true });
  addEventListener('scroll', spotInvalidate, { passive: true });
  root.addEventListener('pointermove', function (e) {
    if (!spotBox || !spotBox.width) spotBox = svg.getBoundingClientRect();
    if (!spotBox.width || !spotBox.height) return;
    grad.setAttribute('cx', ((e.clientX - spotBox.left) * (1920 / spotBox.width)).toFixed(1));
    grad.setAttribute('cy', ((e.clientY - spotBox.top) * (824 / spotBox.height)).toFixed(1));
  }, { passive: true });

  window.ST = window.ST || {};
  window.ST.redraw = function () { reset(); play(); };
  window.ST.cons   = function () {
    var v = stageY();
    return { v: +v.toFixed(1), top: +(v + STAGE_3).toFixed(1),
             playing: playing, drawing: root.classList.contains('is-drawing'),
             settled: root.classList.contains('is-settled') };
  };
  /* Hold the ladder at any u without scrolling — the counterpart of TR.park().
     The fastest way to try a number is ST.tune({W: 900}) then ST.park(0.5). */
  window.ST.park  = function (u) { parked = u; apply(ladder(u, index)); };
  window.ST.free  = function ()  { parked = null; onScroll(); };
  window.ST.tune  = function (o) { for (var k in o) K[k] = o[k]; onScroll(); };
  window.ST.hud   = function () {
    return { row: hudRow, top: rowMid.length ? +rowMid[hudRow].toFixed(2) : null,
             phase: hudPhase, rowMid: rowMid.map(function (n) { return +n.toFixed(2); }) };
  };
  window.ST.state = function () {
    var v = stageY();
    return { u: +(parked != null ? parked : uFromV(v)).toFixed(4),
             parked: parked, index: index, W: K.W, listMid: +listMid.toFixed(1),
             v: +v.toFixed(1) };
  };
}());
