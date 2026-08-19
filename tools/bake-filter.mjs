/* tools/bake-filter.mjs — RENDER A CSS `filter` CHAIN ONCE, INTO THE ASSET.

   `.work__monitor` carries `filter: brightness(.365) contrast(1.545)
   saturate(1.19)` over a 2147x1125 image. That is a per-pixel GPU pass over
   2.4 MP, every frame the television is on screen, for a colour grade that
   never changes. tools/ablate-gpu.mjs priced every CSS `filter` on the page at
   23.6 ms of GPU per frame — 34% of the whole GPU budget — and this is the
   largest single box among them.

   The grade is constant, so it belongs in the file.

   THE POINT OF DOING IT IN CHROME rather than in numpy: the spec leaves room
   and the implementations use it. `brightness()` and `contrast()` are
   feComponentTransfer, `saturate()` is an feColorMatrix, all three in sRGB —
   but Skia collapses adjacent matrix colour filters into ONE matrix, which
   skips the clamp between them. With brightness .365 the value after contrast
   can go negative (1.545 * (0 - .5) + .5 = -0.27), and whether that negative
   is clamped to 0 BEFORE saturate mixes it into the other two channels changes
   the result in exactly the dark, saturated pixels this asset is mostly made
   of. Rather than pick a reading, render it through the engine that ships it
   and read the pixels back. tools/bake-check.py then reports which model the
   render agrees with, which is worth knowing for the next one.

   Transparent capture: Emulation.setDefaultBackgroundColorOverride with a=0,
   so the PNG that comes back is the filtered element itself and not the
   element over white. The element is placed at 0,0 in a viewport of exactly
   its natural size, at deviceScaleFactor 1, so it is 1:1 and no resampling
   happens anywhere in the path.

     node tools/bake-filter.mjs --src=assets/img/monitor.png.orig \
          --w=2147 --h=1125 \
          --filter="brightness(.365) contrast(1.545) saturate(1.19)" \
          --out=ref/monitor-graded.png

   --w/--h are required and are the NATURAL size (tools/imgopt.py or Pillow
   will tell you). They are not read off the decoded image on purpose: the
   first cut of this tool navigated to the image to ask it, and the navigation
   raced the Runtime.evaluate that asked — CDP never answers a command whose
   execution context is destroyed under it, and `send` has no timeout, so the
   whole run hung with no output. Every send is now bounded, and nothing here
   waits on a promise inside the page.

   Needs a static server on the root (default 127.0.0.1:8811); the source is
   copied to a served path first because a bare `.orig` extension makes the
   decode depend on MIME sniffing.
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
const SRC = A.src, FILTER = A.filter, W = +A.w, H = +A.h;
const OUT = path.resolve(ROOT, A.out || 'ref/graded.png');
const BASE = A.base || 'http://127.0.0.1:8811/';
const PORT = +(A.port || (9900 + (process.pid % 90)));
const profile = path.join(__dirname, 'cprofile-bake-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (!SRC || !FILTER || !W || !H) {
  console.log('need --src= --filter= --w= --h=');
  process.exit(1);
}

/* a served copy with a real extension, removed in the finally */
const stage = path.join(ROOT, '_bakesrc' + path.extname(SRC.replace(/\.(orig|unused)$/, '')));
fs.copyFileSync(path.resolve(ROOT, SRC), stage);
const stageUrl = BASE + path.basename(stage);

function launch() {
  return spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile, '--force-device-scale-factor=1',
    '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--window-size=' + W + ',' + H,
    '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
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
/* BOUNDED. A dropped CDP response used to hang the run forever with nothing on
   stdout to say where; now it throws with the method name in it. */
function connect(url) {
  const ws = new WebSocket(url); let id = 0;
  const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params, ms) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, res);
    const t = setTimeout(() => { if (pending.delete(i)) rej(new Error('CDP timeout: ' + method)); }, ms || 30000);
    pending.set(i, m => { clearTimeout(t); res(m); });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  return { ws, send, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

const chrome = launch();
try {
  const t = await target();
  const cdp = connect(t.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Emulation.setDefaultBackgroundColorOverride',
    { color: { r: 0, g: 0, b: 0, a: 0 } });

  /* No stylesheet, no body margin, one element at 0,0 at natural size. The
     filter is the only thing in the pipeline between the decode and the
     screenshot. The tab is still on about:blank, so the src is absolute. */
  const HTML = '<!doctype html><meta charset=utf-8>' +
    '<style>html,body{margin:0;padding:0;background:transparent}' +
    'img{position:absolute;left:0;top:0;display:block;' +
    'width:' + W + 'px;height:' + H + 'px;filter:' + FILTER + '}</style>' +
    '<img id=m src="' + stageUrl + '">';
  const ft = await cdp.send('Page.getFrameTree');
  await cdp.send('Page.setDocumentContent', { frameId: ft.result.frameTree.frame.id, html: HTML });

  /* POLL, never await a promise inside the page. complete && naturalWidth is
     the whole condition, and a failed decode leaves naturalWidth at 0 rather
     than leaving us waiting on a rejection that CDP may not deliver. */
  const ev = e => cdp.send('Runtime.evaluate', { expression: e, returnByValue: true })
    .then(r => r.result && r.result.result && r.result.result.value);
  let nat = null;
  for (let i = 0; i < 200; i++) {
    nat = await ev('(function(){var m=document.getElementById("m");' +
      'return m && m.complete ? [m.naturalWidth, m.naturalHeight] : null})()');
    if (nat && nat[0]) break;
    await sleep(100);
  }
  if (!nat || !nat[0]) throw new Error('image never decoded: ' + stageUrl);
  if (nat[0] !== W || nat[1] !== H)
    throw new Error('natural size is ' + nat[0] + 'x' + nat[1] + ', not ' + W + 'x' + H);
  await sleep(250);

  const shot = await cdp.send('Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: false, fromSurface: true }, 90000);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
  console.log(path.basename(SRC) + '  ' + W + 'x' + H + '  ' + FILTER);
  console.log('wrote ' + path.relative(ROOT, OUT).replace(/\\/g, '/') +
    '  ' + (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
  cdp.ws.close();
} finally {
  try { fs.unlinkSync(stage); } catch (e) { }
  try { chrome.kill(); } catch (e) { }
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { } process.exit(0); }, 400);
}
