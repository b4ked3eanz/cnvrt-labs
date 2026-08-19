/* ============================================================================
   THE PRICING CARDS' WAVE GRID — the ripple the pointer drags.

   Ported from demon.md section 5.5 (lines 11255-11822). The shader injections,
   the trail model and every constant below are the reference's own. Two things
   are deliberately NOT the reference's, and both are recorded here rather than
   left to be discovered later:

   1. IT IS SCOPED TO THE LEFT COLUMN, not the whole card. The reference's cards
      are empty 1096x405 panels with nothing inside them, so there its grid IS
      the card. These cards carry a title, a badge, a price, a description and
      three bullets, and the only clear surface is the 320x303.4 left column —
      which is also where it was asked for. That takes the instance count from
      86 x 34 = 2924 a card down to 25 x 26 = 650. Three cards: 1950, not 8772.

   2. THERE IS NO BLOOM CHAIN. The reference re-renders the crests alone into
      nine render targets, blurs them at 1/2, 1/4 and 1/8 and adds them back —
      12 draws and 10 FBO binds per frame per card. This page already spends
      125ms a frame through the turn (PLAN.md's census), so it is not
      affordable, and it is a pure add-on: it only ever touches `high*tE`,
      which the emissive term already carries. 2 draws a card instead of 12.
      `PW.bloom` is the hook if it should come back.

   THE GATE IS THE POINT. Nothing here runs until the cards are open: the rAF
   loop reads `#wkSeed`'s INLINE visibility — a string lookup, no
   getComputedStyle, no forced layout — and pointer events are held off the
   cards by CSS until work.js puts `.is-hot` on the frame. An
   IntersectionObserver would report "in view" for the whole pinned section and
   run the grid against something nobody can see.
   ==========================================================================*/
