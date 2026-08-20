/* ============================================================================
   SECTION 2 — the construction lines.
   Figma B1cmOLvPovPPNLZUWg0I5s, node 820:14438 ("offerings"), 1920x802, clips.

   The lines are GENERATED FROM THE MATH, not traced. Reading the four arc
   vectors out of the file showed what they actually are:

     A Fibonacci square tiling — 200, 320, 520, 840 (each the sum of the two
     before it) — which naturally packs into 1360 x 840, STRETCHED HORIZONTALLY
     BY 1400/1360 = 35/34 to fill the 1400 column.

   The stretch is the interesting part. The designer did NOT squash the circles
   into ellipses to absorb it. Each arc is a TRUE quarter circle of radius N,
   with a short STRAIGHT segment of length N/34 making up the difference. That
   is why arc 5's box is 205.88 wide against a 200 radius, and arc 8's is 864.71
   against 840: 200/34 = 5.88 and 840/34 = 24.71 exactly.

   AND THE FOUR ARE ONE CURVE. Figma stores them as four separate vectors, but
   their endpoints chain: 840 ends where 520 begins, 520 and 320 share a point,
   320's tail runs into 200's. Emitted here as a SINGLE path so it draws as one
   continuous spiral from (1400,0) inward to (535.294,200) instead of four
   pieces appearing separately. Reversing the 320 arc is what closes the chain —
   Figma has it running 320->0 and the spiral needs 0->320, so its sweep flips.

   COORDINATE SPACE. Everything below is in COLUMN space: x 0..1400 across the
   column, y 0 at the top of the spiral group, which sits at frame y=238. The
   dashed rect runs UP from there to y=-576, so the viewBox starts there.
   ==========================================================================*/
