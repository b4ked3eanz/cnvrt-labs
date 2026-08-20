/* ============================================================================
   THE HUD LENS — the footer's `hud piece 1` projected through a barrel lens.

   demon.md §4.5, ported. Raw WebGL, no three.js, deliberately: the HUD is the
   footer's structure and has no business waiting on a 766KB bundle to appear.

   The lens is a barrel projection done by INVERSE mapping — for each output
   pixel, which part of the flat frame lands here:

     r' = r * edge / (1 + k1*r^2 + k2*r^4)

   DIVIDING (not multiplying) is what makes the sheet concave: interior pixels
   sample from further out, so the middle recedes and the surface bends away
   into the screen. `edge` anchors the frame's CORNER radius (rc2 = 1+(fh/fw)^2)
   rather than its edge midpoints, because a concave map pushes content outward
   and anchoring the midpoints would fling the corners off screen. `uR2Max`
   clamps r^2 at the polynomial's turnover — past that peak the mapping folds
   and the corners mirror themselves.

   TWO THINGS DIFFER FROM demon.md, and both are recorded in
   ref/starfield-plan.md:

   1. ONE PASS, NOT TWO, AND THE PLATE IS THE FULL COCKPIT.

      demon.md crossfades a REST plate into a FULL plate (455:4267 -> 455:4528),
      both through this lens. Figma `963:5052` has one `hud piece 1` and no FULL
      to cross to, so this shipped texturing that bracket — the artwork the
      flat SVG already draws — and the hover state had the wipe, the flare
      ring, the settle scale and the yaw with no instrument under them.

      455:4528 is now carried by ftr-hudfull.js and IS the plate. There is still
      only one pass, because run 4's rest state is the flat DOM bracket rather
      than a second texture: footer.css fades it out on `html.ftr-hud` while
      `open` wipes the cockpit on, which is demon.md's REST -> FULL with the
      rest half kept in the DOM. Two textures crossfaded in the shader would
      have doubled the fetches in `samp()`, which the CA and split taps already
      call several times per pixel, for a state that is only in flight for a
      quarter of a second.

      At open = 0 uFade is 0, the pass is skipped, and this module issues no GL
      calls whatsoever — unchanged, and the reason the plate swap is free at
      rest.

   2. uFrame COMES FROM THE HUD ELEMENT'S MEASURED SCREEN RECT, not from
      (box/1920) * canvas. demon.md's canvas WAS the 1920 design frame; this one
      is the viewport and the panel is a 1920 box inside it. Measuring the rect
      is what registers the lens artwork exactly on top of the flat SVG it
      replaces, which is the whole reason the handover is invisible.
   ==========================================================================*/
(function () {
var cv = document.getElementById('ftrLens');
var hudEl = document.getElementById('footHud');
var ctaEl = document.getElementById('footCta');
var col = document.getElementById('footCol');
if (!cv || !hudEl || !col) return;

var NS = 'http://www.w3.org/2000/svg';
/* THE PLATE'S DESIGN BOX inside the 1920x1080 frame.

   [46,68,1839,976] is `hud piece 1` (963:5054), the small centre bracket, and
   is the same box demon.md's REST plate carries. That is what this lens used to
   texture, and texturing the artwork the flat SVG already draws is why the
   handover was invisible - and also why the hover state had the wipe, the
   flare and the yaw but no instrument to run them on.

   [35.5,63,1849,954] is 455:4528, the FULL cockpit, in the SAME 1920x1080
   frame. `uFrame` is derived from #footHud's measured screen rect scaled by
   this box (see the header), so switching plates is switching this constant and
   nothing else - there is no second registration to keep in step.

   The flat bracket does not need hiding by this file: footer.css already takes
   `.footer__hud` to opacity 0 on `html.ftr-hud` over .26s, which was written for
   the invisible handover and serves the visible one unchanged. Without it the
   bracket would sit under the cockpit's own centre group and double it. */
var BOX = window.CNVRT_HUD_FULL ? [35.5, 63, 1849, 954] : [46, 68, 1839, 976];

var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var dirty = true;

/* Lens values, dialled on a tuning panel that no longer exists and then frozen.
   The keys are the control names they were set with, so the mappings below
   still read against those numbers: a=FOV, b=corner/k2, th=threshold, bl=blur,
   ca=chroma, sp=split, gw=glow, op=opacity. */
var st = { a: 60, b: 0, th: 13, bl: 65, ca: 56, sp: 36, gw: 95, op: 65 };

var gl = null;
try {
  gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false }) ||
       cv.getContext('webgl',  { alpha: true, antialias: false, depth: false });
} catch (e) {}
if (!gl) return;
var GL2 = (typeof WebGL2RenderingContext !== 'undefined') && (gl instanceof WebGL2RenderingContext);

