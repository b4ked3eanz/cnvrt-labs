/* ============================================================================
   tools/perf.mjs — the repeatable performance harness PERF-FINDINGS.md promised.

   Drives real Chrome over the DevTools protocol (same launch flags as
   tools/shot.js — headless=new, real ANGLE/D3D11 where the machine has it),
   injects instrumentation BEFORE any page script runs, samples raw rAF frame
   deltas while driving window.scrollTo on a fixed interval, diffs
   Performance.getMetrics across every window, and prints JSON.

   No dependencies. Node 22+ (global WebSocket, global fetch).

   USAGE
     node tools/perf.mjs --mode=idle
     node tools/perf.mjs --mode=scroll --w=1920 --h=1200
     node tools/perf.mjs --mode=sections                  per-section walk
     node tools/perf.mjs --mode=sections --stacks         attribution pass
     node tools/perf.mjs --mode=range --from=8000 --to=14000
     node tools/perf.mjs --mode=loader
     node tools/perf.mjs --mode=all                       loader + idle + full + sections

   OPTIONS
     --url=http://127.0.0.1:8811/   page under test
     --w=1440 --h=900               viewport (device metrics AND window size)
     --mode=...                     idle | scroll | range | sections | loader | thrash | all
     --from= --to=                  scroll band in px, for --mode=range
     --dur=3000                     idle sample duration, ms
     --step=24                      px advanced per scroll tick (24px @16ms = 1500px/s)
     --tick=16                      ms between scroll ticks
     --settle=1200                  ms to sit still after seeking before sampling
     --warm                         round-trip the whole page once before measuring
     --stacks                       capture new Error().stack per instrumented call
                                    (ON automatically for --mode=thrash)
     --slow=50                      ms above which a frame is recorded with attribution
     --sections=hero,work-pin       restrict --mode=sections to these bands
     --out=path.json                also write the JSON to a file
     --keep                         leave Chrome running (debugging the harness)

   WHAT EACH WINDOW REPORTS
     avg/p50/p95/p99/worst  raw rAF deltas, ms. Headless Chrome here has no
                            vsync, so a delta is the time the frame actually
                            took to produce, not a 16.7ms-quantised present.
     engine                 Performance.getMetrics diffed across the window.
     perFrameMs             the same divided by the frame count, plus
                            `notMainThread` = frame delta minus main-thread
                            TaskDuration, i.e. what raster/GPU/compositing took.
     topSites / rafCost     file:line attribution (needs --stacks for names).
     y {first,last,moved}   proof the scroll actually travelled.
     valid                  false when it did not — see the readiness gate.
     canary                 a fixed CPU spin loop timed in Node before/after.
                            ~17ms idle on this box; much higher means another
                            process was competing and the run is inflated.

   WHY --stacks IS OPT-IN
     Capturing a stack on every getBoundingClientRect is itself expensive and
     would inflate the very frame times we are trying to measure. Frame-timing
     runs therefore use counters only; attribution is a separate pass. Any
     number produced with --stacks on is labelled as such in the output.

   TWO TRAPS THIS HARNESS NOW REFUSES TO FALL INTO, both of which produced
   confident, wrong, FAST-looking numbers before they were caught:
     1. loader.css puts `overflow:hidden; height:100%` on <html> while
        `is-loading` is set, and loader.js sets that class at the END of <body>.
        A wait that starts before the class exists returns instantly, every
        scrollTo then clamps to 0, and the band reports the page's idle frame
        time as if it were the section's cost. readyGate() polls readyState,
        the class, AND scrollHeight > innerHeight.
     2. A band whose scroll did not travel is marked `valid: false` rather than
        reported as the fastest section on the site.
   ==========================================================================*/

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* ---------------------------------------------------------------- args --- */
const A = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) A[m[1]] = m[2] === undefined ? true : m[2];
}
const URL_    = A.url    || 'http://127.0.0.1:8811/';
const WIDTH   = +(A.w    || 1440);
const HEIGHT  = +(A.h    || 900);
const MODE    = A.mode   || 'scroll';
const DUR     = +(A.dur  || 3000);
const STEP    = +(A.step || 24);
const TICK    = +(A.tick || 16);
const SETTLE  = +(A.settle || 1200);
const SLOW    = +(A.slow || 50);
const STACKS  = !!A.stacks || MODE === 'thrash';
const KEEP    = !!A.keep;

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* MACHINE-CONTENTION CANARY. This box is shared: another agent's Playwright
   Chromium was hammering the same CPU/GPU during one of these runs and every
   number in it came back ~2x worse. A fixed spin loop, timed before and after
   the run, says whether the machine was busy — so a contaminated run can be
   thrown away instead of quoted. Baseline on an idle i5-10500H: ~17 ms. */
