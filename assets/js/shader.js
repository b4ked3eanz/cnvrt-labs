/* ============================================================================
   HERO SHIMMER / DEVOUR — ported from run 3 per demon.md §1.

   A single bright, uneven, warm-white line rises up the viewport and eats the
   hero from the bottom. Below the line is flat black (floored at #141414);
   above it is the untouched hero. The only thing that blends the two is a band
   of beige torn-paper crumbs sitting on the boundary — no haze layer, no
   dissolve gradient, no motes.

   The shader never samples the hero: #env is a transparent WebGL canvas
   composited OVER the DOM, so "hero showing through" is only ever a hole where
   the shader's alpha is low.

   THREE THINGS ARE DIFFERENT FROM RUN 3. Everything else — every uniform, the
   whole of the GLSL, the driver's structure — is the shipped run-3 build.

     1. THE FRONT STARTS AT THE HERO'S BOTTOM EDGE, NOT THE 100vh LINE.
        Run 3 normalised raw against the fold: raw = 1 - frontY/vh, so p=0 sat
        exactly on the 100vh line. Run 4's bg covers design y 0..1200 against a
        fold at y=1080, and the brief is for the front to begin at the bottom of
        the hero SECTION. So raw is normalised against START = vh * 1200/1080
        instead. At p=0 the front is 120 design px BELOW the fold — off-screen,
        drawing nothing — and the first thing you see is it entering from below
        rather than materialising on the fold line.

        base is untouched: it is the front's real canvas row and stays welded to
        section 2's top edge. raw and base both derive from frontY, so the creep
        taper, the jump sawtooth and the lead/lag stay in step with the visible
        boundary exactly as they did in run 3.

     2. --hero-zoom. The contents of the Figma bg frame recede as the black
        climbs. Run 3 had a static mediaZoom; this is scroll-driven, off the
        same raw the veil rides, so the shrink, the darkening and the devouring
        are one motion. It is scoped to what is INSIDE the bg frame — the photo
        and the two TV-screen marks — not to the frame, the grid, the plus field
        or the content box, all of which hold their size.

     3. THE HERO IS NOT PINNED. Run 3 held the panel still through a 159vh
        phase-1 settle and a 45vh dwell before releasing it into the creep. Here
        it travels from the first pixel at heroPar 0.20, so there is no dwell
        and no hand-off point — HERO_T() is gone with it. The hero's height is
        derived in the CSS to keep the front from ever sitting below the panel's
        rising bottom edge; see the note on .hero in hero.css.

     4. The section-2 lookup is .sec2, which is on .shaderspace.
   ==========================================================================*/
