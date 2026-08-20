/* ============================================================================
   THE SECOND ENVELOPE — the front that eats the formed pricing frame.

   The same effect that eats the hero, welded to a different edge. `shader.js`
   owns the picture and this owns the bookkeeping, and the split is where it is
   for a reason: the two drivers are genuinely different code, not a missed
   abstraction.

     hero                              pricing
     welded to .sec2's top             welded to .studio's top
     creeps 0.20 of raw page scroll    creeps 0.10 NET against a stage at 0.60
     normalised against vh * 1200/1080 normalised against the front's own row
     zoom recedes 1 -> 0.9298          zoom settles 1.08 -> 1.00
     canvas UNDER the next section     canvas ABOVE the stage (see work.css)

   What is identical is the shader and every uniform in it, and those come from
   `window.ENVKIT`: VERT, FRAG, BIAS, BAKE, the live parameter table, the
   darkening figure, and the lead. Nothing else is shared and nothing is
   imported as a function, because every function in shader.js is closed over
   the hero canvas's GL context.

   THE GL RIG BELOW IS A TRANSCRIPTION of shader.js's boot(), which is 175 lines
   of context plumbing carrying no hero-specific decision at all: compile, one
   full-screen triangle, the curve LUT, the per-frame bias line, the baked field
   texture, the resize. It is duplicated rather than lifted out of shader.js
   deliberately — lifting it would restructure the file that carries run 3's
   verbatim uniforms and the hero's measured 0-diff behaviour, to share code
   that has not changed since it was written. If either copy ever does change,
   the other has to change with it, and both ends say so.

   THE CLOCK IS NOT READ BACK OFF THE STAGE. The front's position is derived
   from SY.y and the layout figures work.js publishes through WK_BEAT(), never
   from the stage's own transform. scroll.js says why: a value read back off a
   moving element carries the easing lag, so the front would separate from the
   edge it is welded to by exactly that lag on every fast drag. The hero derives
   `offTop` from a cached document offset for the same reason.
   ==========================================================================*/
(function () {
var cvEl = document.getElementById('pxenv');
if (!cvEl || !cvEl.getContext) return;
var KIT = window.ENVKIT;
if (!KIT) { console.warn('[pxenv] no ENVKIT — shader.js did not export'); return; }
if (!window.SY || !window.WK_BEAT) { console.warn('[pxenv] no clock'); return; }

var cv = cvEl, P = KIT.P, SY = window.SY;
var gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false });
if (!gl) { console.warn('[pxenv] no webgl — the pricing frame simply leaves'); return; }

/* ---------------------------------------------------------------- the rig --
   Transcribed from shader.js's boot(). See the header. */
function compile(type, src, label) {
  var s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    console.error('[pxenv] ' + label + ':', gl.getShaderInfoLog(s));
  return s;
}
function link(vsrc, fsrc, label) {
  var pr = gl.createProgram();
  var vs = compile(gl.VERTEX_SHADER, vsrc, label + ' vert');
  var fs = compile(gl.FRAGMENT_SHADER, fsrc, label + ' frag');
  gl.attachShader(pr, vs); gl.attachShader(pr, fs);
  gl.bindAttribLocation(pr, 0, 'a_position');
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS))
    console.error('[pxenv] ' + label + ' link:', gl.getProgramInfoLog(pr));
  gl.deleteShader(vs); gl.deleteShader(fs);
  return pr;
}

var deriv = gl.getExtension('OES_standard_derivatives');
if (!deriv) console.warn('[pxenv] no OES_standard_derivatives — crumb AA is approximate');

var prog     = link(KIT.VERT, KIT.FRAG, 'main');
var biasProg = link(KIT.VERT, KIT.BIAS, 'bias');
var bakeProg = link(KIT.VERT, KIT.BAKE, 'bake');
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
 'part1','part2','part3','part4','part5','part6','part7','part8','part9',
 'part10','part11','dev','part12','pers','ab','p2']
  .forEach(function (n) { U[n] = gl.getUniformLocation(prog, 'u_' + n); });

