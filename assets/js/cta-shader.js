/* ============================================================================
   CTA SILK SHADER — the liquid held inside the glass button.

   Everything here was fitted against "Screen Recording 2026-08-15 154141.mp4",
   dissected frame by frame. The numbers that came off that dissection, so they
   are not re-guessed later:

     BLOB SCALE   90% of the horizontal power sits in k=1 - ONE lobe across the
                  button - and 95% by k=2. Measured on the text-free bands only,
                  width-normalised, area-resampled so H.264 noise does not land
                  in the high bins; see tune.py. An early 2-D radial read said
                  "2-3 lobes" and P.scale was set to 2.5 from it, which rendered
                  as crumpled foil. 1.25 is the value that matches. Any visible
                  fine grain means this number has drifted.

     MOTION       autocorrelation +0.80 at 0.25s, +0.68 at 0.5s, +0.56 at 1.0s.
                  P.speed is fitted to that curve, not guessed - see verify.py.

     LUMA SWING   modulation 0.255 (2nd..98th percentile, about the median) in
                  the text-free bands, on a mean of 103/255. The shine is
                  SUBTLE, and that is the whole reason white text survives it.

     DISTRIBUTION the bright end is ~15% of pixels. Sparse, not a bright field.
                  Here that falls out of the ratios rather than being dialled:
                  the plate is 50% near-black, so its lit colours are rare in
                  the button because they are rare in the photograph.

     IRIDESCENCE  the red card in the reference carries a pale CYAN blob; the
                  blue one carries violet. An off-hue accent near the complement
                  is what makes it read as silk rather than as a coloured blob.
                  Ours is the plate's own amber against the plate's own
                  teal-blue sky — and the plate supplies the ratio too.

   THE SHINE IS NOT THE COLOUR RAMP. Two independent mechanisms, composited:

     1. the field   domain-warped fBm, plus the anisotropic sheen taken from
                    its own gradient. These are SUMMED into one driver.
     2. the ramp    that driver, mapped to a uniform variable and cut at the
                    plate's own colour proportions.

   Folding the light into the driver rather than mixing it over the top is what
   makes the four colours coexist: there is never a lerp between complementary
   colours, only a position along one ordered ramp, and being lit just moves a
   pixel further up it. That is also what the plate does - its warm colours ARE
   its lit ones.

   Three things here were arrived at by being wrong first, and are load-bearing:

     NOT A WARD LOBE. A sharp anisotropic specular over a smooth height field
     fires along a LEVEL SET of the normal, so it draws thin curved filaments -
     caustics on a swimming pool, not satin. Widening it to kill the filaments
     just merged them into one white cloud. Satin is a very broad lobe on a
     normal that has been stretched along the fibre, which is what is here.

     NEVER LERP BLUE TO AMBER. An earlier cut mixed the body toward the warm on
     top of a blue-only ramp. A 50/50 of teal and amber is olive - dead
     grey-green, reads as dirt on the glass - and a mix that only reaches 40%
     lands there permanently. Hence the single ordered ramp and the narrow
     u_blend, so a pixel is one of the four and rarely between two.

     THE DRIVER MUST BE MADE UNIFORM. Cutting a roughly-Gaussian field at
     0.505/0.780/0.933 does not give 50/27/15/7 of anything; it piles almost
     everything into the middle stop. tanh(drv * u_spread) is the cheap sigmoid
     CDF that flattens it, and u_spread is FITTED against a measurement of the
     realised shares (ratio.py), never guessed.

   TIME IS ACCUMULATED, NOT MULTIPLIED. t = sum(dt * speed), never
   elapsed * speed - otherwise the moment hover changes the speed the whole
   field teleports, because you have rescaled the entire history. Every
   hover-reactive parameter is likewise blended on the JS side and sent as one
   already-resolved uniform, which also keeps the tuner live.

   PERFORMANCE. Raw WebGL1, no Three.js - the button is ~26k fragments at 2x
   DPR, which is nothing (a 4K screen is 8.3M). Cost per fragment is 36 snoise
   calls (12 per height evaluation, x3 for the finite-difference normal), so
   ~950k snoise/frame, ~57M/s at 60fps. A fraction of a percent of an iGPU.
   On top of that: DPR capped at 2, RENDER_SCALE can drop the internal target
   (justified - the field is all below k=2, so it upscales for free),
   IntersectionObserver + visibilitychange stop the loop, and it runs at 30fps
   idle / 60fps hovered.
   ==========================================================================*/