(function () {
  var root = document.getElementById('offerings');
  if (!root) return;
  var svg = root.querySelector('.cons');
  if (!svg) return;

  /* THE STAGE POSITION, PUBLISHED AS A NUMBER.
     studio.js, faq.js and footer.js all need this exact value every frame and
     all three used to read it back out of the style system with
     getComputedStyle(--sec2-y) — three forced style recalculations per frame
     for a number this module already has in a register. Measured at 1951
     getComputedStyle calls across one full-page scroll, ~1270 of them these.
     The CSS custom property is still written: work.css and footer.css consume
     it in calc(). This is a mirror, never a second source of truth, and it is
     written in the same statement so the two cannot separate. */
  var STAGE = window.SEC2 = window.SEC2 || { y: 0 };

  /* WHERE THE PER-FRAME VALUES GO, and why not on the section.

     A CSS custom property is INHERITED, so writing one invalidates the computed
     style of every element beneath the target — and this section's subtree is
     the whole stage: sections 2, 3, 4 and 5, which is most of the document.
     Five writes a frame on #offerings measured at 2.4 ms per style recalc and
     7.9 ms a frame — a quarter of the entire frame budget — to deliver numbers
     that one transform and four small elements actually consume.

     So each value now goes to the smallest element that reads it:

       - the stage's translate is written as an INLINE TRANSFORM on the frame. A
         transform-only change on a composited element is a direct compositor
         update, with no style recalculation beneath it at all. The frame keeps
         its `translateY(var(--sec2-y, 100vh))` rule as the pre-script state.
       - the layers that NEGATE that translate each get --sec2-y on themselves.
         Every one of them is childless — two canvases, a canvas and an <i> — so
         the invalidation is one element apiece, and their `top: calc(...)` rules
         in work.css and footer.css are untouched.
       - the glasset's four values go on the glasset, whose subtree is two spans.

     No CSS changed and every var() fallback still holds if this never runs. */
  var frameEl = root.querySelector('.offerings__frame');
  var gaEl    = root.querySelector('.glasset__l') || root;
  /* #pxmask and #pxenv belong to work, the two .ftr-layer canvases to the
     footer; all four cancel the stage's translate in CSS. Looked up once — they
     are in the document from the start. */
  var counter = [].slice.call(root.querySelectorAll('#pxmask, #pxenv, .ftr-layer'));

  var NS = 'http://www.w3.org/2000/svg';

  /* ======================================================= section 2's travel ===
     It rides normal flow while the envelope runs — no transform at all — so it
     rises in step with the shader on one scroll. Only once its top has landed on
     the screen top does it slow, and the drift below is what holds it back.

     RAW window.scrollY, deliberately, NOT SY.y. This is the one place on the
     page where an IN-FLOW element carries a transform, and that is exactly the
     case scroll.js warns about: the compositor has already moved the section by
     the real scrollY for this frame, so a transform derived from the eased value
     resolves to

         visual = visTop(SY.y) + (SY.y - scrollY)

     and that trailing term is the easing lag, changing every frame. That is the
     "two different latencies" failure, and it is what the judder was. Fed the
     same raw value the compositor used, the term is identically zero — measured
     over 26 frames with the scroll held still while SY was still easing, the
     section moved 0.00px.

     The hero can ride SY precisely because it is position:fixed and does not
     move with the document at all — nothing to race. Different pinning,
     different clock; that is the rule, not a workaround. */
  var LANDED = 0.60;                 // its speed once its top reaches the top
  var secTop = root.getBoundingClientRect().top + window.scrollY;

  /* --sec2-y is an ABSOLUTE viewport position, not a correction — the frame is
     position:fixed, so this is the whole of where it sits. Rising, it tracks
     the page one-for-one and lands on the screen top exactly as the envelope
     finishes; landed, it carries on up at LANDED.

     Written through SY.sub, which is the integration point scroll.js exists to
     provide: it runs every frame while the eased value is moving, fires once
     immediately so nothing has to seed itself, and stops when the page settles.
     Same value and same frame as the hero's creep and the shader's own front,
     so the three cannot separate. */
  /* ---- the asset's travel, read off the storyboard ------------------------
     873:15296 is not a frame, it is a two-up motion spec: the same section
     drawn twice with `glasset` in two states. Both states, measured:

         873:15230   centre (521.5,  613.5)   rotation    0
         873:15287   centre (521.5, 1279.9)   rotation -135   (-3pi/4 exactly)

     The x is identical to the tenth, so the move is purely vertical: 666.4px
     up while turning 135 degrees. That fixes the rate at 135/666.4 deg per px
     of travel, and the rotation is therefore not a second animation to keep in
     sync with the position — it IS the position, in different units.

     Which of the two is the anchor is settled by the button. At rotation 0 the
     mark's eye — the midpoint of the two lobes at (250.511,297.354) and
     (350.62,297.354) in the 591 box, so (300.57,297.35) — sits at frame
     (526.6,615.4), and `Get manifesto` (873:15216, 172x38 at (442,595)) has
     its centre at (528,614). 1.4px apart. So the eye lands on the button, and
     THAT is the moment being specified.

     The anchor: sec2-y is the frame's distance from the top of the screen, so
     sec2-y == 0 is precisely "section 2 fully on screen". Align there.

     PARALLAX is of the SECTION's own speed, not the page's — 1.5x whatever the
     frame is doing. That matters because the frame does two speeds (1.0 while
     arriving, LANDED once its top is at the screen top), and a factor tied to
     raw scroll instead would change the asset's lead by 0.9 vs 0.5 across that
     boundary and kink visibly. Tied to sec2-y, the lead is continuous because
     sec2-y is.

     Feeding rotation from lead rather than from scroll also means the -135
     state is not a number typed in anywhere: at sec2-y = 1332.8 the lead is
     666.4 and the rotation falls out as exactly -135, which is the storyboard's
     second frame reproduced rather than approximated. */
  /* Live-tunable. assets/js/tuner.js writes into this and calls GA_REPLACE();
     with the tuner absent these are just the shipped constants. */
  var T = window.GA_TUNE = window.GA_TUNE || {};
  if (T.alignTop  == null) T.alignTop  = 318;          // Figma frame y at rot 0
  if (T.parallax  == null) T.parallax  = 1.5;          // "150%", of the section
  if (T.degPerPx  == null) T.degPerPx  = 135 / 666.4;  // from the two keyframes
  if (T.light     == null) T.light     = 25;           // deg, screen space
  if (T.lightD    == null) T.lightD    = 9;            // emboss depth -> rim px
  var GA_REDUCED    = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function placeSection(y){
    var v = (y <= secTop) ? (secTop - y) : -LANDED * (y - secTop);

    /* THE PIN. The frame is now a 2160 stage carrying section 3 below section
       2 (see the SEAM note in work.css), and section 3 has to HOLD the screen
       while its work items scrub. work.js publishes that clamp; with work.js
       absent this is the identity and the travel is exactly what it was.

       It is a clamp on the position and not a second driver, which is the
       point: one element, one transform, one clock. The glasset's lead is
       taken from the clamped value too, so the asset pins with its section
       rather than sliding on inside a section that has stopped. */
    if (window.WORK_PIN) v = window.WORK_PIN(v);
    /* ROUNDED TO A WHOLE PIXEL, and it is not cosmetic. `.offerings__frame`
       carries `will-change: transform` and `translateY(var(--sec2-y))`, so it
       is a composited layer: at -2743.55px Chrome rasterises the whole stage —
       sections 2, 3, 4 and 5, every glyph and every 1px construction stroke —
       and then places that raster on a half pixel. Measured against Figma's own
       render, a 1px rule at 20% came out as three rows of 29/49/29 where Figma
       has one row of 67, and the 4/5 dash on studio's verticals read as 6-on
       3-off. Snapping the same shot to a whole pixel reproduced Figma exactly:
       one row at 67, and 4 on 5 off. Nothing else changed.

       work.css:412 and :442 take `top: calc(-1 * var(--sec2-y))`, so they get
       whole pixels out of the same change.

       The travel is 0.60 of scroll, so this quantises the stage to 1px steps
       rather than 0.6px ones — invisible at scroll speed, where the smear was
       not. `v` itself stays unrounded below: the asset's lead and its rotation
       are continuous and do not want the step. */
    var sy = Math.round(v);
    if (frameEl) frameEl.style.transform = 'translateY(' + sy + 'px)';
    for (var ci = 0; ci < counter.length; ci++)
      counter[ci].style.setProperty('--sec2-y', sy + 'px');
    STAGE.y = sy;                      /* the mirror — see the note at the top */

    /* How far the asset runs AHEAD of its section. Positive below the anchor,
       negative past it — which is what carries it on up and over-rotating once
       the section has landed, instead of stopping at the button. */
    var lead = GA_REDUCED ? 0 : (T.parallax - 1) * v;
    gaEl.style.setProperty('--ga-y',   (T.alignTop + lead).toFixed(2) + 'px');
    var rot = -lead * T.degPerPx;
    gaEl.style.setProperty('--ga-rot', rot.toFixed(3) + 'deg');

    /* Aim the emboss. The highlight is the shape minus a copy of itself shifted
       by GA_LIGHT_D along the light, and that shift is expressed in the
       ELEMENT's frame — which rotates. So it has to be counter-rotated here,
       every frame, or the light rides around with the asset instead of staying
       where it is on screen.

       GA_LIGHT is the direction a boundary's normal must point to be brightest.
       Read off Figma's clean surface render: the outer edge peaks at 300deg in
       screen terms, up and to the right. */
    var r = rot * Math.PI / 180, cr = Math.cos(r), sr = Math.sin(r);
    var th = T.light * Math.PI / 180;
    var lxS = T.lightD * Math.sin(th), lyS = -T.lightD * Math.cos(th);
    /* the mask has to sample at p + d*s, so the offset written is -d*s */
    gaEl.style.setProperty('--ga-lx', (-( cr * lxS + sr * lyS)).toFixed(2) + 'px');
    gaEl.style.setProperty('--ga-ly', (-(-sr * lxS + cr * lyS)).toFixed(2) + 'px');
  }
  SY.sub(placeSection);
  /* the tuner's hook: re-run the driver without waiting for a scroll */
  window.GA_REPLACE = function () { placeSection(SY.y); };
  addEventListener('resize', function(){
    /* .offerings is a plain spacer and never moves, so its rect is always the
       true layout top. */
    secTop = root.getBoundingClientRect().top + window.scrollY;
    placeSection(SY.y);
  }, { passive: true });

  /* ---- the math ---------------------------------------------------------- */
  var COL     = 1400;                 // the column the whole thing sticks to
  var NATURAL = 1360;                 // 840 + 520 — what the squares pack into
  var S       = COL / NATURAL;        // 35/34 = 1.0294117647...
  var X       = function (n) { return n * S; };   // square space -> column space

  var x320 = X(320);                  // 329.4117...
  var x520 = X(520);                  // 535.2941...

  /* THE SPIRAL, as one path. Each arc is a true quarter circle of radius N; the
     straight runs between them are the stretch tails, N/34 long, which happen
     to be collinear in pairs and so collapse into single L commands. */
  var SPIRAL =
      'M ' + COL + ' 0' +                                  // outer tip, top right
      ' A 840 840 0 0 1 ' + (COL - 840) + ' 840' +         // N=840, centre (560,0)
      ' L 520 840' +                                       // 840's tail + 520's
      ' A 520 520 0 0 1 0 320' +                           // N=520, centre (520,320)
      ' A 320 320 0 0 1 320 0' +                           // N=320 reversed, centre (320,320)
      ' L ' + (x520 - 200) + ' 0' +                        // 320's tail + 200's
      ' A 200 200 0 0 1 ' + x520 + ' 200';                 // N=200, centre (335.294,200)

  /* The construction rectangles are NOT the arc squares — the designer drew
     them at round numbers (335/200/865/641/536/505) next to the exact ones
     (329.41/205.88/864.71/535.29). Both are in the file and both are visible,
     so both are reproduced literally rather than reconciled.

     Figma strokes these INSIDE, so a 1px stroke occupies [x, x+1] and its
     centreline is at x+0.5 — hence the half-pixel inset. */
  var RECTS = [
    { x: 0,   y: 0,   w: 335, h: 335 },
    { x: 335, y: 0,   w: 200, h: 200 },
    { x: 535, y: 0,   w: 865, h: 641 },
    { x: 0,   y: 335, w: 536, h: 505 }
  ];
  var DASHED = { x: 0, y: -576, w: COL, h: 576 };   // 4/4 dashes

  /* `Line 278` (868:15180) — added to the file after the first build of this
     section, along with a rewrite of DASHED's stroke. Both say the same thing:
     the construction now FADES OUT as it rises behind the headline.

     Figma stores it rotated -90deg with size (493,0), so its own u axis runs
     bottom-to-top; transcribed here as plain column coordinates. Frame x=795 is
     column 535 — the seam between the 200 and the 865 rectangle — and the line
     runs from frame y=-50 up to y=443, i.e. from just inside the construction's
     top edge up past the type.

     fadeA/fadeB are where its gradient stroke reaches alpha 0 and alpha 1, off
     the handle positions rather than by eye: 0.91278 x 493 = 450 up from the
     bottom for the transparent end, so cons y = -446, and alpha 1 at the
     bottom, cons y = 4. Above -446 the gradient pads, so the last 43px of the
     node's own box is simply invisible. */
  var VLINE  = { x: 535, y0: 4, y1: -489, fadeA: -446, fadeB: 4 };

  /* DASHED's own gradient, read the same way: 0.16927 x 576 = 97.5 down from
     its top edge is alpha 0 (cons y -478.5) and its bottom edge is alpha 1. */
  var DASH_FADE = { a: -478.5, b: 0 };

  /* 6x6 plus marks. Same union path the hero's plus field tiles, so they are
     literally the same mark at the same size and the same #D9D9D9.

     The file places five of these by hand — at (0,0), (335,0), (535,200),
     (536,335) and (1400,0) in column space. Every one of them is a point where
     two construction lines meet. So rather than transcribing those five, the
     whole set is COMPUTED: take every edge of every construction rectangle,
     intersect all the horizontals against all the verticals, and mark each
     crossing. The five in the file fall out of that automatically — which is
     the check that the rule is the right one — and the rest of the lattice gets
     marked too.

     Everything here is axis-aligned, so an intersection is just "does this
     horizontal's x-range cover this vertical's x, and vice versa". Dedupe is at
     3px because the rectangles were drawn at round numbers a pixel apart in
     places (535 against 536), and two marks a pixel apart read as one smudged
     mark rather than as two. */
  var CROSS_D = 'M3.42871 2.57227H6V3.42871H3.42871V6H2.57129V3.42871H0V2.57227H2.57129V0H3.42871V2.57227Z';

  var CROSSES = (function () {
    var H = [], V = [];
    RECTS.concat([DASHED]).forEach(function (r) {
      H.push({ y: r.y,       x0: r.x, x1: r.x + r.w });
      H.push({ y: r.y + r.h, x0: r.x, x1: r.x + r.w });
      V.push({ x: r.x,       y0: r.y, y1: r.y + r.h });
      V.push({ x: r.x + r.w, y0: r.y, y1: r.y + r.h });
    });
    var out = [];
    H.forEach(function (h) {
      V.forEach(function (v) {
        if (v.x < h.x0 - 0.5 || v.x > h.x1 + 0.5) return;
        if (h.y < v.y0 - 0.5 || h.y > v.y1 + 0.5) return;
        for (var i = 0; i < out.length; i++)
          if (Math.abs(out[i][0] - v.x) < 3 && Math.abs(out[i][1] - h.y) < 3) return;
        out.push([v.x, h.y]);
      });
    });
    return out;
  })();

  /* PLUS a half pixel on ALL FOUR EDGES, not minus on two of them.

     Every 1px stroke on this page has to sit at `coordinate + 0.5` so it lands
     on exactly one device column, and every section has to use the SAME rule or
     the columns they share do not line up. Measured across the whole page, they
     did not: work, studio and the faq all put the column's right edge on device
     column 1660, and this rect — inset by -0.5 because a Figma frame strokes
     INSIDE — put it on 1659. One pixel, but it runs the height of the page and
     it is the first thing you see at a section boundary.

     The inset also split every shared edge in two. Rects [0,335] and [335,535]
     drew their common boundary at 334.5 AND 335.5 — two adjacent columns, so a
     2px smear where the file has one rule — and at 535 that pair had `Line 278`
     sitting between them at a flat 535, straddling two columns at half strength.
     Three strokes inside one pixel. With +0.5 on all four edges they collapse
     onto the single column they were always meant to be.

     The cost is that each rect is one device pixel wider and taller than the
     frame it comes from. That is invisible; the misalignment was not. */
  function rectPath(r) {
    var x0 = r.x + 0.5, y0 = r.y + 0.5, x1 = r.x + r.w + 0.5, y1 = r.y + r.h + 0.5;
    return 'M ' + x0 + ' ' + y0 + ' H ' + x1 + ' V ' + y1 + ' H ' + x0 + ' Z';
  }
  function mk(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  /* ---- build the construction -------------------------------------------- */
  var defs = mk('defs', {});
  var geo  = mk('g', { 'class': 'cons__geo' });

  /* A vertical alpha ramp as a luminance mask — black is transparent, white is
     opaque, so the stop colours ARE the gradient's alpha. One per element,
     because Figma gives the rect and the line different fade-out points. */
  /* SHED THE WIPES ONCE THEY HAVE WIPED. A reveal mask is a fat stroked copy of
     its own path, dash-animated to uncover the line under it. At the end of the
     draw it covers everything it could ever cover, so removing it changes
     nothing visible — and stops it costing a mask compositing pass per stroke
     on every frame for the rest of the document.

     Ablated with tools/ablate-gpu.mjs, canary steady: every per-stroke wipe
     mask on the page is worth -48.6 ms of frame and -52.6 ms of GPU per tick.
     The FIELD masks on the wrapping groups, measured in the same run, are -1.4
     — noise. Only the wipes are shed here; anything the layout depends on
     stays. Safe against rebuilds, which construct these from nothing.

     THIS ONE MAY DELETE THE <mask> NODE OUTRIGHT, and studio.js may not. The
     difference is that offerings has no reset(): play() is guarded by `playing`
     and nothing ever puts it back, so this construction draws once for the life
     of the page. studio rewinds on scroll and its reset() writes dashoffsets
     onto the REVEAL paths, which live inside the mask nodes — so deleting
     them there left the second pass already drawn. See the note in studio.js. */
  var wipes = [];
  function shedWipes() {
    for (var i = 0; i < wipes.length; i++) {
      var el = wipes[i][0], m = wipes[i][1];
      if (el) el.removeAttribute('mask');
      if (m && m.parentNode) m.parentNode.removeChild(m);
    }
    wipes = [];
  }

  function fadeMask(id, yTransparent, yOpaque) {
    var g = mk('linearGradient', { id: id + 'G', gradientUnits: 'userSpaceOnUse',
                                   x1: 0, y1: yTransparent, x2: 0, y2: yOpaque });
    g.appendChild(mk('stop', { offset: '0', 'stop-color': '#000' }));
    g.appendChild(mk('stop', { offset: '1', 'stop-color': '#fff' }));
    defs.appendChild(g);
    var m = mk('mask', { id: id, maskUnits: 'userSpaceOnUse',
                         x: -40, y: -620, width: COL + 80, height: 1500 });
    m.appendChild(mk('rect', { x: -40, y: -620, width: COL + 80, height: 1500,
                               fill: 'url(#' + id + 'G)' }));
    defs.appendChild(m);
    return 'url(#' + id + ')';
  }

  /* Neither of these can be drawn with stroke-dashoffset — that channel is
     already carrying the 4/4 (and 4/6) dash pattern. Each gets a reveal MASK
     instead: a fat stroked copy of the same path, dash-animated, wiping the
     dashed line in.

     An element takes only ONE mask attribute and these need two, so they nest:
     the fade goes on a wrapping <g> and the reveal on the path inside it. SVG
     multiplies them, which is exactly the wanted result — the wipe runs, and
     whatever it has revealed is then faded by height. */
  function dashedLine(d, revealClass, lineClass, fade) {
    var rev = mk('path', { d: d, 'class': 'cons__reveal' });
    var mid = 'consRev' + revealClass;
    var m = mk('mask', { id: mid, maskUnits: 'userSpaceOnUse',
                         x: -20, y: -600, width: COL + 40, height: 1460 });
    m.appendChild(rev);
    defs.appendChild(m);
    var wrap = mk('g', { mask: fade });
    var line = mk('path', { d: d, mask: 'url(#' + mid + ')',
                            'class': 'cons__line ' + lineClass });
    wrap.appendChild(line);
    geo.appendChild(wrap);
    /* the REVEAL only. `fade` stays: it is a height gradient the design needs,
       not a wipe, and it is doing its job at rest. */
    wipes.push([line, m]);
    return rev;
  }

  var revealer = dashedLine(rectPath(DASHED), 'Dash', 'cons__line--dashed',
                            fadeMask('consFadeRect', DASH_FADE.a, DASH_FADE.b));

  /* Authored bottom-to-top so the wipe grows UP out of the construction and
     into its own fade, rather than starting life in the invisible end. */
  /* +0.5, same rule as the rects above — it was flat and therefore blurry. */
  var vRevealer = dashedLine('M ' + (VLINE.x + 0.5) + ' ' + VLINE.y0 + ' V ' + VLINE.y1,
                             'VLine', 'cons__line--vline',
                             fadeMask('consFadeLine', VLINE.fadeA, VLINE.fadeB));

  var strokes = [];
  RECTS.forEach(function (r) {
    var p = mk('path', { d: rectPath(r), 'class': 'cons__line cons__line--rect' });
    geo.appendChild(p); strokes.push(p);
  });
  var spiral = mk('path', { d: SPIRAL, 'class': 'cons__line cons__line--arc' });
  geo.appendChild(spiral); strokes.push(spiral);

  /* The marks go in their OWN group, outside the opacity field below. In the
     file they are #D9D9D9 at full strength — they are not construction lines
     and do not carry the lines' 20%/8%. Leaving them inside the field mask sank
     them to 8% and they all but vanished. */
  var marksG = mk('g', { 'class': 'cons__marks' });
  var marks = [];
  CROSSES.forEach(function (c) {
    /* The translate goes on a WRAPPER, not on the path. .cons__cross carries a
       CSS `transform` for its pop-in scale, and a CSS transform OVERRIDES the
       SVG transform ATTRIBUTE outright rather than composing with it — so with
       both on the same element every mark collapsed onto the origin and only
       one was ever visible. Two elements, one transform each. */
    var g = mk('g', { transform: 'translate(' + (c[0] - 3) + ',' + (c[1] - 3) + ')' });
    var p = mk('path', { d: CROSS_D, 'class': 'cons__cross' });
    g.appendChild(p);
    marksG.appendChild(g); marks.push(p);
  });

  /* ---- the opacity field --------------------------------------------------
     ONE geometry layer, its alpha painted by a radial gradient rather than two
     stacked copies. The gradient's inner stop is the hover boost and its outer
     stop is the resting level, so the cursor spotlight is exact at both ends —
     0.24 under the pointer, 0.05 away from it — with no compositing arithmetic
     and nothing drawn twice. While the lines are still drawing both stops sit
     at 0.20 (the value the file itself uses) and the whole field is flat. */
  var grad = mk('radialGradient', { id: 'consSpot', gradientUnits: 'userSpaceOnUse',
                                    r: 300, cx: COL / 2, cy: 200 });
  grad.appendChild(mk('stop', { offset: '0', 'class': 'cons__stop cons__stop--in' }));
  grad.appendChild(mk('stop', { offset: '1', 'class': 'cons__stop cons__stop--out' }));
  defs.appendChild(grad);

  var field = mk('mask', { id: 'consField', maskUnits: 'userSpaceOnUse',
                           x: -40, y: -620, width: COL + 80, height: 1500,
                           style: 'mask-type:alpha' });
  field.appendChild(mk('rect', { x: -40, y: -620, width: COL + 80, height: 1500,
                                 fill: 'url(#consSpot)' }));
  defs.appendChild(field);
  geo.setAttribute('mask', 'url(#consField)');

  svg.appendChild(defs);
  svg.appendChild(geo);
  svg.appendChild(marksG);   // after geo, so the marks sit over the lines

  /* ---- the draw ----------------------------------------------------------
     Delays overlap heavily on purpose: each line starts well before the one
     before it lands, so the construction assembles as one motion rather than
     as a queue. Order runs outward-in — the dashed frame, then the rectangles,
     then the spiral, which is now a single 3000-unit stroke and therefore gets
     the longest duration of anything here. */
  var STEPS = [{ el: revealer,  delay: 0,  dur: 1000 },
               { el: vRevealer, delay: 60, dur: 900 }]
    .concat(strokes.slice(0, 4).map(function (el, i) {
      return { el: el, delay: 140 + i * 115, dur: 1100 };
    }))
    .concat([{ el: spiral, delay: 620, dur: 2200 }]);

  var LAST = 0;
  STEPS.forEach(function (s) {
    s.len = s.el.getTotalLength();
    s.el.style.strokeDasharray  = s.len + ' ' + s.len;
    s.el.style.strokeDashoffset = s.len;
    s.el.style.transition = 'stroke-dashoffset ' + s.dur + 'ms cubic-bezier(.22,.61,.36,1) ' + s.delay + 'ms';
    LAST = Math.max(LAST, s.delay + s.dur);
  });
  marks.forEach(function (el, i) {
    var d = 1500 + i * 70;
    el.style.transition = 'opacity 420ms ease ' + d + 'ms, transform 420ms cubic-bezier(.34,1.56,.64,1) ' + d + 'ms';
    LAST = Math.max(LAST, d + 420);
  });

  /* ---- state ------------------------------------------------------------- */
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

    /* THE MARK IS BROADCAST. Figma 969:423 is one frame called "offerings +
       work" and the lines in it are one system, not two that happen to abut:
       Line 288 runs x 1660 from y 445 to y 2266 and Line 289 runs x 259 from
       y 777 to y 2266, straight through the seam at 1080. The code splits them
       across two modules because each owns its own SVG, so the only thing left
       to share is the MOMENT.

       Fired unconditionally and listened for by nobody unless the document
       carries `data-fin` — an event with no listener costs one allocation, so
       reference.html is untouched by this line existing. */
    document.dispatchEvent(new CustomEvent('cnvrt:cons'));
  }

  /* Fires once 40% of section 2's OWN content box is on screen — 321px of
     802, i.e. its top at viewport y 759, i.e. scroll 731 at a 1080 viewport.
     That is the trigger this section has always had.

     THE TARGET IS `.offerings__col`, NOT `.offerings__frame`, and that swap is
     the whole rule. The frame WAS section 2's box while it was 802 tall. It
     then became the shared STAGE — section 2, work and studio, 3240px of it —
     and the old test was an intersection *area ratio* against whatever the
     target happened to be. 0.4 of 3240px cannot be shown in a 1080px viewport
     at all: the ratio tops out at 0.333, so the threshold was never crossed and
     the construction never drew. Above ~1296px of viewport it does cross, but
     only once the section has fully arrived and is already being carried off —
     measured at scroll 1800 on a 1440 viewport, against the 731 it wants. That
     is the "starts late, then leaves" this fixes. `.offerings__col` is still
     exactly 802 tall and sits at offset 0 inside the frame, so its top IS
     section 2's top.

     The rule is now VERTICAL and stated as one, rather than an area ratio that
     silently depends on the target's size. Shrinking the root's bottom edge by
     0.4 * the box's own height makes "intersects at all" mean exactly "40% of
     it is on screen", so it cannot drift again if the stage grows a fourth
     section, and it does not weaken on a window narrower than the 1400 column
     the way an area ratio would.

     ONCE PER SESSION. It latches — the observer disconnects on the first play
     and there is no rewind path at all — so the construction draws once,
     finishes, and stays drawn however the page is scrolled afterwards. It used
     to rewind whenever the block left the screen completely and replay from
     zero on the way back; that is gone by request. */
  var col = root.querySelector('.offerings__col') || root;
  var TRIG = Math.round(0.4 * (col.offsetHeight || 802));
  var io = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) { io.disconnect(); play(); return; }
    }
  }, { rootMargin: '0px 0px -' + TRIG + 'px 0px', threshold: 0 });
  io.observe(col);

  /* ---- the cursor spotlight ---------------------------------------------- */
  /* LAZY, the shape faq.js and studio.js already use: scroll and resize only
     INVALIDATE and the rect is read inside pointermove. Re-measuring eagerly on
     every scroll event is a forced layout per event — at trackpad rates several
     a frame — to keep a number warm for a pointer that is usually still. */
  var box = null;
  function remeasure() { box = svg.getBoundingClientRect(); }
  function invalidate() { box = null; }
  addEventListener('resize', invalidate, { passive: true });
  addEventListener('scroll', invalidate, { passive: true });

  root.addEventListener('pointermove', function (e) {
    if (!box || !box.width) remeasure();
    var k = COL / box.width;                       // user units per css px
    grad.setAttribute('cx', (e.clientX - box.left) * k);
    grad.setAttribute('cy', (e.clientY - box.top) * k - 576);   // viewBox min-y
  }, { passive: true });
})();
