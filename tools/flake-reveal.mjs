/* tools/flake-reveal.mjs — CATCH THE WORK COPY FAILING TO REVEAL.

   One capture in eight (measured: 1 of 8 tools/mirror.mjs runs on 2026-08-19)
   comes back with section 3's copy completely absent for the WHOLE pin —
   work-a through work-release — and present again by the turn. Everything the
   DOM reports in a run that worked says the copy is there, opacity 1, in the
   right box: it is the reveal MASK that never opens, so the type is laid out
   and painted and then erased by an SVG <mask> that stayed at threshold 0.

   The suspected shape, from reading assets/js/textreveal.js:

     paint() is only ever driven by tick(), and tick() stops itself the moment
     `rate` hits 0. build() re-bakes the mask and clears `lastP` but does NOT
     paint. So any ordering where the timeline finishes (or never starts) around
     a build() leaves the filters holding whatever slope/intercept they last
     had — and at p = 0 that is "mask everything".

   This loads the page N times in ONE browser, seeks to the pin the way
   tools/mirror.mjs does, and reports the ink actually on screen beside TR3's
   own state, so a failure comes with the numbers that produced it rather than
   with a theory.

     node tools/flake-reveal.mjs --n=12
     node tools/flake-reveal.mjs --n=12 --y=3600 --shot=shots/_flake

   Prints one line per load and a tally. Exit code 1 if it ever failed, so it
   can gate a fix.
*/
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const A = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (m) A[m[1]] = m[2] === undefined ? true : m[2];
}
const URL_ = A.url || 'http://127.0.0.1:8811/';
const W = +(A.w || 1440), H = +(A.h || 900);
const N = +(A.n || 12), Y = +(A.y || 3600);
const SHOT = A.shot ? path.resolve(ROOT, A.shot) : null;
const PORT = +(A.port || (9300 + (process.pid % 180)));
const profile = path.join(__dirname, 'cprofile-flake-' + process.pid);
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
  const ws = new WebSocket(url); let id = 0;
  const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params, ms) => new Promise((res, rej) => {
    const i = ++id;
    const t = setTimeout(() => { if (pending.delete(i)) rej(new Error('CDP timeout: ' + method)); }, ms || 60000);
    pending.set(i, m => { clearTimeout(t); res(m); });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  return { ws, send, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

/* THE INK, not the DOM. Every DOM property reads correct in a failed run — the
   mask is what is shut — so the only honest test is how much of the headline
   is actually lit. The <mask> is an SVG filter on the element, so nothing short
   of reading pixels can see it. */
/* WALK THE STOPS THE WAY tools/mirror.mjs DOES. A direct scrollTo(0, 3600)
   after load reveals the copy 12 times out of 12; the failure only ever showed
   up in a mirror run, which seeks hero -> hero-mid -> sec2-in -> sec2-landed
   -> work-a and SETTLES at each one. Whatever the race is, it needs the page
   to have been driven through section 2's landing first. --seek overrides. */
const SEEK = (A.seek || '0,600,1600,2900').split(',').filter(Boolean).map(Number);

const REPORT = `(async () => {
  const raf = () => new Promise(r => requestAnimationFrame(r));
  const settle = async y => {
    scrollTo(0, y);
    let last = null, still = 0;
    for (let i = 0; i < 900 && still < 24; i++) {
      await raf();
      const v = (window.SEC2 && window.SEC2.y) || 0;
      if (last !== null && Math.abs(v - last) < 0.02) still++; else still = 0;
      last = v;
    }
    for (let i = 0; i < 90; i++) await raf();
  };
  /* A TRACE, not a snapshot. TR3's clock is one-shot and self-stopping, so by
     the time the pin is on screen the interesting moment is already over. This
     records TR3's own state and work.js's own reveal flag at every stop on the way
     down, which is what turns "it did not open" into "it opened at stop k and
     was shut again by stop k+1", or "it never started". */
  const trace = [];
  const snap = tag => trace.push({
    tag,
    sy: scrollY,
    tr3: window.TR3 && window.TR3.state ? window.TR3.state() : null,
    get: window.TR3 && window.TR3.get ? +window.TR3.get().toFixed(4) : null,
    revealed: window.WK && window.WK.state ? window.WK.state().revealed : null,
    devP: window.WK && window.WK.state ? window.WK.state().devP : null,
    fonts: document.fonts ? document.fonts.status : null
  });
  snap('load');
  for (const y of ${JSON.stringify(SEEK)}) { await settle(y); snap('settle:' + y); }
  scrollTo(0, ${Y});
  for (let i = 0; i < 150; i++) await raf();
  snap('final');
  const h = document.querySelector('#wkContent h2');
  const st = window.TR3 && window.TR3.state ? window.TR3.state() : null;
  const el = h;
  const cs = el ? getComputedStyle(el) : null;
  return {
    runlog: window.__runlog || null,
    trace: trace,
    tr3: st,
    got: window.TR3 ? (window.TR3.get ? +window.TR3.get().toFixed(4) : null) : 'NO TR3',
    wk: window.WK && window.WK.state ? { revealed: window.WK.state().revealed,
                                         devP: window.WK.state().devP,
                                         landed: window.WK.state().landed } : null,
    mask: cs ? (cs.mask || cs.webkitMask || '').slice(0, 30) : null,
    inlineMask: el ? (el.style.mask || el.style.webkitMask || '').slice(0, 30) : null,
    opacity: cs ? cs.opacity : null,
    box: el ? (r => [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)])(el.getBoundingClientRect()) : null,
    fontsReady: document.fonts ? document.fonts.status : null
  };
})()`;

const chrome = launch();
let fails = 0;
try {
  const t = await target();
  const cdp = connect(t.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  /* 300s, and the exception surfaced. The stop walk settles four sections at
     up to 990 frames each, which on a loaded box is minutes — the 60s default
     expired mid-walk and every field in the report came back `undefined`,
     which reads exactly like a page that failed rather than an instrument
     that did. */
  const ev = (e, aw) => cdp.send('Runtime.evaluate',
      { expression: e, returnByValue: true, awaitPromise: !!aw }, 300000)
    .then(r => {
      const R = r.result || {};
      if (R.exceptionDetails)
        return { _throw: (R.exceptionDetails.exception && R.exceptionDetails.exception.description)
                          || R.exceptionDetails.text };
      return R.result && R.result.value;
    });

  if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
  console.log('n   ink      TR3 elapsed/rate/raf   get     revealed devP    fonts     mask');
  for (let n = 1; n <= N; n++) {
    await cdp.send('Page.navigate', { url: URL_ + '?cachebust=' + n });
    for (let i = 0; i < 500; i++) {
      const ready = await ev("document.readyState==='complete' && !document.documentElement.classList.contains('is-loading') && document.documentElement.scrollHeight-innerHeight>15000");
      if (ready) break;
      await sleep(150);
    }
    /* DID run() GET CALLED AT ALL. The failing state - elapsed 0, rate 0, no
       pending frame - has exactly two preimages: run() was never called, or it
       was called and tick() stopped the clock on its first frame. run() sets
       rate = 1 unconditionally, so a final rate of 0 means tick() ran and took
       one of its two stop clauses, and elapsed 0 rules out the `>= TOTAL` one.
       Wrapping run() here separates those without touching the page: the
       loader holds the scroll for 5s and devP does not leave 0 until ~1600, so
       this lands long before the call. */
    await ev(`(function () {
      window.__runlog = [];
      if (!window.TR3) { window.__runlog.push({ noTR3: true }); return; }
      var _run = window.TR3.run;
      window.TR3.run = function (f) {
        var e = { t: Math.round(performance.now()), fwd: f, before: window.TR3.state() };
        _run.apply(this, arguments);
        e.after = window.TR3.state();
        window.__runlog.push(e);
      };
    })()`);
    const r = await ev(REPORT, true);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(shot.result.data, 'base64');

    /* count lit pixels in the headline band, the same test the mirror diff
       stumbled onto */
    const png = buf;
    let ink = 0;
    { /* decode via the page: cheaper than shipping a PNG decoder here */
      const b64 = png.toString('base64');
      ink = await ev(`(async () => {
        const im = new Image();
        im.src = 'data:image/png;base64,${'${b64}'}';
        await im.decode();
        const c = document.createElement('canvas');
        c.width = 1440; c.height = 900;
        const x = c.getContext('2d');
        x.drawImage(im, 0, 0);
        const d = x.getImageData(160, 640, 1360, 76).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i+1] > 200 && d[i+2] > 200) n++;
        return n;
      })()`.replace('${b64}', b64), true);
    }
    const ok = ink > 3000;
    if (!ok) fails++;
    if (SHOT && !ok) fs.writeFileSync(path.join(SHOT, 'fail-' + n + '.png'), buf);
    /* THE TRACE ONLY MATTERS WHEN IT FAILED, and it matters completely then.
       Printed inline rather than saved, because the run that produces it is the
       one nobody is watching. */
    if (!ok && r) {
      console.log('    run() calls: ' + JSON.stringify(r.runlog));
    }
    if (!ok && r && r.trace) {
      console.log('    --- TR3 across the walk ---');
      for (const t of r.trace)
        console.log('      ' + String(t.tag).padEnd(13) +
          ' sy' + String(t.sy).padStart(6) +
          '  elapsed ' + String(t.tr3 && t.tr3.elapsed).padStart(6) +
          '  rate ' + String(t.tr3 && t.tr3.rate).padStart(5) +
          '  raf ' + String(t.tr3 && t.tr3.raf).padEnd(6) +
          '  get ' + String(t.get).padStart(7) +
          '  revealed ' + String(t.revealed).padEnd(6) +
          '  devP ' + String(t.devP).padEnd(7) +
          '  fonts ' + t.fonts);
    }
    if (r && r._throw) console.log('    threw: ' + r._throw);
    const s = r && r.tr3 || {};
    console.log(String(n).padEnd(4) +
      String(ink).padStart(6) + (ok ? '  ok  ' : '  FAIL') + '  ' +
      String(s.elapsed).padStart(6) + '/' + String(s.rate).padStart(4) + '/' + String(s.raf).padStart(5) +
      '  ' + String(r && r.got).padStart(7) +
      '  ' + String(r && r.wk && r.wk.revealed).padEnd(8) +
      ' ' + String(r && r.wk && r.wk.devP).padEnd(7) +
      ' ' + String(r && r.fontsReady).padEnd(9) +
      ' ' + String(r && r.inlineMask));
  }
  cdp.ws.close();
  console.log();
  console.log(fails + ' of ' + N + ' loads failed to reveal the work copy');
} finally {
  try { chrome.kill(); } catch (e) { }
  setTimeout(() => {
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { }
    process.exit(fails ? 1 : 0);
  }, 500);
}