var VS = 'attribute vec2 aP;varying vec2 vUv;' +
         'void main(){vUv=aP*0.5+0.5;gl_Position=vec4(aP,0.0,1.0);}';

var FS = 'precision highp float;varying vec2 vUv;uniform sampler2D uTex;' +
  'uniform vec2 uRes,uCentre;uniform vec4 uFrame;' +
  'uniform float uK1,uK2,uNorm,uEdge,uR2Max,uRC,uBlur,uCA,uSplit;' +
  'uniform float uFall,uGlow,uGlowLod,uOpacity,uFade,uReveal,uRing,uScale;' +
  /* one radial sample. Outside the flat frame there is nothing to bend into
     view, so it contributes zero rather than clamping a smeared edge pixel. */
  'vec4 tap(vec2 dir,float scl,float bias){' +
  ' vec2 f=((uCentre+dir*scl*uNorm)-uFrame.xy)/uFrame.zw;' +
  ' if(f.x<0.0||f.x>1.0||f.y<0.0||f.y>1.0) return vec4(0.0);' +
  ' return texture2D(uTex,f,bias);}' +
  'void main(){' +
  /* y measured DOWN, so canvas space matches both the DOM rects the uniforms
     come from and the texture rows as uploaded */
  ' vec2 px=vec2(vUv.x*uRes.x,(1.0-vUv.y)*uRes.y);' +
  ' vec2 c=(px-uCentre)/uNorm;' +
  ' float r2r=dot(c,c), rnw=sqrt(r2r)/uRC;' +
  /* The forming wipe. Sweeping uReveal outward draws the HUD on from the
     vanishing point instead of cross-fading it, which is what makes it read as
     an instrument booting rather than an image appearing. */
  ' float rv=1.0-smoothstep(uReveal-0.12,uReveal,rnw);' +
  ' if(rv<=0.002) discard;' +
  /* Clamped for MONOTONICITY, not for looks. r/(1+k1r^2+k2r^4) rises, peaks,
     then falls; past that peak the inverse mapping folds and the corners mirror
     themselves. uR2Max is the peak, so beyond it the scale freezes. */
  ' float r2=min(r2r,uR2Max);' +
  ' float base=uScale*uEdge/(1.0+uK1*r2+uK2*r2*r2);' +
  /* Threshold is literally "how far in does the edge start", and it is an
     EXPONENT, not a ramp start: pow(rn,0) is 1 everywhere, so threshold 0
     applies the effects flat across the whole frame. */
  ' float ew=pow(max(clamp(sqrt(r2r)/uRC,0.0,1.0),0.0001),uFall);' +
  ' float bias=uBlur*ew, ca=uCA*ew, sp=uSplit*ew;' +
  /* Two ghosts at half weight each: identical when Split is 0, so the control
     opens a genuine dual image instead of fading a second copy in. */
  ' vec3 cov=vec3(0.0);' +
  ' for(int g=0;g<2;g++){' +
  '  float gs=base*(g==0?1.0-sp:1.0+sp);' +
  '  cov+=0.5*vec3(tap(c,gs*(1.0-ca),bias).a,' +
  '                tap(c,gs,bias).a,' +
  '                tap(c,gs*(1.0+ca),bias).a);}' +
  /* Glow is one more tap at a deliberately coarse mip — the halo is the
     texture's own blurred coverage added back, so it costs a single fetch
     rather than a separate blur pass. */
  ' float gw=tap(c,base,uGlowLod).a*uGlow;' +
  ' vec3 tot=cov+vec3(gw);' +
  ' float m=max(tot.r,max(tot.g,tot.b));' +
  ' if(m<=0.003) discard;' +
  ' float ring=1.0+uRing*exp(-pow((rnw-uReveal)*13.0,2.0));' +
  /* The source is white line art, so per-channel COVERAGE is the entire
     signal — where the three radii disagree the fringe colours itself. */
  ' gl_FragColor=vec4(tot/m,min(m*ring,1.0)*uOpacity*uFade*rv);}';