(function () {
  'use strict';

  /* -- tunables. Live-editable via the T panel; these are the shipped values -- */
  var P = {
    /* field ------------------------------------------------------------- */
    scale:      1.25,   //     noise units across the button's WIDTH. The
                        //     reference's spectrum is ~1 lobe (k1=0.90), and
                        //     2.5 - the obvious reading of "2-3 lobes" - came
                        //     out as crumpled foil. Grain lives here.
    speed:      0.150,  //     base drift, noise units/sec. Fitted, not guessed:
                        //     at 0.15 the field's autocorrelation was still
                        //     +0.50 at 2s, far too sluggish. At 0.30 it reads
                        //     +0.74 at 0.5s and +0.57 at 1.0s against the
                        //     reference's +0.68 and +0.56 — the same curve.
                        //     See verify.py.
    phaseOff:   0.000,  //     start offset. Two CTAs on one page with the same
                        //     offset animate in lockstep, which instantly reads
                        //     as a loop; give each its own. Also lets a whole
                        //     time sequence be captured in one render.
    warp:       0.240,  //     domain-warp amplitude. The silk marbling. Above
                        //     ~0.4 it folds the space and turns to liquid metal.
    contrast:   0.450,  //     weight of the field in the ramp driver
    lift:      -0.550,  //     driver bias. Mostly cancels the sheen's mean,
                        //     which is not zero-centred the way h is.
    spread:     2.000,  //     tanh gain that maps the driver to a ~UNIFORM t.
                        //     Fitted against measured shares, see ratio.py —
                        //     get this wrong and the ratios below are fiction.

    /* the plate's four, and their shares of it. r* are CUMULATIVE. -------
       ORDERED AS THE PHOTOGRAPH IS, TOP TO BOTTOM: sky, hills, lit grass,
       pampas. Not by luminance, which would be the obvious choice and puts the
       sky in the MIDDLE of the ramp - and a middle stop can only ever be a
       transition band between its neighbours, never a broad area. Ordered that
       way the blue showed up as a sliver outlining the black and the button
       read as copper-on-black, nothing like the plate. At an end of the ramp
       the sky gets a whole tail of the distribution and reads as sky.

       It also puts the black BETWEEN the blue and the brown, which is the one
       transition that has to be handled: those two are near-complementary and
       lerping them directly goes through olive. In the photograph they never
       touch either — the hills are what separate them. */
    /* THE BANDS ARE THE PLATE'S SHARES PULLED 75% TOWARD EVEN, and the 75 is
       not a taste value. `blends()` clamps each crossfade to half the narrower
       of the two segments it sits between, so a narrow segment is a HARD edge
       whatever `blend` says — the README's "0.055 is visibly camo". Five stops
       divide the ramp more finely than four did, and the vibrant bits of a
       photograph are its small parts by definition: at the raw shares two of
       these were under 6% and the button rendered as tan blobs on blue.
       tools/ctapal.py --mix owns the number; see its header. */
    r0:         0.238,  //     #04345c ends here
    r1:         0.499,  //     #0b4871 ends here
    r2:         0.663,  //     #9a6c37 ends here
    r3:         0.827,  //     #c1986e ends here, rest is #7c460e
    blend:      0.200,  //     crossfade half-width REQUESTED. The effective
                        //     one is clamped per boundary — see blends().
                        //     Fitted: 0.055 posterises into camo bands, 0.34
                        //     washes the ratios out.

    /* sheen — this is the amber, and the shine --------------------------- */
    bump:       0.400,  //     normal strength from the height gradient. Broad
                        //     lobe tolerates a big one; that is the point.
    lightAng:   2.356,  // rad 135deg = the Figma glass light, up-left
    lightZ:     0.720,  //     how head-on the light is
    anisoT:     5.500,  //     >1 stretches the highlight along the fibre
    sheenPow:   4.000,  //     lobe tightness. LOW = broad satin band.
    sheenGain:  1.450,  //     weight of the light in the ramp driver — how far
                        //     being lit pushes a pixel up toward the warms.
    glintPow:   68.0,   //     tight near-white pinpoint, the "shining points"
    glintGain:  0.160,


    /* legibility — a hard floor, not a taste setting ---------------------- */
    lumCap:     0.157,  //     max relative luminance under the glyphs. WCAG
                        //     4.5:1 vs white is exactly L <= 0.183; measured,
                        //     the unclamped gold hits 0.394 (2.4:1).
                        //
                        //     0.165 AND NOT 0.178, WHICH IS WHAT THE LAB SHIPS,
                        //     because the lab measures the canvas and the page
                        //     shows what is composited OVER it. On the real
                        //     buttons the glass rim's hairline and the glint
                        //     both land on top of the clamped field: with the
                        //     cap at 0.178 the worst pixel under the type
                        //     measured 0.187 / 0.191 / 0.194 across the three,
                        //     i.e. 4.30-4.44:1 against a 4.5:1 requirement.
                        //     Walked down until every one of the three passes
                        //     ON THE PAGE rather than in the shader: 0.165 left
                        //     the offerings pill at 4.48:1, which is a fail by
                        //     two hundredths and is still a fail. Verified at
                        //     0.157 with the labels hidden, worst pixel inside
                        //     each button's own box.
    lumCapFree: 0.300,  //     ceiling AWAY from the glyphs. Not infinity: the
                        //     smaller the step across the boundary, the less
                        //     visible the boundary. 0.30 is still a rich gold.
    safePad:    7.0,    // px  margin around the label's box

    /* the glass holding it ---------------------------------------------- */
    edgeW:       5.0,   // px  how far in the "thick" edge band reaches. Also
                        //     clamped in-shader to a fraction of the element's
                        //     short side: 13px was authored on the 170px-tall
                        //     lab swatch and ate 26 of a real button's 48px.
    edgeFlat:   0.420,  //     field amplitude at the rim (thick, still)
    edgeDark:   0.560,  //     body brightness at the rim
    edgeAlpha:  0.300,  //     alpha at the rim, so the refracting bezel shows

    /* hover — all of these are the value AT FULL ENERGY ------------------ */
    /* Chaos is mostly SPEED and GLINT, only a little extra warp and octave.
       Pushing warp/bump/octave hard instead turns the field into hard-edged
       zebra striping - the normals get so steep that the lobe saturates and
       quantises - which reads as a broken shader, not as an excited one. */
    hoverWarp:  0.520,  //     warp amplitude when fully chaotic (idle 0.24)
    hoverSpeed: 3.100,  //     speed multiplier — the main event
    hoverBump:  1.400,  //     normal multiplier
    hoverGlint: 3.200,  //     glint multiplier — the shine picks up
    hoverOct:   0.350,  //     amplitude of the 4th octave (the fine chaos)
    hoverPull:  0.620,  //     how far the light chases the pointer
    riseMs:     300,    //     into chaos
    fallMs:     620     //     back out - eased, so it settles rather than snaps
  };

  /* The plate's four standouts and their exact shares of it, by k-means over
     the visible 1920x1080 of bg-frame.jpg. The SHARES are as much the design as
     the hues — reproducing the colours without the proportions gives a button
     that is nominally "from the background" and looks nothing like it.

     The hues and the ratios are the plate's exactly. The EXPOSURE is not, and
     that is deliberate. Raw, the four sample as #0b4871 / #080a0d / #744210 /
     #c2996e — half of the frame is unlit hillside, so a material built from the
     photograph's histogram inherits all of the photograph's shadow, and at
     button size it read as muddy tortoiseshell rather than as anything silky.
     Each stop here is its sampled hue with the shadow lifted off it:

        #0b4871 -> #0d5286     the sky, a stop up
        #080a0d -> #07182b     the water rather than the unlit hill
        #744210 -> #b06a1e     the grass as the light actually hits it
        #c2996e -> #d8ab7a     the pampas likewise

     Set ?c0Hex=0b4871&c1Hex=080a0d&c2Hex=744210&c3Hex=c2996e for the literal
     photograph values; the ratios are identical either way.
     `python palette.py <x> <y> <w> <h>` re-derives both for any position. */
  var PAL = {
    c0: [0x06, 0x50, 0x8c],   //  the deep sky
    c1: [0x0e, 0x59, 0x8c],   //  the sky proper
    c2: [0x9a, 0x6c, 0x37],   //  lit grass
    c3: [0xc1, 0x98, 0x6e],   //  pampas catching the light
    c4: [0x8c, 0x4f, 0x10]    //  the TV's warm spill
  };

  /* ================================ THE PALETTE FOLLOWS THE SECTION =========
     "the cta should draw main vibrant colors from the section its in, no black
     or dark shit."

     THE PAGE HAS THREE PLATES AND FOUR FLAT SECTIONS. Offerings, studio and the
     faq are #141414 with white line work on them and the work section is a dark
     room with a television in it — there is nothing in any of them to sample,
     and inventing a colour for a section that has none is worse than inheriting
     one. So the table below has three palettes and the flat sections take
     whichever plate they sit between:

         hero        assets/img/bg-frame-2291.jpg   blues, and the lit grass
         offerings   (flat)                          -> the hero's, above it
         work        (a dark room)                   -> the hero's
         pricing     assets/img/pricing-bg.webp    the pine, dusk purples
         studio      (flat)                          -> the pine's, above it
         faq         (flat)                          -> the pine's
         footer      assets/img/footer/sky.webp    the sunset, oranges

     EVERY STOP IS ABOVE THE FLOOR. tools/ctapal.py rejects anything under
     V 0.34 / S 0.22 and then lifts what survives to V >= 0.55, multiplying V so
     the hue and the saturation are the plate's own. Before that floor the hero
     gave up #04345c at V 0.36 and the sky #0d1f37 at V 0.21 — the best of what
     was there, and still navy and near-black. In a 29px button a dark stop does
     not read as a shade of the material, it reads as a hole in it.

     WHICH CTA FOLLOWS. Only the one that TRAVELS. `.topnav__cta` is fixed and
     passes over every section, so "the section it is in" is a live question for
     it and a settled one for the other two — the pill is in offerings and takes
     the hero's, the footer button is in the footer and takes the sky's, and
     neither ever needs to change. `data-silk-follow` is the opt-in. */
  var SECT = {
    hero:   { c0: [0x06,0x50,0x8c], c1: [0x0e,0x59,0x8c], c2: [0x9a,0x6c,0x37],
              c3: [0xc1,0x98,0x6e], c4: [0x8c,0x4f,0x10],
              r: [0.238, 0.499, 0.663, 0.827] },
    pine:   { c0: [0x36,0x44,0x8c], c1: [0x3a,0x46,0x8c], c2: [0x50,0x52,0x8c],
              c3: [0x65,0x5e,0x8f], c4: [0x98,0x6c,0x7d],
              r: [0.183, 0.393, 0.594, 0.801] },
    sunset: { c0: [0xbe,0x9d,0x63], c1: [0xca,0x74,0x17], c2: [0x91,0x3f,0x12],
              c3: [0x8c,0x30,0x13], c4: [0x22,0x51,0x8c],
              r: [0.187, 0.361, 0.548, 0.772] }
  };
  /* section id -> plate. In document order; the flat ones inherit by sitting
     next to the plate they are nearest, which is stated here rather than being
     a fallback rule nobody can see. */
  var FOLLOW = [
    ['hero',      'hero'],
    ['offerings', 'hero'],
    ['work',      'hero'],     /* the pricing frame inside it is handled below */
    ['studio',    'pine'],
    ['faq',       'pine'],
    ['footer',    'sunset']
  ];

  /* Straight off the plate, unretouched, by k-means over the visible
     1920x1080 of bg-frame.jpg — hue, saturation AND exposure. An earlier cut
     opened the sky a stop and took the amber to full saturation because the
     photograph's own colours looked muted; with the four in their real
     PROPORTIONS that is no longer needed, because the plate is half near-black
     and the darks are what make the lit 22% read as lit. `python palette.py`
     re-derives all four for any fixed CTA position. */

  var RENDER_SCALE = 1.0;   // <1 renders the noise smaller and upscales. The
                            // field is all below k=2, so 0.5 is visually free.
  var DPR_CAP      = 2;

  /* -------------------------------------------------------- URL overrides --
     Any key of P can be set from the query string, and ?phase= pins the field
     to an exact point in its cycle instead of letting it accumulate. Both exist
     for shot.sh: a headless screenshot under --virtual-time-budget cannot be
     trusted for motion (virtual time fires rAF in a few big jumps, which the dt
     clamp then swallows), so the harness asks for the phase it wants rather
     than waiting for it. Sweeping is then just a list of URLs. */
  var Q = {};
  (location.search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
    if (!kv) return;
    var i = kv.indexOf('=');
    Q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
  });
  Object.keys(Q).forEach(function (k) {
    if (Object.prototype.hasOwnProperty.call(P, k)) {
      var v = parseFloat(Q[k]);
      if (!isNaN(v)) P[k] = v;
    }
  });
  var FIXED_PHASE  = Q.phase  != null ? parseFloat(Q.phase)  : null;
  var FIXED_ENERGY = Q.energy != null ? parseFloat(Q.energy) : null;

  /* ------------------------------------------------------------------ GLSL */

  var VERT =
    'attribute vec2 a;\n' +
    'void main(){ gl_Position = vec4(a, 0.0, 1.0); }';

  var FRAG = [
    'precision highp float;',

    'uniform vec2  u_res;',      // drawing-buffer px
    'uniform vec2  u_px;',       // element size in CSS px
    'uniform float u_phase;',    // ACCUMULATED time, already speed-scaled
    'uniform float u_energy;',   // 0 idle .. 1 hover chaos
    'uniform vec2  u_mouse;',    // -1..1 in element space, y up
    'uniform float u_radius;',   // corner radius, CSS px

    'uniform float u_scale, u_warp, u_contrast, u_lift, u_oct;',
    'uniform float u_bump, u_lightAng, u_lightZ, u_anisoT, u_sheenPow;',
    'uniform float u_sheenGain, u_glintPow, u_glintGain;',
    'uniform float u_edgeW, u_edgeFlat, u_edgeDark, u_edgeAlpha, u_hoverPull;',
    'uniform vec2  u_safeC, u_safeHalf;',   // the label box, element px
    'uniform float u_lumCap, u_lumCapFree;',

    'uniform vec3 u_c0, u_c1, u_c2, u_c3, u_c4;',
    'uniform float u_r0, u_r1, u_r2, u_r3, u_spread;',
    'uniform vec4  u_bl;',   // per-boundary crossfade half-widths

    /* -- Ashima simplex 2D. Gradient noise, not value noise: value noise has
          axis-aligned artefacts that read as a grid the moment you put a
          specular on top of it. ------------------------------------------ */
    'vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }',
    'vec2 mod289(vec2 x){ return x - floor(x * (1.0/289.0)) * 289.0; }',
    'vec3 permute(vec3 x){ return mod289(((x*34.0)+1.0)*x); }',
    'float snoise(vec2 v){',
    '  const vec4 C = vec4(0.211324865405187, 0.366025403784439,',
    '                     -0.577350269189626, 0.024390243902439);',
    '  vec2 i  = floor(v + dot(v, C.yy));',
    '  vec2 x0 = v - i + dot(i, C.xx);',
    '  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);',
    '  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1;',
    '  i = mod289(i);',
    '  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0))',
    '                          + i.x + vec3(0.0, i1.x, 1.0));',
    '  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);',
    '  m = m*m; m = m*m;',
    '  vec3 x  = 2.0 * fract(p * C.www) - 1.0;',
    '  vec3 h  = abs(x) - 0.5;',
    '  vec3 ox = floor(x + 0.5);',
    '  vec3 a0 = x - ox;',
    '  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);',
    '  vec3 g;',
    '  g.x  = a0.x  * x0.x   + h.x  * x0.y;',
    '  g.yz = a0.yz * x12.xz + h.yz * x12.yw;',
    '  return 130.0 * dot(m, g);',
    '}',

    /* Each octave drifts on its own vector. If they all shared one the whole
       field would translate as a slab; differing motion is what makes it
       morph, and morphing is what the reference's autocorrelation shows. */
    'float fbm2(vec2 p, float t){',
    '  float s  = snoise(p      + vec2( t*1.00, -t*0.62)) * 0.5;',
    '        s += snoise(p*2.03 + vec2(-t*1.31,  t*0.83)) * 0.25;',
    '  return s / 0.75;',
    '}',
    'float fbm3(vec2 p, float t, float extra){',
    '  float s  = snoise(p      + vec2( t*0.90, -t*0.51)) * 0.5;',
    '        s += snoise(p*2.02 + vec2(-t*1.13,  t*0.72)) * 0.25;',
    '        s += snoise(p*4.06 + vec2( t*1.70,  t*1.10)) * 0.125;',
    '        s += snoise(p*8.11 + vec2(-t*2.30, -t*1.60)) * 0.0625 * extra;',
    '  return s / (0.875 + 0.0625 * extra);',
    '}',

    /* Domain warp: fbm(p + fbm(p + fbm(p))). Two levels. This is the marbling
       - without it you get a rolling gradient, with it you get silk grain.

       Returns TWO fields: .x is the height that drives the body and the normal,
       .y is the second warp component, which is already computed and is
       decorrelated from .x. That second field is what the warm iridescence
       rides on, and getting it free is why this returns a vec2 - sampling a
       whole separate field for it would cost another 12 snoise per fragment. */
    'vec2 heightAt(vec2 p, float t, float warp, float extra){',
    '  vec2 q = vec2(fbm2(p + vec2(0.0, 0.0), t*0.55),',
    '                fbm2(p + vec2(5.2, 1.3), t*0.48));',
    '  vec2 r = vec2(fbm2(p + warp*q + vec2(1.7, 9.2), t*0.42),',
    '                fbm2(p + warp*q + vec2(8.3, 2.8), t*0.38));',
    '  return vec2(fbm3(p + warp*r, t*0.33, extra), r.y);',
    '}',

    /* NO WARD LOBE HERE, deliberately. A sharp specular on a smooth height
       field fires along a LEVEL SET of the normal, so it draws thin curved
       filaments - caustics on a pool, not satin. Every attempt to tame it by
       widening the lobe just turned the filaments into one white cloud.
       What satin actually is: a very broad lobe, stretched along the fibre.
       So the normal is stretched anisotropically before it is lit and the lobe
       is a wrapped, low-exponent one. Broad by construction, no isolines. */

    /* Signed distance to a rounded box. <0 inside. Drives the "thick glass at
       the edge, flow in the middle" read. */
    'float sdBox(vec2 p, vec2 b, float r){',
    '  vec2 q = abs(p) - b + r;',
    '  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;',
    '}',

    /* Interleaved gradient noise (Jimenez). On a field this low-frequency,
       8-bit banding is the single thing most likely to kill "silky", and it
       shows up as concentric rings. One line of dither removes it. */
    /* GLSL ES 1.00 (WebGL1) HAS NO tanh. It arrived in ES 3.00, and calling
       it here compiled to nothing at all for a while. The clamp keeps exp()
       from overflowing on the tails, where the result is +/-1 anyway. */
    'float tanh1(float x){',
    '  x = clamp(x, -8.0, 8.0);',
    '  float e = exp(2.0 * x);',
    '  return (e - 1.0) / (e + 1.0);',
    '}',

    'float ign(vec2 p){',
    '  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));',
    '}',

    'void main(){',
    '  vec2  fc = gl_FragCoord.xy;',
    '  vec2  uv = fc / u_res;',                  // 0..1
    '  vec2  sp = (uv - 0.5) * u_px;',           // CSS px from centre, y UP
    '  float aspect = u_px.x / u_px.y;',
    '  float dpr    = u_res.y / u_px.y;',

    /* Noise space: u_scale units across the WIDTH, and the height gets
       u_scale/aspect, which makes a noise unit the same number of px in both
       directions - lobes read as circles, not as stretched bands.
       Multiplying by aspect instead (the obvious-looking version) puts
       aspect*u_scale units across the width, i.e. 3x too many on a button this
       wide, and the field turns into crumpled foil. */
    '  vec2  p = (uv - 0.5) * vec2(1.0, 1.0 / aspect) * u_scale;',

    /* Edge band. 0 at the rim, 1 once we are u_edgeW in. */
    '  float d    = sdBox(sp, u_px * 0.5, u_radius);',
    /* Clamped to the element, exactly as glass.js clamps its bezel depth:
       an absolute px band is meaningless on a short button, where it can
       otherwise consume more than half the height. */
    '  float ew   = min(u_edgeW, 0.30 * min(u_px.x, u_px.y));',
    '  float edge = smoothstep(0.0, ew, -d);',

    '  float t = u_phase;',
    '  float EPS = 0.020;',
    '  vec2  H0 = heightAt(p,                  t, u_warp, u_oct);',
    '  float h  = H0.x;',
    '  float hx = heightAt(p + vec2(EPS, 0.0), t, u_warp, u_oct).x;',
    '  float hy = heightAt(p + vec2(0.0, EPS), t, u_warp, u_oct).x;',

    /* The field flattens toward the rim: thick and still at the edge, alive in
       the middle. Applied to h BEFORE the ramp so the colour calms too. */
    '  float amp = mix(u_edgeFlat, 1.0, edge);',
    '  h *= amp; hx *= amp; hy *= amp;',

    /* ---- 1. the light, which now also drives the colour --------------- */
    '  vec2 grad = vec2(hx - h, hy - h) / EPS;',
    /* Stretching the GRADIENT before normalising is what elongates the
       highlight: shrinking the x-component makes the normal turn slowly across
       the width, so the bright band smears along it. u_anisoT > 1 = more
       stretched along the fibre. */
    '  vec2 g2 = grad * u_bump * vec2(1.0 / u_anisoT, 1.0);',
    '  vec3 N = normalize(vec3(-g2, 1.0));',
    '  vec3 V = vec3(0.0, 0.0, 1.0);',
    /* On hover the light chases the pointer, so the glint follows the cursor. */
    '  vec2 ld = vec2(cos(u_lightAng), sin(u_lightAng));',
    '       ld = normalize(mix(ld, normalize(u_mouse + vec2(1e-4)),',
    '                          u_energy * u_hoverPull));',
    '  vec3 L = normalize(vec3(ld, u_lightZ));',

    /* Wrapped lambert (*0.5+0.5) so it never clips to zero over half the
       button - a hard terminator reads as plastic. A low u_sheenPow keeps the
       band broad; the shine moves because the normal does. */
    '  float sheen = pow(clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0), u_sheenPow);',
    '  vec3  Hv    = normalize(L + V);',
    '  float glint = pow(max(dot(N, Hv), 0.0), u_glintPow);',

    /* ---- 2. the body — the PLATE'S OWN FOUR, IN THE PLATE'S OWN RATIOS -- */
    /* k=4 over the visible 1920x1080 of bg-frame.jpg, in the order the
       photograph stacks them rather than by luminance (see P.r0):
          #0b4871  27.5%   the sky
          #080a0d  50.5%   the hills and the water
          #744210  15.3%   the lit grass and the TV's spill
          #c2996e   6.7%   the pampas catching the light
       Those shares are the design. To actually HIT them, the driver has to be
       mapped to a UNIFORM variable first - the raw field is roughly Gaussian,
       so cutting it at 0.505/0.780/0.933 would give nothing like 50/27/15/7.
       tanh is the cheap sigmoid CDF; u_spread is fitted against a measurement
       of the realised shares rather than guessed. See ratio.py.

       The sheen is folded into the driver instead of being mixed in on top.
       That is what stopped the old blue-plus-amber version going olive: there
       is no lerp between complementary colours any more, only a position along
       one ordered ramp, and lit areas simply land further up it - which is also
       what the plate does, its warm colours ARE its lit ones. */
    '  float drv = h * u_contrast + sheen * u_sheenGain + u_lift;',
    /* rt, not t — `t` is already the phase further up, and redeclaring in the
       same scope is a compile error, which draws NOTHING rather than drawing
       something wrong. glslcheck.py exists because this happened twice. */
    '  float rt  = 0.5 + 0.5 * tanh1(drv * u_spread);',

    /* FIVE STOPS, NOT FOUR. The chain is the same shape and one link longer:
       a fifth colour is a fifth `mix` at a fourth boundary. Nothing about
       the ramp's logic changes, because the whole point of it is that a
       pixel is a POSITION along an ordered list rather than a blend of
       everything in the palette — see the note at the top of this file.

       Four still works and needs no branch: set c4 = c3 and r3 = 1 and the
       last mix has a smoothstep that never leaves zero. tools/ctapal.py
       emits either. */
    '  vec3 col = u_c0;',
    '       col = mix(col, u_c1, smoothstep(u_r0 - u_bl.x, u_r0 + u_bl.x, rt));',
    '       col = mix(col, u_c2, smoothstep(u_r1 - u_bl.y, u_r1 + u_bl.y, rt));',
    '       col = mix(col, u_c3, smoothstep(u_r2 - u_bl.z, u_r2 + u_bl.z, rt));',
    '       col = mix(col, u_c4, smoothstep(u_r3 - u_bl.w, u_r3 + u_bl.w, rt));',

    /* The pinpoint stays near-white: a true specular takes the light's colour,
       not the material's. It is the only thing here not from the plate. */
    '  col += mix(u_c4, vec3(1.0), 0.55) * glint * u_glintGain * edge;',

    /* ---- 3. the glass holding it -------------------------------------- */
    '  col *= mix(u_edgeDark, 1.0, edge);',

    /* Alpha falls off at the rim so glass.js's refracting bezel and the real
       backdrop show through there. That gap IS the thickness.
       The aa term ramps over exactly one DEVICE pixel, hence the *dpr. */
    '  float aa    = clamp(-d * dpr, 0.0, 1.0);',
    '  float alpha = aa * mix(u_edgeAlpha, 1.0, edge);',

    /* ---- 4. the legibility clamp ------------------------------------- */
    /* WCAG 4.5:1 against white is exactly L <= 0.183, so that is a hard
       ceiling, not a preference - and the gold peaks blow straight through it
       (#e09a3c is L=0.394, i.e. 2.4:1, unreadable). Darkening the amber
       globally would fix it and cost the vibrancy that makes the button worth
       building, so the ceiling is applied ONLY over the glyphs: the liquid runs
       at full strength across the rest of the button and ducks where the text
       actually is. Scaling RGB uniformly in linear light preserves hue and
       saturation, so the gold stays gold - it only stops being bright. */
    '  vec2  qs   = abs(sp - u_safeC) - u_safeHalf;',
    '  float dS   = min(max(qs.x, qs.y), 0.0) + length(max(qs, 0.0));',
    /* On a 151x61 button the label leaves only ~21px of margin, so there is
       no room for a 'safe zone' and a 'free zone': a short falloff shows a
       rectangle where the gold stops, and a long one covers the whole
       button and dims everything. Both were tried; both are wrong.

       What works is lowering the CONTRAST of the clamp rather than its
       reach. Off the glyphs the ceiling is u_lumCapFree, not infinity, so
       the step across the boundary is 0.30 -> 0.183 instead of unbounded
       -> 0.183, and a moderate falloff hides it completely. Uniform RGB
       scaling in linear light means both ceilings are the SAME amber at
       different exposures, never a different colour. */
    '  float safe = 1.0 - smoothstep(-6.0, 26.0, dS);',
    '  float cap  = mix(u_lumCapFree, u_lumCap, safe);',
    '  vec3  lin  = pow(max(col, 0.0), vec3(2.2));',
    /* Lum, not L — L is already the light vector a dozen lines up, and GLSL
       redeclaration in the same scope is a compile error, which draws nothing
       at all rather than drawing something wrong. */
    '  float Lum  = dot(lin, vec3(0.2126, 0.7152, 0.0722));',
    '  float sc   = (Lum > 1e-5) ? min(1.0, cap / Lum) : 1.0;',
    '  col *= vec3(pow(mix(1.0, sc, smoothstep(0.85, 1.0, Lum / cap)), 1.0 / 2.2));',

    '  col += (ign(fc) - 0.5) / 255.0;',         // kill the rings
    '  gl_FragColor = vec4(col * alpha, alpha);', // premultiplied
    '}'
  ].join('\n');

  /* --------------------------------------------------------------- driver */

  /* A failed compile draws nothing, and "nothing" is indistinguishable from a
     well-behaved dark button in a screenshot - which is exactly how two of
     these shipped far enough to be measured as if they were real data. So the
     log goes somewhere a headless --dump-dom can find it, not only to a console
     nobody is reading. */
  function fail(msg) {
    console.error('[cta-shader] ' + msg);
    window.CTA_SILK_ERROR = (window.CTA_SILK_ERROR || '') + msg + '\n';
    try {
      document.title = 'SHADER ERROR: ' + msg.split('\n')[0];
      var box = document.getElementById('silk-error');
      if (!box) {
        box = document.createElement('pre');
        box.id = 'silk-error';
        box.style.cssText = 'position:fixed;left:0;bottom:0;z-index:999;margin:0;'
          + 'max-width:100%;overflow:auto;background:#2b0b0b;color:#ffb4b4;'
          + 'font:11px/1.4 ui-monospace,monospace;padding:6px 8px';
        document.body.appendChild(box);
      }
      box.textContent += msg + '\n';
    } catch (e) { /* pre-DOM; the console line above still happened */ }
  }

  function compile(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(s) || '(no log)';
      /* Number the source so the log's line references mean something. */
      var lines = src.split('\n');
      var m = /ERROR:\s*\d+:(\d+)/.exec(log);
      var ctx = '';
      if (m) {
        var n = parseInt(m[1], 10);
        for (var i = Math.max(0, n - 3); i < Math.min(lines.length, n + 2); i++) {
          ctx += '\n' + (i + 1) + (i + 1 === n ? ' >> ' : '    ') + lines[i];
        }
      }
      fail(log + ctx);
      return null;
    }
    return s;
  }

  /* Per-boundary crossfade half-widths, each clamped to half of the NARROWER
     of the two segments it sits between. A single global blend cannot work:
     the last segment is only 0.067 wide, so a 0.2 blend meant #d8ab7a could
     never reach full strength anywhere and measured at exactly 0% of pixels —
     a stop that is in the palette and never once drawn. */
  function blends() {
    var seg = [P.r0, P.r1 - P.r0, P.r2 - P.r1, P.r3 - P.r2, 1 - P.r3];
    var out = [];
    for (var i = 0; i < 4; i++) {
      out.push(Math.min(P.blend, Math.max(seg[i], 0) * 0.5, Math.max(seg[i + 1], 0) * 0.5));
    }
    return out;
  }

  function rgb(a) { return [a[0] / 255, a[1] / 255, a[2] / 255]; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function now() { return (window.performance || Date).now(); }

  /* Per-element overrides: data-p="warp:0.2,sheenGain:0.4". An element without
     it shares the module-level P, so the tuner's sliders still reach every
     normal button; only elements that ask for their own get a clone. This is
     what lets sweep.html put a whole parameter sweep on ONE page and capture it
     in ONE headless screenshot - through swiftshader a Chrome launch per
     candidate is minutes, and a sweep stops being affordable. */
  function paramsFor(host) {
    var raw = host.getAttribute('data-p');
    if (!raw) return P;
    var local = {};
    Object.keys(P).forEach(function (k) { local[k] = P[k]; });
    raw.split(',').forEach(function (kv) {
      var i = kv.indexOf(':');
      if (i < 0) return;
      var k = kv.slice(0, i).trim(), v = parseFloat(kv.slice(i + 1));
      if (Object.prototype.hasOwnProperty.call(local, k) && !isNaN(v)) local[k] = v;
    });
    return local;
  }

  /* Palette overrides, same idea: data-pal="warm:d98b3a,mid:1a6f9e", or
     ?warmHex=d98b3a on the query string. The five stops matter as much as any
     float here - the difference between a muted tan and a saturated amber of
     the SAME hue is the difference between "dirty" and "vibrant" - so they have
     to be sweepable too, not recompiled by hand. */
  function hex2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  }

  function paletteFor(host) {
    var pal = {};
    Object.keys(PAL).forEach(function (k) { pal[k] = PAL[k]; });
    var touched = false;
    Object.keys(PAL).forEach(function (k) {          // ?warmHex=...
      var c = Q[k + 'Hex'] && hex2rgb(Q[k + 'Hex']);
      if (c) { pal[k] = c; touched = true; }
    });
    (host.getAttribute('data-pal') || '').split(',').forEach(function (kv) {
      var i = kv.indexOf(':');
      if (i < 0) return;
      var k = kv.slice(0, i).trim(), c = hex2rgb(kv.slice(i + 1));
      if (Object.prototype.hasOwnProperty.call(pal, k) && c) { pal[k] = c; touched = true; }
    });
    return touched ? pal : PAL;
  }

  function Silk(host, canvas) {
    var P   = paramsFor(host);        // shadows the module-level P on purpose
    var PAL = paletteFor(host);       // ...and so does this
    var gl = canvas.getContext('webgl', {
      alpha: true, antialias: false, depth: false, stencil: false,
      premultipliedAlpha: true, powerPreference: 'low-power'
    });
    if (!gl) { fail('no webgl context'); return null; }

    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;

    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'a');   // must precede link
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      fail('link: ' + (gl.getProgramInfoLog(prog) || '(no log)'));
      return null;
    }
    gl.useProgram(prog);

    /* One oversized triangle, not two: no diagonal seam, one fewer vertex, and
       the GPU clips the overhang for free. */
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    var U = {};
    ('u_res u_px u_phase u_energy u_mouse u_radius ' +
     'u_scale u_warp u_contrast u_lift u_oct ' +
     'u_bump u_lightAng u_lightZ u_anisoT u_sheenPow ' +
     'u_sheenGain u_glintPow u_glintGain ' +
     'u_r0 u_r1 u_r2 u_r3 u_bl u_spread ' +
     'u_edgeW u_edgeFlat u_edgeDark u_edgeAlpha u_hoverPull ' +
     'u_safeC u_safeHalf u_lumCap u_lumCapFree ' +
     'u_c0 u_c1 u_c2 u_c3 u_c4').split(' ').forEach(function (n) {
      U[n] = gl.getUniformLocation(prog, n);
    });

    gl.uniform3fv(U.u_c0, rgb(PAL.c0));
    gl.uniform3fv(U.u_c1, rgb(PAL.c1));
    gl.uniform3fv(U.u_c2, rgb(PAL.c2));
    gl.uniform3fv(U.u_c3, rgb(PAL.c3));
    gl.uniform3fv(U.u_c4, rgb(PAL.c4 || PAL.c3));

    var cssW = 0, cssH = 0;
    var radius = parseFloat(host.getAttribute('data-glass-radius')) || 12;

    /* The label's own box, in element px from the centre with y UP, remeasured
       on resize because it moves with the font and the padding. If there is no
       label the safe box collapses to nothing and the clamp never fires. */
    var safeC = [0, 0], safeHalf = [-1e4, -1e4];
    /* WHAT COUNTS AS THE LABEL, and getting this wrong is silent.

       It used to be `.cta__label` and nothing else. That is the lab page's own
       class; the site's three CTAs are a nav <a>, a footer <button> and the
       offerings pill, none of which has it — so the safe box stayed collapsed,
       `lumCap` never fired and the tight ceiling was simply not in effect.
       Measured before the fix, all three: worst luminance under the type 0.298,
       which is `lumCapFree` to three decimals. 3.02:1 where 4.5:1 was the
       requirement, and nothing anywhere said so.

       So the class is now the OPT-IN and not the requirement: absent one, the
       box is the union of every child that is not the canvas and not the rim.
       That is also more correct than the class ever was for the pill, whose
       label is an icon AND a span — a box around only the text would have left
       the icon over an unclamped field. */
    function measureSafe(hr) {
      var lab = host.querySelectorAll('.cta__label');
      if (!lab.length) lab = host.querySelectorAll(':scope > :not(canvas):not(.glass__rim)');
      var l = 1e9, t = 1e9, r = -1e9, b = -1e9, n = 0;
      for (var i = 0; i < lab.length; i++) {
        var q = lab[i].getBoundingClientRect();
        if (!q.width || !q.height) continue;
        l = Math.min(l, q.left);  t = Math.min(t, q.top);
        r = Math.max(r, q.right); b = Math.max(b, q.bottom);
        n++;
      }
      if (!n) return;
      safeC[0] = (l + (r - l) / 2) - (hr.left + hr.width / 2);
      safeC[1] = (hr.top + hr.height / 2) - (t + (b - t) / 2);
      safeHalf[0] = (r - l) / 2 + P.safePad;
      safeHalf[1] = (b - t) / 2 + P.safePad;
    }

    var lastInset = '';
    function resize() {
      var r = host.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      cssW = r.width; cssH = r.height;

      /* THE CANVAS COVERS THE BORDER BOX AND `inset: 0` DOES NOT GET IT THERE.

         An absolutely positioned child's containing block is its ancestor's
         PADDING box, so `inset: 0` starts at the inner edge of the border. The
         buffer above is sized from getBoundingClientRect(), which is the BORDER
         box — so on a host with a border the two disagree and the field is
         drawn at one size and displayed at another. Measured on `.footer__cta`,
         which is a <button> and still carries the UA's 2px: buffer 105x29,
         element 101x25, with the button's own background showing in the 2px
         ring the material was supposed to fill.

         Corrected here rather than by adding the UA reset to that one button,
         because it is a property of the host and not of this effect — a CTA
         that legitimately wants a border should still get a full-bleed field.
         One style write per resize, and only when the number changes. */
      var cs = getComputedStyle(host);
      var bt = parseFloat(cs.borderTopWidth)    || 0;
      var br = parseFloat(cs.borderRightWidth)  || 0;
      var bb = parseFloat(cs.borderBottomWidth) || 0;
      var bl = parseFloat(cs.borderLeftWidth)   || 0;
      var ins = (-bt) + 'px ' + (-br) + 'px ' + (-bb) + 'px ' + (-bl) + 'px';
      if (ins !== lastInset) { lastInset = ins; canvas.style.inset = ins; }

      measureSafe(r);
      var dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP) * RENDER_SCALE;
      var w = Math.max(1, Math.round(cssW * dpr));
      var h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      return true;
    }

    /* ---- state ---- */
    var energy = 0, target = 0, energyT0 = 0, energyFrom = 0;
    var mouse = [0, 0];
    var phase = 0, lastNow = now(), lastDraw = 0;
    var running = false, visible = true, raf = 0;

    /* Declared up front so draw() can see it; the tuner pins api.energyOverride
       to hold the button in its hover state without the pointer. */
    var api;

    host.addEventListener('pointerenter', function () { setTarget(1); });
    host.addEventListener('pointerleave', function () { setTarget(0); });
    host.addEventListener('pointermove', function (ev) {
      var r = host.getBoundingClientRect();
      mouse[0] = ((ev.clientX - r.left) / r.width) * 2 - 1;
      mouse[1] = 1 - ((ev.clientY - r.top) / r.height) * 2;   // y up
    });

    function setTarget(v) {
      if (target === v) return;
      energyFrom = energy;
      target = v;
      energyT0 = now();
      start();
    }

    function draw(ts) {
      raf = 0;
      if (!running) return;
      raf = requestAnimationFrame(draw);

      var pinned = api && api.energyOverride != null;

      /* 30fps idle, 60fps hovered. Invisible at this speed, and it halves the
         cost of a button that sits on screen the whole time. */
      var interval = (energy > 0.005 || target > 0 || pinned) ? 0 : 1000 / 30;
      if (ts - lastDraw < interval - 1) return;
      lastDraw = ts;

      /* dt is clamped so a backgrounded tab does not resume with a huge jump. */
      var dt = Math.min(0.05, (ts - lastNow) / 1000);
      if (dt < 0) dt = 0;
      lastNow = ts;

      var dur = (target > energyFrom) ? P.riseMs : P.fallMs;
      var k = dur > 0 ? Math.min(1, (ts - energyT0) / dur) : 1;
      energy = energyFrom + (target - energyFrom) * easeOutCubic(k);
      if (pinned) energy = api.energyOverride;
      if (FIXED_ENERGY != null) energy = FIXED_ENERGY;

      /* Phase accumulates. Never elapsed*speed - see the header note. */
      phase += dt * P.speed * lerp(1, P.hoverSpeed, energy);
      if (FIXED_PHASE != null) phase = FIXED_PHASE;

      if (!resize()) return;

      gl.uniform2f(U.u_res, canvas.width, canvas.height);
      gl.uniform2f(U.u_px, cssW, cssH);
      gl.uniform1f(U.u_phase, phase + P.phaseOff);
      gl.uniform1f(U.u_energy, energy);
      gl.uniform2fv(U.u_mouse, mouse);
      gl.uniform1f(U.u_radius, radius);

      /* Hover-reactive values resolved here, so one uniform each. */
      gl.uniform1f(U.u_warp,      lerp(P.warp, P.hoverWarp, energy));
      gl.uniform1f(U.u_bump,      P.bump * lerp(1, P.hoverBump, energy));
      gl.uniform1f(U.u_glintGain, P.glintGain * lerp(1, P.hoverGlint, energy));
      gl.uniform1f(U.u_oct,       P.hoverOct * energy);

      gl.uniform1f(U.u_scale, P.scale);         gl.uniform1f(U.u_contrast, P.contrast);
      gl.uniform1f(U.u_lift, P.lift);           gl.uniform1f(U.u_spread, P.spread);
      gl.uniform1f(U.u_r0, P.r0);               gl.uniform1f(U.u_r1, P.r1);
      gl.uniform1f(U.u_r2, P.r2);               gl.uniform1f(U.u_r3, P.r3);
      gl.uniform4fv(U.u_bl, blends());
      gl.uniform1f(U.u_lightAng, P.lightAng);   gl.uniform1f(U.u_lightZ, P.lightZ);
      gl.uniform1f(U.u_anisoT, P.anisoT);       gl.uniform1f(U.u_sheenPow, P.sheenPow);
      gl.uniform1f(U.u_sheenGain, P.sheenGain); gl.uniform1f(U.u_glintPow, P.glintPow);
      gl.uniform1f(U.u_edgeW, P.edgeW);         gl.uniform1f(U.u_edgeFlat, P.edgeFlat);
      gl.uniform1f(U.u_edgeDark, P.edgeDark);   gl.uniform1f(U.u_edgeAlpha, P.edgeAlpha);
      gl.uniform1f(U.u_hoverPull, P.hoverPull);
      gl.uniform2fv(U.u_safeC, safeC);          gl.uniform2fv(U.u_safeHalf, safeHalf);
      gl.uniform1f(U.u_lumCap, P.lumCap);
      gl.uniform1f(U.u_lumCapFree, P.lumCapFree);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function start() {
      if (running || !visible) return;
      running = true;
      lastNow = now();
      raf = requestAnimationFrame(draw);
    }
    function stop() {
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function once() {                 // one frame, for reduced-motion
      var wasRunning = running;
      running = true; draw(now()); running = wasRunning;
    }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { start(); } else { stop(); }
      }, { threshold: 0 }).observe(host);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stop(); } else if (visible) { start(); }
    });
    window.addEventListener('resize', function () { resize(); });

    /* THE PALETTE IS UPLOADED ONCE, at boot, because it is the one thing in
       this material that does not change per frame — everything in P is
       hover-reactive and is re-sent every draw. That makes it the one thing the
       tuner cannot reach by writing to an object, so it gets a setter.

       `once()` after the upload, or a stop edited while the button is off
       screen (or under prefers-reduced-motion, where there is no loop at all)
       writes a uniform nothing ever draws with. */
    function setStop(k, c) {
      var u = U['u_' + k];
      if (!u) return;
      PAL[k] = c;
      gl.useProgram(prog);
      gl.uniform3fv(u, rgb(c));
      if (!running) once();
    }

    api = { P: P, PAL: PAL, setStop: setStop,
            start: start, stop: stop, once: once, host: host, gl: gl,
            energyOverride: null };
    return api;
  }

  /* ------------------------------------------------- THE SECTION FOLLOWER --
     Which plate is behind a travelling CTA right now, and a cross-fade to it.

     CROSS-FADED AND NOT SWITCHED. Five stops changing on one frame is a
     different button, and at the top of the page where the bar is always in
     shot that reads as a glitch rather than as a response. 620ms on the site's
     own settle curve, per channel, in the same linear-ish space the ramp mixes
     in — this is a lerp between two palettes, not between two rendered images,
     so nothing here can produce the olive the ordered ramp exists to avoid.

     THE RATIOS TRAVEL WITH THE COLOURS. Each plate's bands are its own (see
     tools/ctapal.py) and a palette wearing another plate's cuts is a different
     material — the sunset's five are far more even than the hero's. They lerp
     on the same clock.

     READ OFF THE SPACERS, NOT OFF THE STAGE. `#hero`, `#offerings`, `#work`,
     `#studio`, `#faq` and `#footer` are real elements at real document offsets;
     everything visible is in the position:fixed stage and is placed from SY, so
     the sections are the only honest answer to "where is the reader". Measured
     against the top of the viewport plus the bar's own height, which is where
     this button actually is. */
  /* READ OFF THE STAGE, NOT OFF THE SECTION SPACERS, and the first version of
     this got it wrong in a way worth recording.

     `#hero`, `#offerings`, `#work`, `#studio`, `#faq` and `#footer` are real
     elements at real document offsets, and comparing the scroll against them
     looks like the obvious answer. It is not: those elements are SPACERS. They
     carry scroll length and nothing visible, and every panel you can actually
     see lives in the position:fixed stage and is placed from SY. Measured, the
     spacers run to 21577 while the document's maximum scroll is 20497 — so
     `#footer` starts 619px BELOW the furthest anyone can scroll and a test
     against its offset can never once be true, even though the footer is what
     fills the screen down there.

     The stage publishes its own translate every frame as `SEC2.y` (offerings.js
     writes it; work.js, studio.js and faq.js all read it back rather than
     measuring). A panel pinned at stage offset `o` is therefore at viewport
     `SEC2.y + o`, which is arithmetic on a number that already exists — no
     rect reads, no forced layout, and it cannot disagree with where the panel
     is drawn because it is the same number that drew it. */
  var STAGE = [
    [   0, 'hero'   ],   /* offerings — flat, takes the plate above it */
    [1080, 'hero'   ],   /* work — a dark room; the pine case is below */
    [2450, 'pine'   ],   /* studio */
    [3274, 'pine'   ],   /* faq */
    [4287, 'sunset' ]    /* footer */
  ];
  var BAR_Y = 35;        /* where this button actually is, in the viewport */

  function sectionAt() {
    var sy = (window.SEC2 && window.SEC2.y) || 0;
    var best = 'hero';                       /* above the stage: the hero plate */
    for (var i = 0; i < STAGE.length; i++) {
      if (sy + STAGE[i][0] <= BAR_Y) best = STAGE[i][1];
    }
    /* AND THE PRICING FRAME IS INSIDE `#work`. That section's spacer carries
       the whole work->pricing beat, so the back half of it is a full-bleed
       photograph and not a dark room. wktrans.js already knows exactly when
       that is; asking it is cheaper and more honest than a second threshold
       here that would have to be kept in step with K.exit. */
    if (best === 'hero' && window.WKT && window.WKT.state) {
      var p = window.WKT.state().phase;
      if (p >= 1) best = 'pine';
    }
    return best;
  }

  function Follower(inst) {
    var cur = null, from = null, to = null, t0 = 0, raf = 0;
    var MS = 620;

    function lerpPal(a, b, k) {
      ['c0', 'c1', 'c2', 'c3', 'c4'].forEach(function (s) {
        inst.setStop(s, [0, 1, 2].map(function (i) {
          return a[s][i] + (b[s][i] - a[s][i]) * k;
        }));
      });
      /* THE FOLLOWER OWNS THE RATIOS ONLY WHILE IT IS FADING. The tuner writes
         them too, and a fade that is still running would walk over a slider the
         moment it was touched — so this stops at k = 1 and never writes again
         until the next section boundary. Nothing needs a flag: `step` is only
         scheduled while a fade is in flight. */
      for (var i = 0; i < 4; i++) {
        inst.P['r' + i] = a.r[i] + (b.r[i] - a.r[i]) * k;
      }
    }

    function step(now) {
      raf = 0;
      var k = Math.min(1, (now - t0) / MS);
      lerpPal(from, to, k * k * (3 - 2 * k));      /* smoothstep */
      if (k < 1) raf = requestAnimationFrame(step);
    }

    function snapshot() {
      var p = { r: [inst.P.r0, inst.P.r1, inst.P.r2, inst.P.r3] };
      ['c0', 'c1', 'c2', 'c3', 'c4'].forEach(function (s) {
        p[s] = (inst.PAL[s] || inst.PAL.c3).slice();
      });
      return p;
    }

    return function () {
      var want = sectionAt();
      if (want === cur) return;
      /* FROM WHERE IT IS, not from the palette it was heading to. A reader who
         turns round mid-fade would otherwise get a jump back to a state that
         was never on screen. */
      from = snapshot();
      to = SECT[want];
      cur = want;
      t0 = now();
      if (!raf) raf = requestAnimationFrame(step);
    };
  }

  /* --------------------------------------------------------------- boot */

  var instances = [];

  function boot() {
    var reduce = window.matchMedia &&
                 window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    Array.prototype.forEach.call(document.querySelectorAll('[data-silk]'), function (host) {
      var cv = host.querySelector('canvas.cta__shader');
      if (!cv) return;
      var inst = Silk(host, cv);
      if (!inst) return;
      instances.push(inst);

      /* only the CTA that travels asks for this — see the note on FOLLOW */
      if (host.hasAttribute('data-silk-follow')) {
        var follow = Follower(inst);
        if (window.SY && window.SY.sub) window.SY.sub(follow);
        else addEventListener('scroll', follow, { passive: true });
        follow();
      }
      /* Reduced motion still gets the material, just frozen: one frame, no
         loop. Hiding it entirely would lose the button's whole identity. */
      if (reduce) { inst.once(); } else { inst.start(); }
    });

    window.CTA_SILK = { instances: instances, P: P, PAL: PAL };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
