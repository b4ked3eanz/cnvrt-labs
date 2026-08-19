/* ============================================================================
   THE STARFIELD / HYPERWARP — the footer's ground, once the HUD arms.

   demon.md §4.6, ported. Stars fly at the camera; hovering the CTA kicks the
   field into a hyperwarp where each dot smears into a long-exposure streak.

   One instanced draw call, and NOTHING is uploaded per frame. The trick is that
   a star's depth is not stored — it is derived:

     zc = uDepth - mod(aPos.z + uDist, uDepth)

   so a single scalar uniform (uDist, the distance travelled) advances every
   star and recycles it at the far plane for free. No CPU particle loop, no
   buffer re-upload, no GC. The cost per frame is four uniform writes.

   Dot and streak are the SAME primitive, which is what keeps the transition
   seamless. Every star is one quad carrying a capsule SDF: the head is the star
   projected at its current depth, the tail is the same star projected uStreak
   further away, and the fragment shades the distance to that segment. At rest
   uStreak is 0, head and tail coincide, and the capsule collapses to a circle.
   Wind uStreak up and the identical geometry stretches into a round-capped
   streak pointing back at the vanishing point — exactly what a long exposure of
   the same motion looks like. No mode switch, no crossfade, no second material.

   Perspective is done by hand (px = xy * focal / z) rather than through a
   camera matrix, because the shader needs BOTH projections — head and tail —
   and the streak has to be built in pixel space to keep its width constant
   while its length grows.

   THREE DEPARTURES FROM demon.md, all recorded in ref/starfield-plan.md:

   1. window.THREE, not esm.sh. vendor/three-bundle.js is already on the page.
      demon.md's CDN import is the one dependency it apologises for.

   2. alpha:true and a uFade uniform. demon.md's field is opaque #141414 from
      the first frame because it IS the ground; here it ARRIVES, so it
      composites additively over the panel while the sky sinks and lands on the
      same picture. This also sidesteps the bug demon.md documents at length —
      setSize() reallocates the drawing buffer cleared, which under alpha:false
      composites as flat black.

   3. uCentre TRACKS THE CTA. demon.md could park the vanishing point on the
      canvas centre because there the button WAS centred on the viewport. This
      panel is a fixed 1920 box at x=0, so on a 1440 window the button sits at
      screen x ~960 while the screen centre is 720 — measured. demon.md kept
      uCentre a uniform for exactly this case and never had to use it.
   ==========================================================================*/
(function () {
var cv = document.getElementById('ftrStars');
var ctaEl = document.getElementById('footCta');
var hudEl = document.getElementById('footHud');
if (!cv) return;
var THREE = window.THREE;
if (!THREE) { console.warn('[ftrstars] three.js not on the page'); return; }

var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

var DEPTH = 60, NEAR = 1.0, FOCAL = 900, SPREAD = 2.6;
/* CALM is a drift — ~13s to cross the field. WARP is ~17x that. SHUTTER is the
   exposure a streak stands for: 45ms of travel drawn at once. Longer than this
   and the streaks run the full width of the screen and the whole footer turns
   into a white starburst with the CTA lost inside it. */
var CALM = 4.5, WARP = 75, SHUTTER = 0.045;

var renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false }); }
catch (e) { console.warn('[ftrstars]', e); return; }
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setClearColor(0x000000, 0);          /* the panel supplies the ground */

/* density, not a fixed count — the same field on a laptop and on a 4K panel */
var area = Math.max(1, innerWidth * innerHeight);
var N = Math.max(700, Math.min(2600, Math.round(area / 1450)));

var geo = new THREE.InstancedBufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute(
  [-0.5, -0.5, 0,  0.5, -0.5, 0,  0.5, 0.5, 0,  -0.5, 0.5, 0], 3));
geo.setIndex([0, 1, 2, 0, 2, 3]);
var pos = new Float32Array(N * 3), rnd = new Float32Array(N);
for (var i = 0; i < N; i++) {
  /* a box wider than 16:9 so the field still reaches the corners of an
     ultrawide; off-screen instances cost a clipped quad and nothing else */
  pos[i * 3    ] = (Math.random() * 2 - 1) * SPREAD * 2.0;
  pos[i * 3 + 1] = (Math.random() * 2 - 1) * SPREAD;
  pos[i * 3 + 2] = Math.random() * DEPTH;
  rnd[i] = Math.random();
}
geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3));
geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 1));
geo.instanceCount = N;

