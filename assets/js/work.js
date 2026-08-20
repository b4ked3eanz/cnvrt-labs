/* ============================================================================
   SECTION 3 — "work". Figma B1cmOLvPovPPNLZUWg0I5s, node 876:15298.

   Four things live in here and they are deliberately one module, because three
   of them are the same clock:

     1. THE PIN        section 3 holds the screen while its items scrub past.
                       Published as window.WORK_PIN, which offerings.js clamps
                       the shared stage's position through — one element, one
                       transform, one clock, exactly as scroll.js requires.
     2. THE ENTRANCE   the piece arrives zoomed and turned and rights itself.
                       A TRIGGER, not a scrub: it fires once on its own clock.
     3. THE ITEMS      scroll-scrubbed. The scroller sweeps up through the copy
                       and then the picture; the copy scrambles line by line as
                       it crosses each line, and the picture tears open behind
                       it on 26 uneven strips. Ported from demon.md 2.2/2.4 —
                       the transition run 3 already built.
     4. THE CONSTRUCTION  generated from MEASURED geometry, not traced.

   Nothing here runs on a clock except the entrance and the scramble. Scroll
   position IS the timeline for everything else, which is why scrubbing back
   retraces it for free and there is no direction flag anywhere.
   ==========================================================================*/
(function () {
  'use strict';

  var sec = document.getElementById('work');       // the spacer
  var col = document.getElementById('wkCol');      // the visible section
  if (!sec || !col) return;

  var root    = document.documentElement;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ============================================================ FINHOPEFULLY ==
     `<html data-fin>` — set by finhopefully.html, absent from reference.html, and
     read off the document rather than off a global so it is already true before
     the first script byte runs.

     Figma 969:423 is ONE frame, named "offerings + work", 1920 x 2160. The two
     halves stopped being two sections in the file, and these three changes make
     the page agree with it:

     1. THE CONSTRUCTION DRAWS ON SECTION 2'S MARK. Both sets of lines are one
        continuous system in the file — Line 288 runs from y 445 to y 2266,
        Line 289 from y 777 to y 2266, both straight through the 1080 seam — so
        they now draw as ONE event, off `cnvrt:cons` from offerings.js, instead
        of section 3's half waiting for its own arrival. The trade is stated
        plainly: at section 2's mark section 3's column top is ~1839 in a 1080
        viewport, so the lower half of the draw happens off screen and is
        already there when it is scrolled to. That is the point — it is the
        heaviest thing that used to run during the arrival.

     2. THE DEVICE DOES NOT SETTLE. It is posed once at 1 and never written
        again, so the per-frame `--wk-dev-s` write, the `is-scaling` render
        surface, the `will-change: transform` it carries, and the re-raster of
        the whole television subtree — monitor, three bloom plates, the CRT
        mask, the screen — all leave the arrival band entirely. work.css's own
        `var(--wk-dev-s, 1)` fallback is what holds it settled, so nothing has
        to be written for it to be right.

     3. NOTHING ELSE MOVES. The copy's reveal still fires on DEV_MARK of the
        SAME window: `raw` is pure scroll geometry — DEV_START and DEV_END are
        derived from the layout, not from the pose — so dropping the pose does
        not move it by a pixel. The item switching is downstream of `itemT()`
        and is not touched at all. */
  var FIN = root.hasAttribute('data-fin');
  /* Figma 990:4328's rebuilt hand-off — see assets/js/wktrans.js. Implies FIN
     and only ever narrows what FIN does; nothing branches on TR alone. */
  var TR  = root.hasAttribute('data-tr');

  /* ---------------------------------------------------------------- knobs ---
     Live-tunable: window.WORK_TUNE is read on every measure, so a value poked
     from the console takes effect on the next scroll frame. */
  var K = window.WORK_TUNE = window.WORK_TUNE || {};
  function knob(k, v) { if (K[k] == null) K[k] = v; }

  knob('hold0',  0.80);   // viewport heights item 0 holds before anything moves
  knob('seg',    1.20);   // viewport heights of scroll per transition
  knob('hold',   0.45);   // fraction of a segment that is dead hold (demon 2.4)
  knob('release',
       document.documentElement.hasAttribute('data-fin') ? 1.30 : 1.00);  // viewport heights the copy + construction take to leave
  /* THE COPY'S FADE OVER THE RELEASE, and it had to come down with secLift.

     1.05 was demon.md's own curve: an exponent just over 1 holds the text
     readable through the first HALF of the release and drops it late. That was
     right while the device outran the copy — they never met, so the copy could
     stay up as long as it liked. The copy LEADS now, and `.work__content` sits
     at frame y 593 against a device box starting at 0, so leading means going
     straight over the screen. Measured at 1.05: relP 0.27 put the headline
     across the picture at 0.75 opacity, which is the same defect the retired
     devLift note records at 0.62 and the reason it was ever set to 1.55.

     Under 1 the curve inverts: it drops fast and trails off, so the copy is
     half gone by the bezel and a ghost by the screen. It costs nothing
     readable — the whole pin is at fade 1 and this is only the exit. */
  knob('relFade', 0.55);
  /* TR: where beat 1's extra change sits inside the release, as fractions of
     it. It has to END before the release does, because the trigger for beat 2
     arms at relP 1 and the photograph has to be settled by then — 990:4331
     zooms out of a CRT that is already showing it. */
  knob('trIn',  0.08);
  knob('trOut', 0.72);
  /* 4.50 is demon.md's own ~4.48 — the 180deg turn needed that much scroll to
     read as one continuous rotation. FIN has no turn: the section scrolls away
     and the pricing frame eases in on a clock. What this band has to be is
     long enough that the clock finishes inside it — 1100ms of arrival, 300 of
     wait and 1600 of card growth is 3.0s, which at a normal ~1250 px/s is
     3750px. 3.60 viewport heights is 3888 at 1080. See wkexit.js. */
  knob('exit',
       document.documentElement.hasAttribute('data-fin') ? 3.60 : 4.50);
  /* THE HOLD IS THE SHADER'S NOW. This was 1.00 — a full viewport of scroll where
     the finished pricing state sat and NOTHING moved, which is dead scroll and
     was reported as exactly that: "once the pricing section has fully come into
     the picture I can still scroll for a while and nothing happens".

     It existed because the pricing state used to land on the last scroll frame of
     the pin and the panel released on the same one, so the frame landed 27px
     short of its mark. That is no longer the shape of the beat: the envelope
     follows the turn, `exitT()` still clamps, and at `over == held` the turn is
     complete with envPx at 0 — the frame lands, and the NEXT pixel of scroll
     starts eating it rather than doing nothing with it. Kept as a knob: raise it
     if the finished state ever wants a beat to be read before it goes. */
  /* THE HOLD IS THE BRIEF'S OWN: "let that frame hold for a while and then if I
     scroll the shader transition starts". The pin is still on through this, so
     the pricing frame is simply still while the wheel turns, and the envelope
     does not open until it is spent. 0.00 for index, which ends on the turn's
     last frame and has nothing to hold. */
  knob('hold1',   0.00);   // viewport heights, index only
  knob('hold1px', 40);     // FIN: absolute px between the frame landing and
                           // the envelope opening — see budget()
  /* THE SECTION'S OWN TRAVEL ACROSS THE RELEASE. The device and the
     construction both ride this; the copy does not, and that is the whole
     point — see the note in place().

     RETIRED: `devLift` 1.55, the television's PRIVATE share of the release.
     It gave the device a rate of its own, faster than everything around it, so
     the piece slid upward inside its own frame while the section stood still.
     Recorded rather than deleted because the measurement that set it still
     holds: at 0.62 the copy overtook the device and climbed over the screen.
     The answer to that is not a faster device, it is a copy that leads a
     section moving as one object. */
  knob('secLift', 0.88);
  /* Multipliers, live, so the two expensive channels can be switched off and
     the frame-time census can say which one is actually paying. 1 = shipped. */
  knob('lensAmt', 1);     // the chromatic lens
  knob('glowAmt', 1);     // the room light through the turn
  /* RETIRED, and recorded rather than deleted. This was 1800 — vh / LANDED,
     the scroll that carried studio's top from the fold to the screen top once
     the pricing state had been held. The envelope replaces it with a length
     DERIVED from the splice point instead of typed: see envLen in budget(). */
  knob('runway', 1800);
  /* ---- the pricing envelope (beat 6) ---------------------------------------
     The hero's three mechanisms, on the formed pricing frame. envPar is the one
     figure that was asked for rather than derived: the frame's NET travel, as a
     multiple of the scroll, against a stage already moving at LANDED. */
  /* THE SECTION BEING HANDED TO RISES AT THE SCROLL'S OWN RATE.

     This was LANDED, 0.60, because studio rides the stage and the stage's landed
     speed is 0.60 — and that is not what the first pairing does. Section 2 rises
     at 1.0 the whole time it is ARRIVING and slows to 0.60 only once its top
     reaches the screen top; see "Section 2's travel — one clock, one scroll, one
     boundary". At 0.60 the front rose at 0.60 while the frame crept at 0.10, so
     the boundary closed on the frame at 0.50 and studio slid up behind the front
     at a rate of its own. At 1.0 it closes at 0.90, the boundary eats the frame
     very nearly at the scroll's rate, and studio arrives WITH it. */
  knob('envRate', 1.00);  // studio's speed through the beat. 0.60 was the bug
  /* THE LEAD, as a multiple of the shader's own HERO_GAP. 1.0 is 290 design px,
     the same lead section 2 gets, and it is enough for the same reason: the
     canvas is a child of the stage now, so studio rides up ON the effect exactly
     as section 2 does and the lead only has to clear the crumbs. It was briefly a
     whole viewport, to keep studio off the screen entirely while the canvas was
     still in the wrong layer — which cost a viewport of empty scroll and was
     fixing the symptom. */
  knob('envLead', 1.00);  // x HERO_GAP
  knob('envPar',  0.10);  // the frame's net creep. The hero's own is 0.20
  knob('envZoom', 1.08);  // the photo's scale at the START of the beat -> 1.00
  knob('envAmt',  1);     // live multiplier on the whole beat, for the census
  knob('drift',     0);   // 0 = a hard pin. Kept as a knob; see WORK_PIN
  knob('parallax', 0.01); // the lines + copy creep while the device stays put
  /* the construction's trigger is the glass box's own top edge reaching the
     fold - a measured edge rather than a number; see setDev() */
  /* THE ENTRANCE POSE. Run 3's landing pose was scale 2.63801 / -14.652deg and
     that is where this started — but there it was the TAIL of a 240vh scrubbed
     flight that began at 6.85x, so by the time the piece was that big it was
     already most of the way home. As the START of a trigger it is far too much:
     measured at the handover, a 2.638 screen covers the whole viewport and
     section 2 disappears behind it, which is the opposite of the brief. The
     rotation is kept in proportion to the zoom it came from. */
  /* THE SETTLE, straight off Figma's own prototype 911:16041 — see the note on
     .work__dev in work.css for how the scale and its fixed point were solved
     out of the two frames' geometry. Nothing here is chosen by feel.

     SCRUBBED, not timed. The prototype states 2400ms and that duration is
     reproduced by the WINDOW rather than by a clock: the scrub runs from the
     television's top edge touching the bottom of the screen to section 3's top
     landing on the top of the screen, which is 1912px of scroll — 2.4s at a
     normal scrolling speed. Scrolling back retraces it for free, which a
     transition could never do.

     THE FILE'S CURVE IS NOT USED, and that is deliberate rather than an
     oversight. An easing function maps TIME to progress, and it exists to give
     a fixed-duration playback its pacing. When the driver is the wheel the user
     is already supplying that pacing, so applying a time-domain ease on top of
     it double-counts: the prototype's curve is a severe ease-out — x1 .144
     against y1 .814, i.e. 45% of the travel inside the first 6% of the window —
     and scrubbed it collapses the whole settle into the stretch before any of
     the television is on screen. Measured: at 20% of the window the scale was
     already 1.05 of 1.169, and the screen itself does not clear the fold until
     23%. There was nothing left to watch.

     Linear against position, therefore. The scale is exactly proportional to
     how far the piece has travelled, which is the thing a scrub is for. The
     curve is still a knob — devBez takes cubic-bezier control points and the
     solver below is a real one — if a shaped scrub is ever wanted; these four
     numbers are the identity. */
  knob('devS',  1.41815);          // scale at the start of the scrub; 1 at the end
  knob('devBez', [0.33333, 0.33333, 0.66667, 0.66667]);   // linear
  knob('scrMs',    900);  // the scramble, per line
  knob('lineHyst',   4);  // px of slack at a line crossing

  /* THE SECTION'S OWN GEOMETRY, in Figma frame coordinates. Every one of these
     is a literal from 876:15298; see the header of work.css for the list. */
  var FW = 1920, FH = 1080;                 // the design frame
  var CX = 960;                             // its centre line — everything centres on it
  var COL_X = 260, COL_W = 1400;            // the 1400 column, as in section 2
  var CELL = 235;                           // the column's own 235px end cells
  var SCR_X = 494, SCR_Y = 163, SCR_W = 933, SCR_H = 488.605;   // the screen
  var SCR_TOP = SCR_Y, SCR_BOT = SCR_Y + SCR_H;
  var STAGE_2 = 1080;                       // where section 3 begins in the stage
  var MON_TOP = -98;                        // the monitor's own top edge, frame y
  var DEV_OY  = 241.42;                     // .work__dev's transform-origin, frame y

  /* The screen's mask path, `Vector 83` (876:15416), exported from the file.
     NOT a rounded rectangle: the left edge bows out 14px at the top and the
     bottom sags 1.5px in the middle. `Vector 82`/`Vector 84`, the two bloom
     plates, are the SAME path — one shape, three uses, so the lens, the mask
     and the bloom cannot drift apart. */
  var SCREEN_PATH =
    'M0 255C0 135.4 9.33333 80.8333 14 68.5C17.5 56.8333 32.8 30.5 66 18.5C107.5 3.5 386.5 0 456 0' +
    'C511.6 0 726.5 6.66667 827 10C852.167 12.3333 905.3 25.4 916.5 59C930.5 101 933 229 933 252.5' +
    'C933 276 927.5 384 924 398.5C920.5 413 919 457 855.5 470C792 483 659.5 487 467 488.5' +
    'C274.5 490 105.5 475 76.5 471C47.5 467 33.5 455.5 18.5 437C3.5 418.5 0 404.5 0 255Z';

  /* `Ellipse 32` (876:15414), the soft-light plate. Also hand-drawn — its top
     left rises 15px above its own box and the right shoulder does not match the
     left, so it is the exported path and not an ellipse(). */
  var ELLIPSE_PATH =
    'M1265 356.018C1265 552.079 1148 680.018 632.5 697.018C151.5 697.018 0 552.079 0 356.018' +
    'C0 159.957 167 -14.9816 632.5 1.01841C1132.5 1.01841 1265 159.957 1265 356.018Z';

  root.style.setProperty('--wk-screen-path',  'path("' + SCREEN_PATH  + '")');
  root.style.setProperty('--wk-ellipse-path', 'path("' + ELLIPSE_PATH + '")');

  /* The 6x6 plus. The SAME union path the hero tiles across its plus field and
     section 2 marks its crossings with — literally the same mark. */
  var CROSS_D = 'M3.42871 2.57227H6V3.42871H3.42871V6H2.57129V3.42871H0V2.57227H2.57129V0H3.42871V2.57227Z';

  /* The three chip icons, 12x12 instances holding 9x10 / 9x10 / 10x8 vectors.
     Paths straight off the file (I898:15707;977:3161 and its two siblings); the
     translate is the vector's own offset inside its 12x12 box. */
  var ICONS = {
    product: { t: '1.5 1', d: 'M4 0L5 0L5 1L9 1L9 8L5.5 8L5.5 9L3.5 9L3.5 8L0 8L0 1L4 1L4 0ZM1 2L1 7L8 7L8 2L1 2Z M3.5 9L2.5 9L2.5 10L3.5 10L3.5 9Z M5.5 9L6.5 9L6.5 10L5.5 10L5.5 9Z' },
    website: { t: '1.5 1', d: 'M5.5 1L5.5 0L3.5 0L3.5 1L2.5 1L2.5 3L3.5 3L3.5 4L4 4L4 4.5L1.5 4.5L1.5 6L1 6L1 7L0 7L0 9L1 9L1 10L3 10L3 9L4 9L4 7L3 7L3 6L2.5 6L2.5 5.5L6.5 5.5L6.5 6L6 6L6 7L5 7L5 9L6 9L6 10L8 10L8 9L9 9L9 7L8 7L8 6L7.5 6L7.5 4.5L5 4.5L5 4L5.5 4L5.5 3L6.5 3L6.5 1L5.5 1ZM5.5 1L5.5 3L3.5 3L3.5 1L5.5 1ZM8 7L6 7L6 9L8 9L8 7ZM3 7L3 9L1 9L1 7L3 7Z' },
    video:   { t: '1 2',   d: 'M0 8L0 0L7 0L7 2L8 2L8 3L7 3L7 5L8 5L8 6L7 6L7 8L0 8ZM1 1L6 1L6 7L1 7L1 1Z M9 6L8 6L8 7L9 7L9 8L10 8L10 0L9 0L9 1L8 1L8 2L9 2L9 6Z' }
  };
  /* The file specifies three chip colours. BRANDING and GTM come from run 3's
     copy and have no colour in 876:15298; the two below are additions, picked
     in the same register as the three that are specified. Flagged, not silent. */
  var TAGC = {
    product:  '#B168FF',   // Figma 898:15708
    website:  '#686AFF',   // Figma 898:15712
    video:    '#FFA150',   // Figma 898:15716
    branding: '#FF6FB1',   // ADDED
    gtm:      '#58D6A8'    // ADDED
  };

  /* ============================================================== the items ==
     Item 0 is the file's own default state: the mark on the screen's vertical
     gradient, which is what 876:15298 draws. Items 1..5 are run 3's five, with
     their shots — `screen item (replacable)` is the file saying these swap, and
     an item declares either a `mark` (logo on a colour) or a `shot`.

     `avg` is the average colour of what the screen shows, in sRGB. Baked rather
     than sampled because the page has to work opened straight off disk, where
     a canvas readback of a local image throws SecurityError — see AVERAGE
     COLOUR below, which recomputes these live wherever it legally can.

     The copy is run 3's, verbatim, recased for this design; item 1's four
     strings are 876:15298's own. The dates are run 3's; Figma writes item 1's
     as a range ("May 25 - May 26") and the other four have no range in any
     file, so they are left as the single months run 3 ships. */
  var ITEMS = [
    { id: 'cnvrt', mark: 'assets/img/icons/work-mark.svg',
      a: '#FF5409', b: '#FF3907', avg: '#FE4808',
      brand: 'cnvrt', sub: 'Design and GTM partner.',
      head: 'Build an unmistakable presence.',
      desc: 'Design and GTM partner for sector-defining companies.',
      date: 'Since 2023', url: '#work',
      tags: [['product', 'Product'], ['website', 'Website'], ['gtm', 'GTM']] },

    { id: 'abacor', shot: 'assets/img/work/01.jpg', avg: '#929598',
      fav: 'assets/img/work/abacor.png',
      brand: 'Abacor', sub: 'AI for Accountants.',
      head: 'Product launch for the leading AI native software for accountants.',
      desc: 'No compromise marketing websites than convey the vision of your brand to your audience.',
      date: 'June, 2026', url: 'https://abacor.com',
      tags: [['product', 'Product'], ['website', 'Website'], ['video', 'Launch Video']] },

    { id: 'superreach', shot: 'assets/img/work/02.jpg', avg: '#5D7A83',
      brand: 'Superreach', sub: 'Outbound, rebuilt.',
      head: 'Outbound engine rebuilt around agents instead of sequences.',
      desc: 'A product surface that makes automated outreach feel deliberate rather than mass sent.',
      date: 'April, 2026', url: 'https://superreach.io',
      tags: [['product', 'Product'], ['website', 'Website'], ['branding', 'Branding']] },

    { id: 'sigmacity', shot: 'assets/img/work/03.jpg', avg: '#767675',
      brand: 'Sigma City', sub: 'A city sim studio.',
      head: 'A city sim studio that needed to read as a platform.',
      desc: 'Identity, site and launch film built in one pass so nothing drifted between surfaces.',
      date: 'February, 2026', url: 'https://sigmacity.xyz',
      tags: [['branding', 'Branding'], ['website', 'Website'], ['video', 'Launch Video']] },

    { id: 'tokenrain', shot: 'assets/img/work/04.jpg', avg: '#626C76',
      brand: 'Tokenrain', sub: 'Token analytics.',
      head: 'Real time token analytics without the dashboard sprawl.',
      desc: 'Dense data held in a layout that stays legible at a glance and rewards a second look.',
      date: 'November, 2025', url: 'https://tokenrain.app',
      tags: [['product', 'Product'], ['website', 'Website'], ['gtm', 'GTM']] },

    { id: 'higgsfield', shot: 'assets/img/work/05.jpg', avg: '#6B6B7D',
      brand: 'Higgsfield', sub: 'Generative video tooling.',
      head: 'Generative video tooling aimed at people who actually ship.',
      desc: 'Positioning and craft tuned so the tool reads as a studio instrument not a toy.',
      date: 'September, 2025', url: 'https://higgsfield.ai',
      tags: [['video', 'Launch Video'], ['product', 'Product'], ['website', 'Website']] }
  ];


  var N = ITEMS.length;

  /* ======================================================= AVERAGE COLOUR ====
     "the glow should be the average colour of what the screen is showing."

     It is, and it is a rule rather than a swatch. The bloom plates are filled
     with the screen's average LIFTED like an over-exposed emitter:

        1. sRGB -> linear light
        2. gain the whole triple so its luminance reaches Y* — a fixed exposure,
           which is what makes a bright screen bloom harder than a dim one
        3. clip to 1. THE CLIP IS THE POINT: it is what turns a saturated orange
           into amber, because red saturates first and the other two keep rising
        4. back to sRGB, then a little white for the veiling glare

     Y* = 0.937 and white = 0.14 are not tuned by eye. They are solved against
     the file's own pair: 876:15298 fills Vector 82 / Vector 84 with #FF9738,
     and the screen it is blooming off averages #FE4808. This rule maps that
     average to #FF9638 — one unit of green off Figma's own number — so the
     shipped section is the file, and every other item follows the same physics
     instead of needing a second hand-picked colour.

     `Ellipse 32`'s #FF8C2E is the same colour pulled 12% back toward the
     average: it is the soft-light plate and reads warmer. Solved the same way.

     Baked, then refined. The five shots' averages are computed at build time
     and written into ITEMS, because on file:// a canvas readback of a local
     image throws SecurityError and there is no way around it. Where the page IS
     served, sample() re-derives them from the decoded image and overwrites the
     baked value — same numbers, but now the data cannot go stale if a shot is
     replaced. */
  var Y_STAR = 0.937, WHITE = 0.14, W_LUM = [0.2126, 0.7152, 0.0722];

  function s2l(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function l2s(v) { v = v < 0 ? 0 : v > 1 ? 1 : v;
                    return (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255; }
  function hex2rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function rgb2hex(c) {
    return '#' + c.map(function (v) {
      v = Math.round(v < 0 ? 0 : v > 255 ? 255 : v);
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('').toUpperCase();
  }
  function bloom(avgHex, white) {
    var lin = hex2rgb(avgHex).map(s2l);
    var Y = W_LUM[0] * lin[0] + W_LUM[1] * lin[1] + W_LUM[2] * lin[2];
    var g = Y_STAR / Math.max(Y, 1e-4);
    var out = lin.map(function (v) { return l2s(Math.min(1, v * g)); });
    white = white == null ? WHITE : white;
    return rgb2hex(out.map(function (v) { return v * (1 - white) + 255 * white; }));
  }
  function mixHex(a, b, t) {
    var A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex([0, 1, 2].map(function (i) { return A[i] * (1 - t) + B[i] * t; }));
  }

  /* EVERY PLATE COLOUR AN ITEM HAS, DERIVED FROM ITS AVERAGE. Precomputed
     once, and re-run by sample() when the live average lands.

     A FUNCTION RATHER THAN A LOOP BODY, and the reason is the seventh slide.
     Under TR the photograph that becomes the pricing background is shown in the
     CRT like an item but is deliberately NOT one (see PINE_I), so it had no
     glow of its own and the halo stayed on the last case study's colour for the
     whole of beat 1 and the zoom — a #F6F6FF bloom of Higgsfield's #6B6B7D
     around a screen showing a dusky purple photograph. Lifting this out is what
     lets that slide be given the same treatment without becoming an ITEM. */
  function look(it) {
    it.glow  = bloom(it.avg);
    it.glow2 = mixHex(it.glow, it.avg, 0.12);   // Ellipse 32's warmer soft-light plate
    if (it.mark) {                              // the state the file draws
      it.sgA = '#FF5A27'; it.sgB = '#FF4F19'; it.sgO = 1;
    } else {
      /* the same two stops, re-derived: the file's pair is its own base
         gradient lifted a little and desaturated a little, so an item's is its
         average given the same treatment. */
      it.sgA = mixHex(it.avg, '#FFFFFF', 0.16);
      it.sgB = it.avg;
      it.sgO = 0.38;
    }
  }
  ITEMS.forEach(look);

  /* TWO FILES PER SHOT, AND THE DEVICE PICKS.

     Each shot ships at 1732x906 and is painted into the screen mask's
     933 x 488.605 box, so at 1dppx the browser was decoding 6.0 MB of RGBA to
     draw 1.8 MB of pixels — five times over, all five eagerly, because the
     loader's warm pass decodes every one of them before the page opens. 29.9 MB
     of live bitmap for 9.1 MB of picture, and on a machine whose GPU memory is
     shared with main memory that competes directly with the compositor's own
     tiles.

     `-1x.jpg` beside each one at 935x489 — `cover` binds on HEIGHT here, the
     source being 1.9117 wide to 1 tall against the box's 1.9095 — and both
     reached through image-set(), so a 2dppx screen still gets every pixel that
     was exported and a 1dppx screen never fetches or decodes the big one.
     tools/imgopt.py owns the resize and prints the fidelity.

     shotSet() is the CSS string. shotSrcset() is the SAME two candidates as an
     <img> srcset, and it exists so that nothing here has to GUESS which one the
     device will take: image-set() and srcset resolve x-descriptors by the same
     rule, so an Image carrying the srcset lands on exactly the file the slide
     draws, and the second fetch is a cache hit rather than a second 6 MB decode
     of the file nobody is looking at. loader.js warms through the same shape.

     shotFor() is the fallback and only the fallback — a browser with no
     image-set() gets a plain url() and there is nothing left to ask. Its
     threshold is `> 1` rather than `>= 1.5` because that is the actual
     selection rule: the smallest candidate whose resolution is at or above the
     device ratio, so anything over 1 takes the 2x. */
  function shot1x(src) { return src.replace(/\.jpg$/, '-1x.jpg'); }
  function shotSet(src) {
    return 'image-set(url(' + shot1x(src) + ') 1x, url(' + src + ') 2x)';
  }
  function shotSrcset(src) {
    return shot1x(src) + ' 1x, ' + src + ' 2x';
  }
  function shotFor(src) {
    return (window.devicePixelRatio || 1) > 1 ? src : shot1x(src);
  }

  /* The live refinement. Silent on file:// — a tainted canvas is expected there,
     not an error, and the baked value is already the right one.

     SPLIT IN TWO so the seventh slide can use it. `sampleSrc` is the whole of
     the measurement and knows nothing about ITEMS; `sample` is the item-shaped
     caller. The photograph that becomes pricing is not an item and has no
     `shot`, but it is averaged by exactly this code — one derivation, so its
     halo cannot be a different KIND of colour from the six real ones. */
  function sampleSrc(src, srcset, apply) {
    var img = new Image();
    img.onload = function () {
      var c, x, d, n, lin = [0, 0, 0], i;
      try {
        c = document.createElement('canvas');
        c.width = c.height = 48;
        x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, 48, 48);
        d = x.getImageData(0, 0, 48, 48).data;
      } catch (e) { return; }               // file:// — keep the baked average
      n = d.length / 4;
      for (i = 0; i < d.length; i += 4) {
        lin[0] += s2l(d[i]); lin[1] += s2l(d[i + 1]); lin[2] += s2l(d[i + 2]);
      }
      apply(rgb2hex([l2s(lin[0] / n), l2s(lin[1] / n), l2s(lin[2] / n)]));
    };
    /* THE SAME CANDIDATE THE SLIDE DRAWS, not the 2x unconditionally, and not
       a guess at which that is: the srcset makes the browser choose, by the
       same rule it used for the slide's image-set(). This decode exists only to
       average the picture, so landing on the other file would double the cost
       of the thing it is measuring. */
    if (srcset) img.srcset = srcset;
    img.src = src;
  }
  function sample(it) {
    if (!it.shot) return;
    sampleSrc(shotFor(it.shot), shotSrcset(it.shot), function (avg) {
      if (avg === it.avg) return;
      /* look(), not the three lines this used to write: sgA and sgB are derived
         from the average too, and refreshing the glow without them left the
         screen's internal bloom on the BAKED colour while the halo around the
         television had moved to the measured one. */
      it.avg = avg; look(it);
      if (ITEMS[shown] === it) paintGlow(it);
    });
  }

  /* ONE ITEM'S LOOK, PART OF THE WAY TO ANOTHER'S.

     Beat 1 hands the screen from the last case study to the photograph over the
     same 26-strip wipe every other item change uses, and the halo has to cross
     with it. Every channel here is a colour, so the crossing is a per-channel
     mix rather than an opacity — two glow plates cross-faded would show the
     ground between them, and `--wk-sg-o` is a number the plates multiply by
     rather than something a second element could carry.

     Guarded on the value and not on the frame: the wipe is scrubbed, so this is
     called on every frame of a drag and most of them ask for the same mix. */
  var lastMix = -1;
  function paintMix(a, b, t) {
    if (!a || !b) return;
    if (Math.abs(t - lastMix) < 0.002) return;
    lastMix = t;
    paintGlow({ avg:   mixHex(a.avg,   b.avg,   t),
                glow:  mixHex(a.glow,  b.glow,  t),
                glow2: mixHex(a.glow2, b.glow2, t),
                sgA:   mixHex(a.sgA,   b.sgA,   t),
                sgB:   mixHex(a.sgB,   b.sgB,   t),
                sgO:   a.sgO + (b.sgO - a.sgO) * t });
  }

  function paintGlow(it) {
    sec.style.setProperty('--wk-avg',   it.avg);
    sec.style.setProperty('--wk-glow',  it.glow);
    sec.style.setProperty('--wk-glow2', it.glow2);
    col.style.setProperty('--wk-glow',  it.glow);
    col.style.setProperty('--wk-glow2', it.glow2);
    if (it.a) {
      col.style.setProperty('--wk-slide-a', it.a);
      col.style.setProperty('--wk-slide-b', it.b);
    }
    /* the screen's internal bloom takes the item's own colour too — see the
       note on .work__sglow for why the file's pair cannot simply be reused */
    col.style.setProperty('--wk-sg-a', it.sgA);
    col.style.setProperty('--wk-sg-b', it.sgB);
    col.style.setProperty('--wk-sg-o', it.sgO);
  }

  /* ============================================================ the slides ===
     One element per item, all six stacked, only the base one visible. The wipe
     strips carry the INCOMING one over the top of it, which is why the outgoing
     card can simply stay where it is instead of being cross-faded. */
  var picEl  = document.getElementById('wkPic');
  var wipeEl = document.getElementById('wkWipe');
  var slides = ITEMS.map(function (it) {
    var d = document.createElement('div');
    d.className = 'work__slide' + (it.mark ? ' work__slide--logo' : '');
    d.style.setProperty('--slide', it.avg);
    if (it.shot) {
      d.style.backgroundImage = shotSet(it.shot);
      /* image-set() has been unprefixed in Chrome since 113 and this page
         already needs far newer than that, but a browser that drops the
         declaration would leave the slide with no picture at all rather than
         with a soft one — so the plain url() goes on first and is overwritten
         only if the set actually parsed. */
      if (d.style.backgroundImage.indexOf('image-set') < 0)
        d.style.backgroundImage = 'url(' + shotFor(it.shot) + ')';
    }
    if (it.a)  { d.style.setProperty('--wk-slide-a', it.a);
                 d.style.setProperty('--wk-slide-b', it.b); }
    d.style.visibility = 'hidden';
    picEl.appendChild(d);
    return d;
  });
  /* ------------------------------------------------- TR: THE SEVENTH SLIDE ---
     990:4329: "the work item scroller transition happens one more time, as in
     same scroller moving up and the item banding and changes, but its a cropped
     pick of a pic that will be pricings bg later".

     So beat 1 is not a new kind of transition — it is THIS one, run once more,
     with the photograph where the next case study would be. Built as a slide so
     it goes through the same `rollPair`/`paintWipe` the other six do and there
     is no second wipe to keep in step.

     IT IS NOT AN ITEM, and it must not become one. A seventh entry in ITEMS
     would lengthen the pin by a whole segment, reach `paintFurniture` and the
     copy, and turn up in the side panel's list — all three read that array. So
     it lives past the end of `slides` and every consumer is told about it by
     index rather than by looking it up. `PINE_I` is that index or -1.

     Its background is written by wktrans.js's fitPine(), which owns the
     photograph's placement for the zoom as well — one definition, so the crop
     the wipe reveals and the crop the zoom starts from cannot differ. */
  var PINE_I = -1;
  /* AND IT HAS A LOOK, WHICH IS THE ONE THING IT USED TO LACK.

     Not an ITEM — see above — but every plate on this section is filled from
     the average colour of what the screen is showing, and through beat 1 and
     the whole zoom the screen shows THIS. Without an entry here the halo stayed
     Higgsfield's (#6B6B7D bloomed to #F6F6FF) over a photograph that averages
     #594B70 and blooms to #FFE9FF, so the light around the television was the
     wrong colour for the last third of the section.

     `avg` is baked the way ITEMS' are and for the same reason — a canvas
     readback of a local file throws on file:// — and refined by the same
     sampler where the page is served. tools/logofix.py's header is the standing
     reminder that a baked number and its source can drift; here they cannot,
     because the bake is only ever the fallback. */
  var PINE_LOOK = null;
  if (TR) {
    var pineSlide = document.createElement('div');
    pineSlide.className = 'work__slide wkt__slide';
    pineSlide.style.visibility = 'hidden';
    picEl.appendChild(pineSlide);
    PINE_I = slides.length;
    slides.push(pineSlide);

    PINE_LOOK = { avg: '#594B70' };
    look(PINE_LOOK);
    sampleSrc('assets/img/pricing-bg.webp', null, function (avg) {
      PINE_LOOK.avg = avg; look(PINE_LOOK);
    });
  }

  ITEMS.forEach(sample);

  /* The mark is ONE element that lives above the screen's own bloom (see the
     note in index.html), so it is shown with the base rather than parented to
     it. Only the logo card has one; every other item is a photograph. */
  var markEl = document.getElementById('wkMark');
  /* `shown` IS ALWAYS A REAL ITEM'S INDEX. The seventh slide is tracked beside
     it rather than through it — see the note in release(). */
  var shown = 0, based = -1, onPine = false;
  function setBase(i) {
    if (i === based) return;
    based = i;
    /* slides.length, not N: under TR there is a seventh slide that is not an
       ITEM (see PINE_I). Looping to N left it visible under everything once it
       had been shown, because nothing ever hid it again. */
    for (var k = 0; k < slides.length; k++) slides[k].style.visibility = k === i ? 'visible' : 'hidden';
    if (markEl) {
      /* the mark belongs to a case study; the photograph has none */
      if (ITEMS[i] && ITEMS[i].mark) { markEl.src = ITEMS[i].mark; markEl.style.display = ''; }
      else markEl.style.display = 'none';
    }
  }

  /* ============================================================== the copy ===
     Elements whose text changes, and the accessor for an item's version. */
  var headEl  = document.getElementById('wkHead');
  var brandEl = document.getElementById('wkBrand');
  var subEl   = document.getElementById('wkSub');
  var descEl  = document.getElementById('wkDesc');
  var dateEl  = document.getElementById('wkDate');
  var favEl   = document.getElementById('wkFav');
  var tagsEl  = document.getElementById('wkTags');
  var viewEl  = document.getElementById('wkView');

  var COPY = [
    [headEl,  function (d) { return d.head;  }],
    [brandEl, function (d) { return d.brand; }],
    [subEl,   function (d) { return d.sub;   }],
    [descEl,  function (d) { return d.desc;  }],
    [dateEl,  function (d) { return d.date;  }]
  ];

  function paintTags(it) {
    tagsEl.textContent = '';
    it.tags.forEach(function (t) {
      var kind = t[0], ic = ICONS[kind] || ICONS.product;
      var s = document.createElement('span');
      s.className = 'work__tag';
      s.style.setProperty('--tag', TAGC[kind] || TAGC.product);
      s.innerHTML = '<i><svg viewBox="0 0 12 12" fill="none" aria-hidden="true">' +
                    '<g transform="translate(' + ic.t + ')" fill="currentColor">' +
                    '<path fill-rule="evenodd" clip-rule="evenodd" d="' + ic.d + '"/></g></svg></i>' +
                    '<span></span>';
      s.querySelector('svg').style.color = TAGC[kind] || TAGC.product;
      s.querySelector('span:last-child').textContent = t[1];
      tagsEl.appendChild(s);
    });
  }

  /* The furniture an item changes that is not text: its shot, its glow, its
     chips, its link. Text is handled separately because text scrambles. */
  function paintFurniture(it) {
    /* an item of its own cancels any mix in flight, so the next scrub re-writes
       rather than early-returning on a stale `lastMix` */
    lastMix = -1;
    paintGlow(it);
    paintTags(it);
    viewEl.href = it.url;
    /* The copy row's brand mark. 876:15298 supplies Abacor's (`image 11163`)
       and nothing else — the other four projects have no mark in any file, so
       they fall back to the cnvrt mark on the item's own average, which reads
       as a deliberate placeholder rather than a broken image. Four real marks
       is the one asset this section is still missing. */
    favEl.src = it.fav || it.mark || 'assets/img/icons/work-mark.svg';
    favEl.style.background = (it.fav || it.mark) ? 'transparent' : it.avg;
  }

  /* ===================================== the code-scramble, demon.md 2.4 =====
     ADVANCE-MATCHED. Our faces are proportional, so a random glyph would reflow
     the block underneath the randomiser — the pool for each slot is therefore
     only those glyphs whose measured advance equals the one they are standing
     in for. Characters with no partner never swap, which is also what keeps
     punctuation and spaces still.

     No clearing pass: the randomiser runs straight over the outgoing text and
     the resolve front sweeps left to right. */
  var POOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  function EASE(x) { return 1 - Math.pow(1 - x, 3); }

  /* THE ADVANCE TABLE — measured once per font, then cached.
     It used to be rebuilt on EVERY scramble() call: a hidden span appended to
     the body, then textContent written and getBoundingClientRect() read once
     per glyph in POOL and once per character of the line. Write, forced reflow,
     write, forced reflow, ~62 + n times a call, for a table whose only inputs
     are the font and the letter-spacing.

     Measured: 2632 of the work-pin band's 3735 forced layout reads — 70% of the
     worst band on the page — came from that one line, and every one of them
     recomputed the same numbers.

     The measurement itself is UNCHANGED: same hidden span, same rect read, same
     rounding, so the groupings the scramble depends on are identical to the
     byte. The cache key is exactly the two properties the probe sets, so two
     elements share an entry only when the probe would have produced the same
     table for both. */
  var _adv = {};
  function advances(el) {
    var cs = getComputedStyle(el);
    var font = cs.font || (cs.fontWeight + ' ' + cs.fontSize + '/' + cs.lineHeight + ' ' + cs.fontFamily);
    var key = font + '|' + cs.letterSpacing;
    if (_adv[key]) return _adv[key];
    var probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;top:-9999px;left:-9999px';
    probe.style.font = font;
    probe.style.letterSpacing = cs.letterSpacing;
    document.body.appendChild(probe);
    var by = {};
    POOL.split('').forEach(function (c) {
      probe.textContent = c;
      by[c] = Math.round(probe.getBoundingClientRect().width * 100);
    });
    probe.remove();
    /* A table measured before the webfont lands would group by the FALLBACK's
       advances and stay wrong for the session, so it is only kept once the
       fonts are in. Until then the numbers are still correct for what is on
       screen at that moment — they are simply not cached. */
    if (_fontsReady) _adv[key] = by;
    return by;
  }
  var _fontsReady = false;
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { _fontsReady = true; _adv = {}; });
  } else { _fontsReady = true; }

  function scramble(el, text, dur) {
    if (reduced) { el.textContent = text; return; }
    var byChar = advances(el);
    var POOL_A = POOL.split('');
    var pool = text.split('').map(function (ch) {
      if (!/[A-Za-z0-9]/.test(ch)) return null;
      var tw = byChar[ch], p = POOL_A.filter(function (c) { return byChar[c] === tw; });
      return p.length ? p : null;
    });

    if (el._sr) cancelAnimationFrame(el._sr);
    var t0 = performance.now(), n = text.length;
    (function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      var front = EASE(p) * n, out = '', i;
      for (i = 0; i < n; i++) {
        if (i < front || !pool[i]) out += text[i];
        else out += pool[i][(Math.random() * pool[i].length) | 0];
      }
      el.textContent = out;
      if (p < 1) el._sr = requestAnimationFrame(tick);
      else { el.textContent = text; el._sr = 0; }
    })(t0);
  }

  /* ---- the copy, frozen into lines ---------------------------------------
     A line is not something the text has — it is something the browser invents
     when it runs out of width, and it invents a different one for every item.
     So "the line the scroller just crossed" has no partner on the other side
     unless the breaks are worked out for BOTH strings first and then frozen.

     lineFold() asks the browser where it WOULD break a string in a given box by
     laying it in and binary-searching the character offset each line rect
     starts at. Once folded, each line is its own block, so the randomiser can
     rewrite a line's letters without the sentence re-folding underneath it —
     and each block has a y for the scroller to cross. */
  function lineFold(el, text) {
    if (!text) return [''];
    var prev = el.textContent;
    el.textContent = text;
    var node = el.firstChild;
    if (!node) { el.textContent = prev; return [text]; }
    var r = document.createRange();
    r.selectNodeContents(el);
    var rects = r.getClientRects();
    if (rects.length < 2) { el.textContent = prev; return [text]; }
    var out = [], start = 0, i, lo, hi, mid, top, rr;
    for (i = 1; i < rects.length; i++) {
      top = rects[i].top; lo = start; hi = text.length;
      while (lo < hi) {
        mid = (lo + hi) >> 1;
        r.setStart(node, mid); r.setEnd(node, Math.min(mid + 1, text.length));
        rr = r.getBoundingClientRect();
        if (rr.top < top - 1) lo = mid + 1; else hi = mid;
      }
      out.push(text.slice(start, lo)); start = lo;
    }
    out.push(text.slice(start));
    el.textContent = prev;
    /* LEADING whitespace only — the trailing space at a fold is what separates
       the last word of one line from the first of the next. */
    return out.map(function (x) { return x.replace(/^\s+/, ''); });
  }

  var lineSets = [], pairKeyCopy = '';

  /* Split every copy element into per-line blocks for the pair (a -> b), and
     record where each block sits so the scroller can cross it. */
  function linePair(a, b) {
    var key = a + '>' + b + '@' + Math.round(col.getBoundingClientRect().width);
    if (key === pairKeyCopy) return;
    pairKeyCopy = key;
    lineSets = [];
    COPY.forEach(function (c) {
      var el = c[0], from = c[1](ITEMS[a]), to = c[1](ITEMS[b]);
      var lf = lineFold(el, from), lt = lineFold(el, to);
      var n = Math.max(lf.length, lt.length), i;
      el.textContent = '';
      for (i = 0; i < n; i++) {
        var d = document.createElement('span');
        d.style.display = 'block';
        d.textContent = lf[i] || '';
        el.appendChild(d);
        lineSets.push({ el: d, from: lf[i] || '', to: lt[i] || '', state: 0, y: 0 });
      }
    });
    measureLines();
  }
  function measureLines() {
    var base = col.getBoundingClientRect().top;
    var par = parAt();                        // undo the drift, so y is stable
    lineSets.forEach(function (L) {
      var r = L.el.getBoundingClientRect();
      L.y = r.top + r.height / 2 - base + par;   // section-3 space, undrifted
    });
  }
  /* Fire on the way up, un-fire on the way back down. The scramble is a rAF and
     the state flag is what stops it being re-fired every frame. */
  function paintLines(y) {
    for (var i = 0; i < lineSets.length; i++) {
      var L = lineSets[i];
      if (!L.state && y <= L.y - K.lineHyst) { L.state = 1; scramble(L.el, L.to,   K.scrMs); }
      else if (L.state && y >= L.y + K.lineHyst) { L.state = 0; scramble(L.el, L.from, K.scrMs); }
    }
  }
  /* Not mid-handover: lay the copy straight in, no blocks, no randomiser. */
  function layFlat(i) {
    pairKeyCopy = '';
    lineSets = [];
    var d = ITEMS[i];
    COPY.forEach(function (c) { c[0].textContent = c[1](d); });
  }

  /* ================================== the strip wipe, demon.md 2.4 ==========
     26 strips of UNEVEN height, thresholds laid out bottom-up so the front
     advances in irregular increments. Each part-open strip is extended below
     its own slot by OVER of its height, which is what fills the gap the strip
     below has not closed yet — without that the tear reads as a row of combs.
     Do not push OVER to 1: at full coverage the filled regions merge into one
     mass and the tear disappears with the gaps. */
  var NW = 26, EXPO_K = 4, GROW = 0.18, OVER = 0.5, HMIN = 0.45, HMAX = 2.2;
  var stripEls = [], thresh = [], growS = [], stripG = [], pairKeyWipe = '';
  for (var w0 = 0; w0 < NW; w0++) {
    var wel = document.createElement('i');
    wipeEl.appendChild(wel);
    stripEls.push(wel); stripG.push(0); thresh.push(0); growS.push(GROW);
  }

  /* Normalised exponential in-out. The textbook K=10 is so steep that scrubbing
     it reads as a jump cut with dead scroll either side; K=4 keeps the
     character and spreads the movement across the whole gesture. Normalising by
     f(0) matters — raw, it lands the bottom strips before you have scrolled. */
  var EXPO_A = Math.pow(2, -EXPO_K) / 2;
  function expoInOut(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var raw = x < 0.5 ? Math.pow(2, EXPO_K * (2 * x - 1)) / 2
                      : 1 - Math.pow(2, -EXPO_K * (2 * x - 1)) / 2;
    return (raw - EXPO_A) / (1 - 2 * EXPO_A);
  }

  /* Re-roll the tear once per pair, never per frame — jitter recomputed on a
     scroll frame would make the edge shimmer while you hold still. */
  function rollPair(from, to) {
    var key = from + '>' + to;
    if (key === pairKeyWipe) return;
    pairKeyWipe = key;
    var cs = getComputedStyle(slides[to]);
    var img = cs.backgroundImage, colr = cs.backgroundColor;
    /* THE SEVENTH SLIDE DOES NOT USE THE OTHERS' FRAMING, so the strips cannot
       assume it. Every case study is a `cover` fill of the screen box and needs
       no size or x offset — the loop below has always written `0 <y>px` and let
       the stylesheet supply the size. The photograph is a WINDOW onto a
       full-bleed image four times wider than the screen (wktrans.js's fitPine
       sets it), so its size and both offsets have to be carried across or the
       bands reveal a completely different crop from the one the zoom then
       starts from — and the join between beat 1 and beat 2 is a jump.

       Read from the destination rather than special-cased, but only WHEN it is
       the seventh: for the other six `bsize` is '' and both offsets are 0,
       which is byte-for-byte what this did before. */
    var isPine = (to === PINE_I);
    var bsize = isPine ? cs.backgroundSize : '';
    var bx = 0, by = 0;
    if (isPine) {
      var bp = (cs.backgroundPosition || '0px 0px').split(/\s+/);
      bx = parseFloat(bp[0]) || 0;
      by = parseFloat(bp[1]) || 0;
    }
    var wts = [], sum = 0, s, r;
    /* r*r biases the draw toward the short end, so most strips come out modest
       and a few markedly taller, rather than everything landing mid-range. */
    for (s = 0; s < NW; s++) { r = Math.random(); wts[s] = HMIN + (HMAX - HMIN) * r * r; sum += wts[s]; }

    var acc = 0;
    for (s = NW - 1; s >= 0; s--) {
      var h = wts[s] / sum;
      thresh[s] = acc;
      growS[s] = Math.min(0.55, Math.max(GROW * 0.4, GROW * h * NW));
      var el = stripEls[s];
      el.style.top    = ((1 - acc - h) * 100).toFixed(4) + '%';
      el.style.height = (h * (1 + OVER) * 100 + 0.15).toFixed(4) + '%';
      /* background-size is the whole screen, so each strip slides its copy up
         to expose its own band. Precomputed — a percentage would resolve
         against (image - strip), which is not an offset. */
      el.style.backgroundSize = bsize;
      el.style.backgroundPosition =
        bx.toFixed(3) + 'px ' + (by - SCR_H * (1 - acc - h)).toFixed(3) + 'px';
      el.style.backgroundColor = colr;
      el.style.backgroundImage = img;
      acc += h;
    }
    /* Monotonic START order is not enough to stop a strip overtaking: scaling
       each grow window by height makes those windows much wider than the gap
       between neighbouring thresholds, so a short strip can finish before the
       taller one below it has. Walking up and stretching any window that would
       close too early makes FINISH order monotonic too. */
    var prevEnd = 0;
    for (s = NW - 1; s >= 0; s--) {
      if (thresh[s] + growS[s] < prevEnd) growS[s] = prevEnd - thresh[s];
      prevEnd = thresh[s] + growS[s];
    }
    /* Fit the run inside the gesture. Scale the thresholds AND the windows by
       the same factor — scaling only the thresholds squeezes the gaps while
       leaving the windows their full width, which reintroduces the overtaking
       the pass above just removed. */
    if (prevEnd > 1) {
      var f = 1 / prevEnd;
      for (s = 0; s < NW; s++) { thresh[s] *= f; growS[s] *= f; }
    }
  }

  function paintWipe(front) {
    for (var s = 0; s < NW; s++) {
      var g = (front - thresh[s]) / growS[s];
      g = expoInOut(g < 0 ? 0 : g > 1 ? 1 : g);
      if (g !== stripG[s]) { stripG[s] = g; stripEls[s].style.setProperty('--f', g.toFixed(4)); }
    }
  }
  function clearWipe() {
    pairKeyWipe = '';
    for (var s = 0; s < NW; s++) if (stripG[s]) { stripG[s] = 0; stripEls[s].style.setProperty('--f', '0'); }
  }

  /* ============================================================ THE PIN ======
     Published to offerings.js, which clamps the shared stage's position through
     it. `v` is the stage's own y — the distance from the top of the screen to
     section 2's top edge — so v = -1080 is precisely "section 3 fully on
     screen", and holding v there IS the pin.

     Everything about the section's schedule is expressed against that one
     number rather than against scrollY, which is what keeps it on the same
     clock as the hero's creep, the shader front and section 2's travel. */
  var offEl = document.getElementById('offerings');
  var pinLen = 0, relLen = 0, exitLen = 0, holdLen = 0, pinStart = 0, vh = innerHeight || 1080;
  /* the envelope beat: its length, where the front starts, and the lead it
     keeps on studio. All three are written by budget() and read by pxenv.js
     through WK.beat(). */
  var envLen = 0, envOpen = 0, envGap = 0, ENV_START = 0;
  var stColEl = null;             // studio's panel — see setEnv's coverage gate
  var LANDED = 0.60;              // section 2's landed speed; offerings.js owns it

  function budget() {
    vh = innerHeight || 1080;
    /* Where the pin begins, in SCROLL px. Section 2's travel puts its own top on
       the screen top at docTop(.offerings) and then carries on at LANDED, so
       section 3's top — one frame below it in the stage — lands exactly
       1080 / 0.60 = 1800 further on. That 1800 is already the length of section
       2's spacer past its first viewport, so the existing budget lands section 3
       with nothing added; the pin's own length is what `.work` supplies. */
    pinStart = (offEl ? docTop(offEl) : 0) + 1800;
    pinLen = (K.hold0 + (N - 1) * K.seg) * vh;
    /* THE RELEASE. The pin runs on past the last item for `K.release` viewport
       heights, and over that stretch the copy and the construction stop
       creeping at K.parallax and travel at 1:1 with the scroll instead — the
       "1% scroll speed" ending and the contents breaking out. The DEVICE does
       not move: it is not on `--wk-par`, which is the whole reason this is one
       extra term and not a rebuild. The turn begins where this ends. */
    relLen = K.release * vh;
    /* THE TURN. The panel stays held for this too — the device has to rotate
       against a still frame, not against a scrolling one. */
    exitLen = K.exit * vh;
    /* AND A HOLD AFTER IT. demon.md records its own version as having none —
       the pricing state lands on the last scroll frame of the pin and the panel
       releases on the same one, so the finished frame is already sliding away
       on the frame it arrives. Measured here before the hold existed: the frame
       landed 27px high of its mark because the sample was a few px past the pin
       and the stage had already started moving at LANDED. `exitT()` clamps at
       `exitLen`, so every channel simply stays at its final value through this
       and the hold costs one term. */
    /* FIN: 40 PIXELS, not viewport heights. The brief is "like 40px of scroll
       and the shader enveloping the pricing section can start" — the frame is
       already fully landed by the end of the exit band, so the hold is not
       where it is looked at, it is only the beat before the envelope opens.
       Absolute rather than vh-relative because 40px is 40px at any window. */
    holdLen = FIN ? K.hold1px : K.hold1 * vh;

    /* ---- THE ENVELOPE'S LENGTH, DERIVED FROM THE SPLICE ---------------------
       At the end of the hold `--sec2-y` is exactly -STAGE_2, so studio's panel
       (stage y STAGE_3) sits at viewport STAGE_3 - STAGE_2. MEASURED off the
       panel rather than typed, so the splice point exists in one place:

           envOpen = studioCol.offsetTop - STAGE_2      = 1370

       The stage carries studio up at K.envRate from there, so the scroll it takes
       to put studio's top on the screen top is envOpen / envRate = 1370 — and
       that is the beat. It replaces K.runway's 1800, which was the same
       calculation back when studio's splice was 2160, its top started exactly on
       the fold, and it rose at LANDED.

       ENV_START is what `raw` normalises against: the front's own starting row,
       envOpen less the lead it keeps on studio. It comes out at 1080 design px
       at the shipped numbers, i.e. the fold at a 1080 viewport — the front is
       born on the pricing frame's bottom edge. On a shorter viewport it is born
       below the fold and the first stretch of the beat draws nothing, which is
       the hero's own arrangement (its front starts 120 design px under the
       fold) rather than a defect.

       Every one of these is viewport-INDEPENDENT, because the stage is: the
       panels are 1080 design px whatever the window does. */
    /* MEASURED OFF THE PANEL, so the splice point exists in one place:

           envOpen = studioCol.offsetTop - STAGE_2      = 1370

       Studio's top at the first frame of the beat, and the scroll to put it on
       the screen top is envOpen / envRate. ENV_START is what `raw` normalises
       against: the front's own starting row, envOpen less the lead it keeps on
       studio, which comes out at 1080 design px — the fold at a 1080 viewport,
       i.e. the pricing frame's own bottom edge.

       The lead is HERO_GAP again. It was briefly a whole viewport, to hold
       studio off the screen entirely, and that was the wrong fix: it cost a
       viewport of empty scroll and it was working around the canvas being in
       the wrong layer. The canvas is a child of the stage now, above the frame
       and below studio, so studio rides up ON the effect exactly as section 2
       does and the lead only has to clear the crumbs. */
    var stCol = stColEl || (stColEl = document.querySelector('.studio__col'));
    envOpen   = (stCol ? stCol.offsetTop : 2450) - STAGE_2;
    envGap    = (window.ENVKIT ? window.ENVKIT.gap() : 290) * K.envLead *
                ((col.clientWidth || 1920) / 1920);
    ENV_START = envOpen - envGap;
    envLen    = K.envRate > 0 ? envOpen / K.envRate : 0;

    solveSeed();
    /* The spacer's height is written from the same expression that drives the
       clamp, so the two cannot drift: the scroll that exists is exactly the
       scroll the pin consumes, plus the runway that carries the stage off the
       top at section 2's landed speed. */
    baseH = pinLen + relLen + exitLen + holdLen + envLen;
    if (!envAtLive) envAtLive = pinLen + relLen + exitLen + holdLen;
    sizeSection();
    devWindow();
  }
  budget();

  /* v is unclamped on the way in, held at -STAGE_2 for the whole pin, and
     released to carry on at the same rate afterwards. `pinT` is where we are
     inside it and it is the only thing the rest of the module reads.

     pinT IS MEASURED IN SCROLL PIXELS, not in stage pixels. The distinction is
     not cosmetic: the stage moves at LANDED, so a pinT derived from `v` would
     advance at 0.6 of the wheel and every budget in this file would silently be
     1/0.6 longer than it reads. Nothing is moving during the pin, so there is
     no reason for its clock to run at the section's travel speed — it runs at
     the scroll's. The release below is still expressed against LANDED so that v
     is continuous across the far end of the pin. */
  var pinT = 0;

  /* pinT now spans TWO beats, and the two halves of the module read it
     differently, so neither reads it raw:

       itemT()  the item scheduler's clock. Stops at pinLen — the release is
                past the last item and nothing in the carousel may advance,
                drift or re-fire during it.
       parAt()  the travel. K.parallax per px for the item beat, then 1:1 for
                every px of the release: `pinT - t` IS the release overflow. */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function itemT() { return pinT < pinLen ? pinT : pinLen; }
  function relT()  { return clamp(pinT - pinLen, 0, relLen); }
  function exitT() { return clamp(pinT - pinLen - relLen, 0, exitLen); }
  /* par STOPS at the end of the release. The copy is gone by then and the
     construction has to park: carrying it on through the turn would slide the
     lines out from under a device that is no longer standing still relative to
     them. */
  function parAt() { return K.parallax * itemT() + relT(); }
  function relP()  { return relLen  > 0 ? relT()  / relLen  : 0; }
  /* FIN: ONE SCRUB ACROSS THE RELEASE AND THE EXIT. 978:2390 stacks work,
     bridge and pricing in a single 2800 column, so the rig rises through the
     same scroll that carries the television away — one continuous move rather
     than two beats with a join to keep in step. Handed to wkexit.js, which owns
     nothing but the transform it produces. */
  function rigP()  { var L = relLen + exitLen;
                     return L > 0 ? (relT() + exitT()) / L : 0; }
  function exitP() { return exitLen > 0 ? exitT() / exitLen : 0; }

  /* how far into the envelope beat we are, in SCROLL px. A second clock is not
     a second timeline: it is `over` past the same `held` the pin already ends
     on, so it cannot disagree with the stage about where the beat starts. */
  var envPx = 0;

  /* ======== THE SECTION IS AS LONG AS THE BEAT ACTUALLY TURNED OUT TO BE =====

     THE SCROLL THE ENVELOPE GIVES BACK HAS TO COME OUT OF THE DOCUMENT, and if
     it does not it simply reappears at the far end.

     Measured, walking to the bottom and recording where `.footer__col` finally
     comes home. Before the rebase the footer landed at 20442 of a 20497 scroll
     — 55px of slack, which is footer.css's own height solve working exactly as
     it says. With the envelope rebased onto the pop and nothing else changed,
     the footer landed at 16542 and 3955px of document followed it with the
     panel already home. That is the same dead scroll the rebase was written to
     remove, moved from the middle of the page to the end of it, and it is the
     symptom footer.css calls "it keeps scrolling for whatever reason".

     THE CAUSE IS THAT THE BAND IS FIXED AND THE BEAT IS A CLOCK. `held` is
     solved at layout time; the pop lands wherever 2799ms of clock puts it,
     which depends entirely on how fast the reader was going. Nothing static can
     reconcile those, and shortening K.exit does not: the band's length is the
     buffer that lets the beat finish inside the section at speed, and cutting
     it makes the FAST case run off the end of the document instead — where the
     footer can never arrive at all, which is the worse half of the same note.

     So the section is measured to the beat rather than the beat to the section.
     `envAt - held` is the reclaim, positive when the reader stopped to watch
     and negative when they outran the clock, and adding it to the height makes

         ov at the section's end  =  total + (envAt - held) - envAt  =  envLen

     — the envelope finishes exactly on the section's last pixel at EVERY
     reading speed, which is the invariant the fixed band only ever held at one.
     Everything downstream then sees the stage exactly where it saw it before.

     RESIZING A SPACER MOVES NOTHING. `<section class="work sec3">` carries the
     scroll length and the #work anchor and draws nothing; every visible thing
     is in the position:fixed stage and placed from SY. Studio, the faq and the
     footer are spacers too. So this changes the length of the page and not the
     position of anything on it — and `pinStart` is measured off offerings,
     which is ABOVE this and cannot move.

     Written only when the number changes. `doneY` is latched by wktrans.js, so
     for a beat that is not re-scrubbed that is once. */
  /* the origin the envelope is CURRENTLY using, in `over` — see WK_ENVAT */
  var envAtLive = 0;
  var baseH = 0, lastH = -1;
  function sizeSection(adjust) {
    if (!baseH) return;
    var h = Math.round(baseH + (adjust || 0));
    if (h === lastH) return;
    /* NEVER PAST THE READER. Shrinking the document under a scroll position
       that no longer exists makes the browser clamp, which is a jump.

       AGAINST THE WHOLE DOCUMENT, not against this section's own end. The page
       carries studio, the faq and the footer after this one, so the reader is
       always a long way from the bottom at the moment the pop lands — an
       earlier version of this guard measured `pinStart + h` and left 290px of
       margin where there is really several thousand, and refused the shrink
       whenever the reader stopped to watch the beat, which is the one case it
       exists for. One scrollHeight read per CHANGE of the number, which for a
       beat that is not re-scrubbed is once. */
    if (h < lastH && lastH > 0) {
      /* document.documentElement, not the module's `docEl` — budget() calls
         this during init, before that var has been assigned. */
      var newMax = document.documentElement.scrollHeight - (lastH - h) - (innerHeight || 1080);
      if (SY.y > newMax) return;
    }
    lastH = h;
    sec.style.height = h + 'px';
  }

  window.WORK_PIN = function (v) {
    if (v > -STAGE_2) { pinT = 0; envPx = 0; return v; }
    var over = SY.y - pinStart;
    if (over < 0) over = 0;
    var held = pinLen + relLen + exitLen + holdLen;

    /* ---- TR: THE ENVELOPE OPENS ON THE PIXEL AFTER THE POP -----------------
       "why is there such a long scroll after i reach pricing, the second the
       cards come up, a scroll would trigger the shader transition."

       It is measured, and it was nearly the whole band. The beat is
       1400 + 400 + 999 = 2799ms and the exit band is K.exit * vh = 3888px at
       1080, so at any ordinary reading speed the pop lands long before `held`
       and everything after it was dead: probed end to end, doneAt was 8752 past
       pinStart against a held of 12676 — 3924px, three and a half viewport
       heights, of scroll with the cards already up and nothing happening.

       The previous pass only rebased when the beat OVERRAN the band, which is
       the fast-scroll case and the rarer one. This makes the opening position
       the pop's own scroll wherever it fell, on either side of `held`.

       IT IS A BAND BOUNDARY AND NOT JUST A SUBTRACTION, which is why it is here
       rather than four lines down. The old code took the `over <= held` branch
       first, so the pin held for those 3924px no matter what the envelope's
       clock said; moving the boundary is the only thing that actually gives the
       scroll back. `pinT` still tops out at `held`, so nothing downstream sees a
       band it does not have.

       The leftover comes out at the far end, where it is already handled: past
       envLen the return below carries studio at LANDED, which is its normal
       rate through its own section. */
    var envAt = held;
    if (TR && window.WKT) {
      if (!window.WKT.done()) envAt = Infinity;   /* nothing opens before the pop */
      else {
        var dOver = window.WKT.doneAt() - pinStart;
        /* EITHER SIDE OF `held`, and the two cases are the two halves of the
           same requirement. Below it, the band had scroll left over and the
           envelope would have waited for it — the dead scroll. Above it, the
           reader outran the beat and has `over - held` already banked, so
           taking `held` as the origin would put the front part-way up the
           screen instead of rising off the bottom edge. `dOver` is the answer
           to both, which is why the guard is only that it exists. */
        if (dOver > 0) envAt = dOver;
      }
    }
    /* published for pxenv.js, which must measure the front from the same
       origin — see WK_ENVAT. `held` while the beat is still playing, because
       nothing may draw until it lands. */
    envAtLive = isFinite(envAt) ? envAt : held;
    /* and the document is re-measured to it — see sizeSection() */
    if (TR) sizeSection(isFinite(envAt) ? envAt - held : 0);

    if (over <= envAt) {
      pinT = over < held ? over : held;
      envPx = 0;
      return -STAGE_2 - K.drift * pinT;
    }
    pinT = held;
    /* CLAMPED AT envLen. Past the end of the beat the stage carries on — studio's
       own section supplies that scroll — but every channel of the envelope
       simply stays at its final value, the same way exitT() clamps for the
       hold. Nothing may re-fire or drift once the front has landed. */
    /* 990:4335, and `envAt` above is the whole of it: "from this point on the
       shader can eat start from the bottom ... and that whole interaction can
       trigger if i scroll AFTER this point". Not before the pop, and from zero
       at the pop — one statement, both directions, rather than a gate on
       setEnv() plus a rebase for the fast-scroll case only. */
    var ov = over - envAt;
    envPx = Math.min(ov, envLen);
    /* TWO RATES, AND THE HAND-OVER IS THE LANDING. Studio rises at K.envRate
       while it is arriving and at LANDED once its top is on the screen top — the
       same two-speed travel section 2 has, and the same boundary: the switch is
       the frame the beat ends on, which is also the frame alpha reaches 0 and the
       canvas retires. `v` is continuous across it; only its slope changes. */
    if (ov <= envLen)
      return -STAGE_2 - K.drift * held - K.envRate * ov;
    return -STAGE_2 - K.drift * held - K.envRate * envLen - LANDED * (ov - envLen);
  };

  /* Published for pxenv.js. Layout figures only, refreshed by budget(), so the
     second envelope derives its front from SY.y and these — never by reading
     the stage's transform back. That is the hero's arrangement and the reason
     is in scroll.js: a value read back off a moving element carries the easing
     lag, and the front would separate from the edge it is welded to by exactly
     that lag on every fast drag. */
  /* THE ENVELOPE'S ORIGIN, LIVE, AND pxenv.js READS THE SAME ONE.

     `held` is the layout answer and it stopped being the runtime one when the
     beat began rebasing onto the pop. pxenv.js derives the front from
     `y - B.pinStart - B.held` and caches B, so the moment work.js opened the
     envelope at `dOver` the two disagreed: work.js's own plate (--px-floor /
     --px-alpha on #pxmask) started eating from the bottom while the shader,
     still measuring from `held`, drew nothing at all. What that looks like is
     exactly what was reported — a hard straight black edge across the section
     with no ragged line and no shimmer, because the plate was the only thing
     drawing.

     A function rather than a field on WK_BEAT(): that object is built fresh per
     call and pxenv reads this every frame, so returning a number costs nothing
     and cannot go stale behind a cache. */
  window.WK_ENVAT = function () { return envAtLive; };

  window.WK_BEAT = function () {
    return { pinStart: pinStart,
             held:  pinLen + relLen + exitLen + holdLen,
             at:    envAtLive,
             len:   envLen,
             open:  envOpen,
             gap:   envGap,
             start: ENV_START,
             /* the beat's own rate, NOT the stage's landed speed. pxenv.js
                derives the front from this, so the two cannot disagree. */
             rate:  K.envRate,
             landed: LANDED };
  };

  /* =========================================================== THE ENTRANCE ==
     A TRIGGER, not a scrub: the piece arrives zoomed and turned, and once the
     section is genuinely on screen it rights itself on its own clock. The pose
     is run 3's landing — scale 2.63801, rotation -14.652 — which is the same
     move this design descends from, played as one gesture instead of scrubbed.

     Fired off LIVE GEOMETRY rather than off an observer entry. Two observers
     deliver independently and a stale entry can arrive after the state it
     describes has already changed; re-reading the element cannot get out of
     order. Section 2's type reveal records the same trap and the same fix.

     While it is moving, the 271px bloom plate is swapped for a radial gradient.
     A blur that large re-rasterises on every scale step, and it is the one
     filter in this section big enough to matter — see the note in work.css. */
  var devEl = document.getElementById('wkDev');

  /* CSS `cubic-bezier()` is a transition primitive and this is no longer a
     transition, so the curve has to be solved here. Newton-Raphson on x, eight
     iterations with a bisection fallback for the flat stretches — the same
     shape Chrome's own solver uses. Kept even though the shipped control points
     are the identity, because devBez is a knob and a shaped scrub should not
     need new code to try. */
  function makeBez(a, b, c, d) {
    function A(u, v) { return 1 - 3 * v + 3 * u; }
    function B(u, v) { return 3 * v - 6 * u; }
    function C(u) { return 3 * u; }
    function val(t, u, v) { return ((A(u, v) * t + B(u, v)) * t + C(u)) * t; }
    function slp(t, u, v) { return 3 * A(u, v) * t * t + 2 * B(u, v) * t + C(u); }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x, i, s2, e;
      for (i = 0; i < 8; i++) {
        s2 = slp(t, a, c);
        if (s2 === 0) break;
        e = val(t, a, c) - x;
        if (Math.abs(e) < 1e-6) return val(t, b, d);
        t -= e / s2;
      }
      var lo = 0, hi = 1;
      t = x;
      for (i = 0; i < 20; i++) {
        e = val(t, a, c);
        if (Math.abs(e - x) < 1e-6) break;
        if (e > x) hi = t; else lo = t;
        t = (lo + hi) / 2;
      }
      return val(t, b, d);
    };
  }
  var devEase = makeBez.apply(null, K.devBez);
  var landed = false;   // the construction's one-shot, not the device's — the device is a scrub

  /* ONE ELEMENT, STILL. `.work__devcut` and `.work__devclip` both read this
     scale — see the note beside them in work.css — and both are inside #wkDev,
     so one write reaches all three by inheritance.

     `is-scaling` is the gate on the cut's cancel-and-re-apply pair. It costs an
     intermediate render surface, which is free while the piece is arriving and
     changes the edge antialiasing once `.work__exit` starts rotating — so it is
     only on while s is genuinely away from 1. The epsilon is 5e-4: pose() is
     handed a 5-decimal string, and 1.00000 has to read as flat. */
  var scaling = false;
  function pose(s) {
    if (!devEl) return;
    devEl.style.setProperty('--wk-dev-s', s);
    var want = Math.abs(+s - 1) > 5e-4;
    if (want !== scaling) { scaling = want; devEl.classList.toggle('is-scaling', want); }
  }
  if (reduced) { pose(1); landed = true; }
  /* FIN: settled from the first frame. pose(1) writes the identity rather than
     leaving the property unset — same rendered result via work.css's
     `var(--wk-dev-s, 1)`, but it is stated, and it keeps `is-scaling` off
     because pose()'s own 5e-4 epsilon reads 1 as flat. */
  else if (FIN) pose(1);
  else pose(K.devS);

  /* THE SETTLE IS THE SCROLL, and its window is derived rather than dialled in.

     It opens at first contact — the television's own top edge, POSED, touching
     the BOTTOM of the screen — and closes when section 3's top lands on the TOP
     of the screen. Both ends are things the layout already knows, so there is no
     duration anywhere in this module: the piece is at 1.16903 the instant it
     appears and at 1 the instant its section has arrived, and everything in
     between is where the wheel is.

     At 1912px of scroll that window is the prototype's 2400ms at a normal
     scrolling speed, which is the point — the file's number is honoured by the
     length of the gesture instead of by a clock. Scrolling back retraces it,
     which is the thing a transition could never do, and it is the same rule the
     rest of the page follows: scroll position IS the timeline.

     Written from SY, and legally so — .work__dev sits inside the pinned stage,
     so it does not move with the document at all and there is nothing for the
     transform to race. See scroll.js. */
  var DEV_START = 0, DEV_END = 0, devP = 0;
  function devWindow() {
    /* the posed top edge of the television, as an offset from section 3's top */
    DEV_START = vh - (DEV_OY + K.devS * (MON_TOP - DEV_OY));   // colTop at first contact
    DEV_END   = 0;                                             // colTop when the section lands
  }

  /* THE MARK. Both the construction's draw-on and the copy's reveal fire at the
     same point in the DEVICE'S OWN SETTLE — 40% of the way through it, not at
     the end. `raw` IS that settle, 0 at first contact and 1 where the section
     lands, so the mark is a fraction of the piece arriving rather than a scroll
     distance, and it moves with the settle if the settle is ever retimed.

     It used to be `raw >= 1`, the end. That put both events after the piece had
     completely stopped, which read as two things happening TO a static image
     instead of one arrival. */
  var DEV_MARK = 0.40;

  var revealed = false, LANDLOG = [];
  function setDev(top) {
    if (reduced) { pose(1); devP = 1; return; }
    var raw = (DEV_START - top) / (DEV_START - DEV_END);
    raw = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    devP = raw;
    /* THE WINDOW SURVIVES THE POSE. `raw` is still computed under FIN and
       DEV_START still carries K.devS, deliberately: the reveal's mark is a
       fraction of THIS window and moving either end would move the moment the
       copy speaks. The device simply stops reading it — no ease solve, no
       custom-property write, no re-raster — while everything the window is
       also used for goes on unchanged. */
    if (!FIN) {
      var e = devEase(raw);
      pose((K.devS + (1 - K.devS) * e).toFixed(5));
    }

    /* THE CONSTRUCTION AND THE COPY BOTH START ON THE MARK — 40% into the
       device's own settle — and `DEV_MARK` is the whole rule. Because armCons()
       has held every stroke at its own full dash offset since it was built,
       "not before" means genuinely not visible rather than merely not moving.

       At 0.40 the column's top is at viewport y ~793, so the top ~290px of the
       construction is on screen and the draw-on is watched from its first
       frame while the piece is still arriving.

       IT USED TO CARRY TWO MORE TERMS AND BOTH ARE GONE, in this order:

       `(s2 || raw >= 1)`, where s2 is section 2 having settled. Read as written
       that is not a guard, it is a permissive OR — and it had never once been
       exercised, because section 2's observer was broken and `is-settled` never
       appeared. Every landing this section was tuned against ran on `raw >= 1`.

       `headY <= vh` — the glass box's top edge reaching the bottom of the
       screen, nominally frame y 593. That was the right rule while the trigger
       was the END of the settle, because it is the tighter of the two and it
       moves with the copy if the box takes another line. Against a mark at
       0.40 it is the LOOSER one and it binds instead: measured, it held the
       draw-on until devP 0.6312 while the reveal went at 0.4039, which is the
       two halves of one event splitting a quarter of the settle apart. The mark
       is the mark, so the edge test is gone. headY is still READ, and still
       logged in LANDLOG, so the relationship stays visible.

       `DEV_MARK` is one number at the top of this block if 0.40 wants moving. */
    /* headY IS READ IN THE BRANCH, NOT IN THE FRAME. It is a diagnostic — the
       edge test that used it is gone, see above — and getBoundingClientRect()
       in the scroll path is a forced layout on every frame of the section to
       fill a log line that is written once. */
    var s2 = offEl && offEl.classList.contains('is-settled');
    /* FIN: section 2's broadcast owns the draw now — see the latch at the bottom of this module — and
       this branch is skipped entirely so the two cannot both claim it. The log
       line still runs, so LANDLOG keeps reporting where the arrival's own mark
       fell relative to a construction that is by then already drawn. */
    if (!landed && raw >= DEV_MARK) {
      landed = true; if (!FIN) drawCons();
      var hb = document.getElementById('wkHeadBox');
      var headY = hb ? hb.getBoundingClientRect().top : top + 593;
      LANDLOG.push({ top: Math.round(top), headY: Math.round(headY),
                     sy: Math.round(SY.y), sec2Settled: !!s2 });
    } else if (landed && raw <= 0) landed = false;

    /* THE COPY SPEAKS 40% INTO THE SETTLE, on the same mark the construction
       takes, so the lines and the type come up as one event while the piece is
       still moving. It used to wait for `raw >= 1` — the end of the settle,
       which is also the first moment the whole content frame is on screen. The
       frame is not fully on screen at 0.40, and that is the point: the reveal
       is a staggered front that takes ~2s to cross the block, so starting it
       here lands its tail about where its head used to be. */
    if (raw >= DEV_MARK && !revealed) {
      revealed = true;
      if (window.TR3) window.TR3.run(true);   // one-shot; switches get the randomiser
    }
  }

  /* ============================================================== THE TURN ====
     work -> pricing. Spec: demon.md section 3 (lines 6685-8648), the numbers
     collected in ref/exit-plan.md, the three poses from Figma 533:5596.

     ONE eased scalar drives every channel. No CSS transition, no @keyframes,
     no state to be in: setExit() writes all of it per frame off scroll, so
     scrubbing backwards retraces exactly the same values forwards.

       a = EXIT_E(e)          the single curve, 0..1
       rotation = 180 * a     so 90deg falls at a = 0.5
       z = min(2a, 1)         the zoom and the shutting screen - done at 90deg
       g = max(2a - 1, 0)     the white frame and the cards - from 90deg on

     The sub-channels split on the EASED value, not on raw scroll. That is what
     keeps the Figma keyframes landing where Figma puts them rather than where
     a linear read of the scroll would put them. */

  /* Solved x->t by BISECTION, 24 steps, not Newton: Newton needs the
     derivative and diverges on the near-vertical middle this curve has. 24
     halvings of [0,1] is 6e-8, far past what a pixel can show. */
  function bez(x1, y1, x2, y2) {
    function at(t, a, b) { var u = 1 - t; return 3*u*u*t*a + 3*u*t*t*b + t*t*t; }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) {
        t = (lo + hi) / 2;
        if (at(t, x1, x2) < x) lo = t; else hi = t;
      }
      return at(t, y1, y2);
    };
  }
  /* demon.md 7037. An earlier curve is on the record as rejected:
     cubic-bezier(.97,0,.02,.99) run once per 90deg as two beats, peak slope
     39.7x - it read as two triggered snaps with a dead hold between them.
     This one peaks at 4.3x and spends the middle 80% of its travel over 36%
     of the span. */
  var EXIT_E = bez(0.79, 0.01, 0.25, 1);

  var ZOOM = 1.398148;      /* solved from the keyframes to seven figures */
  var PIVOT_Y = 407.3025;   /* .work__screen: top 163 + 488.605/2 - OUR screen */

  var exitEl  = document.getElementById('wkExit');
  var gridEl  = col.querySelector('.work__grid');
  var glowEl  = col.querySelector('.work__glow');
  /* THE SMALLEST ELEMENT THAT READS EACH VALUE.
     A custom property is inherited, so setProperty on #wkCol invalidates the
     computed style of the whole work column — the device, the CRT grid, the
     three glow plates, every item, the cards — and setProperty on
     documentElement invalidates the entire document. Both were happening every
     frame of the longest band on the page. Measured across a full-page scroll,
     moving section 2's five writes off the stage in offerings.js halved
     RecalcStyleDuration on its own (2.99 s -> 1.78 s); these are the same fix
     applied to work's own writes, and each value now goes to the one element
     whose rule names it:
         --px-zoom  -> .work__seed__img   (work.css:348)
         --px-dark  -> .work__seed__veil  (work.css:363)
         --px-floor -> #pxmask            (work.css:442)
         --px-alpha -> #pxmask            (work.css:447)
         --wk-shut  -> .work__glow        (work.css:633, 660, 662, 671)
         --wk-dev-s -> .work__dev         (work.css:455, 494) - .work__devclip is
                                           inside it, so inheritance reaches it
         --wk-par   -> #wkContent, #wkCons (work.css:828, 129)
     #pxmask is a SIBLING of the column rather than a descendant, which is what
     put --px-floor on the root in the first place; on the plate itself the
     reach is not in question and the invalidation is one childless element. */
  var pxMaskEl = document.getElementById('pxmask');
  var pxImgEl  = document.querySelector('.work__seed__img');
  var pxVeilEl = document.querySelector('.work__seed__veil');
  var sglows  = col.querySelectorAll('.work__sglow');
  var seedEl = document.getElementById('wkSeed');

  /* THE FRAME. BORN is the screen's own box collapsed about its centre line —
     the same rectangle the picture just shut to, same centre, which is exactly
     the pivot. That is why the hand-off has nothing to line up: the frame is
     not placed next to the hairline, it IS the hairline.

     SEED is solved backwards through the exit transform so a = 1 lands Figma's
     533:5504 at 1733 x 977, viewport (94, 32). See work.css. */
  var BORN = { x: 960.5 - 1.43 / 2, y: 163, w: 1.43, h: 488.605 };

  /* SEED IS FULL BLEED, and it is SOLVED rather than typed, because the answer
     depends on the viewport and a typed rect is only right at 1080.

     The frame has to end up covering the whole screen, so its design-space rect
     is whatever maps onto (0,0,cw,ch) through the exit transform at a = 1:

       X(x) = ox - S*(x - ox)                    no x translate
       Y(y) = ch/2 - S*(y - oy)                  the translate is (50vh - oy)

     Solve both edges and the width and height fall out as cw/S and ch/S — the
     screen divided by the zoom, which is the whole content of it. Recomputed in
     budget(), so a resize re-solves instead of drifting.

     It used to land Figma 533:5504's 1733x977 at (94,32) — inset, with a
     corner. Full bleed by request. */
  var SEED = { x: 340.75, y: 71.86, w: 1239.5, h: 698.77 };
  function solveSeed() {
    /* budget() runs during module init, BEFORE this block's `var`s have been
       assigned — the declaration hoists, the object does not. It calls this on
       every resize too, so the guard costs one comparison and saves the whole
       module from throwing on load. */
    if (!SEED) return;
    /* FIN: the panel is not the turn's seed any more. It is the pricing frame,
       full bleed in the column, and wkexit.css owns its box — these four writes
       are INLINE, so they beat any selector and would pin it back to the old
       1373.25 x 772.46 rectangle solved out of the 1.398148 zoom. SEED itself
       is still solved, because WK.state() reports it. */
    if (FIN) return;
    var cw = col.clientWidth || 1920, ch = innerHeight || 1080, ox = 960.5;
    SEED.w = cw / ZOOM;
    SEED.h = ch / ZOOM;
    SEED.x = ox + (ox - cw) / ZOOM;
    SEED.y = PIVOT_Y - ch / (2 * ZOOM);
    if (seedEl) {
      seedEl.style.left   = SEED.x.toFixed(3) + 'px';
      seedEl.style.top    = SEED.y.toFixed(3) + 'px';
      seedEl.style.width  = SEED.w.toFixed(3) + 'px';
      seedEl.style.height = SEED.h.toFixed(3) + 'px';
    }
  }
  /* the frame appears the instant the picture is thinner than the seam it is
     born as: 1.43 of the screen's 933 */
  var SEAM_OPEN = BORN.w / 933;
  var SEAM_WHITE = 0.40;    // g by which the frame is pure white
  /* How dark the un-devoured frame gets by the end of the envelope. The hero's
     own figure, read from the shader rather than copied so the two panels dim
     by the same amount. */
  var ENV_DARK = (window.ENVKIT && window.ENVKIT.DARK) || 0.62;
  var RAD_IN = 0.62;        // g the corner starts arriving at
  /* NO CORNER. Figma's 533:5504 carries a radius 20 at cornerSmoothing 1.0 and
     demon.md smoothsteps 12.8 screen px in from g = 0.62 — both of which are
     right for a frame that lands INSET on a dark field. This one lands full
     bleed, where a rounded corner would just be four notches of #141414 in the
     corners of the screen. Kept as a knob rather than deleted: put a number
     here and the ramp below comes back. */
  var RAD_PX = 0;           // SCREEN px, so divided by the zoom at point of use

  /* ---- the cards -----------------------------------------------------------
     Figma 943:2493 holds two keyframes and exactly ONE value differs between
     them: the container's HEIGHT. 62 in the partly-open frame, 928 in the
     final one, with its centre pinned to the section's midline at y 540 —
     checked by the frames themselves, whose container centres are the same
     number to four decimals while cards 1 and 3 move equal and opposite
     288.667 either side of it.

     So one number is animated and the flex layout does the rest. `H0` is 12
     rather than 0 because the gap is FIXED at 6: at H = 12 the three cards are
     exactly 0 tall, which is the real shut state. The file's own 62 falls out
     as (62-12)/3 = 16.667 per card, which is what it reports.

     NOT a scaleY, and the file says so: a uniform scale about the centre puts
     card 1's bottom at 325.5 where the file puts it at 381.333, because a
     scale takes the gap with it and the gap does not move. */
  var cardsEl = document.getElementById('pxCards');
  var CARD_H0 = 12, CARD_H1 = 928;
  var CARD_IN = 0.18;       /* the frame LEADS — cards wait out its first 18% */
  var lastCardH = -1, seedHot = false;
  var lastSeedClip = '';

  var tvEl  = document.getElementById('wkDev');
  var TV_OUT = 0.88;        // g the television finally leaves at

  solveSeed();          // now that SEED exists, do the pass budget() could not

  var lensEl = document.getElementById('wkLens');
  var lastExit = -1, lastClip = '', lensOn = false, lastAmt = -1;

  /* ---- the lens ------------------------------------------------------------
     XD, demon.md 7069-7113. warp is the barrel displacement at the edge, ca is
     how far apart the red and blue channels land, blur is the edge defocus
     sigma and r0 is the radius the defocus starts at. */
  var XP = { warp: 150, ca: 26, blur: 5.0, r0: 0.30 };
  var LENS_MAP = 256;

  /* Both maps are baked ONCE on a canvas and injected as data URLs. They are
     resolution-independent because both feImages are preserveAspectRatio="none"
     and get stretched to whatever the filter region is. */
  function lensMaps() {
    var c = document.createElement('canvas');
    c.width = c.height = LENS_MAP;
    var x = c.getContext('2d'), n = LENS_MAP;

    /* DISPLACEMENT. R carries the x shift and G the y shift, both signed about
       128. The vector points OUTWARD from the centre with magnitude r^2, so its
       components are dx*r and dy*r — nothing happens in the middle and the
       bend grows quadratically toward the corners, which is what a barrel is. */
    var im = x.createImageData(n, n), d = im.data;
    for (var j = 0; j < n; j++) {
      for (var i = 0; i < n; i++) {
        var dx = (i + 0.5) / n * 2 - 1, dy = (j + 0.5) / n * 2 - 1;
        var r = Math.sqrt(dx * dx + dy * dy);
        var o = (j * n + i) * 4;
        d[o]     = Math.max(0, Math.min(255, Math.round(128 + 127 * dx * r)));
        d[o + 1] = Math.max(0, Math.min(255, Math.round(128 + 127 * dy * r)));
        d[o + 2] = 128;
        d[o + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
    var map = c.toDataURL();

    /* RIM MASK. White, with a SQUARED radial ramp in alpha from r0 outward —
       squared so the defocus arrives gradually instead of stepping on at r0. */
    x.clearRect(0, 0, n, n);
    var im2 = x.createImageData(n, n), e = im2.data;
    for (var j2 = 0; j2 < n; j2++) {
      for (var i2 = 0; i2 < n; i2++) {
        var ax = (i2 + 0.5) / n * 2 - 1, ay = (j2 + 0.5) / n * 2 - 1;
        var rr = Math.min(1, Math.sqrt(ax * ax + ay * ay));
        var t = (rr - XP.r0) / (1 - XP.r0);
        if (t < 0) t = 0;
        var o2 = (j2 * n + i2) * 4;
        e[o2] = e[o2 + 1] = e[o2 + 2] = 255;
        e[o2 + 3] = Math.round(255 * t * t);
      }
    }
    x.putImageData(im2, 0, 0);
    return { map: map, mask: c.toDataURL() };
  }

  var lensBaked = false;
  function bakeLens() {
    if (lensBaked) return;
    lensBaked = true;
    var m = lensMaps();
    /* href AND xlink:href — engines disagree about which one they honour */
    [['wkLensMap', m.map], ['wkLensMask', m.mask]].forEach(function (p) {
      var el = document.getElementById(p[0]);
      if (!el) return;
      el.setAttribute('href', p[1]);
      el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', p[1]);
    });
  }

  /* ================================================ THE PRICING ENVELOPE ==
     Beat 6. The frame is formed, the cards are open, and from here it gets the
     hero's treatment: it creeps, its photograph recedes and dims, and a front
     rises off its own bottom edge and eats it. `pxenv.js` draws the front; this
     owns the clock and the three channels that ride it, because this module
     already owns the beat and writes to this subtree every frame.

     WHY THE CREEP GOES ON `.work__lens` AND NOT ON `.work__col`.

     `.work__col` carries an explicit instruction not to become a stacking
     context — "NO overflow, NO z-index, NO isolation" — and a transform is
     exactly that. `.work__lens` is inside it and outside `.work__exit`, so a
     translate here is in plain viewport px rather than through the turn's
     rotate+scale, and everything below it is already isolated by `.work__dev`'s
     own transform, so nothing's blend mode can be cut by this. It is written
     and REMOVED rather than parked at zero, so before the beat the element has
     no transform at all and the turn renders exactly as it did.

     AND IT IS NOT A CORRECTION AGAINST NATIVE SCROLL. The stage is
     position:fixed and `--sec2-y` is an absolute position, so this second term
     is arithmetic on a number, not a transform chasing the document. The
     204px-of-judder failure recorded under THE SEAM does not apply. The stage
     moves the column at LANDED and this adds (LANDED - envPar) back, so the
     frame's NET travel is envPar — 0.10, the figure that was asked for. */
  var lensElT = document.getElementById('wkLens');
  var exitElT = document.getElementById('wkExit');
  var docEl = document.documentElement;
  var lastEnv = -1, envOff = false, envCold = false;

  /* ============ TR: THE ENVELOPE HAS TO LAND ON THE FRAME YOU CAN SEE ========
     "the pricing section will behave like hero, that slow scroll, bg becoming
     smaller and shader enveloping and the bottom section will adapt to that."

     IT ALREADY DID ALL THREE, TO ELEMENTS NOBODY COULD SEE. `.work__seed__img`
     and `.work__seed__veil` live inside `#wkSeed`, which lives in `#wkLens` —
     and wktrans.css hides the whole lens on the frame of the switch
     (`.is-wkt-priced .work__lens { visibility: hidden }`). From that moment the
     visible pricing frame is `.wkt__frame`, whose background is `.wkt-pine`.

     Probed through a full envelope, under data-tr:

         lensVis hidden   seedImgVis hidden   seedVeilVis hidden
         frameVis visible   frameTransform none

     — with --px-zoom running 1.08 -> 1.00, --px-dark running 0 -> 0.62 and the
     lens translating 0 -> 1233px, all of it on hidden nodes, while the frame
     that WAS on screen got nothing. So the photograph never receded, never
     dimmed, and never gave the stage's travel back: studio arrived over a pine
     at full strength and full bleed.

     Three redirections, one per mechanism, and the veil has to be BUILT because
     the frame has no equivalent of `.work__seed__veil`. Resolved lazily rather
     than at module init: wktrans.js creates `.wkt__frame` in its own IIFE and
     the two scripts' order is not something this should depend on.

     `--px-floor` / `--px-alpha` on #pxmask are untouched — that plate is a
     sibling of the column and was never seed-relative. */
  var trFrameEl = null, trPineEl = null, trVeilEl = null;
  function trTargets() {
    if (trFrameEl) return true;
    trFrameEl = document.querySelector('.wkt__frame');
    if (!trFrameEl) return false;
    trPineEl = trFrameEl.querySelector('.wkt-pine');
    trVeilEl = document.createElement('i');
    trVeilEl.className = 'wkt__veil';
    trVeilEl.setAttribute('aria-hidden', 'true');
    /* ABOVE THE PHOTOGRAPH, BELOW THE PLUS LATTICE AND THE CARDS. The same
       layer order `.work__seed__veil` has and the hero's own: the picture dims
       and the copy stays legible until the front takes it, rather than fading
       out from under the reader. */
    trFrameEl.insertBefore(trVeilEl, trPineEl ? trPineEl.nextSibling : trFrameEl.firstChild);
    return true;
  }

  function setEnv(e) {
    if (e === lastEnv) return;
    lastEnv = e;

    /* THE HAND-BACK, the same discipline setExit keeps: remove what this wrote
       rather than re-stating a resting value that the stylesheet already owns. */
    if (e <= 0) {
      if (lensElT) lensElT.style.transform = '';
      if (pxImgEl)  pxImgEl.style.removeProperty('--px-zoom');
      if (pxVeilEl) pxVeilEl.style.removeProperty('--px-dark');
      /* BOTH SETS, unconditionally. Which pair of elements this beat writes to
         depends on whether wktrans.js had built its frame yet when the envelope
         first opened, and the hand-back is the one place that must not have to
         know — leaving the other set written is how a stale --px-dark survives
         a scroll back up and dims the frame on the way down again. */
      if (trPineEl)  trPineEl.style.removeProperty('--px-zoom');
      if (trVeilEl)  trVeilEl.style.removeProperty('--px-dark');
      if (trFrameEl) trFrameEl.style.transform = '';
      /* ON THE COLUMN TOO, under FIN. `is-cold` is what stops prwave's three
         wave grids, and prwave now reads the COLUMN because wkexit.js took the
         cards out of #wkSeed — so the flag has to live where the reader looks
         or the ripple never stops. Measured with it only on the seed: `is-priced`
         is latched for the rest of the document once the band is crossed, so the
         grids ran through the faq and the footer — +66% and +55% on two bands
         that have no cards in them at all. */
      if (envCold) { envCold = false;
                     if (seedEl) seedEl.classList.remove('is-cold');
                     col.classList.remove('is-cold'); }
      col.classList.remove('is-enveloping');
      if (envOff)  { envOff  = false;
                     if (trFrameEl) trFrameEl.style.visibility = '';
                     if (seedEl)  seedEl.style.visibility = 'visible';
                     if (cardsEl) cardsEl.style.visibility = TR ? '' : 'visible'; }
      if (pxMaskEl) {
        pxMaskEl.style.removeProperty('--px-floor');
        pxMaskEl.style.removeProperty('--px-alpha');
      }
      return;
    }

    var amt = K.envAmt;
    /* raw is the FRONT's progress, not the beat's: it reaches 1 when the front
       reaches the screen top, which is ENV_START of travel at LANDED, and the
       rest of the beat is the fade. Driving the recede and the veil off it
       rather than off e/envLen is what puts them in lockstep with the thing
       eating the frame instead of merely overlapping it. */
    var raw = ENV_START > 0 ? Math.min(1, e * K.envRate / ENV_START) : 0;

    /* WHICH ELEMENTS. Under TR the visible pricing frame is `.wkt__frame` and
       everything in `#wkLens` is hidden — see the note beside trTargets(). */
    var onTR   = TR && trTargets();
    var creepEl = onTR ? trFrameEl : lensElT;
    var zoomEl  = onTR ? trPineEl  : pxImgEl;
    var veilEl  = onTR ? trVeilEl  : pxVeilEl;

    /* the stage moves the column at envRate through the beat and this gives
       (envRate - envPar) back, so the frame's NET travel is envPar.

       PICKUP-FIN.md 4 records a whole session lost to a rig that never received
       this give-back and ended 3847px off the top. Under TR the same trap was
       open in the other direction: the element that WAS on screen was the one
       not getting it. */
    if (creepEl)
      creepEl.style.transform =
        'translateY(' + ((K.envRate - K.envPar) * e * amt).toFixed(2) + 'px)';

    /* THE RECEDE. Starts ABOVE 1 and settles back to it, which is the whole
       reason it needs no overhang calculation and no new asset: the photo is
       `object-fit: cover`, so at any scale >= 1 there is no value of this that
       can pull an edge into shot. The hero buys the same property with 302px of
       overhang on one side and a shifted transform-origin to pay for the 69 on
       the other. */
    if (zoomEl) zoomEl.style.setProperty('--px-zoom',
      (K.envZoom - (K.envZoom - 1) * raw * amt).toFixed(5));
    /* THE VEIL — the part of the frame the black has not reached yet, losing its
       light. Below the cards, exactly as the hero's scrim sits below its content
       box: the photograph dims and the type stays legible until the front takes
       it. */
    if (veilEl) veilEl.style.setProperty('--px-dark', (raw * ENV_DARK * amt).toFixed(4));

    /* THE COVERAGE. frontY is the front's own row and alpha its fade, both the
       same numbers pxenv derives for the shader — written here as well so the
       plate under the canvas can guarantee the cover without a GL context. The
       plate's top sits 50px above studio's own top edge, which is `frontY + gap`,
       so studio is under it from the first frame of the beat to the last. */
    var fY = envOpen - K.envRate * e - envGap;
    var fa = fY >= 0 ? 1 : Math.max(0, 1 + fY / (envGap || 1));
    /* ON THE PLATE ITSELF. This used to go on documentElement, for a real
       reason — the plate is a SIBLING of `.work__col` inside the stage, so a
       property set on the column cannot reach it, and custom properties only
       inherit downward. But the root is the largest possible target: every
       write invalidated the computed style of the whole document, once a frame,
       for two numbers one childless <i> consumes. On the plate the reach is not
       in question and the invalidation is one element. --sec2-y reached it the
       same way and is now written the same way, in offerings.js. */
    if (pxMaskEl) {
      pxMaskEl.style.setProperty('--px-floor', (fY + 120).toFixed(1) + 'px');
      pxMaskEl.style.setProperty('--px-alpha', fa.toFixed(4));
    }

    /* THE CARDS GO COLD on the frame the beat opens. Three WebGL contexts
       running 1950 instanced cubes under a full-viewport envelope pass, on a
       surface that is about to be eaten and that pointer-events have already
       been taken off. A class rather than removing `is-hot`, so setExit stays
       the only owner of that flag and the two cannot fight over it on the way
       back up. */
    if (!envCold) { envCold = true;
                    if (seedEl) seedEl.classList.add('is-cold');
                    col.classList.add('is-cold'); }
    /* RELEASE THE TURN'S CLIP. `.work__col.is-exiting` clips to the column, and
       the column's bottom edge is the front's own row to the pixel — so the clip
       cut the frame on the line the shimmer wanders around and every dip showed
       the straight cut. See the note beside the rule. */
    /* ONLY WHILE THE FRONT IS STILL ON SCREEN. Released at raw >= 1 the clip
       comes back, and by then the column's bottom edge — which IS the front's row
       — has reached the top of the screen, so the clip takes the whole column with
       it. Without that, the frame's 583px of overhang keeps hanging below the
       column with nothing cutting it, and rides down over studio. */
    col.classList.toggle('is-enveloping', raw < 1);

    /* HIDDEN AT raw = 1, not when the canvas has finished fading. The front
       covers the viewport there so it cannot be seen happening, and waiting for
       alpha would let a dimmed pricing frame surface back through the fade
       instead of studio behind it. The hero's own rule. */
    var off = raw >= 1;
    if (off !== envOff) {
      envOff = off;
      /* TR: AND THE FRAME THAT IS ACTUALLY ON SCREEN, which is the fourth thing
         this beat was doing to a hidden element.

         The note below already describes the failure exactly — "a dimmed
         pricing frame surface back through the fade instead of studio behind
         it" — and under data-tr it was happening again for a different reason:
         the thing being hidden was `#wkSeed`, inside the lens, invisible since
         the switch, while `.wkt__frame` stayed up. So the plate faded out on
         schedule and the photograph came back through it, with studio's copy
         and construction sitting on top of a pine.

         Restored to '' rather than to 'visible': `.is-wkt-priced .wkt__frame`
         is what owns this element's visibility, and an inline 'visible' would
         keep the frame up through a rewind that has already taken the class
         off. */
      if (onTR && trFrameEl) trFrameEl.style.visibility = off ? 'hidden' : '';
      if (seedEl) seedEl.style.visibility = off ? 'hidden' : 'visible';
      /* AND THE STACK EXPLICITLY. `visibility` inherits, but a child that sets
         it back to `visible` WINS over an ancestor's `hidden` — and
         `.price__cards` carries exactly that, written by setExit when the stack
         opens. So hiding the seed alone left the three cards painting, which is
         how pricing cards turned up in the studio section once the column's clip
         was released. Hidden here and restored here; setExit does not run during
         the beat, so the two cannot fight over it. */
      /* the cards need their own write either way — see the note above — but
         under TR the resting value is wktrans.css's, not this function's */
      if (cardsEl) cardsEl.style.visibility = off ? 'hidden' : (onTR ? '' : 'visible');
    }
  }

  /* ATTACHED AND DETACHED, never left on at zero: a filter with no strength
     still forces the whole subtree onto a filtered surface every frame. */
  function setLens(amt) {
    if (amt <= 0.0005) {
      if (lensOn) { lensEl.style.filter = ''; lensOn = false; lastAmt = -1; }
      return;
    }
    bakeLens();
    if (!lensOn) { lensEl.style.filter = 'url(#wkLensFx)'; lensOn = true; }
    if (Math.abs(amt - lastAmt) < 0.002) return;
    lastAmt = amt;
    var g = document.getElementById('wkDispG'),
        r = document.getElementById('wkDispR'),
        b = document.getElementById('wkDispB'),
        bl = document.getElementById('wkLensBlur');
    if (g) g.setAttribute('scale', (XP.warp * amt).toFixed(2));
    if (r) r.setAttribute('scale', ((XP.warp + XP.ca) * amt).toFixed(2));
    if (b) b.setAttribute('scale', ((XP.warp - XP.ca) * amt).toFixed(2));
    if (bl) bl.setAttribute('stdDeviation', (XP.blur * amt).toFixed(3));
  }


  function setExit(e) {
    /* FIN: wkexit.js owns this band. The hand-over has to be HERE and not at
       the call site alone, because everything below writes `exitEl.style
       .transform` — an inline style, which beats the class rule the new zoom
       is carried on. One frame of setExit after WKEXIT had armed would pin the
       device at the old turn's transform for the rest of the page. */
    if (FIN) return;
    if (e === lastExit) return;
    lastExit = e;

    /* THE HAND-BACK. Not "set everything to its 0 value" - REMOVE what this
       function wrote, so the stylesheet is the one definition of the resting
       state and there is no second copy of it here to drift. */
    if (e <= 0) {
      col.classList.remove('is-exiting');
      exitEl.style.transform = '';
      if (picEl)  picEl.style.clipPath  = '';
      if (gridEl) { gridEl.style.clipPath = ''; gridEl.style.visibility = ''; }
      if (glowEl) { glowEl.style.opacity = ''; glowEl.style.visibility = ''; }
      Array.prototype.forEach.call(sglows, function (n) {
        n.style.opacity = ''; n.style.clipPath = ''; });
      setLens(0);
      if (glowEl) glowEl.style.removeProperty('--wk-shut');
      if (tvEl) tvEl.style.opacity = '';
      if (cardsEl) { cardsEl.style.removeProperty('--px-h');
                     cardsEl.style.visibility = ''; lastCardH = -1; }
      if (seedEl) seedEl.classList.remove('is-hot');
      seedHot = false;
      if (seedEl) {
        seedEl.style.visibility = '';
        seedEl.style.clipPath = '';
        seedEl.style.background = '';
      }
      lastClip = '';
      lastSeedClip = '';
      return;
    }
    col.classList.add('is-exiting');

    var a = EXIT_E(e);
    var z = a * 2; if (z > 1) z = 1;
    var g = a * 2 - 1; if (g < 0) g = 0;

    /* Read right to left: scale about the screen's centre, turn about the same
       point, then carry that point to the middle of the viewport as the zoom
       comes on. The translate stays a calc() in vh so a resize needs no
       recompute - only the pivot is a fixed px, and it is a design coordinate. */
    exitEl.style.transform =
        'translateY(calc((50vh - ' + PIVOT_Y + 'px) * ' + z.toFixed(5) + ')) ' +
        'rotate(' + (180 * a).toFixed(3) + 'deg) ' +
        'scale(' + (1 + (ZOOM - 1) * z).toFixed(5) + ')';

    /* THE SCREEN SHUTS - the PICTURE, not the device. The chassis never
       squashes; what closes is what the screen is showing, to a vertical
       hairline, reaching zero width exactly at 90deg. The LED sheet is a
       sibling sharing the screen's box, so it takes the same clip or it hangs
       there as a lit rectangle over nothing. */
    var open = 1 - z;
    var clip = 'inset(0 ' + ((1 - open) * 50).toFixed(3) + '% 0 ' +
                            ((1 - open) * 50).toFixed(3) + '%)';
    if (clip !== lastClip) {
      lastClip = clip;
      if (picEl)  picEl.style.clipPath  = clip;
      if (gridEl) gridEl.style.clipPath = clip;
      /* AND THE SCREEN'S OWN BLOOM TAKES THE SAME CUT. The two plates light the
         picture; cut to it, they stop lighting the glass the picture has just
         uncovered. Scaling them instead left a 125px bloom washing back over
         that glass — the pale band either side of the narrowing picture, which
         is the "glow coming over the image". See .work__sglow. */
      Array.prototype.forEach.call(sglows, function (n) { n.style.clipPath = clip; });
    }

    /* THE ROOM LIGHT GOES OUT WITH THE PICTURE, and it is cut at 2% open
       rather than at the hairline: that stretch is where the curve is slowest,
       and the bloom is three plates carrying 21px, 271px and 34px blurs with
       three blend modes over an area far larger than the device. visibility,
       not opacity alone - a zero-opacity element is still in the render tree
       and still costs its blur every frame. */
    /* the emitting shapes narrow with the picture — see .work__glow i > b */
    if (glowEl) glowEl.style.setProperty('--wk-shut', open.toFixed(4));

    var lit = open > 0.02 ? open * K.glowAmt : 0;
    if (glowEl) {
      glowEl.style.opacity = lit.toFixed(4);
      glowEl.style.visibility = lit ? '' : 'hidden';
    }
    Array.prototype.forEach.call(sglows, function (n) {
      n.style.opacity = lit.toFixed(4);
    });
    if (gridEl) gridEl.style.visibility = lit ? '' : 'hidden';

    /* A TRIANGLE, peaking at exactly 1.0 at 90deg and back to 0 at 180deg: the
       frame is at its most distorted precisely when the screen is a hairline,
       and it lands crisp. */
    setLens(z * (1 - g) * K.lensAmt);

    /* ---- the frame opens -------------------------------------------------
       Visible from the frame the picture is thinner than the seam, which is
       also the frame the room light is cut, so there is never one with neither
       on it. */
    if (!seedEl) return;
    if (open > SEAM_OPEN) {
      if (lastSeedClip !== 'shut') {
        lastSeedClip = 'shut';
        seedEl.style.visibility = 'hidden';
      }
      return;
    }
    seedEl.style.visibility = 'visible';

    var lx = BORN.x + (SEED.x - BORN.x) * g;
    var ly = BORN.y + (SEED.y - BORN.y) * g;
    var lw = BORN.w + (SEED.w - BORN.w) * g;
    var lh = BORN.h + (SEED.h - BORN.h) * g;

    /* THE CORNER ARRIVES LATE. Hard-cornered sliver until g = 0.62, then
       smoothstepped up. RAD_PX is in screen px and the element lives inside a
       1.398x scale, so it is divided by the zoom at the point of use — write it
       raw and the finished frame carries a 17.9px corner against Figma's 12.8. */
    var rt = (g - RAD_IN) / (1 - RAD_IN);
    if (rt < 0) rt = 0; else if (rt > 1) rt = 1;
    var rad = (RAD_PX / ZOOM) * rt * rt * (3 - 2 * rt);

    var clip = 'inset(' +
      ((ly - SEED.y) / SEED.h * 100).toFixed(3) + '% ' +
      ((SEED.x + SEED.w - (lx + lw)) / SEED.w * 100).toFixed(3) + '% ' +
      ((SEED.y + SEED.h - (ly + lh)) / SEED.h * 100).toFixed(3) + '% ' +
      ((lx - SEED.x) / SEED.w * 100).toFixed(3) + '%' +
      (rad > 0.01 ? ' round ' + rad.toFixed(2) + 'px' : '') + ')';
    if (clip !== lastSeedClip) {
      lastSeedClip = clip;
      seedEl.style.clipPath = clip;
    }

    /* IT IS BORN THE COLOUR OF WHAT THE SCREEN WAS SHOWING, 35% of the way to
       white, and is pure white by g = 0.40. The frame does not arrive as a
       foreign object — it arrives as the light that was already in the room. */
    var it = ITEMS[shown];
    var base = (it && it.avg) || '#878C9E';
    seedEl.style.background = mixHex(base, '#ffffff',
      0.35 + 0.65 * Math.min(g / SEAM_WHITE, 1));

    /* ---- the cards open --------------------------------------------------
       Smoothstepped, and behind the frame: `g` drives both, but the cards do
       not start until the frame is 18% grown, so the container opens first and
       the stack unfolds inside something that is already there rather than
       racing it. */
    if (cardsEl) {
      var ct = (g - CARD_IN) / (1 - CARD_IN);
      if (ct < 0) ct = 0; else if (ct > 1) ct = 1;
      var cg = ct * ct * (3 - 2 * ct);
      var H = CARD_H0 + (CARD_H1 - CARD_H0) * cg;
      if (H !== lastCardH) {
        lastCardH = H;
        cardsEl.style.setProperty('--px-h', H.toFixed(2) + 'px');
        /* A card cannot be shorter than its own 1px stroke top and bottom, so
           `flex: 1` bottoms out at 2px rather than 0 and the shut stack is
           three hairlines, not nothing. Hidden until the opening actually
           starts — otherwise they sit inside the frame through the whole 18%
           the cards are supposed to be waiting out. */
        cardsEl.style.visibility = cg > 0 ? 'visible' : 'hidden';
      }
      /* THE POINTER GATE. The cards only become interactive on the frame they
         finish opening. 0.999 rather than 1 because `cg` is a smoothstep of an
         eased value and reaches a true 1 only at the exact end of the sweep —
         0.999 is inside half a pixel of the final height. */
      if (seedHot !== (cg > 0.999)) {
        seedHot = cg > 0.999;
        if (seedEl) seedEl.classList.toggle('is-hot', seedHot);
      }
    }

    /* THE TELEVISION GOES LAST, and only once the frame has grown over it.
       At 180deg the chassis still reaches past the frame on every side, so
       fading it any earlier leaves it standing there upside down AROUND the
       pricing section — which is exactly what the first pass looked like. */
    if (tvEl) {
      var tv = (g - TV_OUT) / (1 - TV_OUT);
      if (tv < 0) tv = 0; else if (tv > 1) tv = 1;
      tvEl.style.opacity = (1 - tv).toFixed(4);
    }
  }

  /* =========================================================== THE SCROLLER ==
     One of them, and it is never at rest anywhere visible: at w = 0 it sits a
     clear frame-height BELOW the fold, so during an item's hold there is no
     scroller on screen at all. The gap between two of them is exactly the gap
     between two picture transitions.

     It drives two things on the way up — the copy line by line, then the
     picture — and both come off its own y rather than off two schedules, which
     is the whole point: they cannot drift apart. */
  var contentEl = document.getElementById('wkContent');
  var scrEl = document.getElementById('wkScr');
  var SCR_OUT = -11;

  function place(y) {
    /* The differential. The stage is a hard pin, so the television does not
       move at all; the construction and the copy carry this instead, which is
       what keeps the section reading as alive without sliding the piece out of
       its own frame. */
    var par = parAt();
    /* TWO ELEMENTS, NOT THE COLUMN. work.css:129 and :828 are the only rules
       that name it — .wcons and .work__content — and they are siblings, so
       there is no ancestor to put it on that is smaller than the column. */
    /* TWO RATES NOW, AND THE COPY IS THE FAST ONE.

       Both of these used to take `parAt()` — one number, so the copy and the
       construction left together while the television took a third rate of its
       own on top. The section therefore had three things moving at three
       speeds and read as coming apart rather than leaving.

       The copy keeps `parAt()`: `K.parallax * itemT()` through the pin and then
       1:1 with the release, 1404px at a 1080 viewport. The construction gets
       the pin creep and then the SECTION's rate, which is what the device is
       also given below — so everything that is the frame travels as one body
       and only the type runs ahead of it. At 0.88 that is 950px against the
       copy's 1404, a lead opening 0 -> 454 across the release. */
    var creep = K.parallax * itemT();
    var secPx = relP() * K.secLift * vh;
    if (contentEl) contentEl.style.setProperty('--wk-par', par.toFixed(2) + 'px');
    if (consEl)    consEl.style.setProperty('--wk-par', (creep + secPx).toFixed(2) + 'px');

    /* ----------------------------------------- FIN: THE SECTION GOES TOO ---
       978:2390 ends the section by scrolling it away, not by turning it: work
       at y 0, 640 of empty frame, then pricing. So the television leaves with
       the rest of it.

       The pin is what made the device the one thing on this stage that does not
       move: `--wk-par` carried the copy and the construction while the piece
       sat still, which is what let the old turn rotate it against a fixed
       frame. There is no turn any more, so the reason is gone.

       WHAT IT IS NOT, AND WHY. This was `devLift`, a rate for the television
       ALONE — 1.55 * vh against the copy's 1488, the device deliberately the
       fastest thing on the stage because it is the foreground. It was set that
       way off a real measurement: at 0.62 the copy overtook it and the headline
       sat across the picture at relP 0.32. But a device outrunning its own
       frame slides inside it, and three elements on three rates read as the
       section coming apart rather than leaving.

       So the fast thing is the copy and everything else is the section. The
       device and the construction share one number; nothing moves relative to
       the frame; the copy runs ahead and is gone before it can climb over
       anything. The old failure cannot come back because the copy no longer
       has to beat the device — it only has to leave. */
    /* THE SAME NUMBER THE CONSTRUCTION TOOK, and that is the change: the
       television has no rate of its own any more. It does not move relative to
       the frame it sits in - the frame moves, and it goes with it.

       Still written to #wkExit and NOT to #wkLens. setEnv() owns the lens
       element: it shifts it for the envelope and its own hand-back clears that
       transform on every frame the envelope is shut, which is every frame of
       the release. Two writers, and whichever runs later in place() wins, so
       this would be wiped the frame after it was written. */
    /* THE DEVICE STAYS UNDER data-tr, AND ONLY THE COPY LEAVES.

       990:4329 says "the content bits move up" and says nothing about the
       television, and 990:3136 — the frame the zoom starts from — draws the
       monitor at its ordinary (-109, -98), not lifted. It has to stay, because
       the beat that follows is a zoom out of that screen: a device already
       950px up the page zooms about a point 950px off, and the photograph it
       uncovers lands 950 above the pricing frame's copy of the same
       photograph, so the switch that is supposed to be invisible is a jump.
       Measured before this line existed: the two `.wkt-pine` boxes came back at
       y -1026 and y -76, and 950.4 is exactly K.secLift * vh.

       `--wk-par` still carries the copy and the construction away; this only
       stops the SECTION's own travel being applied to the piece. */
    if (FIN && exitElT) {
      exitElT.style.transform =
        (secPx && !TR) ? 'translate3d(0,' + (-secPx).toFixed(2) + 'px,0)' : '';
    }

    /* THE COPY FADES AS IT LEAVES, and it has to. `.work__content` sits at frame
       y 593 and the television's box starts at 0, so a content block travelling
       a whole viewport upward crosses the device on its way out — measured, at
       par 579 the headline is over the top bezel and the meta is over the
       screen. Moving it without fading it reads as the copy climbing over the
       television rather than leaving.

       `1 - relP^1.05` is demon.md's own curve for its copy row: an exponent
       just over 1 holds the text readable through the first half and drops it
       late, rather than dimming it from the first pixel.

       visibility, not just opacity: the block holds a real link and the View
       Project button, and an opacity-0 element is still in the tab order. */
    var rp = relP();
    /* --wk-rel is NOT written. Nothing in any stylesheet reads it — the release
       progress reaches CSS through the opacity and visibility writes below, and
       WK.state() reports `relP` from the same call. A per-frame setProperty on
       the whole work column for a value with no consumer is the most expensive
       possible no-op. */
    /* HELD, NOT WRITTEN YET: under FIN the bare item's own segment fades this
       too, and that factor is not known until the pair below is solved. One
       write at the end rather than two, so the element is never handed a value
       it is about to be handed again on the same frame. */
    var fade = rp <= 0 ? 1 : 1 - Math.pow(rp, K.relFade);
    if (fade < 0) fade = 0;

    /* where we are, in items */
    var idx = 0, w = 0, nxt = 0;
    var hold0 = K.hold0 * vh, seg = K.seg * vh, iT = itemT();
    if (iT > hold0) {
      var k = (iT - hold0) / seg, i = Math.floor(k);
      if (i >= N - 1) { idx = N - 1; }
      else {
        idx = i; nxt = i + 1;
        var f = k - i;
        w = f <= K.hold ? 0 : (f - K.hold) / (1 - K.hold);
      }
    }

    /* ------------------------------------------------- TR: BEAT 1 -----------
       990:4329's "one more time". The scheduler has finished — `itemT()` is
       clamped at pinLen, so idx is the last item and w is 0 for the whole
       release — and this hands it one more pair to run, into the photograph.

       Expressed as a window inside the release rather than as a clock, so it is
       scrubbed like every other item change: drag back and it plays backwards,
       which a timer could not do. It finishes before the release ends, so the
       CRT is settled on the photograph by the time the trigger at relEnd arms.

       Nothing below needed changing to make this work — idx, nxt and w are the
       only inputs the wipe has. */
    onPine = false;
    if (TR && PINE_I > 0 && rp > 0) {
      var tw = (rp - K.trIn) / (K.trOut - K.trIn);
      tw = tw < 0 ? 0 : tw > 1 ? 1 : tw;
      /* AND THE HALO CROSSES WITH THE PICTURE, on the wipe's own progress.

         Before this the light around the television stayed on the last case
         study's colour through beat 1, the whole zoom and the switch — the
         screen changed and the room it was lighting did not. Written on `tw`
         rather than at the hand-over so it is scrubbed like everything else in
         this beat: drag back and the halo returns to Higgsfield's. */
      paintMix(ITEMS[N - 1], PINE_LOOK, tw);
      /* AND IT HANDS OVER WHEN IT LANDS. At tw 1 the strips are fully open and
         the picture you are looking at is twenty-six elements' worth of
         background, which is how every transition on this page looks for one
         frame before `w` returns to 0 and setBase takes it. This one's `w`
         never returns to 0 on its own — rp is pinned at 1 for the whole exit
         band — so it is done by hand, or the beat that follows scales a wipe. */
      if (tw >= 1)     { idx = PINE_I; nxt = PINE_I; w = 0; onPine = true; }
      else if (tw > 0) { idx = N - 1;  nxt = PINE_I; w = tw; }
    }

    /* The entrance's trigger, read off LIVE geometry rather than off an
       observer entry — see the note above `land()`. */
    /* THE TRIGGER IS THE DEVICE'S TOP EDGE TOUCHING THE BOTTOM OF THE SCREEN —
       first contact, not last. Against the top of the screen it fired so late
       that the piece sat in its posed state through most of the section's
       arrival with nothing happening; against the bottom, the 2400ms settle is
       spent while the section rises and the television is upright by the time
       any real amount of it is in frame.

       The edge is the monitor's own top at frame y -98, POSED — at scale s it
       is `DEV_OY + s(MON_TOP - DEV_OY)` about the transform's origin — so the
       rule stays true if the pose ever changes. */
    setDev(col.getBoundingClientRect().top);
    /* LAST, and after setDev: the turn reads a device that has already been
       posed for this frame, and beat 4's seam colour is published by show(). */
    /* FIN: the new transition. work.js keeps the band arithmetic and wkexit.js
       owns what it looks like — and it is handed rigP(), not exitP(), because
       the rig's travel spans both bands. */
    /* THE SECOND ARGUMENT IS THE ENVELOPE'S GIVE-BACK, and without it the
       pricing frame is carried off the top the moment the beat opens.

       The stage moves the whole column at K.envRate through the envelope. The
       old seed lived inside #wkLens and setEnv counter-translates that element
       by (envRate - envPar), so the frame's NET travel was envPar — 0.10, i.e.
       almost still while the front eats it. wkexit.js's rig is a child of the
       COLUMN, not of the lens, so it never saw that give-back: measured, at the
       end of the beat the rig was at -3847 and the pricing frame at -3207, long
       gone off the top with the shader eating empty stage.

       Handed the same number instead of re-parenting into #wkLens, which is a
       125% padded box for a filter that no longer runs and would put the rig in
       a different coordinate space for no reason. One transform, one writer. */
    /* THREE PATHS, AND THE MIDDLE ONE IS EASY TO MISS. Under data-tr the whole
       work->pricing beat is wktrans.js's (Figma 990:4328) and wkexit.js has
       returned early, so `window.WKEXIT` is absent — but this must NOT then
       fall through to setExit(), which is reference.html's 180deg turn. Falling
       through was the first thing this branch did and it played the retired
       rotation underneath the new zoom. setExit() early-returns on FIN as well,
       so the turn cannot come back either way; this is belt and braces on a
       branch that has already been wrong once. */
    if (FIN && window.WKEXIT)
      window.WKEXIT.set(rigP(), (K.envRate - K.envPar) * envPx * K.envAmt);
    else if (!FIN) setExit(exitP());
    /* AFTER setExit, and it has to be. setExit early-returns while exitP is
       unchanged, and exitP is pinned at 1 for the whole envelope — so the beat
       cannot live inside it and needs its own call. Ordered after so that on the
       way back up setExit's hand-back runs first and this one writes over it,
       never the reverse. */
    /* envPx is already 0 until the pop has landed and rebased after it — the
       gate lives in WORK_PIN, where the stage's own travel is derived from the
       same number and has to agree with it. */
    setEnv(envPx);

    if (contentEl) {
      contentEl.style.opacity = fade.toFixed(4);
      contentEl.style.visibility = fade < 0.02 ? 'hidden' : '';
    }

    var belowY = vh + 11;
    var yLift  = belowY + (SCR_OUT - belowY) * w;
    scrEl.style.transform = 'translateY(' + yLift.toFixed(2) + 'px)';
    col.classList.toggle('is-landed', w > 0 && w < 1);
    sec.classList.toggle('is-landed', w > 0 && w < 1);

    if (reduced || w === 0) {
      clearWipe();
      setBase(idx);
      /* `shown` NEVER LEAVES THE REAL ITEMS, AND THAT IS THE FIX RATHER THAN A
         GUARD ON EVERY READER OF IT.

         Under TR `idx` can be PINE_I, the seventh slide, which is a photograph
         and has neither furniture nor copy to lay in. This used to move `shown`
         to it and then skip the paint — so `shown` stopped answering the
         question every other reader asks it, which is "which case study is on
         screen", and the nearest reader broke first: WK.state() ends on
         ITEMS[shown].glow and THREW for the whole second half of the release.

         Measured before the fix, across the band: relP 0.71 shown 5, relP 0.74
         TypeError. It is silent because sidepanel.js's readActive() calls
         WK.state() inside a rAF — so opening the panel anywhere past work threw
         once a frame and left no active row, no pill and no marker, with
         nothing in the console.

         The photograph is tracked in `onPine` instead. `shown` staying on the
         last item is also the right answer for the side panel: the reader has
         not left that case study, the section is transitioning out of it. */
      if (ITEMS[idx] && shown !== idx) {
        shown = idx;
        paintFurniture(ITEMS[idx]);
        layFlat(idx);
      }
      return;
    }

    setBase(idx);                       // the outgoing shot stays beneath
    rollPair(idx, nxt);                 // the strips carry the incoming one
    /* THE COPY IS NOT FOLDED INTO THE PHOTOGRAPH. linePair reads ITEMS[b] to
       build the outgoing and incoming line boxes, and the seventh slide has no
       entry there — it is a picture, not a case study. It also has nothing to
       fold TO: 990:4329 has the content leaving over this same stretch. */
    if (nxt !== PINE_I) linePair(idx, nxt);
    /* The scroller does NOT drift and the copy does, so the crossing test is
       done in one space: the line positions are recorded with the parallax
       added back (see measureLines) and the scroller's own y has it added here.
       Re-measuring every frame would be twenty rect reads a frame for the same
       answer. */
    paintLines(yLift + par);
    /* The picture opens exactly where the scroller is: the front is its own
       position through the screen's box, so the strips finish at the top edge
       on the frame it crosses it, and it carries on out of shot after. */
    paintWipe(Math.min(Math.max((SCR_BOT - yLift) / (SCR_BOT - SCR_TOP), 0), 1));

    /* Halfway through the picture is where the item "becomes" the next one for
       everything that is not text: the glow, the chips, the link. */
    var now = yLift < (SCR_BOT + SCR_TOP) / 2 ? nxt : idx;
    /* and the furniture stays on the last real item for the same reason */
    if (now !== shown && ITEMS[now]) { shown = now; paintFurniture(ITEMS[now]); }
  }

  /* ======================================================= THE CONSTRUCTION ==
     Generated, and generated from MEASURED geometry. The verticals are the
     column's own edges and its 235px end cells — 260, 495, 1425, 1660 — which
     is why the file's four lines land on the content's own cell boundaries. The
     horizontals are the content frame's real row boundaries, read off the DOM,
     so if the headline ever takes a third line the box grows and every line and
     every plus mark travels with it. That is the whole reason this is computed
     rather than transcribed.

     The two arcs are 6608px circles centred on the frame's centre line, stroked
     white at the file's own .2 — `Ellipse 28` and `Ellipse 29`. At that radius
     only a shallow sliver of each is ever in shot, which is what makes them
     read as the edge of something much larger passing through.

     THE HORIZONTALS ARE FULL BLEED. Figma draws them 2192 wide against a 1920
     frame — already running out of the artboard both sides — and the brief
     takes that to the viewport. Which is also why this SVG is authored in
     VIEWPORT pixels rather than in design space: a viewBox stretched to the
     window would drag the verticals off the column with it. */
  var consEl = document.getElementById('wkCons');
  var NS = 'http://www.w3.org/2000/svg';
  function mk(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  var strokes = [];
  var grad = null;          // the field's gradient — rebuilt with the construction

  function buildCons() {
    var vw = col.getBoundingClientRect().width || innerWidth;
    var half = vw / 2;
    consEl.setAttribute('viewBox', '0 0 ' + vw + ' ' + FH);
    consEl.setAttribute('width',  vw);
    consEl.setAttribute('height', FH);
    consEl.textContent = '';
    strokes = [];

    /* ---- the opacity field ------------------------------------------------
       SECTION 2'S, PORTED. This section used to carry its level on a flat
       `stroke-opacity` — .30 while drawing, .20 at rest — because it had no
       other use for the gradient machinery. It does now: the resting level
       drops to the same 7.5% section 2 rests at and the cursor carries the
       same boost to 36%, so the two constructions behave identically and the
       seam between them reads as one system rather than two.

       ONE geometry layer with its alpha painted by a radial gradient, not two
       stacked copies: the inner stop is the boost and the outer stop is the
       resting level, so both ends are exact with no compositing arithmetic.
       While the lines are still drawing both stops sit at .30 and the field is
       flat, which is the brightness the draw-on already had.

       This costs the section the file's own .20 at rest. That is the same
       departure section 2 makes from ITS file value and it is deliberate.

       The field goes on a WRAPPING GROUP, not on the strokes. The dashed ones
       already carry a per-element `mask` for their wipe (armCons builds
       `#wkm<i>`), and a second mask attribute would overwrite it; nested masks
       multiply, which is exactly the compositing wanted. */
    var fdefs = mk('defs', {});
    consEl.appendChild(fdefs);
    grad = mk('radialGradient', { id: 'wkConsSpot', gradientUnits: 'userSpaceOnUse',
                                  r: 300, cx: vw / 2, cy: FH / 2 });
    grad.appendChild(mk('stop', { offset: '0', 'class': 'wcons__stop wcons__stop--in' }));
    grad.appendChild(mk('stop', { offset: '1', 'class': 'wcons__stop wcons__stop--out' }));
    fdefs.appendChild(grad);
    /* generous of the box on every side: the horizontals bleed to -40 and
       vw+40 and the arcs run outside the frame at both ends */
    var fx = -80, fy = -80, fw = vw + 160, fh = FH + 160;
    var field = mk('mask', { id: 'wkConsField', maskUnits: 'userSpaceOnUse',
                             x: fx, y: fy, width: fw, height: fh,
                             style: 'mask-type:alpha' });
    field.appendChild(mk('rect', { x: fx, y: fy, width: fw, height: fh,
                                   fill: 'url(#wkConsSpot)' }));
    fdefs.appendChild(field);

    var geo = mk('g', { mask: 'url(#wkConsField)' });
    consEl.appendChild(geo);

    /* design x -> viewport x. Everything in this section is centred on the
       frame's centre line, so this is the whole of the mapping. */
    function X(dx) { return half + (dx - CX); }

    /* ---- the horizontals: the content frame's real row boundaries --------- */
    var base = col.getBoundingClientRect().top;
    var rows = [];
    var content = document.getElementById('wkContent');
    if (content) {
      var kids = content.children, i;
      for (i = 0; i < kids.length; i++) {
        var r = kids[i].getBoundingClientRect();
        rows.push({ y: Math.round(r.top - base) + 0.5, first: i === 0 });
        if (i === kids.length - 1) rows.push({ y: Math.round(r.bottom - base) + 0.5, last: true });
      }
    }
    /* The FIRST boundary is the glass box's own top edge and the file does not
       run it out of the artboard — it spans the column and stops. Every one
       below it is a Line 280/281, and those bleed. */
    var HY = [];
    rows.forEach(function (r, i) {
      HY.push({ y: r.y, bleed: i !== 0, dash: i >= 2 });
    });

    /* THE FOUR VERTICALS NO LONGER RUN THE SAME LENGTH. 876:15298 was updated:
       the two COLUMN EDGES start at the section's own top edge and run 1521
       down, and the two INNER ones — the 235px end cells' inside edges — start
       at the SECOND row boundary, y 773/774, and run down from there. They no
       longer reach up past the section at all.

       The 1px between 773 and 774 is the file's own, and it is one boundary;
       both are taken from the measured row so an extra line of copy moves them
       together with the horizontal they start on.

       This is also what makes the plus lattice come out right. Marking every
       crossing used to put four marks on the head box's own bottom edge where
       the file draws two — now the inner verticals do not exist at y 593 at
       all, so the rule produces the file's own placement without a special
       case. */
    var row2 = HY.length > 1 ? HY[1].y : 773.5;
    var VX = [
      { x: COL_X,                  y0: 0,    y1: 1521 },  // 260,  Line 284
      { x: COL_X + CELL,           y0: row2, y1: 1521 },  // 495,  Line 283
      { x: COL_X + COL_W - CELL,   y0: row2, y1: 1521 },  // 1425, Line 285
      { x: COL_X + COL_W,          y0: 0,    y1: 1521 }   // 1660, Line 286
    ];

    /* ---- arcs — Ellipse 29 above, Ellipse 28 below -----------------------
       DRAWN AS THE VISIBLE SPAN, not as whole circles. A 6608px circle is
       20758 units around and perhaps 2000 of them are ever in frame, so
       animating a whole one means the dash front spends 90% of its run
       somewhere off screen and the visible piece snaps in during a sliver of
       the timeline. Cut to the frame, the front sweeps across it the way
       section 2's spiral does.

       sweep-flag differs between them because one bulges down and the other up:
       the lower arc runs 7 -> 6 -> 5 o'clock, which is counter-clockwise on a
       y-down canvas, and the upper runs 11 -> 12 -> 1, which is clockwise. */
    [{ cy: -3096, r: 3304, down: true }, { cy: 3930, r: 3304, down: false }]
      .forEach(function (a) {
        var x0 = -40, x1 = vw + 40;
        function yAt(x) {
          var dx = x - half, k = a.r * a.r - dx * dx;
          if (k < 0) return a.cy;
          return a.down ? a.cy + Math.sqrt(k) : a.cy - Math.sqrt(k);
        }
        var d = 'M' + x0 + ' ' + yAt(x0).toFixed(2) +
                'A' + a.r + ' ' + a.r + ' 0 0 ' + (a.down ? 0 : 1) +
                ' ' + x1 + ' ' + yAt(x1).toFixed(2);
        var c = mk('path', { d: d, 'class': 'wcons__line' });
        geo.appendChild(c); strokes.push(c);
      });

    /* ---- verticals, each over its own range ------------------------------ */
    VX.forEach(function (v) {
      var p = mk('path', { d: 'M' + (X(v.x) + 0.5) + ' ' + v.y0 + 'V' + v.y1,
                           'class': 'wcons__line wcons__line--dash' });
      geo.appendChild(p); strokes.push(p);
    });

    /* ---- horizontals ----------------------------------------------------- */
    HY.forEach(function (h) {
      var x0 = h.bleed ? -40 : X(COL_X), x1 = h.bleed ? vw + 40 : X(COL_X + COL_W);
      var p = mk('path', { d: 'M' + x0 + ' ' + h.y + 'H' + x1,
                           'class': 'wcons__line' + (h.dash ? ' wcons__line--dash' : '') });
      geo.appendChild(p); strokes.push(p);
    });

    /* ---- the plus lattice ------------------------------------------------
       Computed, not transcribed: every horizontal against every vertical whose
       x it covers. The file's own twelve fall out of it — which is the check
       that the rule is the right one — and the crossings it leaves unmarked get
       marked too, because the brief asks for the intersections and not for the
       twelve. Everything is axis-aligned, so a crossing is just a range test. */
    var g = mk('g', {});
    consEl.appendChild(g);
    var marks = [];
    HY.forEach(function (h) {
      VX.forEach(function (v) {
        /* the vertical has to actually exist at this height */
        if (h.y < v.y0 - 1.5 || h.y > v.y1 + 1.5) return;
        if (!h.bleed && (v.x < COL_X - 0.5 || v.x > COL_X + COL_W + 0.5)) return;
        marks.push([X(v.x), h.y]);
      });
    });
    marks.forEach(function (m) {
      var wrap = mk('g', { transform: 'translate(' + (m[0] - 3) + ' ' + (m[1] - 3) + ')' });
      /* the wrapper carries the translate and the path carries the CSS
         transform: a CSS transform OVERRIDES the SVG attribute outright rather
         than composing with it, which collapsed all of section 2's marks onto
         the origin the first time. Two elements, one transform each. */
      wrap.appendChild(mk('path', { d: CROSS_D, 'class': 'wcons__cross' }));
      g.appendChild(wrap);
    });
    consEl.appendChild(g);
    armCons();
    return strokes;
  }

  /* ---- the cursor spotlight ------------------------------------------------
     Section 2's, with one difference forced by the geometry: its `.cons` is a
     1400-unit viewBox in a 1400px box, so one scale factor did both axes. This
     SVG is authored in VIEWPORT pixels and stretched by CSS to the column, so
     x and y are measured separately or the spot goes oval on any window that
     is not exactly `vw x FH`.

     The box is re-read on resize and on scroll rather than per move: `.wcons`
     carries the parallax translate, so its top moves while the section is
     pinned even though nothing is being pointed at. */
  /* LAZY, the shape faq.js and studio.js already use: scroll and resize only
     INVALIDATE, and the rect is read inside pointermove. Re-measuring eagerly
     on every scroll event is a forced layout per event — at trackpad rates,
     several a frame — to keep a number warm for a pointer that is usually not
     moving at all. */
  var consBox = null;
  function remeasureCons() { consBox = consEl.getBoundingClientRect(); }
  function invalidateCons() { consBox = null; }
  addEventListener('resize', invalidateCons, { passive: true });
  addEventListener('scroll', invalidateCons, { passive: true });

  col.addEventListener('pointermove', function (e) {
    if (!grad) return;
    if (!consBox || !consBox.width) remeasureCons();
    if (!consBox.width || !consBox.height) return;
    var vb = (consEl.getAttribute('viewBox') || '').split(/[ ,]+/);
    var uw = +vb[2] || consBox.width, uh = +vb[3] || consBox.height;
    grad.setAttribute('cx', ((e.clientX - consBox.left) * (uw / consBox.width)).toFixed(1));
    grad.setAttribute('cy', ((e.clientY - consBox.top) * (uh / consBox.height)).toFixed(1));
  }, { passive: true });

  /* THE CONSTRUCTION IS BUILT HIDDEN. This used to live inside drawCons(), and
     that is exactly why the lines sat there fully drawn from the moment the
     section appeared and only "animated" later: there was nothing to animate
     FROM, because the from-state was not written until the draw fired.

     Armed at BUILD time instead — every stroke's dash offset set to its own
     full length and every mark scaled to zero, with `transition:none` so
     nothing moves on the way in. The construction is then simply invisible
     until drawCons() releases it. */
  var pending = [];
  /* [element, its <mask> node] for every dashed stroke, so the wipes can be
     SHED once they have finished wiping. See shedWipes(). */
  var wipes = [];
  function armCons() {
    pending = [];
    wipes = [];
    if (reduced) return;
    var defs = mk('defs', {});
    consEl.insertBefore(defs, consEl.firstChild);
    strokes.forEach(function (el, i) {
      var dashed = el.getAttribute('class').indexOf('--dash') >= 0;
      var len;
      try { len = el.getTotalLength(); } catch (e) { len = 4000; }
      if (!len || !isFinite(len)) len = 4000;
      /* THE ORDER IS THE POINT, and it is authored rather than fallen into.

         `strokes` is built arcs (0-1), verticals (2-5), horizontals (6-9), and
         reading a delay straight off `i` gave that order by accident — with the
         two arcs on an identical 620 so they fired as one, and the verticals
         starting at 140, i.e. BEFORE the arcs they are supposed to be drawn
         inside. It assembled in no particular order.

         Staged deliberately instead, outward-in and structure-before-detail,
         which is the same principle offerings.js states for section 2:

           the two arcs        the widest things here, and the ambient
                               ones — they open the whole frame
           the four verticals  OUTWARD-IN: 260, 1660, then 495, 1425, so the
                               column is established from its edges inward
           the horizontals     top to bottom, so the content assembles downward
           the plus marks      last, pinning the crossings the lines just made

         Delays overlap heavily on purpose — each starts well before the one
         before it lands, so the whole thing is one motion and not a queue.
         Every stroke also gets its own duration: the verticals are the longest
         paths in the section (1521 and 748 units) and a 1100 that suits a
         horizontal makes them look hurried. */
      var STAGE = [
        /* 0  arc, upper   */ { d:    0, t: 2200 },
        /* 1  arc, lower   */ { d:  200, t: 2200 },
        /* 2  vertical 260 */ { d:  520, t: 1500 },
        /* 3  vertical 495 */ { d:  800, t: 1500 },
        /* 4  vertical 1425*/ { d:  940, t: 1500 },
        /* 5  vertical 1660*/ { d:  660, t: 1500 },
        /* 6  horizontal 1 */ { d: 1060, t: 1200 },
        /* 7  horizontal 2 */ { d: 1190, t: 1200 },
        /* 8  horizontal 3 */ { d: 1320, t: 1200 },
        /* 9  horizontal 4 */ { d: 1450, t: 1200 }
      ];
      var st = STAGE[i] || { d: 140 + i * 115, t: 1100 };
      var delay = st.d, dur = st.t, target = el;

      if (dashed) {
        /* `stroke-dashoffset` already carries the dash pattern on these, so the
           wipe cannot use that channel - each gets a reveal MASK instead: a fat
           stroked copy of the same path, dash-animated to wipe it in. The same
           arrangement `Line 278` needs in section 2. */
        var id = 'wkm' + i;
        var m = mk('mask', { id: id, maskUnits: 'userSpaceOnUse' });
        var cp = el.cloneNode(false);
        cp.removeAttribute('class');
        cp.setAttribute('stroke', '#fff');
        cp.setAttribute('stroke-width', '6');
        cp.setAttribute('stroke-opacity', '1');
        cp.setAttribute('fill', 'none');
        m.appendChild(cp);
        defs.appendChild(m);
        el.setAttribute('mask', 'url(#' + id + ')');
        wipes.push([el, m]);
        target = cp;
      }
      target.style.transition = 'none';
      target.style.strokeDasharray = len + ' ' + len;
      target.style.strokeDashoffset = len + 'px';
      pending.push([target, 'strokeDashoffset', '0px',
                    'stroke-dashoffset ' + dur + 'ms cubic-bezier(.22,.61,.36,1) ' + delay + 'ms',
                    delay + dur]);
    });
    Array.prototype.forEach.call(consEl.querySelectorAll('.wcons__cross'), function (c, i) {
      c.style.transition = 'none';
      c.style.transform = 'scale(0)';
      /* offerings.js: 420ms on cubic-bezier(.34,1.56,.64,1), well behind the
         front that draws them rather than with it. Held to 1780 here because
         the horizontals they sit on do not finish until 2650, and a mark that
         lands before its own line has arrived reads as a dot with nothing
         under it. 55ms apart rather than 70 so fourteen of them still finish
         inside the run. */
      pending.push([c, 'transform', 'scale(1)',
                    'transform 460ms cubic-bezier(.34,1.56,.64,1) ' + (1780 + i * 55) + 'ms',
                    1780 + i * 55 + 460]);
    });
  }

  /* ---- the draw-on ---------------------------------------------------------
     stroke-dashoffset per stroke, staggered so each starts well before the one
     before it lands. The dashed strokes cannot use that channel — it already
     carries the dash pattern — so they get a reveal MASK instead: a fat stroked
     copy of the same path, dash-animated to wipe it in. Same two-masks-on-one-
     element arrangement section 2 needs for `Line 278`. */
  /* ---- SHEDDING THE WIPES --------------------------------------------------
     A wipe mask is a fat stroked copy of its own path, dash-animated to reveal
     the line under it. It has a job for exactly as long as the draw runs. When
     the dash offset reaches 0 the mask is a solid 6px stroke over a 1px one —
     it covers everything it could ever cover, and removing it changes nothing
     that can be seen. What it does not stop doing is costing a mask compositing
     pass, per stroke, on every frame for the rest of the document.

     Ablated with tools/ablate-gpu.mjs across the work pin, canary steady at
     21-33ms: killing every per-stroke wipe mask on the page is -48.6 ms of
     frame and -52.6 ms of GPU per tick. The four FIELD masks on the wrapping
     groups, measured separately in the same run, are -1.4 — noise. It is
     these, and only these.

     SAFE AGAINST EVERY REBUILD, because buildCons() constructs the masks from
     nothing: resize, the fonts landing and WK.redraw() all go back through it
     and get a fresh set. Nothing here has to put them back. */
  function shedWipes() {
    for (var i = 0; i < wipes.length; i++) {
      var el = wipes[i][0], m = wipes[i][1];
      if (el) el.removeAttribute('mask');
      if (m && m.parentNode) m.parentNode.removeChild(m);
    }
    wipes = [];
  }

  var drawn = false;
  function drawCons() {
    if (drawn || reduced) return;
    drawn = true;
    /* clear the settled marker first, exactly as offerings.js's play() does —
       otherwise a replay starts already flagged as finished */
    col.classList.remove('is-settled');
    sec.classList.remove('is-settled');
    col.classList.add('is-drawing');
    sec.classList.add('is-drawing');

    /* THE RELEASE, and the forced read is the load-bearing line.

       Writing a from-state and then a to-state in one task does NOT start a
       transition: the browser coalesces both into a single style recalculation,
       sees only the final value and jumps to it. Measured before this was
       fixed - the four dashed verticals animated (their strokes are freshly
       cloned, so their first render IS the from-state) and both arcs, both
       solid horizontals and all fourteen marks were at their finished value on
       the first frame. There was an animation and most of it was invisible.

       The from-states are written in armCons() at build time now, so one read
       here forces the recalculation for the whole construction at once - one
       reflow rather than one per stroke - and then the to-states go on. */
    void consEl.getBoundingClientRect().height;
    pending.forEach(function (q) {
      q[0].style.transition = q[3];
      q[0].style[q[1]] = q[2];
    });

    /* section 2 holds `is-drawing` until LAST + 60, where LAST is the latest
       finish of anything — here the marks at 1500 + 70*13 + 420 = 2830. Ending
       it early is what makes a draw-on look like it stopped rather than
       settled. */
    /* CARRIED, not re-parsed. This read `delay + dur` back out of the
       transition string, and `cubic-bezier(.22,.61,.36,1)` has commas in it —
       the pattern never matched, LAST stayed 0, and `is-drawing` came off after
       60ms. The glow never appeared and the .30 settled to .20 before anything
       had finished drawing. Each entry carries its own end time now. */
    var LAST = 0;
    pending.forEach(function (q) { if (q[4] > LAST) LAST = q[4]; });
    setTimeout(function () {
      col.classList.remove('is-drawing');
      sec.classList.remove('is-drawing');
      col.classList.add('is-settled');
      sec.classList.add('is-settled');
      shedWipes();
    }, LAST + 60);
  }

  /* ============================================================== wiring =====
     One subscription. `place` runs off SY through offerings.js's own driver
     order: WORK_PIN has already been applied for this frame by the time SY's
     next subscriber runs, so pinT is current. */
  function measure() { place(SY.y); }

  buildCons();
  paintFurniture(ITEMS[0]);
  layFlat(0);
  setBase(0);
  SY.sub(measure);

  /* ------------------------------------------------- SECTION 2'S MARK, TAKEN --
     Registered AFTER the first buildCons(), which is what makes it safe rather
     than merely lucky: armCons() has run, so every stroke is already sitting at
     its own full dash offset and there is something to animate FROM.

     It cannot be missed either. offerings.js loads first but publishes the mark
     from an IntersectionObserver callback, which is asynchronous by definition,
     and this whole module is one synchronous IIFE — the listener is on the
     document before the observer's first callback can possibly run, including
     on a reload that lands the page already scrolled past section 2.

     A LATCH, NOT A HANDLER. `consGo` outlives the event because a rebuild
     throws the draw away: buildCons() replaces every stroke and armCons()
     re-arms the new ones hidden, so a construction that has already been
     released goes invisible again the moment the faces land or the window is
     resized. The arrival used to re-trigger it on the next scroll frame; under
     FIN the release is a moment that has already passed, so it has to be
     re-applied by hand at each of the three rebuild sites. */
  var consGo = false;
  if (FIN) document.addEventListener('cnvrt:cons', function () {
    consGo = true;
    drawCons();
  });

  /* THE FIRST RELEASE ANIMATES. A REBUILD AFTER IT MUST NOT, and this is the
     difference between re-applying the draw and REPLAYING it.

     drawCons() is a 2.65-second staggered transition on 24 elements. The resize
     handler is not debounced — buildCons() runs per resize EVENT — so calling
     drawCons() from there would tear down and re-create all 24 transitions on
     every frame of a window drag, and the construction would visibly restart
     from nothing each time. The faces landing does the same thing once, at a
     moment the lines may well be on screen.

     So the rebuild writes the END STATE directly, with `transition:none`, and
     re-flags the section settled. Same values drawCons() would have arrived at,
     no animation, no transition objects created. The draw itself still happens
     exactly once, on section 2's mark. */
  function snapCons() {
    if (!FIN || !consGo || reduced) return;
    drawn = true;
    pending.forEach(function (q) { q[0].style.transition = 'none'; q[0].style[q[1]] = q[2]; });
    col.classList.remove('is-drawing'); sec.classList.remove('is-drawing');
    col.classList.add('is-settled');    sec.classList.add('is-settled');
    /* AFTER the loop, never before: it writes the end state THROUGH the mask
       clones, and shedding first would leave it writing to detached nodes. This
       path lands on the settled state without a clock, so the wipes are as
       spent here as they are at the end of the draw. */
    shedWipes();
  }

  addEventListener('resize', function () {
    budget();
    buildCons();
    drawn = false;               // rebuilt strokes have no dash state
    snapCons();                  // ...and under FIN nothing else will re-draw them
    pairKeyCopy = ''; pairKeyWipe = '';
    measure();
    requestAnimationFrame(measure);
  }, { passive: true });

  addEventListener('load', function () { budget(); buildCons(); snapCons(); measure(); }, { passive: true });
  /* THE FACES LAND AFTER FIRST LAYOUT and they move the rows, so the
     construction has to be rebuilt against the settled boxes. Rebuilding
     REPLACES every stroke, which throws away whatever dash state the draw-on
     had written — so `drawn` is cleared with it and the draw re-arms. Without
     that pairing the construction simply appears, fully drawn, with no
     animation at all: the draw ran on elements that no longer exist. */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      buildCons(); drawn = false; snapCons(); measureLines(); measure();
    });
  }

  /* Debug hook, the same shape section 2's TR has. WK.item(n) jumps the page to
     an item; WK.pose(s,r) parks the entrance; WK.state() reports. */
  window.WK = {
    K: K, ITEMS: ITEMS,
    state: function () {
          return { pinT: Math.round(pinT), pinLen: Math.round(pinLen), shown: shown,
               relLen: Math.round(relLen), relP: +relP().toFixed(4), par: +parAt().toFixed(1),
               exitLen: Math.round(exitLen), exitP: +exitP().toFixed(4),
               a: +EXIT_E(exitP()).toFixed(4),
               rot: +(180 * EXIT_E(exitP())).toFixed(2),
               devP: +devP.toFixed(4), devStart: Math.round(DEV_START),
               landed: landed, drawn: drawn, revealed: revealed,
               /* `pine` is the seventh slide, which is NOT an item — `shown`
                  stays on the last real one while it is up. See release(). */
               landLog: LANDLOG, pine: onPine, glow: ITEMS[shown].glow };
    },
    /* WARM. Everything here is work Chrome would otherwise do the first time
       the user reaches it, mid-scroll, as a stall:

         - the lens filter's two 256x256 maps are generated on a canvas and
           parsed as data URLs
         - the filter itself is compiled and its subtree promoted, which is the
           expensive half of attaching it
         - the three glow plates carry 21px, 271px and 34px blurs over an area
           2.85x the device, and none of them has ever been rasterised at the
           point the settle first shows them
         - the device's own posed transform is exercised at both ends of its
           range so the composited layer exists before the entrance runs

       Called by the loader while the loader is still up, so all of it lands in
       a window where nothing is moving and no one is looking. */
    warm: function () {
      bakeLens();
      var hadFilter = lensEl.style.filter;
      lensEl.style.filter = 'url(#wkLensFx)';
      setLens(0.5);
      var wasVis = glowEl ? glowEl.style.visibility : '';
      if (glowEl) { glowEl.style.visibility = 'visible'; glowEl.style.opacity = '1'; }
      /* read back, which is what forces the raster rather than queueing it */
      void col.getBoundingClientRect().height;
      if (glowEl) void glowEl.getBoundingClientRect().height;
      pose(2.4); void col.getBoundingClientRect().height;
      pose(1);   void col.getBoundingClientRect().height;
      /* and hand every one of them back exactly as it was */
      if (glowEl) { glowEl.style.visibility = wasVis; glowEl.style.opacity = ''; }
      lastAmt = -1;
      lensEl.style.filter = hadFilter || '';
      lensOn = !!hadFilter;
      lastExit = -1;
      return true;
    },
    pose: pose,
    bloom: bloom,
    /* Replay the construction's draw-on from wherever the page is standing.
       The draw fires at first contact and runs 2.1s, so watching it with the
       section high in the frame otherwise means scrolling fast enough to be
       unable to look at it. Rebuild, re-arm, draw. */
    redraw: function () { buildCons(); drawn = false; drawCons(); },
    item: function (n) {
      var start = sec.getBoundingClientRect().top + scrollY - vh - K.runway;
      scrollTo(0, start + K.hold0 * vh + Math.max(0, n - 1) * K.seg * vh + (n ? 0.5 : 0) * K.seg * vh);
    }
  };
})();
