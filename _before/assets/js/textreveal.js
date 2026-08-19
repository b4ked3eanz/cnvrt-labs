/* ============================================================================
   SECTION 2 — the type reveal.

   Built from `text reveal.mp4`, dissected frame by frame with
   tools/vid-mask.html (which recovers the reference's actual alpha mask by
   registering each frame against the finished one and dividing ink-now by
   ink-when-done). What that measurement settled, and what each finding forced:

     * the boundary cuts THROUGH glyphs — the 4x zoom shows a left-bright /
       right-dark ramp inside a single `e`. So this is a per-pixel mask over the
       text, NOT a per-character opacity stagger;
     * alpha is not monotonic in x: patches ignite well ahead of the front and
       holes linger behind it. That is a static 2D field displacing a threshold;
     * progress against time is very nearly linear;
     * nothing moves and nothing blurs. Alpha only.

   So:  alpha(x,y,t) = shape( clamp( (p(1+E) - order(x,y)) / E ) )

   `order` is a static greyscale texture, `p` is the only animated quantity, and
   `shape` is the ink.

   ---------------------------------------------------------------------------
   THE FIELD — what makes it read as ink rather than as a gradient wipe

   A single fbm gives round, soapy blobs. Ink on paper does four specific things
   and each one is a separate term here:

     1. FINGERING. A wet front in a porous medium does not stay smooth; it
        breaks into lobes (Saffman-Taylor). Reproduced by DOMAIN WARPING — the
        field is sampled at (x,y) displaced by a second noise field, iq's warped
        fbm. This is what bends the chunk boundaries into lobes and inlets
        instead of circles.
     2. FIBER-FOLLOWING. Ink wicks along fibres, so tendrils run with the flow.
        Reproduced by sampling ANISOTROPICALLY — every octave has its own cellX
        and cellY — so features come out stretched along the direction the front
        travels. The same anisotropy is what lets the boundary wiggle inside a
        single 56px line instead of standing up as a vertical wall.
     3. FEATHERING. The wet edge is ragged at the scale of the paper's grain.
        Reproduced by a RIDGED octave (1-|2n-1| creases noise into veins rather
        than lobes) plus a fine octave at stroke scale.
     4. SOAK. Ink arrives faint and then darkens; it does not fade up linearly.
        This one is NOT spatial — no amount of noise produces it. It is the
        shape of the alpha response, and it takes a SECOND transfer stage: the
        linear threshold is followed by a `type="table"` transfer that holds
        three quarters of the band under alpha 0.3 and then snaps. A WIDE band
        plus that back-loaded table is the bleed — a long faint mottled fringe
        creeping ahead of a near-solid core, which is what no single edge width
        can give you. A `type="gamma"` curve was tried here first; it dims the
        fringe but cannot hold it flat and then break, so it reads as a plain
        opacity fade.

   The one number that governs all of this is each octave's amplitude DIVIDED BY
   `edge` — that ratio is how much alpha the octave can actually swing. Under 1
   it cannot cross the transition band at all and the whole effect collapses
   back into a smooth gradient wipe. Getting that wrong, twice, is what the
   comments in P are guarding against.

   ---------------------------------------------------------------------------
   HOW IT IS APPLIED without giving up real DOM text

   The texture goes into an SVG <mask> as an <image> and the threshold is an
   feComponentTransfer over it:  slope = -1/E,  intercept = p(1+E)/E. Animating
   the whole reveal is two attribute writes per sentence per frame. The text
   stays real DOM text — selectable, in flow, in its own faces. No rasterising,
   no canvas double, no font re-embedding, which is what sank all three of the
   earlier attempts at this (see PLAN.md).

   Each sentence carries its OWN texture, sized to its own box at 1:1. Two
   reasons, both load-bearing: the grain octave is at stroke scale and a texture
   stretched over the whole 1400x802 column could not resolve it; and each
   sentence needs its own local ramp so it performs a complete left-to-right
   fill of ITSELF rather than catching a slice of one column-wide sweep. The
   noise is still sampled in COLUMN coordinates, so no two sentences get the
   same pattern of chunks.

   Two encodings that silently ruin this, both handled:
     - `mask: url(#id)` is the SHORTHAND. Chrome ignores an SVG <mask> given to
       `mask-image` alone — it looks for an image, finds none, and renders the
       element unmasked.
     - `color-interpolation-filters` must be sRGB. The default linearRGB remaps
       the texture before the transfer sees it and bends the ramp.

   Trigger, not scrub: two IntersectionObservers on the headline, forward past
   one line and backward past the other. The reverse is a true rewind of the
   staggered timeline, so the sentences drain bottom-up in the order they filled.
   ==========================================================================*/