var UB = {};
['bb0','bridge','bsway','blead','bjump','btear'].forEach(function (n) {
  UB[n] = gl.getUniformLocation(biasProg, 'u_' + n);
});
var uBake = gl.getUniformLocation(bakeProg, 'u_bake');

/* half float where it exists: the r channel is multiplied by devAmp to warp the
   front, and 8 bits would quantise the boundary into 1.35px terraces */
var halfExt = gl.getExtension('OES_texture_half_float');
gl.getExtension('OES_texture_half_float_linear');
var FIELD_TYPE = halfExt ? halfExt.HALF_FLOAT_OES : gl.UNSIGNED_BYTE;

var fieldTex = gl.createTexture(), fieldFbo = gl.createFramebuffer();
var fieldW = 0, fieldH = 0;
var biasTex  = gl.createTexture(), biasFbo  = gl.createFramebuffer();
var biasW = 0;

function biasSize(w) {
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

function drawBias(w, h, s, t, pp) {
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

function bakeFields(w, h, s) {
  if (w === fieldW && h === fieldH) return;     // only on a real resize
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

/* the falloff curve, 256x1 LUMINANCE — solving a bezier for y-of-x per pixel
   would cost ~50 ops on several million pixels to evaluate something that only
   changes when a handle is dragged */
var CURVE_N = 256, curveBuf = new Uint8Array(CURVE_N);
var curveTex = gl.createTexture();
function curveAt(t) {
  var m = 1 - t;
  return [3*m*m*t*P.curveX1 + 3*m*t*t*P.curveX2 + t*t*t,
          m*m*m + 3*m*m*t*P.curveY1 + 3*m*t*t*P.curveY2];
}
function uploadCurve() {
  var N = 1024, xs = new Float32Array(N+1), ys = new Float32Array(N+1), i;
  for (i = 0; i <= N; i++) { var b = curveAt(i/N); xs[i] = b[0]; ys[i] = b[1]; }
  var j = 0;
  for (var k = 0; k < CURVE_N; k++) {
    var x = k/(CURVE_N-1);
    while (j < N-1 && xs[j+1] < x) j++;
    var span = xs[j+1] - xs[j];
    var f = span > 1e-9 ? (x - xs[j])/span : 0;
    curveBuf[k] = Math.max(0, Math.min(255, Math.round((ys[j] + (ys[j+1]-ys[j])*f)*255)));
  }
  gl.bindTexture(gl.TEXTURE_2D, curveTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, CURVE_N, 1, 0,
                gl.LUMINANCE, gl.UNSIGNED_BYTE, curveBuf);
}
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, curveTex);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
gl.uniform1i(gl.getUniformLocation(prog, 'u_curve'),  0);
gl.uniform1i(gl.getUniformLocation(prog, 'u_fields'), 1);
gl.uniform1i(gl.getUniformLocation(prog, 'u_bias'),   2);
uploadCurve();

/* ------------------------------------------------------------- the clock --
   Layout figures, refreshed the same way work.js refreshes them. Cached rather
   than read per frame: they change on resize and on nothing else. */
var B = window.WK_BEAT();
function remeasure() { B = window.WK_BEAT(); }
addEventListener('resize', function () {
  /* after work.js's own resize handler has re-run budget(); one frame late is
     harmless because the numbers are only used to derive a position that is
     itself re-derived every frame */
  requestAnimationFrame(remeasure);
}, { passive: true });
addEventListener('load', remeasure, { passive: true });

var pxScale = 1, start = performance.now(), raf = 0;
var lastT = 0, retired = false, lastState = null;

function resize() {
  var cssW = cv.clientWidth  || window.innerWidth;
  var cssH = cv.clientHeight || window.innerHeight;
  var dpr  = Math.min(window.devicePixelRatio || 1, 2);
  var rw = Math.max(1, Math.round(cssW*dpr));
  var rh = Math.max(1, Math.round(cssH*dpr));
  /* THE ENVELOPE'S BUDGET, NOT THE HERO'S. `P` is shader.js's live table and
     `pxBudget` sizes the hero; this pass is the worst band on the page and can
     afford far less. Falls back when unset, so reference.html is untouched. */
  var budget = P.pxBudgetEnv != null ? P.pxBudgetEnv : P.pxBudget;
  var k  = Math.min(1, Math.sqrt(budget*1e6 / Math.max(1, rw*rh)));
  var w  = Math.max(1, Math.round(rw*k));
  var h  = Math.max(1, Math.round(rh*k));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w; cv.height = h;
    gl.viewport(0, 0, w, h);
  }
  pxScale = w/Math.max(cssW, 1);
  bakeFields(w, h, pxScale);
}

/* ---------------------------------------------------------------- the beat --
   Everything below is derived, and this is the derivation in full.

   envT is how far into the beat the eased scroll is — the same `over` past the
   same `held` the pin ends on, so this and work.js cannot disagree about where
   the beat begins.

   studio's top starts at B.open (the splice less the work panel's offset, 1370
   design px) and the stage carries it up at B.rate — the scroll's own rate while it
   is arriving, which is what the first pairing does and what 0.60 got wrong — so

       stTop  = B.open - B.rate * envT
       frontY = stTop - gap

   frontY therefore starts at B.start (1080 at the shipped numbers, i.e. the
   pricing frame's own bottom edge) and passes 0 when the front reaches the
   screen top. raw normalises against exactly that, so raw = 1 is the front
   landing rather than a number chosen to look right.

   And the fade falls out of the same geometry: at raw = 1 the front still has
   its whole lead left to travel before studio's top reaches the screen top,
   because frontY is (stTop - gap) and passes -gap precisely there. Spending the
   fade over that distance puts alpha at 0 on the same frame studio arrives —
   one boundary, with the envelope finished, the frame hidden, the canvas retired
   and studio landed all at the same scroll position. P.fadeLen is not read, for
   the reason shader.js records. */
function beatAt(y) {
  /* THE ORIGIN IS WORK.JS'S LIVE ONE, NOT `B.held`.

     `held` is where the pin ends at layout time and it used to be where the
     envelope opened too. It is not any more: under data-tr the beat is a clock
     and the envelope rebases onto the scroll the pop actually landed at, so the
     opening moves with the reader's speed. Measuring from `held` here while
     work.js measured from the pop put the shader and work.js's own black plate
     on two different clocks — the plate ate from the bottom on a hard straight
     edge and the shader, whose envT was still 0, drew nothing over it.

     Read per frame rather than cached with B: it is one number and it changes
     once per beat, at a moment no remeasure() is scheduled for. */
  var origin = window.WK_ENVAT ? window.WK_ENVAT() : B.held;
  var envT = y - B.pinStart - origin;
  if (envT < 0) envT = 0;
  if (envT > B.len) envT = B.len;
  var gap    = B.gap;
  var stTop  = B.open - B.rate * envT;
  var frontY = stTop - gap;
  var raw    = B.start > 0 ? 1 - frontY/B.start : 0;
  if (raw < 0) raw = 0; else if (raw > 1) raw = 1;
  /* the same half-pixel threshold the hero needs, and for the same reason: the
     figures come from a laid-out box and a design constant, which cannot agree
     to the bit, and creepTaper 0.05 makes pow(4p(1-p), 0.05) already 0.607 at
     p = 1e-5 — the lead and lag would come up to 60% strength before the beat
     had moved at all */
  if (raw * B.start < 0.5) raw = 0;
  return { envT: envT, frontY: frontY, stTop: stTop, gap: gap, raw: raw };
}

/* THE PARK SIGNAL, and it is checked BEFORE the loop re-arms itself.

   `cnvrt:hold` is the side panel opening (sidepanel.js), broadcast the way
   offerings.js broadcasts `cnvrt:cons`. It is the same instruction the
   visibilitychange handlers elsewhere on this page act on — stop drawing, keep
   your state, resume where you were — and this band is where it is worth the
   most: measured over 13547..14957 the envelope costs 60.09 ms/tick of GPU
   against 19.33 of main, the most expensive stretch on the page. None of it is
   visible through a 34px backdrop blur.

   Dropping the rAF rather than early-returning inside it, because the whole
   point is to stop asking for frames — an early return still wakes the module
   sixty times a second to decide it has nothing to do. park() as well as the
   cancel, so the compositor drops the full-viewport layer too, exactly as the
   note on park() below describes. */
var HELD = false;
addEventListener('cnvrt:hold', function () {
  HELD = true;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  park();
});
addEventListener('cnvrt:release', function () {
  HELD = false;
  if (!raf) raf = requestAnimationFrame(draw);
});

function draw(now) {
  if (HELD) { raf = 0; return; }
  raf = requestAnimationFrame(draw);

  var st = beatAt(SY.y);
  lastState = st;
  var raw = st.raw, frontY = st.frontY;

  /* NOT DRAWING AT ALL until the beat opens, and the gate comes BEFORE resize():
     parked, the canvas is display:none, so measuring it would be a layout read
     taken every frame of the whole page above this to size something about to
     draw nothing. The pricing frame forms under an inert canvas. */
  if (raw <= 0) { park(); return; }
  unpark();
  resize();
  var s = pxScale, vh = window.innerHeight;

  var p = Math.pow(raw, P.ease);
  /* straight onto the front's own row: gl_FragCoord has y = 0 at the BOTTOM of
     the canvas, so a boundary at canvas row frontC sits (cssH - frontC) up */
  var base  = (vh - frontY)*s;
  var t     = ((now - start)/1000) % 1200;
  var alpha = 1;
  if (raw >= 1 && st.gap > 0)
    alpha = 1 - Math.min(1, Math.max(0, (-frontY)/st.gap));
  if (alpha <= 0) { park(); return; }

  drawBias(cv.width, cv.height, s, t, p);

  /* TRANSCRIBED VERBATIM from shader.js's own upload. Not one value here is
     this envelope's own — the picture is identical and the parameter table is
     the same live object. If a uniform moves there it moves here. */
  gl.uniform4f(U.scene, cv.width, cv.height, t, base);
  gl.uniform4f(U.prog,  p, alpha, P.grainRate, P.dither);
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

  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* PARKED, not merely transparent. Outside the beat this canvas covers the whole
   viewport and would clear and re-upload 24 uniform vectors a frame to draw
   nothing, over a composited full-screen layer — the same reason #env retires at
   its own boundary. `display:none` rather than opacity, so the compositor drops
   the layer as well as the draw. Reversible: the rAF keeps running and costs one
   subtraction per frame to decide. */
function park() {
  if (retired) return;
  retired = true;
  cv.style.display = 'none';
}
function unpark() {
  if (!retired) return;
  retired = false;
  cv.style.display = '';
  resize();
}
park();

raf = requestAnimationFrame(draw);

/* the same shape the other modules publish: PXE.state() for the probes */
window.PXE = {
  state: function () {
    var st = lastState || beatAt(SY.y);
    return { envT: +st.envT.toFixed(2), frontY: +st.frontY.toFixed(2),
             studioTop: +st.stTop.toFixed(2), gap: +st.gap.toFixed(2),
             raw: +st.raw.toFixed(5),
             alpha: st.raw >= 1 && st.gap > 0
                    ? +(1 - Math.min(1, Math.max(0, (-st.frontY)/st.gap))).toFixed(5)
                    : (st.raw > 0 ? 1 : 0),
             live: !retired,
             /* the fifth WebGL context this page asks for. If a browser
                refuses or drops it the envelope silently does not draw, and
                nothing else says so — which is why work.js hides studio
                itself rather than trusting the black to cover it. */
             glAlive: !!gl && !gl.isContextLost(),
             beat: B };
  },
  tune: function (o) { for (var k in o) P[k] = o[k]; uploadCurve(); }
};
})();