var U = {
  uDist:   { value: 0 },
  uStreak: { value: 0 },
  uWarp:   { value: 0 },
  uFade:   { value: 0 },          /* the arrival — see departure 2 above */
  uDepth:  { value: DEPTH },
  uNear:   { value: NEAR },
  uFocal:  { value: FOCAL },
  uRadius: { value: 0.038 },
  uRes:    { value: new THREE.Vector2(1, 1) },
  /* uScl is how much bigger this viewport is than the 1920x1080 the numbers
     above were dialled on, and it multiplies the focal length, the dot radius
     and the streak cap together. Without it the projection is a fixed number of
     PIXELS wide, so a 4K panel does not get a bigger starfield — it gets the
     same one, converging into a tighter knot in the middle with dead space
     around it. */
  uScl:    { value: 1 },
  /* An OFFSET from the canvas centre, in CSS px. demon.md leaves it at (0,0);
     here it carries the vanishing point onto the button. */
  uCentre: { value: new THREE.Vector2(0, 0) }
};

var mat = new THREE.RawShaderMaterial({
  uniforms: U, transparent: true, blending: THREE.AdditiveBlending,
  depthTest: false, depthWrite: false,
  vertexShader:
    'precision highp float;\n' +
    'attribute vec3 position; attribute vec3 aPos; attribute float aRnd;\n' +
    'uniform float uDist,uStreak,uWarp,uFade,uDepth,uNear,uFocal,uRadius,uScl;\n' +
    'uniform vec2 uRes,uCentre;\n' +
    'varying vec2 vLocal; varying float vHalf,vR,vA;\n' +
    'void main(){\n' +
    /* depth cycles far -> near without any CPU bookkeeping */
    '  float zc=uDepth-mod(aPos.z+uDist,uDepth);\n' +
    '  float zh=zc+uNear;\n' +
    '  float zt=zh+uStreak;\n' +               /* where it was, an exposure ago */
    /* Every length below is in PIXELS and every one carries uScl, so the whole
       projection is a constant fraction of the window rather than a constant
       number of pixels. That is the difference between a bigger monitor showing
       MORE starfield and showing the same starfield smaller. */
    '  float focal=uFocal*uScl;\n' +
    '  vec2 head=aPos.xy*(focal/zh);\n' +
    '  vec2 tail=aPos.xy*(focal/zt);\n' +
    '  float r=clamp(uRadius*(0.45+aRnd)*(focal/zh),0.32*uScl,1.9*uScl);\n' +
    '  vec2 axis=head-tail; float len=length(axis);\n' +
    '  vec2 dir=len>0.0001?axis/len:vec2(1.0,0.0);\n' +
    /* Screen-space cap. Streak length grows as 1/z^2, so the handful of stars
       nearest the camera would otherwise draw 2000px bars across everything. */
    '  len=min(len,420.0*uScl);\n' +
    '  vec2 nrm=vec2(-dir.y,dir.x);\n' +
    /* quad grown by r (+1px of AA margin) so the round caps are never clipped */
    '  float ex=len*0.5+r+1.0, ey=r+1.0;\n' +
    '  vec2 local=vec2(position.x*2.0*ex,position.y*2.0*ey);\n' +
    '  vec2 p=head-dir*len*0.5+dir*local.x+nrm*local.y;\n' +
    '  vLocal=local; vHalf=len*0.5; vR=r;\n' +
    /* Depth fade, and the exposure trade. A stretched star spreads the same
       light over a longer mark, so the streak has to DIM as it lengthens —
       boosting brightness with speed (the obvious move) is what turns the warp
       into a white-out. len is divided back out by uScl on purpose: the trade
       is about how far a streak is stretched RELATIVE TO THE FRAME, not how
       many pixels long it is. */
    '  float t=1.0-zc/uDepth;\n' +
    '  vA=pow(t,2.0)*(0.35+0.65*aRnd)*(1.0+uWarp*0.5)/(1.0+len*0.0035/uScl);\n' +
    '  vA*=uFade;\n' +
    '  gl_Position=vec4((p+uCentre)/(uRes*0.5),0.0,1.0);\n' +
    '}',
  fragmentShader:
    'precision highp float;\n' +
    'varying vec2 vLocal; varying float vHalf,vR,vA;\n' +
    'void main(){\n' +
    /* distance to the head->tail segment: a circle when vHalf is 0 */
    '  float d=length(vec2(max(abs(vLocal.x)-vHalf,0.0),vLocal.y));\n' +
    '  float a=1.0-smoothstep(vR-0.75,vR+0.35,d);\n' +
    '  if(a<=0.002) discard;\n' +
    '  gl_FragColor=vec4(vec3(1.0),a*vA);\n' +
    '}'
});

var scene = new THREE.Scene();
scene.add(new THREE.Mesh(geo, mat));
var cam = new THREE.Camera();              /* unused: NDC is computed directly */

/* ---- geometry -------------------------------------------------------------
   Read on resize and on wake, not per frame. */
var RW = 0, RH = 0;
function size() {
  var r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  RW = r.width; RH = r.height;
  renderer.setSize(RW, RH, false);
  U.uRes.value.set(RW, RH);
  /* max, not min: the field has to REACH the corners of whatever shape the
     window is. Taking the smaller ratio would leave an ultrawide's left and
     right edges starless. */
  U.uScl.value = Math.max(RW / 1920, RH / 1080);
  aim();
  return true;
}