function sh(t, s) {
  var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
  if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
    console.warn('[ftrlens]', gl.getShaderInfoLog(o)); return null;
  }
  return o;
}
var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
if (!vs || !fs) return;
var prog = gl.createProgram();
gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
  console.warn('[ftrlens]', gl.getProgramInfoLog(prog)); return;
}
gl.useProgram(prog);

/* one full-viewport TRIANGLE; a quad would need an index buffer for nothing */
var buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
var aP = gl.getAttribLocation(prog, 'aP');
gl.enableVertexAttribArray(aP);
gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);

var U = {};
['uRes','uCentre','uFrame','uK1','uK2','uNorm','uEdge','uR2Max','uRC','uBlur','uCA',
 'uSplit','uFall','uGlow','uGlowLod','uOpacity','uFade','uReveal','uRing','uScale','uTex']
  .forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
gl.clearColor(0, 0, 0, 0);

/* ---- the plate ------------------------------------------------------------
   Built from the LIVE `#footHud`, so the geometry has one source of truth: it
   is still the HUD_LINES / HUD_DOTS / HUD_LABELS arrays footer.js emits out of
   ref/footer-hud.json. The clone is narrowed to the design box and carries its
   own <style>, because an <img>-loaded SVG is an isolated document that the
   page's stylesheets do not reach — without it the strokes have no colour and
   the four `00./` labels fall back to a platform mono.

   A `data:` URI, not a blob or a file: on file:// every local image is
   cross-origin, and texImage2D HARD-ERRORS with SecurityError on a canvas a
   cross-origin image has touched. canvas2d only taints silently, so this is the
   one step that actually throws. `data:` is the one local scheme that counts as
   same-origin. */
function plateURI() {
  /* THE FULL COCKPIT WHEN IT IS THERE. ftr-hudfull.js ships 455:4528 already
     serialised and already outlined - no <text>, so none of the font work
     below applies to it and there is nothing to clone, style or serialise. The
     fallback is the live bracket, which keeps this module working on a page
     that does not load that file. */
  if (window.CNVRT_HUD_FULL) return window.CNVRT_HUD_FULL;

  var svg = hudEl.cloneNode(true);
  svg.removeAttribute('class');
  svg.removeAttribute('id');
  svg.setAttribute('xmlns', NS);
  svg.setAttribute('viewBox', BOX[0] + ' ' + BOX[1] + ' ' + BOX[2] + ' ' + BOX[3]);
  svg.setAttribute('width', BOX[2]);
  svg.setAttribute('height', BOX[3]);
  svg.setAttribute('preserveAspectRatio', 'none');

  var style = document.createElementNS(NS, 'style');
  style.textContent =
    (window.CNVRT_MONO_B64
      ? "@font-face{font-family:'SF Mono';font-style:normal;font-weight:400;" +
        "src:url(data:font/woff2;base64," + window.CNVRT_MONO_B64 + ") format('woff2');}"
      : '') +
    'path{stroke:#fff;fill:none}' +
    'rect.dot{fill:#D9D9D9;stroke:none}' +
    /* text-transform, so the clone matches the .footer__hud text rule it is a
       copy of rather than diverging from it the first time a label has a
       letter in it. The shipped labels are `00./` and it changes nothing. */
    "text{fill:#fff;font-family:'SF Mono',ui-monospace,monospace;font-size:8px;" +
    'font-weight:400;letter-spacing:.72px;text-transform:uppercase}';
  svg.insertBefore(style, svg.firstChild);

  var s = new XMLSerializer().serializeToString(svg);
  /* base64 rather than percent-encoding: the font alone is 24KB of an alphabet
     whose +, / and = all escape, which inflates the URI by about a third for
     nothing. */
  try { return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(s))); }
  catch (e) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); }
}