function canary() {
  let best = Infinity, x = 0;
  for (let k = 0; k < 3; k++) {          /* first pass is cold JIT — take the best */
    const t = process.hrtime.bigint();
    x = 0;
    for (let i = 0; i < 8e6; i++) x += Math.sqrt(i);
    best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6);
  }
  return { ms: best, x: x > 0 };
}

/* ============================================================================
   THE INJECTED INSTRUMENTATION.

   Runs via Page.addScriptToEvaluateOnNewDocument, i.e. before index.html's
   first <script>. Wraps:
     requestAnimationFrame        (registration site + per-callback cost)
     addEventListener             (type + site)
     getBoundingClientRect / getClientRects / getBBox
     getComputedStyle
     client* / offset* / scroll*  layout-forcing accessors
   Each call is attributed to a source line from new Error().stack when
   cfg.stacks is on; when it is off only the counters move, which is cheap
   enough not to distort the frame deltas.
   ==========================================================================*/
function instrumentation(cfg) {
  return `(function(){
  var CFG = ${JSON.stringify(cfg)};
  var now = performance.now.bind(performance);
  var natRAF = window.requestAnimationFrame.bind(window);

  var P = window.__PERF__ = {
    cfg: CFG,
    all:  { sites:{}, raf:{}, ev:{}, n:0, rafN:0 },   /* lifetime */
    win:  { sites:{}, raf:{}, ev:{}, n:0, rafN:0 },   /* current window */
    frames: [], slow: [], longtasks: [],
    sampling: false, t0: 0,
    navStart: now()
  };

  /* ---- attribution ---------------------------------------------------- */
  function site(){
    if (!CFG.stacks) return '-';
    var s;
    try { throw new Error(); } catch(e){ s = e.stack; }
    if (!s) return '?';
    var L = s.split('\\n');
    for (var i=1;i<L.length;i++){
      if (L[i].indexOf('perf-instr.js') !== -1) continue;
      var m = L[i].match(/\\(?((?:https?|file):\\/\\/[^\\s)]+?):(\\d+):(\\d+)\\)?\\s*$/);
      if (!m) continue;
      return m[1].replace(/^https?:\\/\\/[^/]+\\//,'') + ':' + m[2];
    }
    return '?';
  }
  function bump(k){
    P.all.sites[k] = (P.all.sites[k]||0)+1; P.all.n++;
    P.win.sites[k] = (P.win.sites[k]||0)+1; P.win.n++;
    P.iv[k] = (P.iv[k]||0)+1; P.ivN++;
  }
  P.iv = {}; P.ivN = 0; P.ivRaf = {}; P.ys = [];

  /* ---- accessors ------------------------------------------------------ */
  function wrapGet(proto, prop, label){
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.get) return;
    var g = d.get;
    Object.defineProperty(proto, prop, {
      configurable:true, enumerable:d.enumerable,
      get: function(){ bump(label + '  ' + site()); return g.call(this); },
      set: d.set
    });
  }
  function wrapFn(proto, name, label){
    var f = proto && proto[name];
    if (typeof f !== 'function') return;
    proto[name] = function(){ bump(label + '  ' + site()); return f.apply(this, arguments); };
  }

  var E = Element.prototype, H = HTMLElement.prototype;
  ['clientWidth','clientHeight','clientTop','clientLeft',
   'scrollWidth','scrollHeight','scrollTop','scrollLeft'].forEach(function(p){ wrapGet(E,p,p); });
  ['offsetWidth','offsetHeight','offsetTop','offsetLeft','offsetParent']
    .forEach(function(p){ wrapGet(H,p,p); });
  wrapFn(E,'getBoundingClientRect','getBoundingClientRect');
  wrapFn(E,'getClientRects','getClientRects');
  if (window.Range) wrapFn(Range.prototype,'getBoundingClientRect','Range.getBoundingClientRect');
  if (window.SVGGraphicsElement) wrapFn(SVGGraphicsElement.prototype,'getBBox','getBBox');
  var gcs = window.getComputedStyle;
  window.getComputedStyle = function(){ bump('getComputedStyle  ' + site()); return gcs.apply(window, arguments); };
  /* window.scrollY / innerHeight are cheap reads, not layout forcing — not wrapped. */

  /* ---- requestAnimationFrame ------------------------------------------ */
  window.requestAnimationFrame = function(cb){
    var s = site();
    P.all.rafN++; P.win.rafN++;
    var a = P.all.raf[s] || (P.all.raf[s] = {n:0, ms:0, max:0});
    a.n++;
    return natRAF(function(t){
      var t0 = now(), r;
      try { r = cb(t); }
      finally {
        var d = now() - t0;
        a.ms += d; if (d > a.max) a.max = d;
        var w = P.win.raf[s] || (P.win.raf[s] = {n:0, ms:0, max:0});
        w.n++; w.ms += d; if (d > w.max) w.max = d;
        P.ivRaf[s] = (P.ivRaf[s]||0) + d;
      }
      return r;
    });
  };

  /* ---- addEventListener ----------------------------------------------- */
  ['EventTarget'].forEach(function(){});
  var ael = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(type, fn, opt){
    var k = type + '  ' + site() + (opt && opt.passive ? '  [passive]' : '');
    P.all.ev[k] = (P.all.ev[k]||0)+1;
    P.win.ev[k] = (P.win.ev[k]||0)+1;
    return ael.apply(this, arguments);
  };

  /* ---- long tasks ------------------------------------------------------ */
  try {
    new PerformanceObserver(function(list){
      list.getEntries().forEach(function(e){
        if (!P.sampling) return;
        P.longtasks.push({ start: Math.round(e.startTime), dur: Math.round(e.duration),
                           name: e.name,
                           attr: (e.attribution||[]).map(function(a){
                             return a.name + '/' + a.containerType + (a.containerName? '#'+a.containerName : ''); }) });
      });
    }).observe({ entryTypes:['longtask'] });
  } catch(err) {}

  /* ---- the frame sampler ----------------------------------------------
     Uses the NATIVE rAF captured before the wrapper, so the sampler neither
     attributes itself nor pays the wrapper's cost. One tick per frame; the
     delta is the real presented-frame interval. -------------------------- */
  var last = 0;
  (function tick(t){
    if (P.sampling) {
      P.ys.push(Math.round(window.scrollY));
      if (last) {
        var d = t - last;
        P.frames.push(Math.round(d*100)/100);
        if (d >= CFG.slow) {
          P.slow.push({ at: Math.round(t - P.t0), ms: Math.round(d*100)/100,
                        reads: P.ivN, sites: P.iv, raf: P.ivRaf,
                        y: Math.round(window.scrollY) });
        }
      }
      last = t;
    } else { last = 0; }
    P.iv = {}; P.ivN = 0; P.ivRaf = {};
    natRAF(tick);
  })(now());

  /* ---- window control -------------------------------------------------- */
  P.begin = function(name){
    P.name = name;
    P.win = { sites:{}, raf:{}, ev:{}, n:0, rafN:0 };
    P.frames = []; P.slow = []; P.longtasks = []; P.ys = [];
    P.iv = {}; P.ivN = 0; P.ivRaf = {};
    P.t0 = now();
    P.sampling = true;
  };
  function pct(a,p){ if(!a.length) return null; var s=a.slice().sort(function(x,y){return x-y;});
    return s[Math.min(s.length-1, Math.floor(p*s.length))]; }
  P.end = function(){
    P.sampling = false;
    var f = P.frames, n = f.length;
    var sum = 0, over16 = 0, over50 = 0, worst = 0;
    for (var i=0;i<n;i++){ sum += f[i]; if(f[i]>16.7) over16++; if(f[i]>50) over50++; if(f[i]>worst) worst=f[i]; }
    var top = Object.keys(P.win.sites).map(function(k){ return [k, P.win.sites[k]]; })
                    .sort(function(a,b){ return b[1]-a[1]; }).slice(0,25);
    var raf = Object.keys(P.win.raf).map(function(k){ var v=P.win.raf[k];
                    return { site:k, calls:v.n, ms:Math.round(v.ms*10)/10, max:Math.round(v.max*10)/10 }; })
                    .sort(function(a,b){ return b.ms-a.ms; }).slice(0,20);
    return {
      name: P.name,
      wallMs: Math.round(now()-P.t0),
      /* PROOF THE SCROLL ACTUALLY MOVED. A band whose scroll never advanced
         reports the page's idle frame time and looks like the fastest section
         on the site. Sampled once per frame from the same rAF as the deltas. */
      y: P.ys.length ? { first: P.ys[0], last: P.ys[P.ys.length-1],
                         min: Math.min.apply(null, P.ys), max: Math.max.apply(null, P.ys),
                         moved: Math.max.apply(null, P.ys) - Math.min.apply(null, P.ys) } : null,
      frames: n,
      avg:   n? Math.round(sum/n*100)/100 : null,
      p50:   pct(f,0.50), p95: pct(f,0.95), p99: pct(f,0.99),
      worst: Math.round(worst*100)/100,
      fps:   n? Math.round(1000/(sum/n)*10)/10 : null,
      over16: over16, over16pct: n? Math.round(over16/n*100) : null,
      over50: over50,
      layoutReads: P.win.n,
      rafRegistrations: P.win.rafN,
      topSites: top,
      rafCost: raf,
      listeners: P.win.ev,
      slowFrames: P.slow.slice(0,40),
      longtasks: P.longtasks.slice(0,40),
      stacksOn: CFG.stacks
    };
  };

  /* ---- the scroll driver ----------------------------------------------
     window.scrollTo on a fixed setInterval, NOT rAF-paced: a real wheel /
     trackpad keeps delivering scroll deltas whether or not the page managed
     to draw, and rAF-pacing would hide exactly the jank we are measuring. */
  P.drive = function(from, to, step, tick){
    return new Promise(function(res){
      window.scrollTo(0, from);
      var y = from;
      var iv = setInterval(function(){
        y += step;
        if (y >= to) { window.scrollTo(0, to); clearInterval(iv); setTimeout(res, 250); }
        else window.scrollTo(0, y);
      }, tick);
    });
  };
  P.seek = function(y){
    window.scrollTo(0, y);
    var H = document.documentElement;
    return { asked: y, got: Math.round(window.scrollY), sh: H.scrollHeight,
             cls: H.className, bodyCls: document.body.className,
             ovfY: getComputedStyle(H).overflowY, htmlH: getComputedStyle(H).height,
             workH: (document.getElementById('work')||{style:{}}).style.height };
  };

  /* ---- page geometry --------------------------------------------------- */
  P.geometry = function(){
    var out = {}, ids = ['hero','offerings','work','studio','pricing','faq','footer'];
    ids.forEach(function(id){
      var el = document.getElementById(id);
      if (!el) return;
      var r = el.getBoundingClientRect();
      out[id] = { top: Math.round(r.top + window.scrollY), h: Math.round(r.height) };
    });
    /* The #work spacer is 12440px of scroll that contains FOUR different
       animations (pin/scrub, release, the turn+pricing, the studio envelope).
       Reporting it as one band would hide which of them is expensive, so the
       sub-boundaries are taken from work.js's own published budget. */
    var beat = null, st = null;
    try { beat = window.WK_BEAT ? window.WK_BEAT() : null; } catch(e){}
    try { st = window.WK && window.WK.state ? window.WK.state() : null; } catch(e){}
    /* MEASURE THE SCROLL RANGE, DO NOT TRUST ONE READ OF IT.
       documentElement.scrollHeight came back as exactly innerHeight on one
       1920x1200 run while every section rect said the document was 23794 tall,
       and the whole battery then drove a zero-length scroll and reported idle
       numbers as if they were scroll numbers. So: take the max of every height
       source AND confirm it by actually scrolling to the end and reading
       scrollY back. The scroll is the authority; the properties are hints. */
    var y0 = window.scrollY;
    window.scrollTo(0, 1e7);
    var probed = window.scrollY;
    window.scrollTo(0, y0);
    var declared = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight,
                            document.documentElement.offsetHeight, document.body.offsetHeight);
    var maxScroll = Math.max(probed, declared - window.innerHeight);
    return { sections: out, beat: beat, wkState: st,
             docHeight: Math.max(declared, probed + window.innerHeight),
             maxScroll: maxScroll,
             maxScrollProbed: probed, docHeightDeclared: declared,
             vh: window.innerHeight, vw: window.innerWidth,
             dpr: window.devicePixelRatio };
  };

  /* WHAT THE COMPOSITOR IS HOLDING RIGHT NOW. Read outside every sampling
     window (it walks the whole tree and would pollute the counts it is meant
     to explain). Promoted layers and live filters are the two things that make
     a page cost more AFTER you have scrolled through it than before. */
  P.layers = function(){
    var all = document.querySelectorAll('*');
    var wc = 0, fl = 0, bf = 0, fx = [];
    for (var i=0;i<all.length;i++){
      var cs = getComputedStyle(all[i]);
      if (cs.willChange && cs.willChange !== 'auto') wc++;
      if (cs.filter && cs.filter !== 'none') { fl++; if (fx.length < 12) fx.push((all[i].id || all[i].className || all[i].tagName) + ' :: ' + cs.filter.slice(0,60)); }
      if (cs.backdropFilter && cs.backdropFilter !== 'none') bf++;
    }
    return { nodes: all.length, willChange: wc, filter: fl, backdropFilter: bf, filters: fx };
  };

  P.renderer = function(){
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return 'no webgl';
      var e = gl.getExtension('WEBGL_debug_renderer_info');
      return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    } catch(err){ return 'err ' + err.message; }
  };
//# sourceURL=perf-instr.js
})();`;
}

