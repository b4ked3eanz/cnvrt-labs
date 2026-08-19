/* tools/mirror.mjs — the visual regression net.

   Viewport screenshots at fixed scroll stops, into a named directory, so any
   claim that an optimisation "still looks right" is a diff and not an opinion
   (optimizer.md #11).

     node tools/mirror.mjs --out=shots/mirror/base
     node tools/mirror.mjs --out=shots/mirror/after
     node tools/mirror-diff.mjs shots/mirror/base shots/mirror/after

   WAIT ON STATE, NEVER ON THE CLOCK. The stage position is eased per rAF, so a
   scrollTo needs a few hundred FRAMES to settle, not a few seconds of wall
   clock — and on a loaded box a fixed sleep samples the page mid-flight and
   captures a section that has not arrived. window.SEC2.y is the stage's own
   number; this waits for it to stop moving, then for the section's own
   animations to quiesce. PERF-PLAN.md records what the clock-based version did.
*/
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const A = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([^=]+)(?:=(.*))?$/); if (m) A[m[1]] = m[2] === undefined ? true : m[2]; }
const URL_ = A.url || 'http://127.0.0.1:8811/';
const W = +(A.w || 1440), H = +(A.h || 900);
const OUT = path.resolve(__dirname, '..', A.out || 'shots/mirror/run');
const PORT = +(A.port || (9700 + (process.pid % 200)));
const profile = path.join(__dirname, 'cprofile-mirror-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Named so a diff report says WHERE, not just "stop 7". Each is the middle of
   a band tools/perf.mjs already reports on, plus the two ends. */
const STOPS = (A.stops || [
  'hero:0', 'hero-mid:600', 'sec2-in:1600', 'sec2-landed:2900',
  'work-a:3600', 'work-b:5200', 'work-c:6800', 'work-d:8400',
  'work-release:9600', 'turn-a:10600', 'turn-b:12200', 'turn-c:13600',
  'studio:14800', 'studio-mid:16200', 'faq:18400', 'footer:19098'
].join(',')).split(',').map(s => { const i = s.lastIndexOf(':'); return { name: s.slice(0, i), y: +s.slice(i + 1) }; });

fs.mkdirSync(OUT, { recursive: true });

function launch() {
  return spawn(CHROME, ['--headless=new', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile,
    '--window-size=' + W + ',' + H, '--force-device-scale-factor=1',
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--enable-unsafe-swiftshader', 'about:blank'],
    { stdio: 'ignore' });
}
async function target() {
  for (let i = 0; i < 240; i++) { try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); break; } catch (e) { await sleep(250); } }
  for (const method of ['PUT', 'GET']) {
    try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method }); if (!r.ok) continue; const t = await r.json(); if (t && t.webSocketDebuggerUrl) return t; } catch (e) { }
  }
  const j = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  return j.filter(t => t.type === 'page' && t.webSocketDebuggerUrl).pop();
}
function connect(url) {
  const ws = new WebSocket(url); let id = 0;
  const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  return { ws, send, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

/* Seek and settle. Returns the stage position it settled at so the caller can
   record it — two runs that settled at different stage positions are not
   comparable and the diff would blame the change for it. */
const SEEK = y => `(async () => {
  const raf = () => new Promise(r => requestAnimationFrame(r));
  scrollTo(0, ${y});
  let last = null, still = 0;
  for (let i = 0; i < 900 && still < 24; i++) {
    await raf();
    const v = (window.SEC2 && window.SEC2.y) || 0;
    if (last !== null && Math.abs(v - last) < 0.02) still++; else still = 0;
    last = v;
  }
  /* the stage has stopped; now let whatever it triggered finish */
  for (let i = 0; i < 90; i++) await raf();
  return { y: scrollY, sec2: last, still };
})()`;

const chrome = launch();
try {
  const t = await target();
  const cdp = connect(t.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: URL_ });

  const ev = (expr, awaitP) => cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: !!awaitP })
    .then(r => r.result && r.result.result && r.result.result.value);

  /* the loader owns the page for LOAD_MS and locks the scroll while it does */
  for (let i = 0; i < 400; i++) {
    const ready = await ev(`document.readyState === 'complete' && !document.documentElement.classList.contains('is-loading') && document.documentElement.scrollHeight - innerHeight > 15000`);
    if (ready) break;
    await sleep(150);
  }
  const manifest = [];
  for (const s of STOPS) {
    const st = await ev(SEEK(s.y), true);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(OUT, s.name + '.png');
    fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
    manifest.push({ name: s.name, want: s.y, got: st && st.y, sec2: st && Math.round(st.sec2 * 100) / 100 });
    console.log(String(s.name).padEnd(14), 'y', String(st && st.y).padEnd(7), 'sec2', st && st.sec2.toFixed(1));
  }
  fs.writeFileSync(path.join(OUT, '_manifest.json'), JSON.stringify({ url: URL_, w: W, h: H, stops: manifest }, null, 1));
  console.log('\n' + manifest.length + ' shots -> ' + OUT);
  cdp.ws.close();
} finally {
  try { chrome.kill(); } catch (e) { }
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { } process.exit(0); }, 400);
}
