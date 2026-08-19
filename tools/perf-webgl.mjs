/* ============================================================================
   tools/perf-webgl.mjs — WebGL-dimension audit harness.

   Injects a WebGL instrumentation shim BEFORE any page script (so every
   getContext on the page is seen), then:

     --mode=inventory   contexts, canvas backing stores, DPR clamp, extensions,
                        renderer strings, shader compile/link cost at startup,
                        per-frame draw calls / texImage2D / uniform uploads at
                        a set of scroll positions
     --mode=ab          scroll a band with a kill-list applied and without it
     --mode=retire      walk the page and record, at each y, which contexts are
                        still issuing draw calls

   KILL LIST (--kill=a,b,c) — applied at document-start, never edits the site:
     env      no-op every draw on canvas#env          (shader.js hero shimmer)
     pxenv    no-op every draw on canvas#pxenv        (pxenv.js)
     ftrLens  no-op every draw on canvas#ftrLens
     ftrStars no-op every draw on canvas#ftrStars
     price    no-op every draw on canvas.price__cv    (prwave.js)
     allgl    no-op every draw on every WebGL context
     glass    strip backdrop-filter from [data-glass]  (glass.js SVG filters)
     bdf      strip backdrop-filter from EVERY element that has one
     rafenv   never let shader.js's rAF loop run at all (kills JS + GPU)

   No dependencies. Node 22+.
   ==========================================================================*/
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const A = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) A[m[1]] = m[2] === undefined ? true : m[2];
}
const URL_   = A.url  || 'http://127.0.0.1:8811/';
const WIDTH  = +(A.w  || 1440);
const HEIGHT = +(A.h  || 900);
const MODE   = A.mode || 'inventory';
const STEP   = +(A.step || 24);
const TICK   = +(A.tick || 16);
const KILL   = A.kill ? String(A.kill).split(',').filter(Boolean) : [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* --------------------------------------------------------- injected ------ */
function instrumentation(kill) {
  return `(function(){
var KILL = ${JSON.stringify(kill)};
/* LIVE flags. The A/B has to be flippable inside ONE page load: launching a
   second browser per arm put 90s of process/GPU/thermal drift between the two
   numbers and the difference we are hunting is smaller than that drift. */
var LIVE = {};
KILL.forEach(function(k){ LIVE[k] = true; });
var has = function(k){ return !!LIVE[k]; };
var canHas = function(k){ return KILL.indexOf(k) !== -1 || KILL.indexOf('live') !== -1; };
var now = performance.now.bind(performance);
var natRAF = window.requestAnimationFrame.bind(window);

var G = window.__GL__ = {
  kill: KILL,
  ctxs: [],            /* one record per WebGL context ever created */
  ctx2d: [],           /* 2d contexts, for completeness */
  compile: { shaders:0, programs:0, shaderMs:0, linkMs:0, statusMs:0, first:null, last:null },
  frames: [], sampling:false, t0:0,
  perFrame: null
};

function label(cv){
  if (!cv) return 'detached';
  var s = (cv.id ? '#'+cv.id : '') + (cv.className ? '.'+String(cv.className).trim().replace(/\\s+/g,'.') : '');
  return s || '<canvas>';
}

var natGet = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function(type, attrs){
  var ctx = natGet.apply(this, arguments);
  if (!ctx) return ctx;
  if (type === '2d' || type === 'bitmaprenderer'){
    G.ctx2d.push({ label: label(this), type: type, w: this.width, h: this.height, at: Math.round(now()) });
    return ctx;
  }
  if (ctx.__glid !== undefined) return ctx;
  var rec = {
    id: G.ctxs.length, label: label(this), type: type, attrs: attrs || null,
    createdAtMs: Math.round(now()), canvas: this,
    /* lifetime counters */
    draws:0, drawVerts:0, texImage:0, texSub:0, bufferData:0, uniforms:0,
    useProgram:0, bindFB:0, clears:0, readPixels:0, viewport:0,
    /* per-frame window counters */
    f: { draws:0, drawVerts:0, texImage:0, texSub:0, bufferData:0, uniforms:0,
         useProgram:0, bindFB:0, clears:0, readPixels:0 },
    killed:false
  };
  ctx.__glid = rec.id;
  G.ctxs.push(rec);

  var cvEl = this;
  var killThis = function(){
    return has('allgl') ||
      (has('env')      && cvEl.id === 'env') ||
      (has('pxenv')    && cvEl.id === 'pxenv') ||
      (has('ftrLens')  && cvEl.id === 'ftrLens') ||
      (has('ftrStars') && cvEl.id === 'ftrStars') ||
      (has('price')    && /price__cv/.test(String(cvEl.className)));
  };
  rec.killFn = killThis;

  function count(name, key, verts){
    var f = ctx[name];
    if (typeof f !== 'function') return;
    ctx[name] = function(){
      rec[key]++; rec.f[key]++;
      if (verts){ var n = arguments[verts.argIdx]||0; rec.drawVerts += n; rec.f.drawVerts += n; }
      if (verts && killThis()) return;        /* the A/B: skip the GPU work only */
      return f.apply(ctx, arguments);
    };
  }
  count('drawArrays','draws',{argIdx:2});
  count('drawElements','draws',{argIdx:1});
  if (ctx.drawArraysInstanced) count('drawArraysInstanced','draws',{argIdx:2});
  if (ctx.drawElementsInstanced) count('drawElementsInstanced','draws',{argIdx:1});
  count('texImage2D','texImage'); count('texSubImage2D','texSub');
  count('bufferData','bufferData'); count('useProgram','useProgram');
  count('bindFramebuffer','bindFB'); count('clear','clears');
  count('readPixels','readPixels');
  ['uniform1f','uniform1i','uniform2f','uniform3f','uniform1fv',
   'uniform2fv','uniform3fv','uniform4fv','uniformMatrix3fv','uniformMatrix4fv']
   .forEach(function(n){ count(n,'uniforms'); });
  /* uniform4f gets its first few argument tuples of each frame recorded, so a
     raw-WebGL driver's own scalars (shader.js uploads p/alpha in the 2nd
     uniform4f of every frame) can be read off the running page. */
  var u4 = ctx.uniform4f;
  rec.u4idx = 0; rec.u4 = [];
  ctx.uniform4f = function(l,a,b,c,d){
    rec.uniforms++; rec.f.uniforms++;
    if (rec.u4idx < 3) rec.u4[rec.u4idx] = [a,b,c,d];
    rec.u4idx++;
    return u4.apply(ctx, arguments);
  };
  /* viewport tells us the real render-target size in use */
  var vp = ctx.viewport;
  ctx.viewport = function(x,y,w,h){ rec.viewport++; rec.lastViewport=[x,y,w,h]; return vp.apply(ctx,arguments); };

  /* --- compile / link cost ------------------------------------------- */
  var cs = ctx.compileShader;
  ctx.compileShader = function(sh){ var t=now(); var r=cs.apply(ctx,arguments);
    var d=now()-t; G.compile.shaders++; G.compile.shaderMs+=d;
    if(G.compile.first===null) G.compile.first=Math.round(now());
    G.compile.last=Math.round(now()); return r; };
  var lp = ctx.linkProgram;
  ctx.linkProgram = function(p){ var t=now(); var r=lp.apply(ctx,arguments);
    var d=now()-t; G.compile.programs++; G.compile.linkMs+=d;
    G.compile.last=Math.round(now()); return r; };
  /* getProgramParameter(LINK_STATUS) is where a deferred compile actually
     blocks, so it is timed separately from linkProgram itself. */
  var gpp = ctx.getProgramParameter;
  G.compile.slow = G.compile.slow || [];
  ctx.getProgramParameter = function(){ var t=now(); var r=gpp.apply(ctx,arguments);
    var d=now()-t; G.compile.statusMs += d;
    if (d > 1) G.compile.slow.push({ ctx: rec.label, ms: Math.round(d*10)/10, at: Math.round(t) });
    return r; };
  var gsp = ctx.getShaderParameter;
  if (gsp) ctx.getShaderParameter = function(){ var t=now(); var r=gsp.apply(ctx,arguments);
    var d=now()-t; G.compile.shaderStatusMs = (G.compile.shaderStatusMs||0)+d;
    if (d > 1) G.compile.slow.push({ ctx: rec.label, ms: Math.round(d*10)/10, at: Math.round(t), kind:'shader' });
    return r; };

  /* --- record the framebuffer sizes this context allocates ------------ */
  var ti = ctx.texImage2D;
  rec.rt = [];
  ctx.texImage2D = function(){
    var a = arguments;
    if (a.length >= 6 && typeof a[3] === 'number' && typeof a[4] === 'number'){
      var k = a[3]+'x'+a[4];
      if (rec.rt.indexOf(k) === -1 && rec.rt.length < 24) rec.rt.push(k);
    }
    return ti.apply(ctx, a);
  };
  return ctx;
};

/* --- glass / backdrop-filter kill ------------------------------------- */
if (has('glass') || has('bdf')){
  var strip = function(){
    var sel = has('bdf') ? '*' : '[data-glass]';
    var els = document.querySelectorAll(sel), n = 0;
    for (var i=0;i<els.length;i++){
      var e = els[i];
      if (has('bdf')){
        var cs2 = getComputedStyle(e);
        var v = cs2.backdropFilter || cs2.webkitBackdropFilter;
        if (!v || v === 'none') continue;
      }
      e.style.setProperty('backdrop-filter','none','important');
      e.style.setProperty('-webkit-backdrop-filter','none','important');
      n++;
    }
    window.__STRIPPED__ = n;
  };
  addEventListener('load', function(){ setTimeout(strip, 400); setTimeout(strip, 2500); });
}

/* --- kill shader.js's rAF entirely ------------------------------------- */
if (has('rafenv')){
  /* shader.js registers its loop from inside its IIFE; the cheapest surgical
     stop is to remove the canvas before the script runs, which makes its
     early-out at shader.js:49/50 fire. */
  var ro = new MutationObserver(function(){
    var c = document.getElementById('env');
    if (c){ c.id = 'env-disabled'; ro.disconnect(); }
  });
  ro.observe(document.documentElement, { childList:true, subtree:true });
}

/* --- load-phase long tasks, for attributing bundle parse/compile -------- */
G.longtasks = [];
try {
  new PerformanceObserver(function(l){
    l.getEntries().forEach(function(e){
      if (G.longtasks.length < 200)
        G.longtasks.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) });
    });
  }).observe({ entryTypes:['longtask'] });
} catch(e){}

/* --- per-frame sampler (native rAF, registered first, drains last) ------ */
var last = 0;
(function tick(t){
  if (G.sampling){
    if (last){
      var row = { ms: Math.round((t-last)*100)/100, y: Math.round(window.scrollY), c: [] };
      for (var i=0;i<G.ctxs.length;i++){
        var r = G.ctxs[i];
        row.c.push([r.f.draws, r.f.uniforms, r.f.texImage, r.f.clears]);
      }
      G.frames.push(row);
    }
    last = t;
  } else last = 0;
  for (var j=0;j<G.ctxs.length;j++){
    G.ctxs[j].u4idx = 0;
    var q = G.ctxs[j].f;
    q.draws=0;q.drawVerts=0;q.texImage=0;q.texSub=0;q.bufferData=0;q.uniforms=0;
    q.useProgram=0;q.bindFB=0;q.clears=0;q.readPixels=0;
  }
  natRAF(tick);
})(now());

G.begin = function(){ G.frames = []; G.t0 = now(); G.sampling = true; };
function pct(a,p){ if(!a.length) return null; var s=a.slice().sort(function(x,y){return x-y;});
  return s[Math.min(s.length-1, Math.floor(p*s.length))]; }
G.end = function(){
  G.sampling = false;
  var f = G.frames, n = f.length, ms = f.map(function(r){return r.ms;});
  var sum=0, o16=0, o50=0, worst=0;
  for (var i=0;i<n;i++){ sum+=ms[i]; if(ms[i]>16.7)o16++; if(ms[i]>50)o50++; if(ms[i]>worst)worst=ms[i]; }
  var per = G.ctxs.map(function(r,i){
    var d=0, u=0, tx=0, cl=0, framesDrawing=0;
    for (var k=0;k<n;k++){ var c=f[k].c[i]; if(!c) continue;
      d+=c[0]; u+=c[1]; tx+=c[2]; cl+=c[3]; if(c[0]>0) framesDrawing++; }
    return { ctx:r.label, type:r.type, killed:r.killFn ? r.killFn() : false,
             drawsTotal:d, drawsPerFrame: n? Math.round(d/n*100)/100 : 0,
             uniformsPerFrame: n? Math.round(u/n*10)/10 : 0,
             texImagePerFrame: n? Math.round(tx/n*100)/100 : 0,
             clearsPerFrame: n? Math.round(cl/n*100)/100 : 0,
             framesDrawingPct: n? Math.round(framesDrawing/n*100) : 0,
             lastViewport: r.lastViewport||null,
             lastUniform4f: r.u4 ? r.u4.map(function(v){ return v.map(function(x){ return Math.round(x*1e5)/1e5; }); }) : null,
             canvasSize: r.canvas ? r.canvas.width+'x'+r.canvas.height : null,
             cssDisplay: r.canvas ? getComputedStyle(r.canvas).display : null };
  });
  return { frames:n, wallMs: Math.round(now()-G.t0),
           avg: n?Math.round(sum/n*100)/100:null, p50:pct(ms,.5), p95:pct(ms,.95),
           p99:pct(ms,.99), worst:Math.round(worst*100)/100,
           over16pct: n?Math.round(o16/n*100):null, over50:o50,
           y: n?{first:f[0].y, last:f[n-1].y}:null,
           perContext: per };
};
G.inventory = function(){
  var dbg = null;
  return {
    dpr: window.devicePixelRatio,
    vp: window.innerWidth+'x'+window.innerHeight,
    maxScroll: document.documentElement.scrollHeight - window.innerHeight,
    webglContexts: G.ctxs.length,
    twoDContexts: G.ctx2d.length,
    contexts: G.ctxs.map(function(r){
      var cv = r.canvas, cs = cv ? getComputedStyle(cv) : null;
      var rect = cv ? cv.getBoundingClientRect() : null;
      var gl = null; try { gl = natGet.call(cv, r.type); } catch(e){}
      var ren = null, ven = null, lost = null;
      try {
        var ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
        if (ext){ ren = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
                  ven = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL); }
        lost = gl ? gl.isContextLost() : null;
      } catch(e){}
      return {
        label: r.label, type: r.type, attrs: r.attrs,
        createdAtMs: r.createdAtMs,
        backingStore: cv ? cv.width+'x'+cv.height : null,
        backingPx: cv ? cv.width*cv.height : null,
        cssSize: rect ? Math.round(rect.width)+'x'+Math.round(rect.height) : null,
        cssPx: rect ? Math.round(rect.width*rect.height) : null,
        effectiveDpr: (cv && rect && rect.width) ? Math.round(cv.width/rect.width*1000)/1000 : null,
        display: cs ? cs.display : null,
        position: cs ? cs.position : null,
        zIndex: cs ? cs.zIndex : null,
        renderTargetsSeen: r.rt,
        lastViewport: r.lastViewport || null,
        lifetime: { draws:r.draws, drawVerts:r.drawVerts, texImage:r.texImage,
                    bufferData:r.bufferData, uniforms:r.uniforms,
                    useProgram:r.useProgram, clears:r.clears, readPixels:r.readPixels },
        renderer: ren, vendor: ven, contextLost: lost
      };
    }),
    compile: { shaders:G.compile.shaders, programs:G.compile.programs,
               shaderMs: Math.round(G.compile.shaderMs*100)/100,
               linkMs: Math.round(G.compile.linkMs*100)/100,
               statusMs: Math.round(G.compile.statusMs*100)/100,
               shaderStatusMs: Math.round((G.compile.shaderStatusMs||0)*100)/100,
               slow: G.compile.slow || [],
               firstAtMs: G.compile.first, lastAtMs: G.compile.last },
    longtasksDuringLoad: G.longtasks.slice(0, 60),
    longtaskTotalMs: G.longtasks.reduce(function(a,b){ return a+b.ms; }, 0),
    resources: performance.getEntriesByType('resource')
      .filter(function(r){ return /\.(js|png|jpg|woff2?)$/.test(r.name); })
      .map(function(r){ return { n: r.name.split('/').pop(),
        start: Math.round(r.startTime), dur: Math.round(r.duration),
        size: r.decodedBodySize || r.transferSize || 0 }; })
      .sort(function(a,b){ return b.size - a.size; }).slice(0, 14),
    glassElements: [].slice.call(document.querySelectorAll('[data-glass]')).map(function(e){
      var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { cls: e.className, w: Math.round(r.width), h: Math.round(r.height),
               bdf: (cs.backdropFilter || cs.webkitBackdropFilter || '').slice(0, 60),
               bloom: e.getAttribute('data-glass-bloom'),
               depth: e.getAttribute('data-glass-depth'),
               refraction: e.getAttribute('data-glass-refraction') }; }),
    glassCount: document.querySelectorAll('[data-glass]').length,
    stripped: window.__STRIPPED__ || 0
  };
};
G.seek = function(y){ window.scrollTo(0,y); return Math.round(window.scrollY); };

/* --- flip an arm on, mid-session ------------------------------------- */
var bdfSaved = null;
function bdfApply(on){
  if (bdfSaved === null){
    bdfSaved = [];
    var els = document.querySelectorAll('[data-glass]');
    for (var i=0;i<els.length;i++) bdfSaved.push(els[i]);
  }
  for (var j=0;j<bdfSaved.length;j++){
    if (on){ bdfSaved[j].style.setProperty('backdrop-filter','none','important');
             bdfSaved[j].style.setProperty('-webkit-backdrop-filter','none','important'); }
    else   { bdfSaved[j].style.removeProperty('backdrop-filter');
             bdfSaved[j].style.removeProperty('-webkit-backdrop-filter'); }
  }
  return bdfSaved.length;
}
G.setKill = function(list){
  LIVE = {};
  (list||[]).forEach(function(k){ LIVE[k] = true; });
  bdfApply(!!LIVE.glass);
  return Object.keys(LIVE);
};

/* --- rAF-PACED sweep -------------------------------------------------
   Advances the scroll a FIXED number of px on every frame for a FIXED number
   of frames, so both arms of an A/B do byte-for-byte the same amount of scroll
   work and the only variable left is the thing being killed. Wall-clock per
   frame is then a direct cost comparison. (perf.mjs deliberately does the
   opposite — a wall-clock-paced drive — because it is measuring the jank a
   real wheel produces; that is the right tool for that question and the wrong
   one for this one.) */
G.sweep = function(from, px, n){
  return new Promise(function(res){
    window.scrollTo(0, from);
    var y = from, i = 0, t0 = 0, out = [];
    natRAF(function step(t){
      if (t0){ out.push(Math.round((t-t0)*100)/100); }
      t0 = t;
      if (i++ >= n){ res(out); return; }
      y += px; window.scrollTo(0, y);
      natRAF(step);
    });
  });
};
G.drive = function(from,to,step,tick){
  return new Promise(function(res){
    window.scrollTo(0,from); var y=from;
    var iv=setInterval(function(){ y+=step;
      if(y>=to){ window.scrollTo(0,to); clearInterval(iv); setTimeout(res,250); }
      else window.scrollTo(0,y); }, tick);
  });
};
})();`;
}

/* --------------------------------------------------------- plumbing ------ */
const PORT = 9200 + Math.floor(Math.random()*700);
const profile = A.profile || path.join(__dirname, 'cprofile-webgl-' + (process.pid % 8));
function launch() {
  return spawn(CHROME, [
    '--headless=new',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--disable-features=CalculateNativeWinOcclusion',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    '--window-size=' + WIDTH + ',' + HEIGHT,
    '--force-device-scale-factor=1',
    '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check',
    '--disable-extensions',
    '--enable-unsafe-swiftshader',
    '--allow-file-access-from-files',
    'about:blank'
  ], { stdio: 'ignore' });
}
async function target() {
  let up = false;
  for (let i = 0; i < 240 && !up; i++) {
    try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); up = true; }
    catch (e) { await sleep(250); }
  }
  if (!up) throw new Error('chrome never came up on ' + PORT);
  for (const method of ['PUT', 'GET']) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method });
      if (!r.ok) continue;
      const t = await r.json();
      if (t && t.webSocketDebuggerUrl) return t;
    } catch (e) {}
  }
  throw new Error('no usable target on ' + PORT);
}
function connect(url) {
  const ws = new WebSocket(url);
  let id = 0; const pending = new Map(), events = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method) events.push(m); };
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  return { ws, send, events, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

(async () => {
  const chrome = launch();
  const out = { harness: 'tools/perf-webgl.mjs', url: URL_, viewport: WIDTH + 'x' + HEIGHT,
                mode: MODE, kill: KILL, windows: [] };
  let code = 0;
  try {
    const page = await target();
    const cdp = connect(page.webSocketDebuggerUrl);
    await cdp.ready;
    const { send } = cdp;
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    await send('Performance.enable'); await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride',
      { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: instrumentation(KILL) });

    const ev = async (expr, awaitP = false) => {
      const r = await send('Runtime.evaluate',
        { expression: expr, awaitPromise: awaitP, returnByValue: true });
      if (r.result && r.result.exceptionDetails)
        throw new Error('EVAL: ' + JSON.stringify(r.result.exceptionDetails.exception || r.result.exceptionDetails.text));
      return r.result && r.result.result ? r.result.result.value : null;
    };
    const metrics = async () => { const m = await send('Performance.getMetrics');
      const o = {}; for (const x of m.result.metrics) o[x.name] = x.value; return o; };
    const diff = (a, b) => { const keep = ['LayoutCount','RecalcStyleCount','RecalcStyleDuration',
      'LayoutDuration','ScriptDuration','TaskDuration','ThreadTime','ProcessTime','JSHeapUsedSize'];
      const o = {}; for (const k of keep) if (a[k] !== undefined) { const d = b[k]-a[k];
        o[k] = /Duration|Time$/.test(k) ? Math.round(d*1000)/1000 : (k.startsWith('JSHeap') ? b[k] : Math.round(d)); }
      return o; };

    const tNav = Date.now();
    await send('Page.navigate', { url: URL_ });
    const readyGate = async (budget) => { const t = Date.now(); let st = null;
      while (Date.now() - t < budget) {
        st = await ev(`(function(){var H=document.documentElement;return {rs:document.readyState,
              loading:H.classList.contains('is-loading'), sh:H.scrollHeight, vh:innerHeight};})()`).catch(() => null);
        if (st && st.rs === 'complete' && !st.loading && st.sh > st.vh + 10) return { ok: true, ms: Date.now()-t, st };
        await sleep(50); }
      return { ok: false, ms: Date.now()-t, st }; };
    const gate = await readyGate(60000);
    if (!gate.ok) throw new Error('never scrollable: ' + JSON.stringify(gate.st));
    out.loadPhase = { navToScrollableMs: Date.now() - tNav };
    await sleep(1500);
    const href = await ev('location.href');
    if (!href || href.indexOf(URL_) !== 0) throw new Error('WRONG TAB: ' + href);

    out.inventory = JSON.parse(await ev('JSON.stringify(__GL__.inventory())'));
    const max = out.inventory.maxScroll;

    async function sample(name, body, ms) {
      await ev('__GL__.begin()');
      const mA = await metrics();
      await body();
      const mB = await metrics();
      const w = JSON.parse(await ev('JSON.stringify(__GL__.end())'));
      w.name = name; w.engine = diff(mA, mB);
      if (w.frames) w.mainThreadMsPerFrame = Math.round(w.engine.TaskDuration*1000/w.frames*100)/100;
      out.windows.push(w); return w;
    }

    if (MODE === 'inventory') {
      const stops = (A.stops ? A.stops.split(',').map(Number)
        : [0, 600, 2000, 4000, 7000, 11000, 13000, 16000, Math.round(max*0.92), max]);
      for (const y of stops) {
        await ev(`__GL__.seek(${Math.min(y, max)})`);
        await sleep(900);
        await sample('hold@' + y, () => sleep(1600));
      }
      /* re-read inventory after the whole walk — canvas sizes may have changed */
      out.inventoryAfterWalk = JSON.parse(await ev('JSON.stringify(__GL__.inventory())'));
    }

    /* ---- interleaved, single-load A/B ---------------------------------- */
    if (MODE === 'abx') {
      const from = +(A.from || 0);
      const px   = +(A.px || 9);
      const n    = +(A.n || 180);
      const reps = +(A.reps || 4);
      const arms = (A.arms || 'base|env').split('|')
                     .map(a => a === 'base' ? [] : a.split('+'));
      const armNames = (A.arms || 'base|env').split('|');
      const res = {};
      armNames.forEach(a => res[a] = []);
      /* warm: one full sweep of the band, discarded */
      await ev(`__GL__.setKill([])`);
      await ev(`__GL__.sweep(${from}, ${px}, 40)`, true);
      for (let r = 0; r < reps; r++) {
        for (let a = 0; a < arms.length; a++) {
          const applied = await ev(`JSON.stringify(__GL__.setKill(${JSON.stringify(arms[a])}))`);
          await ev(`__GL__.seek(${from})`); await sleep(700);
          await ev('__GL__.begin()');
          const mA = await metrics();
          const deltas = await ev(`__GL__.sweep(${from}, ${px}, ${n})`, true);
          const mB = await metrics();
          const w = JSON.parse(await ev('JSON.stringify(__GL__.end())'));
          const sorted = deltas.slice().sort((x, y) => x - y);
          const sum = deltas.reduce((s2, x) => s2 + x, 0);
          res[armNames[a]].push({
            rep: r, applied: JSON.parse(applied),
            frames: deltas.length,
            avg: Math.round(sum / deltas.length * 100) / 100,
            p50: sorted[Math.floor(sorted.length * .5)],
            p95: sorted[Math.floor(sorted.length * .95)],
            totalMs: Math.round(sum),
            mainThreadMs: Math.round(diff(mA, mB).TaskDuration * 1000),
            drawsPerFrame: w.perContext.filter(c => c.drawsTotal > 0)
              .map(c => c.ctx + ':' + c.drawsPerFrame),
            u4: w.perContext.filter(c => c.lastUniform4f && c.lastUniform4f.length)
              .map(c => c.ctx + ' ' + JSON.stringify(c.lastUniform4f))
          });
        }
      }
      const summ = {};
      for (const a of armNames) {
        const avgs = res[a].map(x => x.avg).sort((x, y) => x - y);
        const tots = res[a].map(x => x.totalMs).sort((x, y) => x - y);
        const mts  = res[a].map(x => x.mainThreadMs).sort((x, y) => x - y);
        summ[a] = { reps: avgs.length,
                    medianAvgMs: avgs[Math.floor(avgs.length / 2)],
                    avgs, medianTotalMs: tots[Math.floor(tots.length / 2)],
                    medianMainThreadMs: mts[Math.floor(mts.length / 2)] };
      }
      out.abx = { from, px, n, reps, band: from + '..' + (from + px * n), summary: summ, runs: res };
    }

    if (MODE === 'ab') {
      const from = +(A.from || 0), to = +(A.to || max);
      await ev(`__GL__.seek(${from})`); await sleep(1400);
      await sample('band ' + from + '-' + to, () => ev(`__GL__.drive(${from},${to},${STEP},${TICK})`, true));
    }

    if (MODE === 'retire') {
      const step = +(A.rstep || 1000);
      out.retireWalk = [];
      for (let y = 0; y <= max; y += step) {
        await ev(`__GL__.seek(${y})`); await sleep(500);
        const w = await sample('y' + y, () => sleep(700));
        out.retireWalk.push({ y, avgMs: w.avg,
          drawing: w.perContext.filter(c => c.drawsTotal > 0)
            .map(c => c.ctx + ':' + c.drawsPerFrame + '/f') });
        out.windows.pop();
      }
    }

    out.consoleErrors = cdp.events.filter(e => e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      .map(e => e.params.entry.text).slice(0, 12);
  } catch (e) { out.error = e.message + '\n' + e.stack; code = 1; }
  finally {
    console.log(JSON.stringify(out, null, 1));
    if (A.out) fs.writeFileSync(A.out, JSON.stringify(out, null, 1));
    try { chrome.kill(); } catch (e) {}
    setTimeout(() => process.exit(code), 300);
  }
})();