/* ============================================================================
   CDP plumbing — lifted from tools/shot.js (own port, own tab, cache off).
   ==========================================================================*/
const PORT = 9400 + (process.pid % 400);
const profile = path.join(__dirname, 'cprofile-perf');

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
  for (let i = 0; i < 80 && !up; i++) {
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
  const j = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const blanks = j.filter(t => t.type === 'page' && t.webSocketDebuggerUrl &&
                               (t.url === 'about:blank' || t.url === ''));
  if (blanks.length) return blanks[blanks.length - 1];
  const p = j.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
  if (p) return p;
  throw new Error('no usable target on ' + PORT);
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map(), events = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method) events.push(m);
  };
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  return { ws, send, events,
           ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

/* ============================================================================ */
(async () => {
  const canaryBefore = canary().ms;
  const chrome = launch();
  const result = { harness: 'tools/perf.mjs', url: URL_, viewport: WIDTH + 'x' + HEIGHT,
                   mode: MODE, stacks: STACKS, step: STEP, tickMs: TICK,
                   startedAt: new Date().toISOString(), windows: [] };
  let code = 0;
  let cdp;
  try {
    const page = await target();
    cdp = connect(page.webSocketDebuggerUrl);
    await cdp.ready;
    const { send } = cdp;

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Performance.enable');
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride',
      { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });

    /* BEFORE any page script. */
    await send('Page.addScriptToEvaluateOnNewDocument',
      { source: instrumentation({ stacks: STACKS, slow: SLOW }) });

    const ev = async (expr, awaitP = false) => {
      const r = await send('Runtime.evaluate',
        { expression: expr, awaitPromise: awaitP, returnByValue: true });
      if (r.result && r.result.exceptionDetails)
        throw new Error('EVAL: ' + JSON.stringify(r.result.exceptionDetails.exception || r.result.exceptionDetails.text));
      return r.result && r.result.result ? r.result.result.value : null;
    };

    const metrics = async () => {
      const m = await send('Performance.getMetrics');
      const o = {};
      for (const x of m.result.metrics) o[x.name] = x.value;
      return o;
    };
    const diff = (a, b) => {
      const keep = ['LayoutCount','RecalcStyleCount','RecalcStyleDuration','LayoutDuration',
                    'ScriptDuration','TaskDuration','ThreadTime','ProcessTime',
                    'JSHeapUsedSize','Nodes','LayoutObjects','Documents','Frames'];
      const o = {};
      for (const k of keep) if (a[k] !== undefined) {
        const d = b[k] - a[k];
        o[k] = k.endsWith('Duration') || k === 'ThreadTime' || k === 'ProcessTime'
               ? Math.round(d * 1000) / 1000
               : (k.startsWith('JSHeap') ? b[k] : Math.round(d));
      }
      return o;
    };

    /* -------------------------------------------------- navigate + loader -- */
    const tNav = Date.now();
    await send('Page.navigate', { url: URL_ });

    /* WAIT FOR THE NAVIGATION TO COMMIT before evaluating anything. Straight
       after Page.navigate the target is still the outgoing about:blank (or a
       document with no documentElement yet) and every evaluate either lands on
       the wrong document or throws on a null documentElement. */
    for (let i = 0; i < 400; i++) {
      const at = await ev('document.documentElement && typeof __PERF__ !== "undefined" && __PERF__.begin ? location.href : ""').catch(() => '');
      if (at && (at.indexOf(URL_) === 0 || URL_.indexOf(at) === 0)) break;
      await sleep(25);
    }

    /* the loader window: sample from navigation until .is-loading clears */
    let loaderWindow = null;
    if (MODE === 'loader' || MODE === 'all') {
      await ev('__PERF__.begin("loader")').catch(() => {});
      const mA = await metrics();
      /* The document commits BEFORE loader.js runs, so `is-loading` is not set
         yet; waiting only for its removal returned instantly and gave a 14 ms
         "loader" window. Wait for it to appear first. */
      await ev(`(async()=>{ var t=Date.now(), H=document.documentElement;
                 while(!H.classList.contains('is-loading') && Date.now()-t<10000 && document.readyState!=='complete')
                   await new Promise(r=>setTimeout(r,20));
                 while(H.classList.contains('is-loading') && Date.now()-t<40000)
                   await new Promise(r=>setTimeout(r,50));
                 return Date.now()-t; })()`, true);
      const mB = await metrics();
      loaderWindow = await ev('JSON.stringify(__PERF__.end())');
      loaderWindow = JSON.parse(loaderWindow);
      loaderWindow.engine = diff(mA, mB);
      loaderWindow.loaderWallMsFromNav = Date.now() - tNav;
      result.windows.push(loaderWindow);
    }

    /* WAIT FOR A PAGE THAT IS ACTUALLY READY TO BE SCROLLED.
       Polled from Node against the three conditions that matter, rather than
       one in-page await on `is-loading`: that class is added by loader.js at
       the very END of <body>, so a wait that starts before it exists returns
       instantly, the harness then measures a page whose html is still
       `overflow:hidden; height:100%`, every scrollTo clamps to 0, and the band
       reports the idle frame time as if it were the section's cost. That
       happened, and it made the hero and offerings look like the fastest
       sections on the site. */
    const readyGate = async (budgetMs) => {
      const t = Date.now();
      let st = null;
      while (Date.now() - t < budgetMs) {
        st = await ev(`(function(){var H=document.documentElement;return {
              rs: document.readyState, loading: H.classList.contains('is-loading'),
              sh: H.scrollHeight, vh: window.innerHeight }; })()`).catch(() => null);
        if (st && st.rs === 'complete' && !st.loading && st.sh > st.vh + 10) return { ok: true, ms: Date.now() - t, st };
        await sleep(50);
      }
      return { ok: false, ms: Date.now() - t, st };
    };
    const gate = await readyGate(60000);
    if (!gate.ok) throw new Error('page never became scrollable: ' + JSON.stringify(gate.st));
    result.loadPhase = { navToScrollableMs: Date.now() - tNav, gateWaitMs: gate.ms };
    await sleep(1500);

    const href = await ev('location.href');
    if (!href || (href.indexOf(URL_) !== 0 && URL_.indexOf(href) !== 0))
      throw new Error('WRONG TAB: asked for ' + URL_ + ' but target is on ' + href);

    result.renderer = await ev('__PERF__.renderer()');
    result.geometry = await ev('JSON.stringify(__PERF__.geometry())').then(JSON.parse);

    /* --------------------------------------------------------- windows ---- */
    async function run(name, body) {
      await ev(`__PERF__.begin(${JSON.stringify(name)})`);
      const mA = await metrics();
      await body();
      const mB = await metrics();
      const w = JSON.parse(await ev('JSON.stringify(__PERF__.end())'));
      w.engine = diff(mA, mB);
      /* Per-frame breakdown. TaskDuration is renderer MAIN-THREAD task time;
         anything left over between it and the measured frame delta was spent
         off the main thread — raster, GPU, compositing — so the split is a
         measured deduction, not a guess. */
      if (w.frames) {
        const perFrame = x => Math.round((x * 1000 / w.frames) * 100) / 100;
        w.perFrameMs = {
          frameDelta:  w.avg,
          mainThreadTask: perFrame(w.engine.TaskDuration),
          recalcStyle: perFrame(w.engine.RecalcStyleDuration),
          layout:      perFrame(w.engine.LayoutDuration),
          script:      perFrame(w.engine.ScriptDuration),
          rafCallbacks: Math.round((w.rafCost.reduce((s, r) => s + r.ms, 0) / w.frames) * 100) / 100,
          notMainThread: Math.round((w.avg - w.engine.TaskDuration * 1000 / w.frames) * 100) / 100
        };
        w.layoutsPerFrame = Math.round(w.engine.LayoutCount / w.frames * 10) / 10;
        w.readsPerFrame   = Math.round(w.layoutReads / w.frames * 10) / 10;
      }
      result.windows.push(w);
      return w;
    }

    const idle = () => run('idle', async () => { await sleep(DUR); });

    /* Seek and settle BEFORE the window opens, so neither the seek's own
       reflow nor the settle's idle frames land in the band's numbers. */
    const band = async (name, from, to) => {
      const g = await readyGate(30000);
      if (!g.ok) throw new Error('page not scrollable before band ' + name + ': ' + JSON.stringify(g.st));
      const seekA = JSON.parse(await ev(`JSON.stringify(__PERF__.seek(${from}))`));
      await sleep(SETTLE);
      const seekB = JSON.parse(await ev(`JSON.stringify(__PERF__.seek(${from}))`));
      const layersBefore = JSON.parse(await ev('JSON.stringify(__PERF__.layers())'));
      const w = await run(name, async () => {
        await ev(`__PERF__.drive(${from}, ${to}, ${STEP}, ${TICK})`, true);
      });
      w.range = { from, to, px: to - from };
      w.yEnd = await ev('Math.round(window.scrollY)');       /* proof the drive moved */
      w.layers = layersBefore;
      w.seek = { atSeek: seekA, afterSettle: seekB };
      /* A band whose scroll did not actually travel is not a fast band, it is
         a broken measurement. Say so in the output rather than reporting it. */
      const moved = w.y ? w.y.moved : 0;
      w.valid = moved >= (to - from) * 0.8;
      if (!w.valid) w.invalidReason = 'scroll travelled ' + moved + 'px of ' + (to - from) + 'px';
      return w;
    };

    /* Round-trip the page once. A user reaches section N having already
       rendered sections 1..N-1, and this page does NOT return to its starting
       cost when you scroll back — see the `layers` field. --warm makes that
       state explicit instead of accidental. */
    const warm = async () => {
      await ev(`__PERF__.drive(0, ${max}, 200, 8)`, true);
      await ev('__PERF__.seek(0)');
      await sleep(2000);
    };

    const geo = result.geometry;
    const max = geo.maxScroll;
    /* A zero-length scroll range silently turns every scroll window into an
       idle window. Fail loudly instead. */
    if (!(max > geo.vh))
      throw new Error('scroll range is only ' + max + 'px at ' + WIDTH + 'x' + HEIGHT +
                      ' (declared docHeight ' + geo.docHeightDeclared + ') — refusing to report idle numbers as scroll numbers');

    result.layersFresh = JSON.parse(await ev('JSON.stringify(__PERF__.layers())'));
    if (A.warm) { await warm(); result.warmed = true;
      result.layersWarmed = JSON.parse(await ev('JSON.stringify(__PERF__.layers())')); }

    if (MODE === 'idle' || MODE === 'all') { await ev('__PERF__.seek(0)'); await sleep(600); await idle(); }

    if (MODE === 'scroll' || MODE === 'all') await band('full-page-scroll', 0, max);

    if (MODE === 'range') await band('range', +(A.from || 0), +(A.to || max));

    if (MODE === 'thrash') {
      /* attribution pass — stacks are on, so frame times here are inflated and
         are reported only as context for the counts. */
      await band('thrash-full-scroll', 0, max);
    }

    if (MODE === 'sections' || MODE === 'all') {
      const s = geo.sections, B = geo.beat, W = geo.wkState;
      /* work.js's own budget, so the bands cannot drift from the animation:
         pin | release | the turn (pricing) | hold | the studio envelope */
      const pinEnd  = B && W ? B.pinStart + W.pinLen : null;
      const relEnd  = pinEnd !== null ? pinEnd + W.relLen : null;
      const exitEnd = relEnd !== null ? relEnd + W.exitLen : null;
      const envEnd  = B ? B.pinStart + B.held + B.len : null;
      const order = [
        ['hero',           s.hero      ? 0 : null,          s.offerings ? s.offerings.top : null],
        ['offerings-sec2', s.offerings ? s.offerings.top : null, B ? B.pinStart : (s.work ? s.work.top : null)],
        ['work-pin',       B ? B.pinStart : null,           pinEnd],
        ['work-release',   pinEnd,                          relEnd],
        ['pricing-turn',   relEnd,                          exitEnd],
        ['studio-envelope',exitEnd,                         envEnd],
        ['studio-spacer',  envEnd,                          s.faq ? s.faq.top : null],
        ['faq',            s.faq       ? s.faq.top : null,  s.footer ? s.footer.top : null],
        ['footer',         s.footer    ? s.footer.top : null, max]
      ].filter(x => x[1] !== null && x[2] !== null && x[2] > x[1]);
      result.bands = order.map(([n, a, b]) => ({ band: n, from: Math.round(a), to: Math.round(b), px: Math.round(b - a) }));
      const only = A.sections ? String(A.sections).split(',') : null;
      for (const [n, a, b] of order) {
        if (only && !only.includes(n)) continue;
        await band('section:' + n, Math.max(0, Math.round(a)), Math.min(max, Math.round(b)));
      }
    }

    /* pricing lives inside the work/offerings stage rather than owning a
       spacer; if it has no #pricing element the sections pass simply omits it
       and this is reported rather than faked. */
    result.notes = geo.sections.pricing
      ? 'pricing has its own element'
      : 'no #pricing element in the DOM — the pricing panel shares the work/sec3 scroll band; see PLAN.md';

    /* console + page errors, same as shot.js */
    result.canary = { beforeMs: Math.round(canaryBefore), afterMs: Math.round(canary().ms),
                      note: 'fixed CPU spin loop, ms. ~17ms on an idle i5-10500H; much higher means another process was competing and the frame numbers in this run are inflated' };
    result.consoleErrors = cdp.events
      .filter(e => e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      .map(e => e.params.entry.text).slice(0, 15);

  } catch (e) {
    result.error = e.message;
    code = 1;
  } finally {
    console.log(JSON.stringify(result, null, 1));
    if (A.out) fs.writeFileSync(A.out, JSON.stringify(result, null, 1));
    if (!KEEP) { try { chrome.kill(); } catch (e) {} }
    setTimeout(() => process.exit(code), 300);
  }
})();