/* Supersampled AND padded. Frame content runs right to the edge of its design
   box, so without a transparent margin the blur and the glow halo are sliced
   flat against that boundary — a hard rectangle around soft light. The rails
   are 1px and the lens squeezes them as they travel outward, so they need spare
   resolution to survive it. The pad is carried into uFrame per-axis so the
   mapping still lands on the same pixels. */
var RW = 2560;
var PLATE = { ready: false, tex: gl.createTexture(),
              PAD: Math.round(RW * 0.06) };
PLATE.DW = RW - 2 * PLATE.PAD;                                   /* 2252 */
PLATE.DH = Math.round(PLATE.DW * BOX[3] / BOX[2]);               /* 1195 */

function buildPlate() {
  var uri = plateURI();
  if (!uri) return;
  var RH = PLATE.DH + 2 * PLATE.PAD;
  var img = new Image();
  img.onload = function () {
    var c2 = document.createElement('canvas');
    c2.width = RW; c2.height = RH;
    c2.getContext('2d').drawImage(img, PLATE.PAD, PLATE.PAD, PLATE.DW, PLATE.DH);
    gl.bindTexture(gl.TEXTURE_2D, PLATE.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);      /* row 0 = top = v 0 */
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2);
    } catch (e) { console.warn('[ftrlens] texture blocked:', e.message); return; }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    /* NPOT mipmaps need WebGL2; without them uBlur — which is a mip LOD BIAS,
       not a tap loop — has nothing to read and the squeezed 1px rails shimmer */
    if (GL2) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    PLATE.ready = true; dirty = true;
  };
  img.onerror = function () { console.warn('[ftrlens] plate failed to load'); };
  img.src = uri;
}

/* ---- geometry, cached -----------------------------------------------------
   Three rects drive every uniform, and reading them per frame is exactly the
   forced-reflow habit this page is trying to shed. They only move on resize and
   on the swap that brings the HUD in, so they are read then and cached. */
var G = { hud: null, cta: null, W: 0, H: 0 };
var dpr = Math.min(2, window.devicePixelRatio || 1);

function measure() {
  var h = hudEl.getBoundingClientRect();
  var c = ctaEl ? ctaEl.getBoundingClientRect() : null;
  if (!h.width || !h.height) return false;
  /* the plate's design box, carried from the 1920x1080 frame onto the HUD
     element's real screen box. It STRETCHES rather than scaling uniformly, the
     same call demon.md documents: an instrument that frames the screen beats
     one that keeps a perfect circle and leaves bars down the sides. */
  G.hud = { x: h.left + (BOX[0] / 1920) * h.width,
            y: h.top  + (BOX[1] / 1080) * h.height,
            w: (BOX[2] / 1920) * h.width,
            h: (BOX[3] / 1080) * h.height };
  /* The optical axis is the CTA, not the canvas centre. demon.md could use the
     canvas centre because there the button WAS centred on the viewport; this
     panel is a fixed 1920 box at x=0, so on a 1440 window the button sits at
     screen x ~960 while the screen centre is 720. Measured, not assumed. */
  G.cta = c && c.width ? { x: c.left + c.width / 2, y: c.top + c.height / 2 }
                       : { x: h.left + (960.5 / 1920) * h.width,
                           y: h.top  + (525.5 / 1080) * h.height };
  return true;
}
addEventListener('resize', function () { G.hud = null; dirty = true; }, { passive: true });

/* ---- the draw -------------------------------------------------------------
   `warp` is the eased CTA scalar and every optical uniform is multiplied by it,
   per demon.md §4.2's table. */
