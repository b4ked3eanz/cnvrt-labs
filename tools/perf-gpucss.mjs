/* tools/perf-gpucss.mjs — paint / compositing / CSS audit harness.
   Same CDP plumbing as tools/perf.mjs. Adds LayerTree + Tracing + a CSS census
   + an A/B ablation mode that disables one expensive CSS property class at a
   time and re-measures a scroll band.

     node tools/perf-gpucss.mjs --mode=census
     node tools/perf-gpucss.mjs --mode=layers
     node tools/perf-gpucss.mjs --mode=trace --from=1217 --to=3017
     node tools/perf-gpucss.mjs --mode=ab --from=1217 --to=3017 --kill=none,blur,bdf
*/
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const A = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=(.*))?$/); if (m) A[m[1]] = m[2] === undefined ? true : m[2]; }
const URL_ = A.url || 'http://127.0.0.1:8811/';
const WIDTH = +(A.w || 1440), HEIGHT = +(A.h || 900);
const MODE = A.mode || 'census';
const PORT = +(A.port || (9800 + (process.pid % 180)));
const profile = path.join(__dirname, 'cprofile-gpucss-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function launch() {
  return spawn(CHROME, ['--headless=new', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--disable-features=CalculateNativeWinOcclusion', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile, '--window-size=' + WIDTH + ',' + HEIGHT,
    '--force-device-scale-factor=1', '--hide-scrollbars', '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--enable-unsafe-swiftshader',
    '--allow-file-access-from-files', 'about:blank'], { stdio: A.dbg ? 'inherit' : 'ignore' });
}
async function target() {
  let up = false;
  for (let i = 0; i < 240 && !up; i++) { try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); up = true; } catch (e) { await sleep(250); } }
  if (!up) throw new Error('chrome never came up on ' + PORT);
  for (const method of ['PUT', 'GET']) { try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method }); if (!r.ok) continue; const t = await r.json(); if (t && t.webSocketDebuggerUrl) return t; } catch (e) { } }
  const j = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const b = j.filter(t => t.type === 'page' && t.webSocketDebuggerUrl); return b[b.length - 1];
}
function connect(url) {
  const ws = new WebSocket(url); let id = 0;
  const pending = new Map(), events = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) events.push(m);
  };
  const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  return { ws, send, events, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

const READY = `(async()=>{
  var t0 = performance.now();
  while (performance.now() - t0 < 25000) {
    if (document.readyState === 'complete' &&
        !document.documentElement.classList.contains('is-loading') &&
        document.documentElement.scrollHeight > innerHeight + 500) return true;
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
})()`;

/* in-page census: every element carrying a compositing / paint cost */
const CENSUS = String.raw`(()=>{
  var out = { filter:[], backdrop:[], blend:[], willChange:[], clip:[], shadow:[], transition:[], animation:[], contain:[], transform3d:[] };
  var vw = innerWidth, vh = innerHeight, sy = scrollY;
  var all = document.querySelectorAll('*');
  var sel = function(el){
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).slice(0,3).join('.');
    var p = el.parentElement, chain = s, hops = 0;
    while (p && hops < 3) { var ps = p.tagName.toLowerCase(); if (p.className && typeof p.className==='string') ps += '.' + p.className.trim().split(/\s+/)[0]; chain = ps + ' > ' + chain; p = p.parentElement; hops++; }
    return chain;
  };
  for (var i=0;i<all.length;i++){
    var el = all[i], cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    var area = Math.round(r.width * r.height);
    var vis = cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.001;
    var inVp = r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
    var visArea = inVp ? Math.round(Math.max(0,Math.min(r.bottom,vh)-Math.max(r.top,0)) * Math.max(0,Math.min(r.right,vw)-Math.max(r.left,0))) : 0;
    var base = { s: sel(el), w: Math.round(r.width), h: Math.round(r.height), area: area,
                 docY: Math.round(r.top + sy), vis: vis, inVp: inVp, visArea: visArea, op: cs.opacity };
    if (cs.filter && cs.filter !== 'none') out.filter.push(Object.assign({v:cs.filter},base));
    var bd = cs.backdropFilter || cs.webkitBackdropFilter;
    if (bd && bd !== 'none') out.backdrop.push(Object.assign({v:bd},base));
    if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') out.blend.push(Object.assign({v:cs.mixBlendMode},base));
    if (cs.willChange && cs.willChange !== 'auto') out.willChange.push(Object.assign({v:cs.willChange},base));
    if (cs.clipPath && cs.clipPath !== 'none') out.clip.push(Object.assign({v:cs.clipPath.slice(0,80), vlen:cs.clipPath.length},base));
    if (cs.boxShadow && cs.boxShadow !== 'none') out.shadow.push(Object.assign({v:cs.boxShadow.slice(0,110)},base));
    if (cs.contain && cs.contain !== 'none') out.contain.push(Object.assign({v:cs.contain},base));
    if (cs.transitionProperty && cs.transitionProperty !== 'none' &&
        /all|filter|box-shadow|backdrop|width|height|top|left|margin|padding|clip/.test(cs.transitionProperty))
      out.transition.push(Object.assign({v:cs.transitionProperty+' '+cs.transitionDuration},base));
    if (cs.animationName && cs.animationName !== 'none') out.animation.push(Object.assign({v:cs.animationName+' '+cs.animationDuration},base));
  }
  var sum = {};
  for (var k in out) sum[k] = { n: out[k].length, nVisible: out[k].filter(function(x){return x.vis;}).length,
                                nInViewport: out[k].filter(function(x){return x.vis && x.inVp;}).length,
                                visiblePx: out[k].filter(function(x){return x.vis;}).reduce(function(a,x){return a+x.visArea;},0) };
  return { y: scrollY, vw: vw, vh: vh, docH: document.documentElement.scrollHeight, summary: sum, detail: out };
})()`;

function bandSampler(from, to, step, tick) {
  return `(async()=>{
    window.scrollTo(0, ${from}); await new Promise(r=>setTimeout(r,700));
    var d = [], last = performance.now(), stop = false;
    function loop(t){ d.push(t - last); last = t; if (!stop) requestAnimationFrame(loop); }
    requestAnimationFrame(function(t){ last = t; requestAnimationFrame(loop); });
    var y = ${from};
    await new Promise(function(res){
      var iv = setInterval(function(){ y += ${step}; window.scrollTo(0,y);
        if (y >= ${to}) { clearInterval(iv); setTimeout(function(){ stop = true; res(); }, 100); } }, ${tick});
    });
    d = d.slice(2).filter(function(x){return x>0;});
    var s = d.slice().sort(function(a,b){return a-b;});
    var q = function(p){ return s.length ? Math.round(s[Math.floor(s.length*p)]*10)/10 : 0; };
    return { n: d.length, avg: Math.round(d.reduce(function(a,b){return a+b;},0)/d.length*10)/10,
             p50: q(.5), p95: q(.95), worst: Math.round(Math.max.apply(null,d)*10)/10,
             over16: d.filter(function(x){return x>16.7;}).length,
             over50: d.filter(function(x){return x>50;}).length, y: scrollY };
  })()`;
}


/* Park at a scroll Y and oscillate by JIG px every rAF for DUR ms. This is the
   real per-frame redraw cost of one viewport: everything that cannot be moved
   by the compositor alone has to be re-rastered, exactly as during a real
   scroll — but it yields ~200 frames per condition instead of the ~8 a 1800px
   band gives at 1500px/s, which is what makes ablation A/B statistically
   usable on a contended machine. */
function holdSampler(y, dur, jig) {
  return `(async()=>{
    window.scrollTo(0, ${y}); await new Promise(r=>setTimeout(r,800));
    var d = [], last = 0, n = 0, t0 = 0, k = 0, done;
    var p = new Promise(function(r){ done = r; });
    function loop(t){
      if (!t0) { t0 = t; last = t; requestAnimationFrame(loop); return; }
      d.push(t - last); last = t;
      k ^= 1; window.scrollTo(0, ${y} + (k ? ${jig} : 0));
      if (t - t0 < ${dur}) requestAnimationFrame(loop); else done();
    }
    requestAnimationFrame(loop);
    await p;
    d = d.slice(3).filter(function(x){return x>0;});
    var s = d.slice().sort(function(a,b){return a-b;});
    var q = function(pp){ return s.length ? Math.round(s[Math.floor(s.length*pp)]*10)/10 : 0; };
    return { n: d.length, avg: Math.round(d.reduce(function(a,b){return a+b;},0)/d.length*10)/10,
             p50: q(.5), p95: q(.95), worst: Math.round(Math.max.apply(null,d)*10)/10,
             over16: d.filter(function(x){return x>16.7;}).length, y: scrollY };
  })()`;
}

const ABLATIONS = {
  none: '',
  blur: '* { filter: none !important; }',
  bdf: '* { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
  blend: '* { mix-blend-mode: normal !important; }',
  wc: '* { will-change: auto !important; }',
  shadow: '* { box-shadow: none !important; }',
  clip: '* { clip-path: none !important; }',
  radius: '* { border-radius: 0 !important; }',
  allfx: '* { filter: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; mix-blend-mode: normal !important; box-shadow: none !important; }',
  bdfblur: '* { filter: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }',
  hidehero: '#hero, .hero, .hero-root { visibility: hidden !important; }',
  nobg: '* { background-image: none !important; }'
};

(async () => {
  const chrome = launch(); let cdp; const out = { mode: MODE, viewport: WIDTH + 'x' + HEIGHT, url: URL_ };
  try {
    const page = await target(); cdp = connect(page.webSocketDebuggerUrl); await cdp.ready;
    const { send, events } = cdp;
    await send('Page.enable'); await send('Runtime.enable'); await send('Performance.enable');
    await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    const ev = async (expr, awaitP = false, tmo = 45000) => {
      const r = await Promise.race([
        send('Runtime.evaluate', { expression: expr, awaitPromise: awaitP, returnByValue: true }),
        sleep(tmo).then(() => ({ timedOut: true, result: null }))
      ]);
      if (r.timedOut) throw new Error('EVAL TIMEOUT after ' + tmo + 'ms');
      if (r.result && r.result.exceptionDetails) throw new Error('EVAL: ' + JSON.stringify(r.result.exceptionDetails.exception || r.result.exceptionDetails.text));
      return r.result && r.result.result ? r.result.result.value : null;
    };


    await send('Page.navigate', { url: URL_ });
    out.ready = await ev(READY, true, 90000);
    await sleep(1200);

    if (MODE === 'census') {
      const ys = (A.ys || '0,1600,2400,3400,5000,7000,9500,11500,13000,15000,17000,19000').split(',').map(Number);
      out.scans = [];
      for (const y of ys) { await ev(`window.scrollTo(0,${y})`); await sleep(700); out.scans.push(await ev(CENSUS)); }
    } else if (MODE === 'layers') {
      await send('DOM.enable'); await send('DOM.getDocument', { depth: 1 });
      const en = await send('LayerTree.enable');
      out.ltEnable = JSON.stringify(en).slice(0, 200);
      await sleep(1500);
      const ys = (A.ys || '0,2000,4000,6000,8000,11000,13000,15000,18000,20000').split(',').map(Number);
      out.snaps = [];
      for (const y of ys) {
        await ev(`window.scrollTo(0,${y})`); await sleep(1500);
        const lt = events.filter(e => e.method === 'LayerTree.layerTreeDidChange' && e.params && e.params.layers && e.params.layers.length).pop();
        out.ltEvents = events.filter(e => e.method === 'LayerTree.layerTreeDidChange').length;
        const layers = (lt && lt.params && lt.params.layers) || [];
        let mem = 0; const big = [];
        for (const L of layers) {
          const px = L.width * L.height; if (L.drawsContent) mem += px * 4;
          big.push({ id: L.layerId, w: Math.round(L.width), h: Math.round(L.height), px: Math.round(px), mb: Math.round(px * 4 / 1048576 * 10) / 10, node: L.backendNodeId || null, draws: L.drawsContent });
        }
        big.sort((a, b) => b.px - a.px);
        const named = [];
        for (const L of big.slice(0, +(A.top || 16))) {
          if (A.reasons) { try { const cr = await send('LayerTree.compositingReasons', { layerId: L.id }); L.why = (cr.result && (cr.result.compositingReasonIds || cr.result.compositingReasons)) || []; } catch (e) { } }
          let name = '';
          if (L.node) { try { const d = await send('DOM.describeNode', { backendNodeId: L.node }); const n = d.result && d.result.node; if (n) { name = n.nodeName.toLowerCase(); const at = n.attributes || []; for (let i = 0; i < at.length; i += 2) if (at[i] === 'class') name += '.' + at[i + 1].split(/\s+/).slice(0, 3).join('.'); else if (at[i] === 'id') name += '#' + at[i + 1]; } } catch (e) { } }
          named.push(Object.assign({ name }, L));
        }
        out.snaps.push({ y, layerCount: layers.length, drawing: layers.filter(l => l.drawsContent).length, layerMemMB: Math.round(mem / 1048576 * 10) / 10, top: named });
      }
    } else if (MODE === 'trace') {
      const from = +(A.from || 0), to = +(A.to || 3000);
      await ev(`window.scrollTo(0,${from})`); await sleep(900);
      await send('Tracing.start', {
        transferMode: 'ReturnAsStream', traceConfig: {
          includedCategories: ['disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame',
            'devtools.timeline', 'blink', 'cc', 'gpu', 'viz']
        }
      });
      out.frames = await ev(bandSampler(from, to, +(A.step || 24), +(A.tick || 16)), true);
      await send('Tracing.end');
      let handle = null;
      for (let i = 0; i < 250 && !handle; i++) { const c = events.find(e => e.method === 'Tracing.tracingComplete'); if (c) handle = c.params.stream; await sleep(80); }
      let buf = '';
      if (handle) { while (true) { const r = await send('IO.read', { handle, size: 4000000 }); const d = r.result; buf += d.data; if (d.eof) break; } await send('IO.close', { handle }); }
      const tf = A.tracefile || path.join(__dirname, '..', 'gpucss-trace.json');
      fs.writeFileSync(tf, buf);
      out.traceBytes = buf.length; out.traceFile = tf;
    } else if (MODE === 'ab') {
      const from = +(A.from || 1217), to = +(A.to || 3017);
      const kill = (A.kill || 'none,blur,bdf,blend,wc,shadow,allfx').split(',');
      const reps = +(A.reps || 1);
      out.band = from + '->' + to; out.runs = [];
      for (let r = 0; r < reps; r++) for (const k of kill) {
        await ev(`(function(){var s=document.getElementById('__ab'); if(!s){s=document.createElement('style');s.id='__ab';document.head.appendChild(s);} s.textContent=${JSON.stringify(ABLATIONS[k] || '')}; })()`);
        await sleep(600);
        out.runs.push(Object.assign({ kill: k, rep: r }, await ev(bandSampler(from, to, +(A.step || 24), +(A.tick || 16)), true)));
      }
      await ev(`(function(){var s=document.getElementById('__ab'); if(s) s.textContent='';})()`);
    } else if (MODE === 'hold') {
      const y = +(A.y || 2400);
      const kill = (A.kill || 'none,allfx').split(',');
      const reps = +(A.reps || 3);
      out.y = y; out.dur = +(A.dur || 2500); out.runs = [];
      for (let r = 0; r < reps; r++) for (const k of kill) {
        await ev(`(function(){var s=document.getElementById('__ab'); if(!s){s=document.createElement('style');s.id='__ab';document.head.appendChild(s);} s.textContent=${JSON.stringify(ABLATIONS[k] || '')}; })()`);
        await sleep(500);
        out.runs.push(Object.assign({ kill: k, rep: r }, await ev(holdSampler(y, +(A.dur || 2500), +(A.jig || 2)), true)));
      }
      await ev(`(function(){var s=document.getElementById('__ab'); if(s) s.textContent='';})()`);
      const agg = {};
      for (const r of out.runs) { (agg[r.kill] = agg[r.kill] || []).push(r.avg); }
      out.summary = Object.entries(agg).map(([k,v]) => ({ kill:k, avgOfAvgs: Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10, runs: v }));
    } else if (MODE === 'evalfile') {
      const src = fs.readFileSync(A.file, 'utf8');
      out.result = await ev('(async()=>{' + src + '})()', true);
    }
    console.log(JSON.stringify(out, null, 1));
  } catch (e) { console.log('FAILED: ' + e.message + '\n' + e.stack); }
  finally { try { cdp && cdp.ws.close(); } catch (e) { } try { chrome.kill(); } catch (e) { } setTimeout(() => process.exit(0), 300); }
})();
