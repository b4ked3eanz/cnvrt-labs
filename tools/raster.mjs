/* tools/raster.mjs — WHAT IS ACTUALLY IN notMainThread.

   tools/perf.mjs can say that ~60% of this page's frame is not on the main
   thread. It cannot say what that 60% IS: Performance.getMetrics only reports
   renderer-main-thread counters, and every CSS ablation is a guess wearing a
   measurement's clothes. This takes a real Chrome trace over a scroll band and
   sums the duration of every complete trace event by name AND by thread — so
   raster, paint, compositing, GPU work and image decode get named and priced
   instead of inferred.

     node tools/raster.mjs --from=1217 --to=9137
     node tools/raster.mjs --from=10037 --to=14087 --top=30

   Read the THREAD column first. Rows on CrRendererMain are main-thread work
   perf.mjs already counts; the ones that explain notMainThread are Compositor,
   CompositorTileWorker and whatever lives in the GPU process.
*/
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const A = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) A[m[1]] = m[2] === undefined ? true : m[2];
}
const URL_ = A.url || 'http://127.0.0.1:8811/';
const W = +(A.w || 1440), H = +(A.h || 900);
const FROM = +(A.from || 1217), TO = +(A.to || 14087);
const STEP = +(A.step || 24), TICK = +(A.tick || 16);
const TOP = +(A.top || 24);
const PORT = +(A.port || (9500 + (process.pid % 190)));
const profile = path.join(__dirname, 'cprofile-raster-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function launch() {
  return spawn(CHROME, ['--headless=new', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--window-size=' + W + ',' + H, '--force-device-scale-factor=1',
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
}

async function target() {
  for (let i = 0; i < 240; i++) {
    try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); break; } catch (e) { await sleep(250); }
  }
  for (const method of ['PUT', 'GET']) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method });
      if (!r.ok) continue;
      const t = await r.json();
      if (t && t.webSocketDebuggerUrl) return t;
    } catch (e) { }
  }
  const j = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  return j.filter(t => t.type === 'page' && t.webSocketDebuggerUrl).pop();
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
  return { ws, send, events, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

/* The same driver shape tools/perf.mjs uses: scrollTo on a fixed interval, one
   rAF awaited per tick, so a tick is one produced frame. */
const SCROLL = '(async () => {\n' +
  '  const raf = () => new Promise(r => requestAnimationFrame(r));\n' +
  '  let n = 0, deltas = [], t0 = performance.now(), prev = t0;\n' +
  '  for (let y = ' + FROM + '; y <= ' + TO + '; y += ' + STEP + ') {\n' +
  '    scrollTo(0, y);\n' +
  '    await new Promise(r => setTimeout(r, ' + TICK + '));\n' +
  '    await raf();\n' +
  '    const now = performance.now(); deltas.push(now - prev); prev = now; n++;\n' +
  '  }\n' +
  '  deltas.sort((a, b) => a - b);\n' +
  '  return { ticks: n, wallMs: Math.round(performance.now() - t0), y: scrollY,\n' +
  '           p50: Math.round(deltas[deltas.length >> 1] * 10) / 10 };\n' +
  '})()';

const chrome = launch();
try {
  const t = await target();
  const cdp = connect(t.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: URL_ });
  const ev = (e, aw) => cdp.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: !!aw })
    .then(r => r.result && r.result.result && r.result.result.value);

  /* the loader owns the page and locks the scroll while it runs */
  for (let i = 0; i < 400; i++) {
    const ready = await ev("document.readyState==='complete' && !document.documentElement.classList.contains('is-loading') && document.documentElement.scrollHeight-innerHeight>15000");
    if (ready) break;
    await sleep(150);
  }
  await ev('scrollTo(0,' + FROM + ')');
  await sleep(1200);

  /* ReportEvents, NOT ReturnAsStream. IO.read over the WebSocket hung
     indefinitely on this trace twice — the promise simply never settled — and
     there is nothing to debug in it: Tracing.dataCollected delivers the same
     events as they are flushed and needs no second channel. */
  cdp.events.length = 0;
  await cdp.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: {
      /* NARROW ON PURPOSE. Adding 'blink', 'cc' and 'gpu' produces a
         several-hundred-megabyte trace that cannot be JSON.parsed, and none of
         the extra events are priced here anyway. The devtools.timeline
         categories carry RasterTask, Paint, PaintImage, Decode Image,
         Layerize, UpdateLayerTree, Commit and the GPU-side draw, which is the
         whole question. --cats overrides if a run needs more. */
      includedCategories: (A.cats || 'disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,devtools.timeline').split(',')
    }
  });
  const run = await ev(SCROLL, true);
  await cdp.send('Tracing.end');

  let done = false;
  for (let i = 0; i < 900 && !done; i++) {
    done = cdp.events.some(e => e.method === 'Tracing.tracingComplete');
    if (!done) await sleep(80);
  }
  const evs = [];
  for (const e of cdp.events)
    if (e.method === 'Tracing.dataCollected' && e.params && e.params.value)
      for (const x of e.params.value) evs.push(x);
  cdp.ws.close();
  if (!evs.length) { console.log('no trace events collected (complete=' + done + ')'); process.exit(1); }

  /* ---- reduce ----------------------------------------------------------- */
  const tn = new Map();
  for (const e of evs) if (e.name === 'thread_name' && e.args && e.args.name) tn.set(e.pid + ':' + e.tid, e.args.name);
  const agg = new Map();
  let n = 0;
  for (const e of evs) {
    if (e.ph !== 'X' || !e.dur) continue;
    n++;
    const th = tn.get(e.pid + ':' + e.tid) || ('pid' + e.pid + '/tid' + e.tid);
    const k = th + ' :: ' + e.name;
    const a = agg.get(k) || { ms: 0, n: 0 };
    a.ms += e.dur / 1000; a.n++;
    agg.set(k, a);
  }
  const rows = [...agg.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, TOP);
  console.log('band ' + FROM + '->' + TO + '   ticks ' + run.ticks + '   wall ' + run.wallMs +
    ' ms   p50 frame ' + run.p50 + ' ms   ' + n + ' complete events   ' + evs.length + ' trace events');
  console.log();
  console.log('   total ms   per tick      n   thread :: event');
  for (const [k, v] of rows) {
    console.log(String(v.ms.toFixed(1)).padStart(11) + String((v.ms / run.ticks).toFixed(2)).padStart(11) +
      String(v.n).padStart(7) + '   ' + k);
  }
  if (A.out) {
    fs.writeFileSync(A.out, JSON.stringify({
      band: [FROM, TO], run,
      rows: [...agg.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 120)
        .map(([k, v]) => ({ k, ms: +v.ms.toFixed(1), n: v.n, perTick: +(v.ms / run.ticks).toFixed(3) }))
    }, null, 1));
  }
} finally {
  try { chrome.kill(); } catch (e) { }
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { } process.exit(0); }, 500);
}