function draw(fade, reveal, ring, scale, yx, yy) {
  if (!PLATE.ready || fade <= 0.004 || !G.hud) return;

  var fx = G.hud.x * dpr, fy = G.hud.y * dpr;
  var fw = G.hud.w * dpr, fh = G.hud.h * dpr;
  if (!fw || !fh) return;
  var cx = G.cta.x * dpr, cy = G.cta.y * dpr;

  /* Yaw. The bigger half of this is moving the OPTICAL AXIS toward the cursor,
     not sliding the artwork: every edge effect is weighted by distance from
     uCentre, so shifting it makes the side you are looking at flatten and
     sharpen while the far side bows and smears. That is what a curved panel
     turning to face you actually does — a plain translate reads as a sticker on
     a spring. The small parallax on top sells the tilt. Both terms use fw on
     BOTH axes, which is demon.md's own call. */
  cx += yx * fw * 0.0491; cy += yy * fw * 0.0491;
  fx += yx * fw * 0.0112; fy += yy * fw * 0.0112;

  var k1 = (st.a / 100) * 0.34 * (1 + warp * 0.55);
  var k2 = (st.b / 100) * 0.14 * (1 + warp * 0.55);
  /* Anchor the CORNERS, not the edge midpoints: concave pushes content outward,
     so anchoring the edges would fling the corners off screen. */
  var rc2 = 1 + (fh / fw) * (fh / fw);
  var edge = 1 + k1 * rc2 + k2 * rc2 * rc2;
  /* where r/(1+k1r^2+k2r^4) turns over: 1 - k1*u - 3*k2*u^2 = 0 */
  var r2max = (k2 > 1e-6) ? (-k1 + Math.sqrt(k1 * k1 + 12 * k2)) / (6 * k2)
                          : (k1 > 1e-6 ? 1 / k1 : 1e9);
  /* TWO pads, not one. The transparent margin is a fixed number of TEXELS on
     every side, so once the frame can stretch independently in x and y the same
     margin is a different number of screen pixels per axis. One pad for both
     skews the whole lookup on any window that is not 16:9 and the reticle
     drifts off its own geometry. */
  var pdx = PLATE.PAD * (fw / PLATE.DW), pdy = PLATE.PAD * (fh / PLATE.DH);

  gl.uniform2f(U.uRes, cv.width, cv.height);
  gl.uniform2f(U.uCentre, cx, cy);
  gl.uniform4f(U.uFrame, fx - pdx, fy - pdy, fw + 2 * pdx, fh + 2 * pdy);
  gl.uniform1f(U.uK1, k1);   gl.uniform1f(U.uK2, k2);
  gl.uniform1f(U.uEdge, edge); gl.uniform1f(U.uR2Max, r2max);
  gl.uniform1f(U.uRC, Math.sqrt(rc2));
  gl.uniform1f(U.uNorm, fw * 0.5);          /* r = 1 at the frame's left/right */
  gl.uniform1f(U.uBlur,  (st.bl / 100) * 2.4   * (1 + warp * 0.35));
  gl.uniform1f(U.uCA,    (st.ca / 100) * 0.008 * (1 + warp * 0.8));
  gl.uniform1f(U.uSplit, (st.sp / 100) * 0.016 * (1 + warp * 0.8));
  /* curved so the useful low half of the range is not crammed into a few notches */
  gl.uniform1f(U.uFall, Math.pow(st.th / 100, 1.4) * 18);
  gl.uniform1f(U.uGlow, (st.gw / 100) * 1.35 * (1 + warp * 0.45));
  gl.uniform1f(U.uGlowLod, 4.2);       /* coarse enough to read as light */
  gl.uniform1f(U.uOpacity, st.op / 100);
  gl.uniform1f(U.uFade, fade); gl.uniform1f(U.uReveal, reveal);
  gl.uniform1f(U.uRing, ring); gl.uniform1f(U.uScale, scale);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, PLATE.tex);
  gl.uniform1i(U.uTex, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---- the loop -------------------------------------------------------------
   It does not start until the footer's last beat has landed. The lens costs
   nothing for the other 21000px of this document, and `built` means the plate
   is not even serialised until the section is reachable. */
var open = 0, warp = 0, prev = performance.now();
var yawX = 0, yawY = 0;
var built = false, running = false, raf = 0;

function hud() { return (window.FOOT && window.FOOT.hud) || null; }

function tick(now) {
  var h = hud();
  var dt = Math.min(.05, (now - prev) / 1000); prev = now;

  var wantOpen = h && h.zone ? 1 : 0;
  var wantWarp = h && h.cta  ? 1 : 0;

  if (!REDUCE) {
    /* Asymmetric on purpose: a HUD snaps to alert and relaxes out of it.
       Framerate-independent (exp of dt), so it settles identically at 30fps and
       at 144 instead of easing faster on a better machine. */
    var no = open + (wantOpen - open) * (1 - Math.exp(-dt / (wantOpen ? 0.24 : 0.40)));
    var nw = warp + (wantWarp - warp) * (1 - Math.exp(-dt / (wantWarp ? 0.30 : 0.62)));
    var f = 1 - Math.exp(-dt / 0.17);
    var ax = h ? h.aimX : 0, ay = h ? h.aimY : 0;
    var nx = yawX + (ax - yawX) * f, ny = yawY + (ay - yawY) * f;
    if (Math.abs(no - open) > 0.0004 || Math.abs(nw - warp) > 0.0004 ||
        Math.abs(nx - yawX) > 0.0006 || Math.abs(ny - yawY) > 0.0006) dirty = true;
    open = no; warp = nw; yawX = nx; yawY = ny;
  } else {
    open = wantOpen; warp = 0; yawX = yawY = 0;
  }

  /* Settled and shut: tear the loop down rather than idle in it. This is the
     departure from demon.md that matters here — its lens lives on a 100vh
     section you are either looking at or not, and this one sits at the bottom
     of a 22000px document. */
  /* 0.002, matching the starfield, NOT the 0.0004 dirty epsilon above. From
     open = 1 on a 0.40 tau, 0.0004 is 3.1s of loop and 0.002 is 2.5s — and
     there is no reason for the two modules to tear down 600ms apart. */
  if (open <= 0.002 && !wantOpen) {
    open = 0; warp = 0;
    if (PLATE.ready) { gl.clear(gl.COLOR_BUFFER_BIT); }
    running = false; raf = 0;
    cv.style.visibility = 'hidden';
    return;
  }
  raf = requestAnimationFrame(tick);

  if (!PLATE.ready) return;
  if (!G.hud && !measure()) return;

  var r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  if (Math.abs(r.width - G.W) > 0.5 || Math.abs(r.height - G.H) > 0.5) {
    G.W = r.width; G.H = r.height;
    cv.width = Math.round(G.W * dpr); cv.height = Math.round(G.H * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    measure();
    dirty = true;
  }
  /* a settled lens costs nothing — no redraw, no GPU work */
  if (!dirty) return;
  dirty = false;

  var o = open * open * (3.0 - 2.0 * open);       /* smoothstep the blend */
  gl.clear(gl.COLOR_BUFFER_BIT);

  /* yaw belongs to the open state, so it scales in with it and the closed
     lens never drifts */
  var yx = yawX * o, yy = yawY * o;
  /* The plate sweeps on from the vanishing point with a flaring front and
     settles inward as it lands — an instrument booting, not an image
     appearing. uRing peaks at 0.95 halfway through and is back to 0 by the
     time the wipe has cleared the frame. */
  draw(Math.min(1, o * 1.25),
       o * 2.05,
       0.95 * Math.sin(Math.PI * Math.min(1, Math.max(0, o))),
       1 + 0.05 * (1 - o),
       yx, yy);
}

function start() {
  if (running) return;
  if (!built) { built = true; buildPlate(); }
  running = true; dirty = true; prev = performance.now();
  /* Raised here and dropped when the loop tears down, so an idle full-viewport
     canvas is not a composited layer for the whole document. It has to be the
     module's own call rather than a CSS rule on the hover class, because the
     lens is still relaxing for 0.40s after the pointer has left. */
  cv.style.visibility = 'visible';
  G.hud = null;                          /* the panel has moved; re-measure */
  raf = requestAnimationFrame(tick);
}

/* The one hook the state machine pulls. footer.js owns the booleans; this
   module only renders them. */
window.FTR_LENS = { wake: start,
                    state: function () {
                      return { open: +open.toFixed(4), warp: +warp.toFixed(4),
                               running: running, plate: PLATE.ready,
                               frame: G.hud, centre: G.cta };
                    } };
})();