/* ---------------------------------------------------------------------------
   ONE FIELD, TWO INSTANCES. The module was written against section 2 and
   nothing about the field is section-2-specific — so rather than a second copy
   of a 700-line noise implementation for section 3's copy, the whole thing is a
   factory and the five things that were hard-wired are arguments:

     root/col   the element to search and the coordinate space to sample in
     targets    which sentences get a mask
     anchor     whose live geometry decides fill and drain
     pfx        the filter/mask id prefix — two instances in one document cannot
                both own `#tr-m0`
     once       fill and then stay filled, never drain

   Section 2's call below passes exactly what the module used to hard-code, so
   its behaviour is unchanged; section 3's passes `once: true`, because the copy
   there is REPLACED on every item and a second reveal over a scramble would be
   two different treatments fighting for the same glyphs. First arrival gets the
   shader; every switch after it gets the randomiser. */
function makeReveal(CFG) {
  'use strict';

  var root = document.querySelector(CFG.root);
  if (!root) return;
  var col = CFG.col ? root.querySelector(CFG.col) : root;
  if (!col) return;                 // every offset below is in the column's space
  var PFX = CFG.pfx;

  /* ---- knobs -------------------------------------------------------------
     Lengths are column px. The reference's block is ~590px wide at ~25px type
     and ours is 56px, so anything transcribed from it is scaled by ~2.2. */
  var P = {
    /* --- the field ---
       What matters is not an octave's absolute amplitude but its amplitude
       DIVIDED BY `edge`: that ratio is how much alpha the octave can swing.
       Under 1 it cannot even cross the transition band and the whole thing
       collapses back into a smooth gradient wipe, which is exactly what a first
       pass at these numbers produced. Read the comments as multiples of edge.

       Cell sizes are ABSOLUTE px and ANISOTROPIC — a separate x and y for
       every octave. Both matter and neither is optional:

         x  sets how wide a chunk is. cellX/width near 0.15 is the reference's
            proportion (a ~90px cell across a ~590px block) and puts 6-7 lobes
            across a line rather than 3.
         y  is what lets the boundary wiggle INSIDE a line. Our sentences are
            single 56px lines, so with an isotropic cell of 165 the field is
            near-constant over the line's height and the mask edge comes out a
            straight vertical wall. cellY well under the line height is what
            makes the edge cut glyphs at different heights, which is the
            reference's signature.

       Each octave is normalised to its own measured 0..1 range before its
       amplitude is applied (see orderMap), so an amplitude here IS its full
       peak-to-peak swing in order units. Without that step value-noise fbm only
       ever spans about half its nominal range and every amplitude quietly does
       half of what it says — which is how a first pass at this collapsed back
       into a smooth gradient wipe. */
    chunkX: 185, chunkY: 74, chunk: 0.58,   // 5.3x edge p-p — THE chunks
    fiberX:  78, fiberY: 27, fiber: 0.26,   // ridged: capillary tendrils
    grainX:  24, grainY: 13, grain: 0.12,   // stroke-scale mottle in the fringe
    warpX : 200, warpY : 90, warp : 95,     // px of domain warp: the fingering
    seed  : 11,

    /* --- the edge ---
       A WIDE band, deliberately, with the alpha back-loaded into the end of it.
       That combination is the bleed: ~250px of faint, mottled fringe creeping
       ahead of ~50px of near-solid core, which is what ink soaking into paper
       does and what no single-width edge can imitate. `soak` is the transfer
       table — 3/4 of the band sits under alpha 0.3, then it snaps. */
    edge : 0.11,
    soak : [0, 0.06, 0.16, 0.38, 1],

    /* --- the clock --- */
    inMs   : 2200,     // ONE sentence, 0 -> 1
    stagger: 520,      // each sentence starts this long after the one above it
    outMs  : 1400,     // the whole rewind, all sentences
    IN     : 0.25,     // fill once the headline is above (1-IN) of the viewport
    OUT    : 0.08      // drain once it falls back below (1-OUT)
  };

  var TARGETS = CFG.targets;

  var els = TARGETS.map(function (s) { return root.querySelector(s); })
                   .filter(Boolean);
  if (!els.length) return;
  var anchor = root.querySelector(CFG.anchor) || els[0];
  var N = els.length;

  /* Reduced motion: the type is simply there. No mask, no observer. */
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* Hide first, unmask second — the textures are data URLs and have to decode
     before the masks can resolve; an unresolved mask paints the element whole. */
  els.forEach(function (el) { el.style.opacity = '0'; });

  /* ---- noise --------------------------------------------------------------
     Integer hash, not the usual fract(sin(dot(...))). Four terms per octave and
     28 hashes per texel over ~280k texels is 7.7M lookups to bake the four
     textures; with Math.sin that is most of a second of blocking script at
     startup, and this is ~10x cheaper for a field nobody can tell apart. */
  function hash (i, j, s) {
    var n = (i * 374761393 + j * 668265263 + s * 1274126177 + P.seed * 2246822519) | 0;
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177) | 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise (x, y, cx, cy, s) {
    var i = Math.floor(x / cx), j = Math.floor(y / cy);
    var fx = x / cx - i, fy = y / cy - j;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash(i, j, s),     b = hash(i + 1, j, s);
    var c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  /* two octaves is enough per term here — the terms themselves are the octaves */
  function fbm2 (x, y, cx, cy, s) {
    return vnoise(x, y, cx, cy, s) * 0.68 +
           vnoise(x, y, cx * 0.43, cy * 0.43, s + 1) * 0.32;
  }
  /* creases the noise into veins instead of lobes: the feathering term */
  function ridge (x, y, cx, cy, s) {
    return 1 - Math.abs(2 * vnoise(x, y, cx, cy, s) - 1);
  }

  /* Each target's box in column space. Measured, not read off the stylesheet:
     the note is a flex stack whose height depends on the faces. */
  function measure () {
    var cb = col.getBoundingClientRect();
    return els.map(function (el) {
      var b = el.getBoundingClientRect();
      return { el: el,
               x: Math.round(b.left - cb.left), y: Math.round(b.top - cb.top),
               w: Math.round(b.width),          h: Math.round(b.height) };
    });
  }

  /* ---- the order texture, one per sentence -------------------------------
     Sized to the element's own box at 1:1 (plus PAD, so the mask region never
     cuts a descender). The four together are ~190k texels against the column's
     1.1M, which is what makes 1:1 — and therefore the stroke-scale grain —
     affordable at all.

     Normalised over the IN-BOX texels only, so p maps to this sentence exactly.
     Normalising over anything larger wastes the ends of the clock: the field's
     extremes land outside the type and the last stretch of the animation moves
     nothing. */
  var PAD = 12;

  function orderMap (b) {
    var w = b.w + PAD * 2, h = b.h + PAD * 2;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'), im = g.createImageData(w, h);
    var n = w * h;
    var ch = new Float32Array(n), fi = new Float32Array(n), gr = new Float32Array(n);
    var k = 0;

    /* pass 1 — the three octaves, raw */
    for (var ty = 0; ty < h; ty++) {
      for (var tx = 0; tx < w; tx++, k++) {
        var cx = b.x - PAD + tx, cy = b.y - PAD + ty;   // COLUMN coordinates

        /* 1. fingering — displace the sample point (iq's warped fbm) */
        var wx = P.warp * (vnoise(cx, cy, P.warpX, P.warpY, 3) - 0.5);
        var wy = P.warp * (vnoise(cx, cy, P.warpX, P.warpY, 9) - 0.5);
        var X = cx + wx, Y = cy + wy;

        ch[k] = fbm2(X, Y, P.chunkX, P.chunkY, 1);    // 2. the chunks
        fi[k] = ridge(X, Y, P.fiberX, P.fiberY, 5);   // 3. capillary tendrils
        gr[k] = fbm2(X, Y, P.grainX, P.grainY, 13);   // 4. stroke-scale feather
      }
    }

    /* pass 2 — normalise each octave to its own measured range, so an amplitude
       in P is its true peak-to-peak swing. Value noise, and fbm of it even more
       so, never reaches its nominal 0 and 1: skipping this silently halves
       every amplitude, and half of these numbers is a plain gradient wipe. */
    function unit (a) {
      var lo = Infinity, hi = -Infinity, i;
      for (i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
      var d = (hi - lo) || 1;
      for (i = 0; i < a.length; i++) a[i] = (a[i] - lo) / d;
    }
    unit(ch); unit(fi); unit(gr);

    /* pass 3 — the ramp uses UNWARPED x, so the sweep direction stays honest
       and every wobble in the front is the field's doing rather than the ramp's */
    var vals = new Float32Array(n);
    for (k = 0; k < n; k++) {
      var px = k % w;
      vals[k] = (px - PAD) / b.w
              + P.chunk * (ch[k] - 0.5)
              + P.fiber * (fi[k] - 0.5)
              + P.grain * (gr[k] - 0.5);
    }

    var mn = Infinity, mx = -Infinity;
    for (var y2 = PAD; y2 < PAD + b.h; y2++) {
      for (var x2 = PAD; x2 < PAD + b.w; x2++) {
        var v = vals[y2 * w + x2];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    if (!isFinite(mn) || mx <= mn) { mn = 0; mx = 1; }
    var span = mx - mn;

    for (k = 0; k < vals.length; k++) {
      var q = Math.max(0, Math.min(255, Math.round((vals[k] - mn) / span * 255)));
      im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = q;
      im.data[k * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  }

  /* ---- defs --------------------------------------------------------------
     Per sentence: a filter holding TWO transfer stages, and a mask holding the
     texture filtered through it.

       stage 1  linear   the moving threshold      (animated)
       stage 2  table    the soak                  (static)

     They have to be separate primitives. feComponentTransfer applies one
     function per channel, and the clamp to [0,1] between primitives is exactly
     what the table needs to see — it shapes a clean 0..1 ramp, not the raw
     unbounded output of the threshold. */
  var NS  = 'http://www.w3.org/2000/svg';
  var XL  = 'http://www.w3.org/1999/xlink';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  document.body.appendChild(svg);

  var defs = document.createElementNS(NS, 'defs');
  svg.appendChild(defs);

  var CH = ['R', 'G', 'B'];
  var thr = [], tbl = [], masks = [], imgs = [], key = '';

  function makeDefs (i) {
    var f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', PFX + 'f' + i);
    f.setAttribute('x', '0'); f.setAttribute('y', '0');
    f.setAttribute('width', '100%'); f.setAttribute('height', '100%');
    f.setAttribute('color-interpolation-filters', 'sRGB');

    var t1 = document.createElementNS(NS, 'feComponentTransfer');
    var t2 = document.createElementNS(NS, 'feComponentTransfer');
    thr[i] = []; tbl[i] = [];
    CH.forEach(function (ch) {
      var a = document.createElementNS(NS, 'feFunc' + ch);
      a.setAttribute('type', 'linear');
      a.setAttribute('slope', '0'); a.setAttribute('intercept', '0');
      t1.appendChild(a); thr[i].push(a);

      var b = document.createElementNS(NS, 'feFunc' + ch);
      b.setAttribute('type', 'table');
      t2.appendChild(b); tbl[i].push(b);
    });
    f.appendChild(t1); f.appendChild(t2);
    defs.appendChild(f);

    var m = masks[i] = document.createElementNS(NS, 'mask');
    m.setAttribute('id', PFX + 'm' + i);
    m.setAttribute('maskUnits', 'userSpaceOnUse');
    var im = imgs[i] = document.createElementNS(NS, 'image');
    im.setAttribute('preserveAspectRatio', 'none');
    im.setAttribute('filter', 'url(#' + PFX + 'f' + i + ')');
    m.appendChild(im);
    defs.appendChild(m);
  }

  function build () {
    var boxes = measure();
    var k2 = boxes.map(function (b) { return b.x + ',' + b.y + ',' + b.w + ',' + b.h; })
                  .join(';') + '|' + JSON.stringify(P);
    if (k2 === key) return;
    key = k2;

    boxes.forEach(function (b, i) {
      /* A FINISHED `once` REVEAL OWNS NO MASK AND MUST NOT BE GIVEN ONE BACK.
         See `done` above. Skipping it also skips orderMap(), which bakes a
         warped-fbm field at 1:1 over the element's own box — ~250k texels for
         the work headline alone — so this is also the difference between a
         resize costing nothing and a resize re-baking every sentence that has
         already played. */
      if (done[i]) return;
      if (!thr[i]) { makeDefs(i); b.el.style.mask = b.el.style.webkitMask = 'url(#' + PFX + 'm' + i + ')'; }
      var href = orderMap(b);
      imgs[i].setAttributeNS(XL, 'href', href);    // xlink for the older parser
      imgs[i].setAttribute('href', href);
      /* the mask REGION clips as hard as the texture does — anything outside it
         is masked away whatever the transfer says */
      masks[i].setAttribute('x', -PAD);
      masks[i].setAttribute('y', -PAD);
      masks[i].setAttribute('width',  b.w + PAD * 2);
      masks[i].setAttribute('height', b.h + PAD * 2);
      imgs[i].setAttribute('x', -PAD);
      imgs[i].setAttribute('y', -PAD);
      imgs[i].setAttribute('width',  b.w + PAD * 2);
      imgs[i].setAttribute('height', b.h + PAD * 2);
      var soak = P.soak.join(' ');
      tbl[i].forEach(function (n) { n.setAttribute('tableValues', soak); });
    });
    lastP = [];
    /* AND PAINT WHAT WAS JUST BUILT. Every def makeDefs() creates starts at
       slope 0, and the only other thing that writes a slope is paint() by way
       of tick() — which is not running unless the timeline is. Painting here
       makes "after build(), the filters show the current p" true whenever
       build() is called, rather than only when it happens to be mid-animation.
       lastP was just cleared, so this is not a no-op. */
    paint();
    return imgs[0] && imgs[0].getAttribute('href');
  }

  /* ---- the clock ---------------------------------------------------------
     ONE timeline in ms, of length TOTAL, run forward at rate 1 and backward at
     whatever rate empties it in outMs. Sentence i simply reads it `stagger`
     later than sentence i-1, so the stagger is inherent rather than a set of
     timers to keep in sync, an interrupt reverses from wherever it stands, and
     the rewind drains bottom-up in the order the fill arrived. */
  function TOTAL () { return (N - 1) * P.stagger + P.inMs; }

  var elapsed = 0, rate = 0, last = 0, raf = 0, on = false, lastP = [];

  /* DONE IS NOT THE SAME AS NOT BUILT YET.

     This one was found while reading for the tick() bug above and has NOT been
     observed in the wild — it is here because it reaches the same blank copy by
     a second route, and because closing it makes resize cheap.

     paint() finishes a `once` reveal by taking the mask off and setting
     thr[i] = null. build() decides whether to bake an element by asking
     `if (!thr[i])`. Those are the same test, so a build() landing after the
     reveal has finished walks back into makeDefs() — which initialises the
     threshold at slope 0 / intercept 0, i.e. mask everything — re-applies the
     mask, and leaves it there, because paint() is only ever driven by tick()
     and tick() is not running once rate has hit 0.

     build() is bound to `resize` and to document.fonts.ready, so the window is
     real: any resize after the copy has revealed would do it. */
  var done = [];

  function ease (u) { return 1 - Math.pow(1 - u, 1.6); }   // mild ease-out

  function paint () {
    for (var i = 0; i < N; i++) {
      if (!thr[i]) continue;
      var u = (elapsed - i * P.stagger) / P.inMs;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      var p = ease(u);
      /* A FINISHED `once` REVEAL TAKES ITS MASK OFF, and that is a correctness
         fix rather than a tidy-up.

         The mask is an <image> baked at the element's box plus a 12px margin,
         and an SVG <mask> is BLACK outside its own content — so anything the
         element grows into afterwards is not merely unmasked, it is erased. In
         section 3 the copy is replaced on every item, and the first item's
         headline is one line while the next one's is two: the second line laid
         out correctly, took its place in the flow, and then vanished, which
         reads as the box clipping its text.

         At p = 1 the mask is alpha 1 everywhere inside itself, so removing it
         is pixel-identical — and it costs a filter per element less as well.
         Only for `once`: an instance that can drain still needs its mask.

         IT IS TESTED BEFORE THE NO-CHANGE GUARD, not after, and that placement
         is the whole of it. The guard skips an element whose p has not moved by
         1e-4 since the last frame — which is exactly the shape of the LAST
         frame of a reveal, where p has already eased to within a whisker of 1.
         Below the guard, a quarter of the runs therefore never reached this at
         all: measured 4 of 16 loads on 2026-08-19 finishing with the mask still
         installed, an SVG <mask> plus two feComponentTransfer primitives left
         on the headline for the life of the page, doing nothing and costing a
         filter pass per frame on a page whose frame is already GPU-bound.

         There is no slope worth writing on the way out: the mask is leaving. */
      if (CFG.once && p >= 1) {
        els[i].style.mask = els[i].style.webkitMask = '';
        thr[i] = null;
        done[i] = true;
        lastP[i] = p;
        continue;
      }
      if (lastP[i] !== undefined && Math.abs(lastP[i] - p) < 1e-4) continue;
      lastP[i] = p;
      var slope = -1 / P.edge, inter = p * (1 + P.edge) / P.edge;
      for (var c = 0; c < 3; c++) {
        thr[i][c].setAttribute('slope', slope);
        thr[i][c].setAttribute('intercept', inter);
      }
    }
  }

  function tick (now) {
    /* dt IS CLAMPED AT BOTH ENDS, and the lower end is not defensive tidying —
       it is a measured bug that blanked whole sections of copy.

       `last` is set by run(), which is called from inside somebody else's rAF
       callback: work.js's setDev, studio.js, footer.js. `now` is the NEXT
       frame's timestamp, and a frame's timestamp is when that frame STARTED,
       not when the callback got around to running. So on a machine where the
       driving callback overruns its frame, performance.now() taken inside
       frame N is LATER than the vsync stamp of frame N+1, and `now - last`
       comes back negative.

       With the old stop clauses that was fatal and silent. elapsed went
       negative on the very first tick, `elapsed <= 0` read it as "the drain has
       finished", zeroed the rate and dropped the frame — so a reveal that had
       just been asked to run forward stopped dead at p = 0, with its mask still
       fully closed, for as long as the page stayed open. The type is laid out,
       opacity 1, in the right box, and invisible.

       Measured on 2026-08-19 with tools/flake-reveal.mjs, on a box also running
       Figma, Arc and Cursor: 5 of 14 loads lost section 3's copy, and 2 of 12
       on a quieter pass. The instrument caught run() being called exactly once
       with rate going 0 -> 1 and raf true, and the timeline still reading
       elapsed 0 / rate 0 / no pending frame afterwards — which leaves this
       clause as the only way out. The signature on screen is the five TR3
       targets gone at once with the tag chips between them still there.

       THE STOPS ARE NOW DIRECTIONAL, which is what they always meant: running
       forward, the end of the timeline is TOTAL; running backward, it is 0.
       Reaching 0 while going forward is the START, and there is nothing to
       stop about it. */
    var dt = now - last;
    if (dt < 0) dt = 0; else if (dt > 64) dt = 64;
    last = now;
    elapsed += dt * rate;
    var T = TOTAL();
    if (elapsed > T) elapsed = T;
    if (elapsed < 0) elapsed = 0;
    if (rate > 0 && elapsed >= T) rate = 0;
    if (rate < 0 && elapsed <= 0) rate = 0;
    paint();
    raf = rate ? requestAnimationFrame(tick) : 0;
  }
  function run (forward) {
    rate = forward ? 1 : -(TOTAL() / P.outMs);
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  /* ---- go ---------------------------------------------------------------- */
  function start () {
    var href = build();
    elapsed = 0; paint();

    var probe = new Image();
    probe.onload = probe.onerror = function () {
      els.forEach(function (el) { el.style.opacity = ''; });
    };
    probe.src = href;

    /* A LINE CROSSING, not a ratio. The construction triggers on the frame's
       intersectionRatio, which works there but cannot work here: that frame is
       1080px and fixed, so its ratio tops out at vh/1080 — on a viewport under
       ~675px it could never reach a 0.45 threshold and this would never fire.
       Two lines expressed as fractions of the viewport instead, so the trigger
       sits at the same place on screen whatever the screen is, and the 17vh
       between them is the hysteresis.

       The observers only WAKE US at the right moments; the decision is made
       from live geometry, deliberately. Driving `on` straight off the entries
       is a real bug and it bit: the two observers deliver independently, so the
       stale `!isIntersecting` entry from before the fill can arrive AFTER the
       fill has started, flip `on` to false, and leave the genuine exit later
       with nothing to do — the reveal fills and then simply never drains.
       Re-reading the anchor at callback time cannot get out of order.

       Leaving upward is not a reverse, and this shape gets that for free: once
       the headline is off the top its `top` is negative, which satisfies the
       fill test and fails the drain test, so scrolling on past the section
       leaves the type filled instead of draining it on the way out. */
    function decide () {
      var top = anchor.getBoundingClientRect().top, vh = innerHeight || 1;
      if (!on) { if (top <= vh * (1 - P.IN))  { on = true;  run(true);  } }
      /* `once` never drains — see the factory note at the top. */
      else if (!CFG.once) { if (top >= vh * (1 - P.OUT)) { on = false; run(false); } }
    }
    function wake (margin) {
      new IntersectionObserver(decide, {
        rootMargin: '0px 0px ' + (-margin * 100) + '% 0px', threshold: 0
      }).observe(anchor);
    }
    /* `manual` — the section drives it. Section 3 has ONE trigger for the whole
       section (the television's top edge crossing the top of the screen) and
       the piece settling, the construction drawing and this all hang off it, so
       a second observer here would be a second opinion about when the section
       arrived. work.js calls TR3.run(true) once. */
    if (!CFG.manual) { wake(P.IN); wake(P.OUT); decide(); }

    addEventListener('resize', build, { passive: true });
  }

  start();

  /* Faces land after first layout and move the note block; re-measure, and
     rebake only if a box actually shifted. */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);

  /* Debug hook. TR.park(f) stops the clock and holds the whole staggered
     timeline at fraction f; TR.tune({...}) re-bakes the field with new knobs. */
  window[CFG.name] = {
    P: P,
    total: TOTAL,
    state: function () { return { on: on, elapsed: Math.round(elapsed),
                                  rate: +rate.toFixed(2), raf: !!raf }; },
    get : function () { return TOTAL() ? elapsed / TOTAL() : 0; },
    run : run,
    park: function (f) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      rate = 0; elapsed = f * TOTAL(); paint();
    },
    tune: function (o) {
      for (var k in o) P[k] = o[k];
      build();
      var f = TOTAL() ? elapsed / TOTAL() : 0;
      elapsed = f * TOTAL(); lastP = []; paint();
    }
  };
}

/* Section 2 — exactly what the module used to hard-code. */
makeReveal({
  name: 'TR', pfx: 'tr-',
  root: '.offerings', col: '.offerings__col',
  targets: ['.offerings__lede', '.offerings__head',
            '.offerings__note-t', '.offerings__note-b'],
  anchor: '.offerings__head'
});

/* Section 3 — the same front over the work copy, ONCE.

   The anchor is the headline box rather than the headline, because the copy
   inside it is rewritten on every item and the box is the thing that stays put.
   `.work__col` is the coordinate space: the noise is sampled in it, so no two
   sentences catch the same chunks, and every mask is baked at its own box's
   size at 1:1 — the same two rules section 2 needs. */
makeReveal({
  name: 'TR3', pfx: 'tr3-', once: true, manual: true,
  root: '#wkCol', col: null,
  targets: ['#wkHead', '#wkBrand', '#wkSub', '#wkDesc', '#wkDate'],
  anchor: '.work__head'
});

/* Section 4 — studio. The same front over the studio copy.

   `manual`, and NOT because studio has one trigger the way section 3 does. The
   default observer watches the anchor's rect, and studio's anchor lives inside
   a position:fixed panel whose only motion is a transform written by script.
   The construction's first pass made exactly this mistake with an
   IntersectionObserver and fired 1080px late — see ref/studio-preflight.md,
   Task 2. studio.js already computes where the panel is, every frame, from the
   stage position; it calls TRST.run() so there is one opinion about when this
   section arrived rather than two.

   NOT `once`. Section 3 fills and stays filled because its copy is REPLACED on
   every work item and a second reveal over a scramble would be two treatments
   fighting for the same glyphs. Studio's copy is static and nothing ever
   replaces it, so it drains on the way back out the way section 2's does.

   The targets are the SLOTS, not the spans inside them. Each mask is baked
   from its target's getBoundingClientRect(), and a focused span is scaled 1.1 —
   measuring that would bake a mask 10% too large. The slot never transforms.
   See the two-elements-per-row note in studio.css. */
makeReveal({
  name: 'TRST', pfx: 'st-', manual: true,
  root: '#stCol', col: null,
  targets: ['.studio__head', '.studio__note',
            '.studio__line[data-i="0"]', '.studio__line[data-i="1"]',
            '.studio__line[data-i="2"]'],
  anchor: '.studio__list'
});

/* Section 6 — the footer, and it needs TWO instances because its copy arrives
   at two different moments. The storyboard (962:5051) says it outright: the
   headline reveals as you scroll in, and the bar's text reveals 750ms into the
   planet's rise, which is three beats later.

   `manual` for the reason studio's is manual: this panel is inside a
   position:fixed stage, so the default observer would watch a rect that never
   moves. footer.js already computes where the panel is every frame and calls
   run() — one opinion about when the section arrived, not two.

   NOT `once`: the copy is static and nothing replaces it, so it drains on the
   way back out the way section 2's does. */
makeReveal({
  name: 'TRF', pfx: 'trf-', manual: true,
  root: '#footCol', col: null,
  targets: ['.footer__line--a', '.footer__line--b'],
  anchor: '.footer__line--a'
});

makeReveal({
  name: 'TRFB', pfx: 'trfb-', manual: true,
  root: '#footCol', col: null,
  targets: ['.footer__jump', '.footer__reach', '.footer__legal',
            '.footer__addr', '.footer__closer'],
  anchor: '.footer__closer'
});