/* The vanishing point is the BUTTON. NDC is (p + uCentre)/(uRes*0.5), so
   uCentre is an offset from the canvas centre in CSS px, with y up — hence the
   sign flip on the vertical. Falls back to the HUD's own reticle centre, and
   then to dead centre, so a missing button never parks the convergence
   somewhere arbitrary. */
function aim() {
  var x = null, y = null;
  var c = ctaEl && ctaEl.getBoundingClientRect();
  if (c && c.width) { x = c.left + c.width / 2; y = c.top + c.height / 2; }
  else {
    var h = hudEl && hudEl.getBoundingClientRect();
    if (h && h.width) { x = h.left + (960.5 / 1920) * h.width;
                        y = h.top  + (525.5 / 1080) * h.height; }
  }
  if (x === null) { U.uCentre.value.set(0, 0); return; }
  U.uCentre.value.set(x - RW / 2, RH / 2 - y);
}

if (!size()) return;
addEventListener('resize', function () { if (running) size(); }, { passive: true });

/* ---- the loop -------------------------------------------------------------
   demon.md's runs forever, because there the field is always up. Here it
   ARRIVES, so idle has to cost nothing: the loop is torn down the moment the
   field has faded out, and nothing but a cancelled handle is left behind. */
var warp = 0, dist = 0, fade = 0, prev = performance.now();
var running = false, raf = 0;

function hud() { return (window.FOOT && window.FOOT.hud) || null; }

function tick(now) {
  var h = hud();
  var dt = Math.min(.05, (now - prev) / 1000); prev = now;
  var wantUp  = h && h.zone ? 1 : 0;
  var wantHot = h && h.cta  ? 1 : 0;

  /* The arrival takes the same asymmetric taus the lens's `open` takes, so the
     stars and the instrument come up together rather than on two clocks. */
  fade += (wantUp - fade) * (1 - Math.exp(-dt / (wantUp ? 0.24 : 0.40)));

  if (fade <= 0.002 && !wantUp) {
    fade = 0; U.uFade.value = 0;
    renderer.render(scene, cam);            /* clear the last frame out */
    running = false; raf = 0;
    ground(false);
    return;
  }
  raf = requestAnimationFrame(tick);
  if (document.hidden) return;

  /* Asymmetric approach — the jump to lightspeed snaps, the drop out of it
     coasts. Framerate-independent (exp of dt), so it settles identically at
     30fps and 144fps instead of easing faster on a better machine. */
  if (!REDUCE) {
    warp += (wantHot - warp) * (1 - Math.exp(-dt / (wantHot ? 0.30 : 0.62)));
  } else { warp = 0; }

  var w = warp * warp * (3.0 - 2.0 * warp);          /* smoothstep the ramp */
  var speed = CALM + (WARP - CALM) * Math.pow(w, 1.7);   /* >1 exponent = kick */
  dist = (dist + speed * dt) % DEPTH;             /* mod keeps float precision */
  U.uDist.value = dist;
  U.uStreak.value = speed * SHUTTER * Math.pow(w, 1.6);  /* dots hold until it
                                                            means it */
  U.uWarp.value = w;
  U.uFade.value = fade;
  renderer.render(scene, cam);
}

/* ---- the ground handover --------------------------------------------------
   This canvas carries a flat #141414 CSS background under its drawing buffer —
   demon.md's field is opaque and IS the ground, and the end state here is the
   same picture. The panel hands its own background over on the same class, in
   the same frame, so there is no blend window: two identical colours swapping
   instantly is invisible, where cross-fading them would let the page behind
   show through the middle of the transition.

   It is toggled HERE and not with `ftr-hud` because it has to OUTLIVE the
   hover: the stars are still easing out for 0.40s after the pointer has left,
   and hiding the ground with the pointer would cut them off mid-fade. */
function ground(on) {
  document.documentElement.classList.toggle('ftr-stars', on);
}

function start() {
  if (running) return;
  running = true; prev = performance.now();
  ground(true);
  size();                          /* the panel has moved; re-aim and re-size */
  raf = requestAnimationFrame(tick);
}

window.FTR_STARS = { wake: start,
                     state: function () {
                       return { fade: +fade.toFixed(4), warp: +warp.toFixed(4),
                                speed: +(CALM + (WARP - CALM) *
                                  Math.pow(warp * warp * (3 - 2 * warp), 1.7)).toFixed(2),
                                streak: +U.uStreak.value.toFixed(3),
                                running: running, stars: N,
                                res: [RW, RH], scl: +U.uScl.value.toFixed(3),
                                centre: [+U.uCentre.value.x.toFixed(1),
                                         +U.uCentre.value.y.toFixed(1)] };
                     } };
})();