(function () {
  "use strict";

  var seed = document.getElementById('wkSeed');
  /* THE GATE MOVED WITH THE CARDS. Under FIN the transition no longer grows a
     white frame out of a hairline — there is no #wkSeed state to read, its
     inline visibility is never written, and wkexit.js has re-parented the cards
     out of it entirely. Left as it was, this loop's condition was simply never
     true and the ripple was dead on the new page.

     `#wkCol.is-priced` is the same moment by another name: the frame wkexit.js
     hands off to the pricing state is the frame the cards exist to be touched.

     `is-cold` DOES have a FIN equivalent and this comment used to deny it.
     work.js:1577-1578 adds the class to the COLUMN on the frame the envelope
     opens — it has to go there rather than on the seed, because wkexit.js moved
     the card stack out of #wkSeed and this gate reads the column. Without it
     the three wave grids ran on through the faq and the footer: +66% and +55%
     on two bands that have no cards in them at all. The claim that it had no
     equivalent sent one investigation down a blind alley; it is deleted rather
     than corrected in place so it cannot be half-read again. */
  /* THE PARK SIGNAL. `cnvrt:hold` / `cnvrt:release` — see the note beside the
     tick's gate. Registered here rather than inside the loadTHREE promise so
     the flag is already right if the panel is opened before three lands. */
  var HELD = false;
  addEventListener('cnvrt:hold',    function () { HELD = true;  });
  addEventListener('cnvrt:release', function () { HELD = false; });

  var finCol = document.documentElement.hasAttribute('data-fin')
             ? document.getElementById('wkCol') : null;
  function live() {
    return finCol ? (finCol.classList.contains('is-priced') &&
                     !finCol.classList.contains('is-cold'))
                  : (seed.style.visibility === 'visible' &&
                     !seed.classList.contains('is-cold'));
  }
  var cvs  = [].slice.call(document.querySelectorAll('.price__cv'));
  if (!seed || !cvs.length || !window.loadTHREE) return;

  /* ---- the zone, in "run-2 units" -----------------------------------------
     The upstream design was a 1600px stage and this one is 1920, so one run-2
     unit is 1.2 design px. Kept rather than normalised away: PITCH, SPEED,
     WIDTH and the attenuation constant are all authored in those units, and
     rescaling one without the others changes the wave. */
  var DPX = 1600 / 1920;
  var COL_W = 320, COL_H = 303.4;                 // the left column, design px
  var ZW = COL_W * DPX, ZH = COL_H * DPX;
  var PITCH = 10.6, TILT = 26 * Math.PI / 180, KZ = 1 / Math.cos(TILT);
  var COLS = Math.round(ZW / PITCH);
  var ROWS = Math.ceil(ZH / PITCH) + 2;           // 2 spare rows, so the tilt
  var N = COLS * ROWS;                            // never shows the far edge
  var CW = PITCH - 0.18, CD = PITCH * KZ - 0.18, CH = 26;

  /* ---- wave + trail ------------------------------------------------------- */
  var MAXT = 64, SPEED = 105, FREQ = 0.0686, WIDTH = 52.5, FADE = 2.0,
      AMP = 15, MAXH = 15, JIT = 3.5, SPACING = 3.0;

  var VERT_HEAD =
    "varying float vHeight; varying vec2 vOff; varying vec3 vNrm;\n" +
    "attribute vec2 aOffset;\n" +
    "uniform sampler2D uTrailTexture; uniform int uTrailCount;\n" +
    "uniform float uWaveSpeed,uWaveFreq,uWaveWidth,uFadeTime,uAmplitude,uJitter,uMaxHeight,uTimeV;\n" +
    "vec2 hash2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));\n" +
    "  return fract(sin(p)*43758.5453123)-0.5; }";

  /* ONLY THE TOP CAP MOVES — `position.y > 0.0`. That one condition is what
     makes each cube stretch upward from a fixed base with its side walls
     visible, rather than float. */
  var VERT_BODY =
    "vHeight=0.0; vOff=aOffset; vNrm=normal;\n" +
    "if(position.y>0.0){\n" +
    "  vec2 worldXZ=aOffset+hash2(aOffset)*uJitter;\n" +
    "  float waveHeight=0.0, totalWeight=0.0;\n" +
    "  for(int i=0;i<64;i++){\n" +
    "    if(i>=uTrailCount) break;\n" +
    "    vec4 td=texture2D(uTrailTexture, vec2((float(i)+0.5)/64.0,0.5));\n" +
    "    float dist=length(worldXZ-td.rg);\n" +
    "    float relDist=dist-uWaveSpeed*td.b;\n" +
    "    float window=exp(-(relDist*relDist)/(uWaveWidth*uWaveWidth));\n" +
    "    float fade=exp(-td.b/uFadeTime);\n" +
    "    float atten=1.0/(1.0+dist*0.0057);\n" +
    "    float weight=fade*window*atten*td.a;\n" +
    "    waveHeight+=weight*cos(uWaveFreq*relDist);\n" +
    "    totalWeight+=weight;\n" +
    "  }\n" +
    /* OVERLAPPING WAVES AVERAGE, they do not stack. This line is what makes a
       fast sweep read as one coherent surface instead of chaos. */
    "  waveHeight/=max(totalWeight,1.0);\n" +
    "  float dsp=clamp(waveHeight*uAmplitude,-uMaxHeight,uMaxHeight);\n" +
    "  float breath=sin(worldXZ.x*0.021+worldXZ.y*0.015+uTimeV*0.75)*3.1\n" +
    "             + sin(worldXZ.x*0.009-worldXZ.y*0.013+uTimeV*0.51)*2.1;\n" +
    /* the breath moves the surface but is NOT written into vHeight, so ambient
       motion never tints — only the pointer's own ripple colours */
    "  transformed.y+=dsp+breath; vHeight=dsp;\n" +
    "}";

  var FRAG_HEAD =
    "varying float vHeight; varying vec2 vOff;\n" +
    "varying vec3 vNrm;\n" +
    "uniform vec3 uColorBase; uniform float uMaxHeight,uTime,uGlow,uTintPow,uDepth,uSide;\n" +
    "vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.);\n" +
    "  vec3 pp=abs(fract(c.xxx+K.xyz)*6.-K.www);\n" +
    "  return c.z*mix(K.xxx,clamp(pp-K.xxx,0.,1.),c.y); }";

  var FRAG_CALC =
    "float tH=clamp(vHeight/uMaxHeight,0.0,1.0);\n" +
    "vec3 high=hsv2rgb(vec3(fract(0.52+tH*0.72+uTime*0.05+vOff.x*0.0004),0.88,0.72));\n" +
    "float tE=pow(tH,uTintPow);\n" +
    "float tD=pow(clamp(-vHeight/uMaxHeight,0.0,1.0),0.85);\n" +
    "float side=1.0-abs(vNrm.y);\n";

  /* the grid sits two levels ABOVE its own gradient midpoint, which is what
     keeps the rest state reading as shading rather than as a panel laid on */
  function baseOf(top, bot) {
    function rgb(h) {
      h = h.replace('#', '');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16),
              parseInt(h.slice(4, 6), 16)];
    }
    var a = rgb(top), b = rgb(bot), o = [0, 0, 0];
    for (var i = 0; i < 3; i++) {
      o[i] = Math.max(0, Math.min(255, Math.round((a[i] + b[i]) / 2) + 2));
    }
    return (o[0] << 16) | (o[1] << 8) | o[2];
  }

  function build(THREE, canvas) {
    var top = canvas.dataset.top || '#2F2F2F';
    var bot = canvas.dataset.bot || '#272727';

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setSize(COL_W, COL_H, false);        // false = do NOT write CSS size
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setClearColor(0x000000, 0);

    /* an OPAQUE background, because the crests are added on top of it — a
       transparent canvas under a screen blend turns the near-black base grey */
    var bg = document.createElement('canvas');
    bg.width = 4; bg.height = 128;
    var bx = bg.getContext('2d');
    var grd = bx.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, top);
    grd.addColorStop(1, bot);
    bx.fillStyle = grd;
    bx.fillRect(0, 0, 4, 128);
    var bgTex = new THREE.CanvasTexture(bg);
    if (THREE.SRGBColorSpace) bgTex.colorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    scene.background = bgTex;
    var cam = new THREE.OrthographicCamera(-ZW / 2, ZW / 2, ZH / 2, -ZH / 2, 1, 4000);
    cam.position.set(0, Math.cos(TILT) * 1400, Math.sin(TILT) * 1400);
    cam.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 1.05));
    var d1 = new THREE.DirectionalLight(0xffffff, 1.85); d1.position.set(-150, 300, 220);
    var d2 = new THREE.DirectionalLight(0xffffff, 0.55); d2.position.set(160, 140, -180);
    scene.add(d1);
    scene.add(d2);

    var trailData = new Float32Array(MAXT * 4);
    var trailTex = new THREE.DataTexture(trailData, MAXT, 1, THREE.RGBAFormat, THREE.FloatType);
    trailTex.needsUpdate = true;

    var U = {
      uTrailTexture: { value: trailTex }, uTrailCount: { value: 0 },
      uFadeTime: { value: FADE }, uWaveSpeed: { value: SPEED },
      uWaveFreq: { value: FREQ }, uWaveWidth: { value: WIDTH },
      uAmplitude: { value: AMP }, uJitter: { value: JIT },
      uMaxHeight: { value: MAXH }, uGlow: { value: 2.0 },
      uColorBase: { value: new THREE.Color(baseOf(top, bot)) },
      uTime: { value: 0 }, uTimeV: { value: 0 },
      uTintPow: { value: 2.6 }, uDepth: { value: 0.55 }, uSide: { value: 0.38 }
    };

    var geo = new THREE.BoxGeometry(CW, CH, CD);
    var mat = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 6 });
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_CALC +
          'diffuseColor.rgb=mix(uColorBase*(1.0-tD*uDepth),high,tE)*(1.0-side*uSide);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' +
          'totalEmissiveRadiance += high*tE*uGlow*0.55;');
    };

    var mesh = new THREE.InstancedMesh(geo, mat, N);
    var off = new Float32Array(N * 2);
    var m = new THREE.Matrix4();
    for (var r = 0, i = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++, i++) {
        var x = (c - (COLS - 1) / 2) * PITCH;
        var z = (r - (ROWS - 1) / 2) * PITCH * KZ;
        m.makeTranslation(x, 0, z);
        mesh.setMatrixAt(i, m);
        off[i * 2] = x;
        off[i * 2 + 1] = z;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 2));
    scene.add(mesh);

    /* ---- the trail ---------------------------------------------------------
       The listener is on the canvas's PARENT — the left column — and it reads
       getBoundingClientRect() on every event rather than caching it, which is
       what lets this survive the wrapper's 0.715 scale and the exit's two 180
       degree rotations without knowing about any of them. (The two rotations
       cancel, so at the open state the card is upright and the mapping is
       direct; it is the scale that would otherwise be wrong.) */
    var trail = [], last = null;
    var zone = canvas.parentElement;

    zone.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      if (!r.width) return;
      var x = ((e.clientX - r.left) / r.width - 0.5) * ZW;
      var z = ((e.clientY - r.top) / r.height - 0.5) * ZH * KZ;
      var dd = 0;
      /* the first move after entering only seeds `last` — no ripple from a
         bare touch-down */
      if (last) {
        dd = Math.hypot(x - last.x, z - last.z);
        if (dd < SPACING) return;
      } else {
        last = { x: x, z: z };
        return;
      }
      if (trail.length >= MAXT) trail.shift();
      trail.push({ x: x, z: z, age: 0, dd: Math.min(1.6, dd / 12) });
      last = { x: x, z: z };
    }, { passive: true });

    /* clears `last` only — points already emitted keep expanding and fading */
    zone.addEventListener('pointerleave', function () { last = null; }, { passive: true });

    var prev = performance.now();
    /* ---- WARM ---------------------------------------------------------------
       three's WebGLRenderer does NOT build a program when the material is
       created. It builds it on the first render that uses it, and this module
       only renders while `live()` — which is `#wkCol.is-priced`, the frame the
       pricing state arrives. Measured with every GL entry point hooked from the
       first byte: nothing at all until 8.5s, then SIX linkProgram and TWELVE
       compileShader in one burst, 4s after the loader had already closed and
       with the page mid-scroll.

       `renderer.compile(scene, cam)` is three's own answer to exactly this: it
       walks the scene and builds every program without drawing a frame. Called
       from the loader, so the burst lands where nothing is moving. */
    render.warm = function () {
      try {
        renderer.compile(scene, cam);
        /* AND ONE REAL DRAW, because compile() does not reach the background.
           `scene.background` is a CanvasTexture and three draws it with an
           internal program of its own that compile() does not walk to —
           measured: compile() alone took the burst from 6 linkProgram to 3, one
           left per canvas, which is exactly the three backgrounds.

           Safe to draw here: `.price__cv` is opacity 0 until the closure below
           adds `is-live`, and this does not add it. The frame goes into an
           invisible canvas 20000px down the page with the loader still up. */
        renderer.render(scene, cam);
      } catch (e) {}
    };
    return render;
    function render(now) {
      var dt = Math.min(0.05, (now - prev) / 1000);   // a stall cannot make it jump
      prev = now;
      var expiry = FADE * 4;
      for (var i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dt;
        if (trail[i].age > expiry) trail.splice(i, 1);
      }
      var cnt = Math.min(trail.length, MAXT);
      for (var j = 0; j < cnt; j++) {
        var tp = trail[j], o = j * 4;
        trailData[o] = tp.x;
        trailData[o + 1] = tp.z;
        trailData[o + 2] = tp.age;
        trailData[o + 3] = tp.dd;
      }
      trailTex.needsUpdate = true;
      U.uTrailCount.value = cnt;
      /* absolute off the rAF stamp, never accumulated, so they cannot drift */
      U.uTime.value = now / 1000;
      U.uTimeV.value = now / 1000;
      renderer.render(scene, cam);
      canvas.classList.add('is-live');
    };
  }

  window.loadTHREE().then(function (THREE) {
    var waves = [];
    cvs.forEach(function (c) {
      try { waves.push(build(THREE, c)); } catch (e) { /* no WebGL context */ }
    });
    if (!waves.length) return;
    window.PW = { waves: waves, COLS: COLS, ROWS: ROWS, N: N, bloom: null,
      /* called by loader.js while the loader is still up — see the note in
         build(). Returns the count so the loader's tick has something to fail
         on rather than silently warming nothing. */
      warm: function () {
        var n = 0;
        waves.forEach(function (w) { if (w.warm) { w.warm(); n++; } });
        return n;
      } };

    /* Reduced motion: one frame, then never again — a static grid with the
       breath frozen, rather than nothing at all. */
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      waves.forEach(function (w) { w(performance.now()); });
      return;
    }

    (function tick(now) {
      /* the INLINE string, not getComputedStyle — free, every frame.

         `is-cold` is the pricing envelope opening: from that frame the cards are
         being eaten by a full-viewport shader pass and pointer-events are
         already off them, so there is nothing here left to serve. A
         classList lookup costs the same order as the string read beside it and
         saves three contexts' worth of drawing for the whole beat. */
      /* AND `HELD`, which is the side panel being open. Same instruction as
         `document.hidden` and it belongs in the same condition: nothing behind
         a 34px backdrop blur is worth three WebGL contexts and 1950 instanced
         cubes a frame. Broadcast by sidepanel.js in the shape offerings.js
         already uses for `cnvrt:cons`, so this module needs no reference to it
         and any future overlay gets the same behaviour free. */
      if (live() && !document.hidden && !HELD) {
        waves.forEach(function (w) { w(now); });
      }
      requestAnimationFrame(tick);
    })(performance.now());
  }).catch(function (e) { console.warn('[prwave]', e); });
})();