(function(){
var cvEl = document.getElementById('env');
if (!cvEl || !cvEl.getContext) return;
var cv = cvEl;

var DEFAULTS = {
  /* ---- scroll & motion ------------------------------------------------- */
  env:         0.88,   //     vh of scroll the whole envelope takes
  smoothScroll:0.24,   //     how fast the envelope chases the scrollbar.
                       //     1 = instant, no smoothing. Frame-rate independent
  ease:        1.01,   //     travel curve; >1 starts slow
  heroPar:     0.3,    //     hero drift, as a multiple of scroll
  slackBot:    206,    // px  how far below the fold the line starts
  slackTop:    62,     // px  how far past the top it overshoots at p=1
  fadeLen:     34,     // vh  scroll for the shader to fade out after p=1

  /* ---- hero & vignette ------------------------------------------------- */
  compH:       111.54, // vh  composition height
  mediaZoom:   0.9754, //     zoom inside the composition
  vigTop:      105.5,  // vh  where the fade starts. 100 = exactly the fold
  vigDepth:    1,      //     0 removes the vignette completely

  /* ---- the silhouette -------------------------------------------------- */
  ridgeAmp:    54,     // px  half-amplitude of the big shape (ref ptp ~157)
  ridgeLobes:  1.1,    //     big lobes across the width
  ridgeFine:   0.44,   //     weight of the second, finer octave
  ridgeDrift:  0,      //     how fast the big shape morphs. Very slow.

  /* ---- the sway — the idle animation ----------------------------------- */
  swayAmp:     77,     // px  amplitude of the breathing
  swayLobes:   1.8,    //     lobes across the width
  swaySpeed:   0.054,  //     ~1/period. 0.08 = the reference's 12.7s cycle

  /* ---- develop: lead / lag / jump -------------------------------------- */
  creepTaper:  0.05,   //     power on the taper. Low = creep stays alive across
                       //     the whole scroll instead of only near p=0.5
  leadAmp:     65,     // px  how far a stretch runs ahead of or behind
  leadLobes:   3.25,   //     width of a leading/lagging stretch
  leadEvolve:  1.3,    //     how much the lead pattern changes across p
  lagMax:      68,     // px  how far a cell falls behind before it leaps
  jumpRate:    5.9,    //     leaps per cell over the whole scroll
  jumpCells:   7,      //     cells across the width
  jumpSnap:    0.215,  //     share of the cycle the leap takes. Small = sharp
  jumpClump:   0.6,    //     how much neighbours leap together, as a patch
  cellJitter:  0.08,   //     irregularity of the cell boundaries
  cellBlend:   0.325,  //     softness between cells. 0 = vertical cliffs

  /* ---- the white line -------------------------------------------------- */
  lineW:       4.6,    // px  core half-width
  lineBright:  0.96,   //     core brightness (additive)
  lineOff:     3,      // px  offset to the light side. Reference: 3px
  glowW:       12,     // px  glow half-width
  glowBright:  0.16,   //     glow brightness (additive)
  thickVar:    1.36,   //     how uneven the thickness is
  thickLobes:  20,     //     how often the thickness changes along the line
  thickSpeed:  0.815,  //     how fast the thickness shimmers
  warm:        0.51,   //     0 = pure white, 1 = the tint below

  /* ---- the torn edge --------------------------------------------------- */
  edgeAA:      8,      // px  width of the black's anti-aliased edge. Not a ramp
  tearAmp:     5,      // px  fine raggedness on the silhouette itself
  tearScale:   107,    // px  wavelength of that raggedness

  /* ---- the paper particles — THE ONLY BLEND ---------------------------- */
  partSize2:   9,      // px  SECOND crumb layer, its own seed grid
  partAmount2: 0,      //     its amount. 0 switches the layer off
  partSize:    1.75,   // px  seed spacing. Crumbs come out roughly half this
  partRad:     0.7,    //     kernel radius in cells. >0.5 lets neighbours merge
  partThr:     1.47,   //     field threshold, against a mean of ~0.3*pi*rad^2
  partAA:      4,      // px  edge softness, in real pixels. THE anti-pixel lever
  partWarp:    1.6,    //     domain warp. 0 = round blobs, high = torn fibres
  partWarpSc:  2.56,   //     warp frequency, in cells. High = finer raggedness
  partDrift:   1.2,    //     how fast each seed wanders
  partWander:  0.85,   //     how far it wanders, in cells
  partUp:      100,    // px  how far the crumbs reach up into the hero
  partDown:    116,    // px  how far they reach down into the black
  partDensUp:  1,      //     crumb density above the line
  partDensDn:  1,      //     crumb density below the line
  partClump:   0.95,   //     how strongly crumbs gather into drifts
  partClumpSc: 0.014,  //     per px. 0.012 -> ~80px drifts
  partAnchor:  0.56,   //     0 = field stays put, 1 = rides the edge
  paperR:      0.6,    //     the paper. Reference #DAD9CF = 218,217,207
  paperG:      0.59,   //
  paperB:      0.49,   //
  partBright:  0.98,   //     overall crumb brightness
  partSizeVar: 1,      //     per-crumb size spread. 0 = every crumb identical
  partReachVar:1,      //     how uneven the band depth is across the width
  partReachSc: 655,    // px  wavelength of that unevenness
  abAmt:       6,      // px  chromatic aberration on the line at its thickest
  abBoost:     15,     //     extra glow there, on the same exponential curve
  abPow:       2.8,    //     how sharply both concentrate on the thick parts
  persLean:    35,     // px  how far crumbs lean TOWARD the shimmer line
  persLeanD:   90,     // px  distance over which that lean reaches full
  persTrail:   0.55,   //     extra vertical stretch BEHIND the front only
  persAnticip: 0.22,   //     a gathering just ahead of the front
  partStretch: 0.25,   //     vertical elongation. Crumbs streak along the
                       //     direction the line travels
  devAmp:      345,    // px  how hard the resistance field warps the front.
                       //     0 = the old sweeping line exactly
  devScale:    210,    // px  horizontal wavelength of that field
  devAspect:   0.75,   //     vertical stretch. >1 makes tall fingers
  devDrift:    0.025,  //     slow evolution. 0 = dead static
  partCore:    200,    // px  how far the paper stays SOLID either side of the
                       //     tear before it granulates into crumbs
  partCoreAmt: 1,      //     how solid that core is. 0 removes it entirely
  partFloor:   0.1,    //     proximity below which crumbs vanish outright
  lineDissolve:1,      //     the shimmer is made OF the crumbs, not laid over
                       //     them. 0 = the old separate continuous stroke
  curveX1:     0,                     //     the falloff curve. Handles of a
  curveY1:     0.22127403846153845,   //     cubic bezier from (0,1) at the line
  curveX2:     0.8450704225352113,    //     to (1,0) at the reach
  curveY2:     0,                     //
  partAmount:  4,      //     THE amount lever. Divides the threshold
  partScatter: 1,      //     random per-seed weight. Opens voids and clusters
  partOverLine:1,      //     how much a crumb occludes the shimmer line
  partOpacProx:1,      //     how much crumb OPACITY follows proximity
  tintR:       1,      //     the shimmer's colour. #B6A68D normalised
  tintG:       0.912,  //
  tintB:       0.772,  //
  partOpac:    1,      //     the crumbs' OWN opacity, independent of the line
  partOpacVar: 1,      //     per-crumb variation of it, so they are not a sheet
  partGlow:    0.23,   //     soft halo per crumb, following its own opacity
  partGlowW:   0.72,   //     how far that halo reaches past the crumb edge
  partLit:     2,      //     extra brightness where the line lights them
  partLitW:    4.7,    //     reach of that lighting, as a multiple of glowW

  /* ---- render ---------------------------------------------------------- */
  filmGrain:   0,      //     film grain over the black
  grainRate:   18,     // hz  grain refresh; 0 = static
  dither:      0.01,   //     alpha dither — kills banding
  pxBudget:    6,      // Mpx rendered before upscaling. High = smooth
  /* THE ENVELOPE'S OWN BUDGET, and it exists because pxenv.js shares THIS
     table — `var P = KIT.P` — so until now one number sized both passes.

     They are not the same job. The hero is the first thing anybody sees and it
     holds still while you read it. The envelope is a 1410px beat of mostly
     black with a particulate front on it, moving the whole time, and it is the
     worst band on the page: measured across 13547..14957 the median frame runs
     69.4ms at 1.51 Mpx, 41.8 at 0.75 and 27.8 at 0.50. Fill rate is the whole
     of it — the fragment shader is enormous and it covers the viewport every
     frame of the beat.

     null = fall back to pxBudget, which is what reference.html does. */
  pxBudgetEnv: null
};

var P = {};
for (var k in DEFAULTS) P[k] = DEFAULTS[k];

/* The two shipped overrides, applied AFTER DEFAULTS.

   heroPar 0.30 -> 0.20   the hero is NOT pinned; it travels up at 20% of the
                          page while section 2 below rises at 100% and closes
                          on it.
   smoothScroll -> 1      no damping here. SY has already eased, and two
                          smoothers in series compound. 1 is the driver's own
                          escape hatch: the loop reads >= 1 as "take SY.y
                          straight", so this disables it without touching draw. */
P.heroPar      = 0.20;
/* The devour field is baked to a texture now, so it cannot drift. demon.md
   argues it should not have been drifting anyway: "0 is dead static and is the
   default on purpose - the front moves, the field must not". The shipped 0.025
   stays recorded in DEFAULTS above. */
P.devDrift     = 0;
P.smoothScroll = 1;

/* ------------------------------------------------------- THE PIXEL BUDGET ---
   `pxBudget` is Mpx rendered before upscaling, and at 6 it never binds on the
   display anyone actually reads this on. resize() computes

       k = min(1, sqrt(pxBudget*1e6 / (cssW*dpr * cssH*dpr)))

   and dpr is `min(devicePixelRatio, 2)`, so a 1440x900 window on a 2x screen
   asks for 5.18 Mpx, k clamps to 1, and the whole composite runs at native
   retina resolution. 1920x1080 at 2x asks for 8.29 and only then does 6 start
   to cut.

   MEASURED, hero band, this box (Intel UHD / D3D11), shader priced by making
   every WebGL draw a no-op:

       1.30 Mpx    3.8 ms/frame
       3.69 Mpx   25.1 ms/frame

   2.84x the pixels for 6.6x the cost — SUPERLINEAR, so this is not simply more
   fragments. The composite runs a 5-octave fbm and a 3x3 cellular lattice with
   three hashes and two trig calls per cell, and past a certain working set the
   part cost stops being ALU and starts being bandwidth.

   Which is the whole argument for the budget being low rather than high: this
   effect is a soft particle shimmer with no hard edge anywhere in it, so a
   bilinear upscale from 2 Mpx is not visible, while the frames it buys are.

   `?px=<n>` overrides it for a sweep; reference.html keeps the shipped 6. */
var _px = /[?&]px=([\d.]+)/.exec(location.search);
if (_px) P.pxBudget = +_px[1];
else if (document.documentElement.hasAttribute('data-fin')) P.pxBudget = 2.0;

/* `?pxenv=<n>` sweeps the ENVELOPE alone, the same way `?px=` sweeps the hero.
   0.75 against the hero's 2.0: see the note beside pxBudgetEnv. Left null on
   reference.html, where it falls through to pxBudget and nothing changes. */
var _pxe = /[?&]pxenv=([\d.]+)/.exec(location.search);
if (_pxe) P.pxBudgetEnv = +_pxe[1];
/* LEFT AT null DELIBERATELY. 0.75 was set here off a frame-time sweep of the
   envelope band that turned out to be scatter — 0.4 Mpx measured SLOWER than
   1.5, which cannot be real — and the paired GPU-process run then put the
   envelope canvas at +0.3 ms, i.e. nothing. There is no evidence resolution is
   the lever in that band, so shipping half-resolution would be a visual cost
   bought with nothing. The knob stays for sweeping; the default does not
   change behaviour. The band's real cost is `.wkx__join`'s 134px blur. */
else if (false) P.pxBudgetEnv = 0.75;

/* How dark the un-devoured hero gets by the end of the envelope. */
var HERO_DARK = 0.62;

/* RUN 4 ADDITION. How far the contents of the Figma bg frame shrink by the end
   of the envelope, as a fraction. Driven off raw, the same value the veil rides,
   so the recede, the darkening and the devouring are one motion rather than
   three that happen to overlap.

   0.06 is not a taste value, it is the geometry. The bg frame (784:13579) spans
   design x -302..1989 against a frame that clips at 0..1920, so the tightest
   overhang is the RIGHT edge with only 69 design px to give. Scaling about the
   visible frame centre (960,540), that edge reaches the frame at

       s = (1920 - 960) / (1989 - 960) = 0.9329

   which is where this used to stop: 0.06 landed on 0.940, just inside it.

   Asked for 17% more shrink, 0.0702 lands on 0.9298 — 3.2 design px PAST that
   floor, which would have pulled a bare sliver of frame into shot at the right
   edge. Rather than cap it, the transform-origin moved. The overhang is wildly
   asymmetric — 302px on the left against 69 on the right — so shifting the
   origin from design x 960 to 1010 spends the left's spare room to buy the
   right's, and 0.9298 then puts the right edge on 1920.3, a hair inside. The
   whole cost is that the frame centre pans 3.5px across the entire scroll,
   which is nothing. See the transform-origin in .hero__bg img; the two numbers
   are one calculation and have to move together.

   Going further than this DOES need a wider source, not a bigger number here. */
var HERO_ZOOM = 0.0702;

/* RUN 4 ADDITION. The hero bg covers design y 0..1200 against a fold at 1080,
   and the brief puts the front's p=0 line on the bottom of the hero SECTION
   rather than on the fold. This is that ratio — the same 1200/1080 the CSS
   carries as --bg-overscan. */
var BG_OVERSCAN = 1200 / 1080;

/* Section 2 rises at its own natural speed while the envelope runs — no
   parallax at all. The hero's height was already derived so the section's top
   sits exactly HERO_GAP below the front at scroll 0, so leaving it alone IS the
   weld: it climbs in lockstep with the boundary eating the hero, one scroll, no
   second timeline. Its post-landing speed lives in offerings.js, next to the
   code that writes it. */

var VERT =
  'attribute vec2 a_position;' +
  'void main(){ gl_Position = vec4(a_position, 0.0, 1.0); }';

/* The bake pass. Three screen-space fields the main shader used to evaluate per
   pixel, rendered once into one RGB texture whenever the canvas resizes:

     r  devField(dq)      the resistance field the front is thresholded against
     g  devField(rq+31.7) how far the crumbs reach AHEAD of the line
     b  devField(rq+77.3) how far they reach behind it, in the wake

   Together they were 48 of roughly 70 noise evaluations per pixel per frame.
   Baked, they are one texture fetch. Nothing about them ever depended on scroll
   or on the front - only on where the pixel is - so the only thing given up is
   devDrift, which demon.md says should be 0 anyway. */


/* The bias pass. Everything that warps the front is a function of the COLUMN,
   so it is rendered once per frame into a texture one texel wide per column
   rather than re-derived on every pixel of that column.

   This is the run-3 silhouette code verbatim - the same fbm, the same taper,
   the same blended leaping cells, the same tear - lifted out of the fragment
   shader unchanged. Only where it runs has moved. */
var BIAS = [
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform vec4 u_bb0;',    // resX, time, p, creepTaper
  'uniform vec4 u_bridge;', // amp, lobes, drift, fine
  'uniform vec4 u_bsway;',  // amp, lobes, speed, -
  'uniform vec4 u_blead;',  // amp, lobes, evolve, cellJitter
  'uniform vec4 u_bjump;',  // lagMax, rate, cells, snap
  'uniform vec4 u_btear;',  // tearAmp, tearScale, cellBlend, jumpClump',
  'float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }',
  'float hash21(vec2 p){',
  '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
  '  p3 += dot(p3, p3.yzx + 33.33);',
  '  return fract((p3.x + p3.y) * p3.z);',
  '}',
  'float noise(vec2 p){',
  '  vec2 i = floor(p), f = fract(p);',
  '  vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);',
  '  return mix(mix(hash21(i),           hash21(i+vec2(1,0)), u.x),',
  '             mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), u.x), u.y);',
  '}',
  'float fbm(vec2 p){',
  '  float v = 0.0, a = 0.5;',
  '  for (int i = 0; i < 5; i++){ v += a*noise(p); p = p*2.03 + vec2(17.0, 9.2); a *= 0.5; }',
  '  return v;',
  '}',
  'float lagAt(float cell, float p, float clump, float rate, float snap){',
  '  float ph  = mix(hash11(cell*1.37 + 0.7), noise(vec2(cell*0.22, 3.7)), clump);',
  '  float saw = fract(p*rate + ph);',
  '  return saw - smoothstep(1.0 - snap, 1.0, saw);',
  '}',
  'void main(){',
  '  float x = gl_FragCoord.x;',
  '  float W = max(u_bb0.x, 1.0);',
  '  float t = u_bb0.y;',
  '  float p = u_bb0.z;',
  '  float rx = x * u_bridge.y / W;',
  '  float rt = t * u_bridge.z;',
  '  float r1 = fbm(vec2(rx, rt)) - 0.5;',
  '  float r2 = fbm(vec2(rx*3.3 + 19.0, rt*0.7 + 7.0)) - 0.5;',
  '  float ridge = (r1*2.0 + r2*u_bridge.w) * u_bridge.x;',
  '  float wx   = x * u_bsway.y / W;',
  '  float sway = (fbm(vec2(wx + 41.0, t*u_bsway.z)) - 0.5) * 2.0 * u_bsway.x;',
  '  float taper = pow(4.0 * p * (1.0 - p), max(u_bb0.w, 0.05));',
  '  float lead = (fbm(vec2(x*u_blead.y/W*4.0, p*u_blead.z)) - 0.5)',
  '               * 2.0 * u_blead.x * taper;',
  '  float cf = x * u_bjump.z / W;',
  '  cf += u_blead.w * (noise(vec2(cf*0.6, 11.0)) - 0.5);',
  '  float sn = clamp(u_bjump.w, 0.02, 0.90);',
  '  float gcen = cf - 0.5;',
  '  float ci   = floor(gcen);',
  '  float bw   = clamp(u_btear.z, 0.02, 0.5);',
  '  float wB   = smoothstep(0.5 - bw, 0.5 + bw, fract(gcen));',
  '  float lag  = u_bjump.x * taper * mix(',
  '      lagAt(ci,       p, u_btear.w, u_bjump.y, sn),',
  '      lagAt(ci + 1.0, p, u_btear.w, u_bjump.y, sn), wB);',
  '  float ts   = max(u_btear.y, 1.0);',
  '  float tear = u_btear.x * (noise(vec2(x/ts, t*0.05))',
  '                          + 0.5*noise(vec2(x/ts*2.7 + 9.0, t*0.04)) - 0.75);',
  '  gl_FragColor = vec4(ridge + sway + lead - lag + tear, 0.0, 0.0, 1.0);',
  '}'
].join('\n');

var BAKE = [
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform vec4 u_bake;',   // devScale, devAspect, reachScale, -
  'float hash21(vec2 p){',
  '  vec3 p3 = fract(vec3(p.xyx) * 0.1031);',
  '  p3 += dot(p3, p3.yzx + 33.33);',
  '  return fract((p3.x + p3.y) * p3.z);',
  '}',
  'float noise(vec2 p){',
  '  vec2 i = floor(p), f = fract(p);',
  '  vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);',
  '  return mix(mix(hash21(i),           hash21(i+vec2(1,0)), u.x),',
  '             mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), u.x), u.y);',
  '}',
  'float devField(vec2 p){',
  '  float v = 0.0, a = 0.62;',
  '  for (int i = 0; i < 4; i++){',
  '    v += a*noise(p);',
  '    p = p*2.11 + vec2(7.3, 3.9);',
  '    a *= 0.34;',
  '  }',
  '  return v/0.927;',
  '}',
  'void main(){',
  '  vec2 fc = gl_FragCoord.xy;',
  '  vec2 dq = vec2(fc.x / max(u_bake.x, 8.0),',
  '                 fc.y / max(u_bake.x * u_bake.y, 8.0));',
  '  float rsc = max(u_bake.z, 8.0);',
  '  vec2 rq = vec2(fc.x/rsc, fc.y/(rsc*3.0));',
  '  gl_FragColor = vec4(devField(dq), devField(rq + 31.7), devField(rq + 77.3), 1.0);',
  '}'
].join('\n');

/* NO BACKTICK MAY EVER APPEAR INSIDE THIS LITERAL — it is a template literal
   and a stray backtick in a comment terminates the file. demon.md records that
   this broke run 3 three times. */
var FRAG = `
#extension GL_OES_standard_derivatives : enable
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec4 u_scene;   // resX, resY, time, base(px)
uniform vec4 u_prog;    // p, alpha, grainRate, dither
uniform vec4 u_line;    // lineW, lineBright, glowW, glowBright
uniform vec4 u_thick;   // thickVar, thickFreq, thickSpeed, lineOff
uniform vec4 u_ridge;   // amp, freq, drift, fine
uniform vec4 u_sway;    // amp, freq, speed, warm
uniform vec4 u_lead;    // amp, freq, evolve, cellJitter
uniform vec4 u_jump;    // lagMax, rate, cellFreq, snap
uniform vec4 u_part1;   // size, rad, thr, aa
uniform vec4 u_part2;   // warp, warpScale, drift, wander
uniform vec4 u_part3;   // reachUp, reachDown, densUp, densDown
uniform vec4 u_part4;   // bright, lit, litW, anchor
uniform vec4 u_part5;   // clump, clumpScale, tearAmp, tearScale
uniform vec4 u_part6;   // paperR, paperG, paperB, edgeAA
uniform vec4 u_part7;   // filmGrain, cellBlend, jumpClump, -
uniform vec4 u_part8;   // partGlow, partGlowW, partOpac, partOpacVar
uniform vec4 u_part9;   // creepTaper, sizeVar, reachVar, reachScale
uniform vec4 u_part10;  // overLine, scatter, stretch, amount
uniform vec4 u_part11;  // coreW, coreAmt, -, -
uniform vec4 u_dev;     // devAmp, devScale, devAspect, devDrift
uniform vec4 u_part12;  // opacProx, tintR, tintG, tintB
uniform vec4 u_pers;    // lean, leanDist, trailStretch, anticipate
uniform vec4 u_ab;      // abPx, glowBoost, abPow, -
uniform vec4 u_p2;      // size2, amount2, -, -
uniform sampler2D u_curve;   // density falloff, x = distance/reach
uniform sampler2D u_fields;  // BAKED: r = devour field, g = reach ahead, b = reach behind
uniform sampler2D u_bias;    // BAKED per frame: the silhouette, one texel per column

#define RES  u_scene.xy
#define TIME u_scene.z
#define BASE u_scene.w
#define PROG u_prog.x

float hash21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// QUINTIC interpolation, not the usual cubic. Cubic value noise is only C1 —
// its second derivative jumps at every lattice line, and on a large smooth
// gradient that shows up as faint diamond-shaped creases. Quintic is C2 and
// costs one extra multiply. This is a large part of why the dissolve reads as
// smooth material rather than as noise.
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);
  return mix(mix(hash21(i),           hash21(i+vec2(1,0)), u.x),
             mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), u.x), u.y);
}

// The devour field. Deliberately NOT fbm(): in a standard fbm every octave
// carries the same amplitude-to-wavelength ratio, so every octave contributes
// equally to the gradient and the thresholded boundary comes out fractally
// spiky — at devAmp/devScale near 3 that showed as thin vertical spears
// shooting out of the band. Dropping persistence well below the lacunarity
// (0.34 against 2.11) lets the base octave own the shape while the finer ones
// only roughen it, which is what gives broad organic lobes that still have
// detail on their edges.
float devField(vec2 p){
  float v = 0.0, a = 0.62;
  for (int i = 0; i < 4; i++){
    v += a*noise(p);
    p = p*2.11 + vec2(7.3, 3.9);
    a *= 0.34;
  }
  return v/0.927;
}

float grainHash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main(){
  vec2  fc = gl_FragCoord.xy;
  float x  = fc.x;
  float t  = TIME;
  float p  = PROG;

  // ======================================================= the boundary ===

  /* THE SILHOUETTE IS A PER-COLUMN VALUE, AND IS NOW COMPUTED AS ONE.

     Everything that warps the front - the big fbm ridge, the slow sway, the
     lead/lag differential and its taper, the leaping cells, the fine tear - is
     a function of x and of two per-frame scalars (t and p). Not one of them
     reads the pixel's y. Evaluated here they cost about 25 noise lookups on
     every pixel of every column, 1080 times over for an answer that is the same
     all the way down.

     They are rendered instead into a texture one texel wide per column, by the
     bias pass in the driver, and tapped here. Same numbers, same code, ~2000
     evaluations a frame instead of ~2 million. This is what took the shader
     from 43ms a frame to what the census now reports.

     It is also why fbm(), hash11() and lagAt() no longer appear in this
     shader - they moved wholesale into the bias pass, which is their only
     caller. */
  float bias = texture2D(u_bias, vec2(x / RES.x, 0.5)).r;

  // ============================================================== devour ===
  // The boundary is NOT a height field any more. y = edge(x) gives every
  // column exactly one boundary, and a single-valued frontier can only ever
  // read as a line sweeping upward however hard it wobbles — that is why no
  // amount of ridge/sway/lead/lag tuning stopped it feeling like a layer
  // moving up.
  //
  // Instead: a RESISTANCE field, static in screen space, thresholded by a
  // front that rises with scroll. Nothing in the field ever moves; only the
  // threshold does. Because resistance has local minima at many heights, the
  // black opens as islands ahead of the main front, sends fingers up between
  // them, and closes the holes behind. That is devouring rather than
  // translating, and it is not reachable from a height field at all.
  //
  // devAmp is the whole character. At 0 the noise term vanishes, R is exactly
  // fc.y - bias, and this reduces to the old sweeping line — so the slider
  // runs continuously from the previous behaviour to full devouring. Islands
  // detach once devAmp * |d(rn)/dy| exceeds 1, i.e. roughly once devAmp passes
  // twice the field's vertical wavelength.
  /* BAKED, not evaluated. This used to be a devField() call per pixel — four
     octaves, sixteen hashes — and there are three such lookups in this shader
     that depend on nothing but screen position. They are rendered once into an
     RGB texture whenever the canvas resizes and sampled here instead. See the
     bake pass in the driver.

     The field is static by construction now, which is what the parameter always
     wanted: demon.md is explicit that devDrift 0 is "dead static and is the
     point — the front moves, the field must not". P.devDrift is set to 0 to
     match, and the shipped 0.025 is recorded in DEFAULTS. */
  vec3  FLD = texture2D(u_fields, fc.xy / RES).rgb;
  float rn  = FLD.r;

  // The silhouette still biases the front, so ridge / sway / lead / lag / the
  // leap all keep working exactly as tuned — they warp the front now instead
  // of BEING the front.
  float R    = fc.y - bias + u_dev.x * (rn - 0.5);
  float dR   = R - BASE;

  // dl is dR corrected by the VERTICAL gradient only, and that distinction is
  // the whole thing.
  //
  // Raw dR fails where the field flattens in y: dR/dy is 1 + devAmp*drn/dy,
  // and at devAmp near twice the vertical wavelength that reaches zero, so R
  // stops changing down a whole column and the entire vertical run sits inside
  // the band - a streak of crumbs pouring downward.
  //
  // But dividing by the FULL gradient length(dFdx, dFdy) is worse: where the
  // field is steep in x it shrinks dl and drags genuinely distant pixels into
  // the band, which draws thin vertical spears instead. dFdx must not enter.
  // The band is measured vertically, so only dFdy belongs here, clamped so
  // neither a flat nor a near-vertical patch can run away.
#ifdef GL_OES_standard_derivatives
  float gy = clamp(abs(dFdy(R)), 0.45, 2.2);
#else
  float gy = 1.0;
#endif
  float dl = dR / gy;                // >0 not yet eaten, <0 devoured

  // ================================================== the paper particles ===
  // Beige torn-paper crumbs. They are the ONLY blend: they thin upward into
  // the hero and downward into the black, and nothing else softens the edge.
  // No dissolve zone, no haze, no motes.
  //
  // The field is a SUM of per-seed kernels over the 3x3 neighbourhood, not a
  // nearest-seed distance. Summing is what makes crumbs COMBINE: when two
  // seeds wander close their kernels overlap, the sum clears the threshold in
  // the gap between them, and the pair reads as one torn piece until they
  // part again. A nearest-seed (Voronoi) field can never do that — every cell
  // keeps its own wall no matter how close the seeds get.
  //
  // The lookup is then DOMAIN-WARPED before thresholding, and that is what
  // makes the edges tear. The kernels are radial, so unwarped every crumb is
  // a rounded blob; Voronoi would instead give dead-straight polygon walls,
  // which reads as shattered glass. Paper tears fibrous, so the warp wants to
  // be fine in scale and strong in amount.

  // SCREEN SPACE, not boundary space. Anchoring the field to the moving edge
  // tows the whole texture up the viewport as a rigid slab, and the effect
  // reads as a layer sliding instead of the black enveloping. The frontier
  // has to sweep THROUGH a field that stays where it is. partAnchor exists
  // only so that is audible on a slider rather than asserted here.
  // The band is a TRAIL, not a symmetric halo: below the line is the wake the
  // shimmer has already passed through, above it is the gathering that runs
  // ahead of it. partDown therefore reaches much further than partUp, and the
  // crumbs are STRETCHED along the direction of travel — round crumbs read as
  // scattered dust, vertically drawn-out ones read as something the line left
  // behind. Dividing py compresses the field vertically, which elongates the
  // crumbs on screen by the same factor.
  float py  = mix(fc.y, fc.y - BASE, u_part4.w);
  float psz = max(u_part1.x, 1.0);

  // PERSONALITY. Without these the crumbs only emanate: one isotropic field
  // sampled symmetrically either side of the boundary, so nothing about a
  // crumb knows the line is travelling anywhere.
  //
  // LEAN - the field lookup is pulled toward the line, harder the further out
  // you are, so crumbs read as leaning into it rather than sitting where they
  // happened to fall. Shifting the LOOKUP rather than the crumbs themselves
  // keeps it free: no extra samples, and the shapes stay intact instead of
  // smearing the way a post-hoc displacement would.
  float sideS = (dl >= 0.0) ? 1.0 : -1.0;
  float lean  = u_pers.x * sideS * min(abs(dl)/max(u_pers.y, 1.0), 1.0);

  // TRAIL - crumbs behind the front stretch along the direction it came from,
  // so the wake streaks while the gathering ahead stays compact. Asymmetry is
  // the whole point: equal treatment either side is what reads as emanation.
  float strt  = max(u_part10.z, 0.05) * (dl < 0.0 ? (1.0 + max(u_pers.z, 0.0)) : 1.0);

  /* ---- ORDER CHANGED FROM RUN 3, for cost, not for looks ------------------
     The envelope is computed BEFORE the seed loops rather than after them.
     It does not depend on them — only on dl, the reach fields and the clump
     field — and everything the loops produce is multiplied by it, so wherever
     env is 0 the loops are computing a number that is about to be multiplied
     away. That is most of the screen: the crumb band is roughly 430px of a
     1080px viewport, so around 60% of pixels were paying for 18 seed
     evaluations each to contribute nothing.

     Hoisting it lets both loops sit behind an if (env > 0.0) test. The output
     is identical by construction — this only skips work whose result was
     already being zeroed. */
  // The spatial envelope: 1 at the line, exactly 0 at partUp / partDown, so
  // past the reach there are no crumbs at all — that is what keeps the black
  // clean and the hero untouched.
  // ====================================== the particle envelope ===
  // ONE quantity drives everything about a crumb - how many there are, how
  // densely they pack, how opaque they are and how lit: how close it is to
  // the shimmer line. That is the algorithm.
  //
  // The reach is a 2D FIELD, not a fixed distance per side. A fixed partUp /
  // partDown lays a ribbon of even thickness above and below the boundary,
  // which is exactly the uniform look; sampling a field in x AND y makes the
  // band patchy - deep here, shallow there, ragged in between.
  //
  // The two sides read DIFFERENT fields, so a stretch trailing far behind
  // does not also reach far ahead. Below is the WAKE the shimmer has passed
  // through, above is the gathering running AHEAD of it, and which of the two
  // is long varies along the boundary instead of being pinned by the two
  // sliders alone.
  float upR = max(u_part3.x, 1.0);
  float dnR = max(u_part3.y, 1.0);
  // The reach fields are sampled ANISOTROPICALLY when baked - they vary three
  // times slower in y than in x. An isotropic field makes the reach change as
  // fast going down through the band as it does along it, and that draws faint
  // vertical streaks out of the boundary. The reach is a property of position
  // ALONG the edge, so it should barely change across the band depth.
  float rnA = FLD.g;                 // ahead of the line   ) both baked with
  float rnW = FLD.b;                 // the wake behind it  ) the devour field
  float rv  = clamp(u_part9.z, 0.0, 1.0);
  float rvn = (dl >= 0.0) ? rnA : rnW;
  float rch = max(((dl >= 0.0) ? upR : dnR)
                  * mix(1.0 - rv, 1.0 + rv, rvn), 1.0);

  // PROXIMITY. 1 against the line, 0 at the reach, shaped by the panel curve.
  float prox = texture2D(u_curve, vec2(clamp(abs(dl)/rch, 0.0, 1.0), 0.5)).r;

  // clumping still says WHERE they gather, so they arrive in drifts
  // devField, NOT a single noise() octave. One octave of value noise is
  // lattice aligned, and at partClump near 1 that grid shows straight through
  // as soft axis-aligned rectangles of density scattered across the band.
  // Folding octaves breaks the alignment.
  float pcl = devField(vec2(x, py)*u_part5.y + vec2(t*0.03, t*0.02));
  float env = clamp(prox * mix(1.0, 0.25 + 1.7*pcl, u_part5.x), 0.0, 1.0);

  // ANTICIPATION - a gathering just AHEAD of the front, denser than the plain
  // falloff gives. Material piling up before it is taken, rather than the band
  // being only debris left behind. Multiplied by prox so it cannot resurrect
  // crumbs out past the reach.
  if (dl > 0.0){
    float ad = (abs(dl) - upR*0.18)/max(upR*0.16, 1.0);
    env = clamp(env + u_pers.w * exp(-ad*ad) * prox, 0.0, 1.0);
  }

  // Kill the faint tail. Past the dense zone the crumbs that still clear the
  // threshold are sparse AND half transparent, and a scatter of barely-there
  // specks over clean hero reads as dirt, not paper. Below this floor they
  // vanish outright rather than fading out - a clean end to the band beats a
  // long dirty one. Smoothstepped so nothing pops as the front advances.
  env *= smoothstep(u_part11.z, u_part11.z + 0.10, prox);

  vec2  pp  = vec2(x, (py + lean)/strt)/psz;

  vec2  wq  = pp * u_part2.y;
  pp += (vec2(noise(wq), noise(wq + 31.7)) - 0.5) * u_part2.x;

  vec2  pi  = floor(pp), pf = fract(pp);
  float rad = max(u_part1.y, 0.05);
  float fld = 0.0;
  // the nearest seed also stands in as a crumb IDENTITY. Crumbs are emergent
  // here — a merged pair has no single owner — but the nearest seed is stable
  // enough to hang per-crumb opacity variation on.
  float nd = 1e9, nid = 0.0;
  if (env > 0.0){
  for (int j = -1; j <= 1; j++){
    for (int i = -1; i <= 1; i++){
      vec2  nb = vec2(float(i), float(j));
      vec2  sd = hash22(pi + nb);
      float ph = hash21(pi + nb + 5.1) * 6.28318;
      // each seed on its own slow ellipse, wandering in place
      vec2  o  = sd + u_part2.w * vec2(sin(t*u_part2.z + ph),
                                       cos(t*u_part2.z*0.83 + ph*1.7));
      // every seed gets its OWN radius. With one shared radius every crumb
      // comes out the same size and the band reads as uniform pebbledash;
      // varying it is what gives a spread of big and small torn pieces.
      float rk = max(rad * mix(1.0 - u_part9.y, 1.0 + u_part9.y,
                               hash21(pi + nb + 31.7)), 0.05);
      // every seed also gets its own WEIGHT. One seed per cell at full
      // strength is a regular lattice however hard the seeds wander — the
      // spacing is still even on average, which is the last place uniformity
      // hides. Weighting them down at random opens genuine voids and lets
      // clusters happen, the way torn paper actually breaks up.
      float wk = mix(1.0, hash21(pi + nb + 7.7), clamp(u_part10.y, 0.0, 1.0));
      float d  = length(nb + o - pf);
      if (d < nd){ nd = d; nid = hash21(pi + nb + 19.3); }
      // NOT smoothstep(rk, 0.0, d) — reversed edges are undefined in GLSL ES
      // and ANGLE is exactly where that would bite.
      fld += wk * (1.0 - smoothstep(0.0, rk, d));
    }
  }
  }


  float fd = fld * env;

  // The smoothstep width tracks the field's own screen-space gradient, so the
  // edge comes out exactly partAA PIXELS wide at any crumb size, density or
  // warp setting. This is the whole reason it stops looking like pixels: a
  // fixed threshold width is correct at one scale and quantises at every other.
#ifdef GL_OES_standard_derivatives
  float pw = max(fwidth(fd), 1e-4) * max(u_part1.w, 0.10) * 0.5;
#else
  float pw = 0.06 * max(u_part1.w, 0.10);
#endif
  // The per-side AMOUNT acts on the THRESHOLD, not on the field. Scaling the
  // field by it looks equivalent and is not: the field's mean is only about
  // 0.3*pi*rad^2, so a small amount drives the effective threshold hyperbolic
  // and the slider goes dead below roughly 0.3 — which is exactly how
  // partDensUp at 0.14 produced no crumbs above the line whatsoever. Mapping
  // it into a bounded threshold band keeps the whole travel of the slider live.
  float amt = clamp((dl >= 0.0) ? u_part3.z : u_part3.w, 0.0, 1.0);
  // partAmount DIVIDES the threshold, so it is one global lever over how many
  // crumbs there are - 2 is roughly twice as many, 0.5 is half. The two side
  // amounts bias it above and below the line.
  float thr = max(u_part1.z, 0.02) * mix(2.60, 0.80, amt)
            / clamp(u_part10.w, 0.05, 4.0);

  // PACK them against the line. This drops the threshold LOCALLY rather than
  // laying a smooth band over the top. A smooth band is not particles - the
  // ask is for particles so densely packed they read as almost solid, which
  // means crumbs that swell until they touch, not a stripe of flat paper.
  //
  // Local is the whole point: the earlier finding still holds that lowering
  // partThr globally raises the tail faster than the line and just flattens
  // the band. Confined to partCore px either side, the tail never sees it.
  //
  // Its width rides the same unevenness as the reach so it does not read as a
  // stripe ruled along the boundary.
  float coreW = max(u_part11.x, 0.5) * mix(1.0, 0.35 + 1.30*rvn, u_part9.z);
  float nearL = 1.0 - smoothstep(0.0, coreW, abs(dl));
  thr *= mix(1.0, 0.10, nearL * clamp(u_part11.y, 0.0, 1.0));

  // the env gate is insurance only: if partAA is wound far up, pw can exceed
  // thr and leak coverage into a region that should have none.
  float part = smoothstep(thr - pw, thr + pw, fd)
             * smoothstep(0.0, 0.02, env);

  // ================================================ second crumb layer ===
  // Independent seeds at their own scale, unioned with the first.
  //
  // This is the ONLY way to genuinely add more crumbs once the first layer
  // saturates. partAmount lowers a threshold, and past the point where the
  // field already clears it nearly everywhere, lowering it further adds
  // nothing at all - the coverage is capped by the field, not the threshold.
  // A second seed population is new material.
  //
  // It shares the envelope, the lean and the trail stretch, so it belongs to
  // the same band and the same motion; only its grid and amount are its own.
  // Running it at a different partSize2 also mixes crumb sizes, which reads as
  // more variety rather than simply more of the same thing.
  /* Layer 2 is OFF in the shipped values (partAmount2 = 0) and demon.md flags
     that it "still costs its full 3x3 kernel loop — the branch is not skipped".
     It is skipped now. With amount2 at 0 the clamp puts thr2 at 20x thr, so
     smoothstep over a zero field returns 0 and part is unchanged — identical
     output, one whole seed grid cheaper. */
  float psz2 = max(u_p2.x, 1.0);
  vec2  pp2  = vec2(x + 137.0, (py + lean)/strt)/psz2 + 53.7;
  vec2  wq2  = pp2 * u_part2.y;
  pp2 += (vec2(noise(wq2 + 5.5), noise(wq2 + 61.3)) - 0.5) * u_part2.x;
  vec2  pi2  = floor(pp2), pf2 = fract(pp2);
  float fld2 = 0.0;
  if (env > 0.0 && u_p2.y > 0.0){
  for (int j = -1; j <= 1; j++){
    for (int i = -1; i <= 1; i++){
      vec2  nb = vec2(float(i), float(j));
      vec2  sd = hash22(pi2 + nb + 9.1);
      float ph = hash21(pi2 + nb + 23.7) * 6.28318;
      vec2  o  = sd + u_part2.w * vec2(sin(t*u_part2.z + ph),
                                       cos(t*u_part2.z*0.83 + ph*1.7));
      float rk = max(rad * mix(1.0 - u_part9.y, 1.0 + u_part9.y,
                               hash21(pi2 + nb + 41.3)), 0.05);
      float wk = mix(1.0, hash21(pi2 + nb + 17.9), clamp(u_part10.y, 0.0, 1.0));
      fld2 += wk * (1.0 - smoothstep(0.0, rk, length(nb + o - pf2)));
    }
  }
  }
  float fd2  = fld2 * env;
  float thr2 = thr / clamp(u_p2.y, 0.05, 6.0);
#ifdef GL_OES_standard_derivatives
  float pw2 = max(fwidth(fd2), 1e-4) * max(u_part1.w, 0.10) * 0.5;
#else
  float pw2 = 0.06 * max(u_part1.w, 0.10);
#endif
  part = max(part, smoothstep(thr2 - pw2, thr2 + pw2, fd2)
                 * smoothstep(0.0, 0.02, env));


  // ====================================================== the white line ===
  // Thickness varies strongly along the length — the reference line is thick
  // in places and nearly gone in others, and an even one reads as a stroke
  // rather than as a shimmer.
  float tv = 0.28 + u_thick.x * noise(vec2(x*u_thick.y/RES.x, t*u_thick.z + 41.0));
  float w  = max(u_line.x * tv, 0.35);
  float dc = dl - u_thick.w;               // offset to the light side
  float gw   = max(u_line.z, 1.0);

  // CHROMATIC ABERRATION, on the line and nowhere else. The three channels are
  // drawn at slightly different offsets, so the line itself fringes - warm on
  // one edge, cool on the other. Nothing outside the line width is touched.
  //
  // That is the difference from every earlier attempt: those spread a wide
  // field across the crumb band and gated it, which is why they came out as
  // patches. This is bounded by w and gw, so it can only ever live on the line.
  //
  // Keyed to tv, the line own thickness, through a pow - exponential, so the
  // fringe and the glow boost appear only where it genuinely fattens and are
  // absent everywhere else without needing a threshold.
  float tN   = clamp((tv - 0.28)/max(u_thick.x, 0.01), 0.0, 1.0);
  float tE   = pow(tN, max(u_ab.z, 0.05));
  float abp  = u_ab.x * tE;
  vec3  dcC  = vec3(dc + abp, dc, dc - abp);
  vec3  core = exp(-dcC*dcC/(w*w)) * u_line.y;
  vec3  glow = exp(-dcC*dcC/(gw*gw)) * u_line.w * (1.0 + u_ab.y*tE);

  // ============================================================ composite ===
  // The shimmer's colour, measured off the TV's own light in run 3's footage:
  // the core clips to pure white, but the light it throws - the top 5% of
  // pixels, averaged over 10 frames - is #B6A68D, normalised (1.000, 0.912,
  // 0.772).
  vec3 tint  = mix(vec3(1.0), vec3(u_part12.y, u_part12.z, u_part12.w), u_sway.w);
  vec3 paper = vec3(u_part6.x, u_part6.y, u_part6.z);

  // The black: a hard, anti-aliased edge. edgeAA is ANTI-ALIASING, not a
  // blend zone — a pixel either side of it and the black is fully opaque.
  // Everything that softens this boundary is crumbs sitting on top of it.
  float maskA = clamp(0.5 - dl/max(u_part6.w, 0.30), 0.0, 1.0);

  // Crumbs catch the line's light, which is what gives the bright rim right
  // at the tear while the far ones stay flat beige.
  vec3  pcol = paper * (u_part4.x + u_part4.y*pow(prox, max(u_part4.z, 0.05)));

  // Premultiplied: rgb carries colour*coverage and alpha carries coverage, so
  // a crumb is opaque paper wherever it covers and the hero shows through
  // untouched wherever it does not.
  //   below, no crumb -> rgb 0, a 1  -> pure black
  //   below, a crumb  -> beige on black
  //   above, no crumb -> a 0         -> hero untouched
  //   above, a crumb  -> beige over the hero
  // OPACITY follows proximity too, not just the count. Without this a crumb
  // at the far end of the wake is as solid as one against the line, and the
  // band stops on an edge of full-strength paper instead of fading out.
  float opk = clamp(u_part8.z * (1.0 - u_part8.w*nid), 0.0, 1.0)
            * mix(1.0, prox, clamp(u_part12.x, 0.0, 1.0));
  float op  = part * opk;

  float a   = maskA + op*(1.0 - maskA);
  vec3  rgb = pcol * op;

  // A soft halo hugging each crumb, taken from the SAME field just below the
  // threshold — so it follows that crumb's own resolution: a half-formed crumb
  // glows faintly, a solid one fully. Additive, so it lifts rgb without
  // raising alpha and reads as paper catching light, not as a fatter crumb.
  float halo = smoothstep(thr*(1.0 - clamp(u_part8.y, 0.02, 0.95)), thr, fd);
  rgb += paper * halo * u_part8.x * opk;

  // The line stays ADDITIVE — it raises rgb without raising alpha, which
  // under premultiplied blending is a true add over the hero rather than a
  // lerp toward white that would flatten it.
  //
  // The shimmer is NOT a separate stroke laid over the band. lineDissolve
  // multiplies it by the crumb field itself, so it exists only where paper
  // exists and breaks up exactly where the paper does - the same material,
  // lit, rather than a line floating on top of it.
  //
  // At 0 it is the old continuous stroke and partOverLine does its old job of
  // letting crumbs occlude it. Those two are opposite ideas - occluded BY the
  // crumbs versus made OF them - so the occlusion fades out as the dissolve
  // comes in, and they can never both be half-applied at once.
  float lDis = clamp(u_part11.w, 0.0, 1.0);
  float lm   = mix(1.0, part, lDis)
             * (1.0 - part*opk*clamp(u_part10.x, 0.0, 1.0)*(1.0 - lDis));
  rgb += tint * (core + glow) * lm;

  float gt = floor(t * u_prog.z);
  // Grain and dither belong to the crumb band ONLY. Gating them by distance
  // is what leaves the solid black mathematically untouched — turning the
  // sliders down cannot do it, because the band wants them and the black
  // must not have them.
  float band = 1.0 - smoothstep(0.0, max(upR, dnR), abs(dl));
  rgb += (grainHash(fc + gt) - 0.5) * u_part7.x * band;

  // Dither the ALPHA as well. The dissolve is a long ramp across near-black,
  // exactly where 8-bit output bands into contours, and grain on rgb cannot
  // fix a stepped alpha.
  a = clamp(a + (grainHash(fc + gt + 7.7) - 0.5) * u_prog.w * band, 0.0, 1.0);

  // The devoured region hands off to a section filled #141414, so the black it
  // writes is floored there rather than at 0. This is the ONE value changed
  // from the harness, and it is deliberately here rather than as a filter over
  // the canvas: a filter lifts every pixel, which flattens the shimmer line's
  // contrast against the black and washes the glow out. A floor only moves
  // pixels that were already darker than it, so the line, its halo and every
  // crumb are bit-identical to before.
  // Scaled by a because the blend is premultiplied — at a=0 the floor is 0 and
  // fully transparent pixels stay untouched.
  gl_FragColor = vec4(max(rgb, vec3(0.078431) * a), a) * u_prog.y;
}
`;

var hero  = document.getElementById('hero');
var vigEl = document.getElementById('vig');

/* Section 2 — the front rides above its top edge. */
var offEl = document.querySelector('.sec2') || document.querySelector('.off');
var offTopDoc = 0;
function measureOffTop(){ offTopDoc = offEl ? docTop(offEl) : 0; }
measureOffTop();
addEventListener('resize', measureOffTop, { passive: true });

/* How far the shimmer band leads section 2's top edge, in design px. CONSTANT —
   it does not ramp, and that is the fix for the last visible seam.

   Section 2 clips the canvas, so any crumb sitting below its top edge is sheared
   off along it. Crumbs reach partDown beneath the line and partReachVar lets
   that vary up to roughly double, so the lead has to be about 2.5x partDown for
   none of them to cross.

   A large constant lead costs nothing to look at: the strip between the front
   and the section is filled with the shader's own black, and that black is the
   section's colour to the byte, so it is not a visible region at all. */
function HERO_GAP(){ return P.partDown * 2.5; }

/* ---- EXPORTED, READ-ONLY ------------------------------------------------
   The pricing frame gets a second envelope (`pxenv.js`), and what it needs from
   here is the PICTURE, not the driver.

   The two drivers are genuinely different code and not a missed abstraction:
   this front is welded to section 2's top edge and that one to studio's, this
   hero creeps at 0.20 of raw page scroll and that frame creeps at 0.10 net
   against a stage already moving at 0.60, and this zoom recedes from 1 into an
   overhang while that one starts above 1 and settles back to it. What IS
   identical is the shader and every uniform in it.

   Only values are exported. Not one function is, and that is not an oversight
   — `drawBias`, `bakeFields`, `uploadCurve` and `compile` are every one of them
   closed over THIS canvas's GL context, so handing them out would hand out the
   hero's context with them. pxenv.js builds its own rig from these sources; the
   transcription is marked as such at both ends.

   Additive. Nothing above this line changed, so the hero's measured behaviour
   is the hero's measured behaviour. */
window.ENVKIT = {
  VERT: VERT, FRAG: FRAG, BIAS: BIAS, BAKE: BAKE,
  P: P,                    /* the live table, overrides applied */
  DARK: HERO_DARK,         /* 0.62 — how dark the un-devoured panel gets */
  gap: HERO_GAP            /* design px the front leads the section it rides */
};

var gl = cv.getContext('webgl', { alpha:true, antialias:false, depth:false });
if (!gl){ console.warn('[line] no webgl — hero runs without the envelope'); return; }

var CURVE_N  = 256;
var curveTex = null;
var curveBuf = new Uint8Array(CURVE_N);

function curveAt(t){
  var m = 1 - t;
  return [3*m*m*t*P.curveX1 + 3*m*t*t*P.curveX2 + t*t*t,
          m*m*m + 3*m*m*t*P.curveY1 + 3*m*t*t*P.curveY2];
}
function uploadCurve(){
  var N = 1024, xs = new Float32Array(N+1), ys = new Float32Array(N+1), i;
  for (i = 0; i <= N; i++){ var b = curveAt(i/N); xs[i] = b[0]; ys[i] = b[1]; }
  var j = 0;
  for (var k2 = 0; k2 < CURVE_N; k2++){
    var x = k2/(CURVE_N-1);
    while (j < N-1 && xs[j+1] < x) j++;
    var span = xs[j+1] - xs[j];
    var f = span > 1e-9 ? (x - xs[j])/span : 0;
    var y = ys[j] + (ys[j+1] - ys[j])*f;
    curveBuf[k2] = Math.max(0, Math.min(255, Math.round(y*255)));
  }
  if (!curveTex || !gl) return;
  gl.bindTexture(gl.TEXTURE_2D, curveTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, CURVE_N, 1, 0,
                gl.LUMINANCE, gl.UNSIGNED_BYTE, curveBuf);
}

function smootherstep(x){ return x*x*x*(x*(x*6-15)+10); }

function buildVig(){
  if (!vigEl) return;
  var stops = [];
  for (var i = 0; i <= 24; i++){
    var x = i/24;
    stops.push('rgba(0,0,0,' + (smootherstep(x)*P.vigDepth).toFixed(4) +
               ') ' + (x*100).toFixed(1) + '%');
  }
  vigEl.style.background = 'linear-gradient(to bottom,' + stops.join(',') + ')';
}

function applyCss(){
  var r = document.documentElement.style;
  /* --comp-h / --media-z are NOT written here. The hero geometry comes from the
     Figma frame through the CSS, and letting the shader stamp its own numbers
     over that would silently undo the hero build. Only the envelope lengths and
     the vignette still belong to the shader. */
  r.setProperty('--vig-top', P.vigTop + 'vh');
  r.setProperty('--env',     P.env);
  r.setProperty('--fade',    P.fadeLen);
  buildVig();
}

function compile(type, src, label){
  var s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    console.error('[line] ' + label + ':', gl.getShaderInfoLog(s));
  return s;
}

function boot(){
  // fwidth() in the particle threshold needs this. Without it the shader still
  // compiles — the #ifdef falls back to a fixed width — but crumb edges stop
  // being a constant number of pixels wide once you move partSize.
  var deriv = gl.getExtension('OES_standard_derivatives');
  if (!deriv) console.warn('[line] no OES_standard_derivatives — crumb AA is approximate');

  var prog = gl.createProgram();
  var vs = compile(gl.VERTEX_SHADER, VERT, 'vert');
  var fs = compile(gl.FRAGMENT_SHADER, FRAG, 'frag');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'a_position');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    console.error('[line] link:', gl.getProgramInfoLog(prog));
  gl.deleteShader(vs); gl.deleteShader(fs);
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  var U = {};
  ['scene','prog','line','thick','ridge','sway','lead','jump',
   'part1','part2','part3','part4','part5','part6','part7','part8','part9','part10','part11','dev','part12','pers','ab','p2']
    .forEach(function(n){ U[n] = gl.getUniformLocation(prog, 'u_' + n); });

  // The falloff curve lives in a 256x1 LUMINANCE texture rather than being
  // solved per pixel. Newton-solving a bezier for y-of-x in the fragment
  // shader would cost ~50 ops on every one of several million pixels, to
  // evaluate something that only changes when a handle is dragged.
  /* ---- the baked field texture --------------------------------------------
     Half float where the extension exists, plain bytes otherwise. Precision
     matters on the r channel specifically: it is multiplied by devAmp (345) to
     warp the front, so 8 bits would quantise the boundary into 1.35px terraces.
     At half float it is exact to well under a pixel. The g/b channels only
     scale the reach and are untroubled either way. */
  var halfExt = gl.getExtension('OES_texture_half_float');
  gl.getExtension('OES_texture_half_float_linear');
  var FIELD_TYPE = halfExt ? halfExt.HALF_FLOAT_OES : gl.UNSIGNED_BYTE;

  var fieldTex = gl.createTexture();
  var fieldFbo = gl.createFramebuffer();
  var fieldW = 0, fieldH = 0;

  /* the per-frame silhouette line, W x 1 */
  var biasTex = gl.createTexture();
  var biasFbo = gl.createFramebuffer();
  var biasW = 0;

  var biasProg = gl.createProgram();
  var ivs = compile(gl.VERTEX_SHADER, VERT, 'bias vert');
  var ifs = compile(gl.FRAGMENT_SHADER, BIAS, 'bias frag');
  gl.attachShader(biasProg, ivs); gl.attachShader(biasProg, ifs);
  gl.bindAttribLocation(biasProg, 0, 'a_position');
  gl.linkProgram(biasProg);
  if (!gl.getProgramParameter(biasProg, gl.LINK_STATUS))
    console.error('[line] bias link:', gl.getProgramInfoLog(biasProg));
  gl.deleteShader(ivs); gl.deleteShader(ifs);
  var UB = {};
  ['bb0','bridge','bsway','blead','bjump','btear'].forEach(function(n){
    UB[n] = gl.getUniformLocation(biasProg, 'u_' + n);
  });

  function biasSize(w){
    if (w === biasW) return;
    biasW = w;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, biasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, 1, 0, gl.RGBA, FIELD_TYPE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, biasFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, biasTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* One draw of W fragments, against the several million the same numbers used
     to cost when they were evaluated per pixel. */
  function drawBias(w, h, s, t, pp){
    biasSize(w);
    gl.bindFramebuffer(gl.FRAMEBUFFER, biasFbo);
    gl.viewport(0, 0, w, 1);
    gl.useProgram(biasProg);
    gl.disable(gl.BLEND);
    gl.uniform4f(UB.bb0,    w, t, pp, P.creepTaper);
    gl.uniform4f(UB.bridge, P.ridgeAmp*s, P.ridgeLobes, P.ridgeDrift, P.ridgeFine);
    gl.uniform4f(UB.bsway,  P.swayAmp*s,  P.swayLobes,  P.swaySpeed, 0);
    gl.uniform4f(UB.blead,  P.leadAmp*s,  P.leadLobes,  P.leadEvolve, P.cellJitter);
    gl.uniform4f(UB.bjump,  P.lagMax*s,   P.jumpRate,   P.jumpCells, P.jumpSnap);
    gl.uniform4f(UB.btear,  P.tearAmp*s,  P.tearScale*s, P.cellBlend, P.jumpClump);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
  }

  var bakeProg = gl.createProgram();
  var bvs = compile(gl.VERTEX_SHADER, VERT, 'bake vert');
  var bfs = compile(gl.FRAGMENT_SHADER, BAKE, 'bake frag');
  gl.attachShader(bakeProg, bvs); gl.attachShader(bakeProg, bfs);
  gl.bindAttribLocation(bakeProg, 0, 'a_position');
  gl.linkProgram(bakeProg);
  if (!gl.getProgramParameter(bakeProg, gl.LINK_STATUS))
    console.error('[line] bake link:', gl.getProgramInfoLog(bakeProg));
  gl.deleteShader(bvs); gl.deleteShader(bfs);
  var uBake = gl.getUniformLocation(bakeProg, 'u_bake');

  function bakeFields(w, h, s){
    if (w === fieldW && h === fieldH) return;      // only on a real resize
    fieldW = w; fieldH = h;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, FIELD_TYPE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fieldFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
    gl.viewport(0, 0, w, h);
    gl.useProgram(bakeProg);
    gl.disable(gl.BLEND);
    gl.uniform4f(uBake, P.devScale*s, P.devAspect, P.partReachSc*s, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
  }

  curveTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, curveTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'u_curve'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'u_fields'), 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'u_bias'), 2);
  uploadCurve();

  var pxScale = 1, start = performance.now(), raf = 0;
  var smoothY = null, lastT = 0;
  var heroOff = false;

  /* ------------------------------------------------------- THE METRICS -----
     THREE FORCED LAYOUT READS PER FRAME, GONE. resize() ran from the top of
     draw() and read cv.clientWidth/clientHeight; draw() itself read
     hero.clientWidth for the gap. All three are layout, all three are constant
     between window resizes, and all three were being taken 60 times a second.

     `dirty` rather than a resize-only read, because retire() sets the canvas to
     display:none — clientWidth is 0 while it is hidden, so revive() has to make
     the next frame re-measure or the canvas would come back sized to nothing.
     That is also why a 0 read is treated as "not ready" rather than cached. */
  var cssW = 0, cssH = 0, heroW = 1920, dirty = true;
  function metrics(){
    if (!dirty) return;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;                 // hidden: keep the last good numbers
    cssW = w; cssH = h;
    heroW = hero.clientWidth || 1920;
    dirty = false;
  }

  /* ------------------------------------------------- THE STATIC UNIFORMS ---
     TWENTY-TWO uniform vectors that do not change between resizes, and they
     used to be re-uploaded on every frame of the envelope.

     Every one of these is a `P.*` constant, some of them multiplied by
     `pxScale`. P is built from DEFAULTS at load and never written again — there
     is no live tuner on this module — so between two resizes the values are
     bit-identical, and the upload is a pure no-op repeated 60 times a second.
     Only `u_scene` (time and the front's row) and `u_prog` (the envelope's own
     p and alpha) actually move per frame; those two stay in draw().

     Called from resize(), which is where pxScale is decided, and only after
     `prog` is the bound program — bakeFields() and drawBias() both switch away
     and both restore it, so the ordering inside resize() is the contract. */
  function uploadStatics(s){
      gl.uniform4f(U.line,  P.lineW*s, P.lineBright, P.glowW*s, P.glowBright);
      gl.uniform4f(U.thick, P.thickVar, P.thickLobes, P.thickSpeed, P.lineOff*s);
      /* ridge / lead / jump now live entirely in the bias pass. u_sway still
         carries `warm` in .w, which the composite reads for the shimmer tint. */
      gl.uniform4f(U.sway,  0, 0, 0, P.warm);
      // Everything measured in px scales by the device ratio so a crumb is the
      // same physical size on a retina display; partAA is already in real device
      // pixels via fwidth, so it must NOT be scaled. partClumpSc is per px, so
      // it divides rather than multiplies.
      gl.uniform4f(U.part1, P.partSize*s, P.partRad, P.partThr, P.partAA);
      gl.uniform4f(U.part2, P.partWarp, P.partWarpSc, P.partDrift, P.partWander);
      gl.uniform4f(U.part3, P.partUp*s, P.partDown*s, P.partDensUp, P.partDensDn);
      gl.uniform4f(U.part4, P.partBright, P.partLit, P.partLitW, P.partAnchor);
      gl.uniform4f(U.part5, P.partClump, P.partClumpSc/s, P.tearAmp*s, P.tearScale*s);
      gl.uniform4f(U.part6, P.paperR, P.paperG, P.paperB, P.edgeAA*s);
      gl.uniform4f(U.part7, P.filmGrain, P.cellBlend, P.jumpClump, 0);
      gl.uniform4f(U.part8, P.partGlow, P.partGlowW, P.partOpac, P.partOpacVar);
      gl.uniform4f(U.part9, P.creepTaper, P.partSizeVar, P.partReachVar, P.partReachSc*s);
      gl.uniform4f(U.part10, P.partOverLine, P.partScatter, P.partStretch, P.partAmount);
      gl.uniform4f(U.part11, P.partCore*s, P.partCoreAmt, P.partFloor, P.lineDissolve);
      gl.uniform4f(U.dev,   P.devAmp*s, P.devScale*s, P.devAspect, P.devDrift);
      gl.uniform4f(U.part12, P.partOpacProx, P.tintR, P.tintG, P.tintB);
      gl.uniform4f(U.pers,   P.persLean*s, P.persLeanD*s, P.persTrail, P.persAnticip);
      gl.uniform4f(U.ab,     P.abAmt*s, P.abBoost, P.abPow, 0);
      gl.uniform4f(U.p2,     P.partSize2*s, P.partAmount2, 0, 0);
  }

  /* `cw`/`ch`, NOT `cssW`/`cssH`. `var cssW = cssW || ...` inside this function
     declares a NEW local, hoisted undefined, which shadows the cache the line
     is trying to read — it would have taken window.innerWidth every time and
     the cache would have been dead code that still measured correctly by
     accident on a maximised window. */
  var staticsUp = false;
  function resize(){
    metrics();
    var cw   = cssW || window.innerWidth;
    var ch   = cssH || window.innerHeight;
    var dpr  = Math.min(window.devicePixelRatio || 1, 2);
    var rw = Math.max(1, Math.round(cw*dpr));
    var rh = Math.max(1, Math.round(ch*dpr));
    var k2 = Math.min(1, Math.sqrt(P.pxBudget*1e6 / Math.max(1, rw*rh)));
    var w  = Math.max(1, Math.round(rw*k2));
    var h  = Math.max(1, Math.round(rh*k2));
    if (cv.width !== w || cv.height !== h){
      cv.width = w; cv.height = h;
      gl.viewport(0, 0, w, h);
    }
    var ps = w/Math.max(cw, 1);
    /* one full-screen pass, only when the size actually changed */
    bakeFields(w, h, ps);
    /* AFTER bakeFields, which switches program and switches back.

       `staticsUp` and not `ps !== pxScale` alone: pxScale is initialised to 1
       and ps is exactly 1 on any 1x display the budget does not clamp, so the
       first call would compare equal and the statics would never go up at all
       — every one of the twenty-two would sit at the GL default of zero and
       the composite would render nothing. */
    if (!staticsUp || ps !== pxScale){
      pxScale = ps; staticsUp = true; uploadStatics(ps);
    }
  }

  function draw(now){
    resize();
    var s  = pxScale;
    var vh = window.innerHeight;

    // Scroll is read here rather than in a listener, so it lands on the same
    // frame as the render — scrubbed, and fully reversible.
    if (smoothY === null) smoothY = SY.y;
    var dt = lastT ? Math.min((now - lastT)/1000, 0.1) : 1/60;
    lastT  = now;
    var sk = P.smoothScroll >= 1 ? 1
           : 1 - Math.pow(1 - Math.max(P.smoothScroll, 0.001), dt*60);
    /* SY.y, not window.scrollY. P.smoothScroll is 1 so sk is 1 and this is a
       straight take — the damping this loop could do itself is deliberately
       off, because SY has already done it and two smoothers in series
       compound. */
    smoothY += (SY.y - smoothY) * sk;

    /* The front RIDES SECTION 2, HERO_GAP design px ahead of it.

       Section 2 rises at normal scroll speed and the shimmer sits just above
       its top edge the whole way up, so the black between them is always
       exactly HERO_GAP deep and section 2's own background continues straight
       out of it.

       Derived from the eased value against the cached layout top rather than
       read off the rect, so the front rides where section 2 APPEARS to be, not
       where the raw scrollbar says it is. Reading the rect here would weld the
       shimmer to native scroll while the section it rides is eased — the two
       would separate by exactly the smoothing lag. */
    var offTop = offEl ? (offTopDoc - smoothY) : vh;
    var gap    = HERO_GAP()*(heroW/1920);
    var frontY = offTop - gap;

    /* RUN 4: normalised against the hero's BOTTOM EDGE, not the fold.

       Run 3 used raw = 1 - frontY/vh, which put p=0 exactly on the 100vh line.
       Run 4's frame runs to design y=1200 against a fold at 1080, and the brief
       is for the front to begin at the bottom of the hero section. START is
       that line. At p=0 the front sits 120 design px below the fold, off-screen
       and drawing nothing, so the effect enters from below the frame instead of
       materialising on it.

       base is deliberately NOT renormalised — it is the front's real canvas row
       and stays welded to section 2's edge. Both derive from frontY, so the
       creep taper, the jump sawtooth and the lead/lag stay in step with the
       visible boundary exactly as they did in run 3. */
    var START  = vh * BG_OVERSCAN;
    var raw    = Math.min(1, Math.max(0, 1 - frontY/START));
    /* The front has to have actually MOVED before the envelope opens.

       START is a design figure (100vh x 1200/1080) while frontY comes off a
       laid-out box, and the two cannot agree to the bit: --bg-overscan is
       1.111111 to six digits and layout rounds to 1/64px, so at scroll 0 the
       hero measures 1489.984 against a START of 1200 + a 290 gap. That leaves
       raw at 1.3e-5 instead of 0 — which sounds harmless and is not, because
       creepTaper is 0.05 and pow(4p(1-p), 0.05) is already 0.607 at that p. The
       lead and lag come up to 60% strength instantly, the boundary warps by
       hundreds of pixels, and crumbs render across the hero before you have
       scrolled at all.

       Half a pixel of front travel is the threshold: far below anything that
       can be seen, far above the sub-pixel the layout is uncertain by. */
    if (raw * START < 0.5) raw = 0;
    var p      = Math.pow(raw, P.ease);

    /* Straight onto the front's own row. gl_FragCoord has y=0 at the BOTTOM of
       the canvas, so a boundary at canvas row frontC sits (cssH - frontC) up.

       The harness's above/below margins existed to guarantee a free-running
       front cleared the whole construction at both ends of its sweep; this
       front is pinned to a real edge instead, and displacing it by a margin
       would unpin it from the very thing it is welded to. */
    var base  = (vh - frontY)*s;

    var t = ((now - start)/1000) % 1200;

    /* The fade is DERIVED, not dialled. Once raw hits 1 the front still has
       exactly HERO_GAP to travel before section 2's top reaches the screen top —
       frontY is (offTopDoc - smoothY - GAP), so it passes -GAP at precisely the
       scroll where the section lands. Spending the fade over that distance puts
       alpha at 0 on the same frame the section arrives: ONE boundary, with the
       envelope finished, the hero hidden, the canvas retired and the section's
       speed switching all at the same scroll position. No overlap to tune.

       This replaces P.fadeLen, which is left in DEFAULTS but no longer read.
       Worth recording why: it is documented in vh (the harness slider runs
       0..80) but run 3's driver used it as a bare multiplier, P.fadeLen*vh,
       which at 34 asks for 36,720px of travel before alpha reaches 0 — so the
       envelope never actually finished fading there either. It never showed,
       because in run 3 section 2 painted OVER the canvas and hid whatever it
       was still drawing. Here #env is above the section, so it showed at once. */
    var alpha = 1, fadeSpan = gap;
    if (raw >= 1 && fadeSpan > 0)
      alpha = 1 - Math.min(1, Math.max(0, (-frontY)/fadeSpan));

    /* Hidden the moment it is fully devoured, NOT when the canvas has finished
       fading. At raw=1 the shader's black covers the viewport, so this is
       invisible — but waiting for alpha would let the darkened hero surface
       back through the fade instead of the section behind it. */
    var off = (raw >= 1);
    if (off !== heroOff){ heroOff = off; hero.setAttribute('data-off', off ? '1' : '0'); }

    /* The panel is position:fixed for the whole scene, so this is not a
       correction against anything — it IS the motion. heroPar directly,
       negative, rather than the (1 - heroPar) push-back an in-flow version
       would need.

       Driven from smoothY, not raw scrollY: the front and section 2 both ride
       SY, and raw here would make the hero creep at a different rate to the
       thing eating it. One value. */
    /* From scroll 0, not from a hand-off point. The hero is never pinned now,
       so there is no dwell to wait out — it travels from the first pixel. */
    var creepY = smoothY;
    hero.style.setProperty('--hero-creep', (-creepY*P.heroPar).toFixed(2) + 'px');

    /* The veil — the part of the hero the black has NOT reached yet, losing
       its light — and the recede. Both ride raw, so the image shrinks and
       dims in lockstep with the front that is eating it. */
    hero.style.setProperty('--hero-dark', (raw*HERO_DARK).toFixed(4));
    hero.style.setProperty('--hero-zoom', (1 - HERO_ZOOM*raw).toFixed(5));

    gl.uniform4f(U.scene, cv.width, cv.height, t, base);
    gl.uniform4f(U.prog,  p, alpha, P.grainRate, P.dither);
    /* the statics now go up in resize(); see uploadStatics(). */

    /* RETIRE. Past this scroll the envelope has finished, faded to nothing, and
       section 2 has landed on top of where it was — there is no pixel of this
       canvas that can be seen again until you scroll back up. Keeping the loop
       alive would clear and re-upload 24 uniform vectors every frame to draw
       nothing, and keep a full-viewport composited layer alive over the section
       for the rest of the page. Stop the loop and take the layer out. */
    if (alpha <= 0 && window.scrollY >= offTopDoc){ retire(); return; }

    /* the silhouette for THIS frame, before the pass that reads it.

       SKIPPED ON THE SAME TEST THE COMPOSITE TAKES. The dwell is scroll during
       which p is 0 and every fragment of the composite discards — the draw
       below is already gated on it — but the bias pass ran anyway, and it
       feeds a texture nothing is about to read. It is a w x 1 target so this
       is small, and it is still a program switch, a framebuffer bind, a
       viewport change and a draw call per frame to compute a row that is
       thrown away. */
    var live = p > 0 && alpha > 0;
    if (live) drawBias(cv.width, cv.height, s, t, p);

    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, biasTex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, curveTex);

    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    /* The dwell is scroll during which this shader contributes NOTHING — p is
       0, the front is still below the viewport and every fragment discards. It
       would still pay for a full-screen pass at pxBudget Mpx on every frame.
       Clearing and skipping the draw is safe because the canvas is transparent
       by construction, not by what was last drawn. */
    if (live) gl.drawArrays(gl.TRIANGLES, 0, 3);

    raf = requestAnimationFrame(draw);
  }

  var retired = false;
  function retire(){
    if (retired) return;
    retired = true;
    if (raf){ cancelAnimationFrame(raf); raf = 0; }
    cv.style.display = 'none';
    hero.setAttribute('data-off', '1');
  }
  function revive(){
    if (!retired) return;
    retired = false;
    cv.style.display = '';
    dirty = true;                 // hidden canvases measure 0; see metrics()
    if (!raf) raf = requestAnimationFrame(draw);
  }
  /* The only thing still listening once retired. A comparison per scroll event,
     against the same boundary retire() used, so coming back up restarts the
     whole envelope from wherever the scroll actually is. */
  addEventListener('scroll', function(){
    if (retired && window.scrollY < offTopDoc) revive();
  }, { passive: true });

  raf = requestAnimationFrame(draw);

  /* TWO REASONS TO STOP, ONE RULE FOR RESUMING.

     `document.hidden` is the tab going away. `HELD` is the side panel opening
     — `cnvrt:hold` from sidepanel.js, broadcast in the shape offerings.js uses
     for `cnvrt:cons`, so nothing here has to know that module exists. They are
     the same instruction (stop drawing, keep state, resume where you were), so
     they share one pump rather than each cancelling a rAF the other might
     restart: with two independent handlers, closing the panel while the tab is
     hidden would put this loop back on the clock in a background tab.

     `retired` still wins over both. That is the hero's own boundary and it has
     a revive() of its own on scroll; this must not resurrect a canvas that has
     legitimately gone off. */
  var HELD = false;
  function pump(){
    if (retired) return;
    if (document.visibilityState === 'visible' && !HELD){
      if (!raf) raf = requestAnimationFrame(draw);
    } else if (raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  document.addEventListener('visibilitychange', pump);
  addEventListener('cnvrt:hold',    function(){ HELD = true;  pump(); });
  addEventListener('cnvrt:release', function(){ HELD = false; pump(); });
  window.addEventListener('resize', function(){ dirty = true; resize(); });
}

applyCss();
boot();
/* boot() builds the curve texture from whatever P holds at the time, so the
   re-upload only matters if P is edited afterwards. Kept because the ordering
   trap is easy to reintroduce. */
uploadCurve();
})();
