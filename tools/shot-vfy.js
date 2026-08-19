/* Drive Chrome over the DevTools protocol directly — no extension involved.
   Node 22+ ships a global WebSocket, so this needs no dependencies.

     node shot.js <url> <out.png> [evalFile.js] [waitMs] [w] [h]

   evalFile.js runs in the page after load and before the screenshot; whatever
   it returns (JSON-serialisable) is printed. */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
/* A PORT PER RUN. This was a fixed 9333, and a Chrome from an earlier run that
   had not exited still owned it — so the spawn below silently failed to bind
   and every request went to the STALE browser, whose tabs are somebody else's.
   It produced a screenshot of an unrelated dashboard and a console full of a
   React app's logs before the URL check caught it. Derived from the pid so two
   runs never collide, and out of the ephemeral range. */
const PORT = 9400 + (process.pid % 400);
const [, , URL_, OUT, EVALFILE, WAIT, W, H, CLIP] = process.argv;
const width = +(W || 1920), height = +(H || 1200), wait = +(WAIT || 4000);
/* CLIP is "x,y,w,h[,scale]" — a magnified crop, for looking at one element
   instead of squinting at a 1920 shot */
const clip = CLIP ? (function () {
  const a = CLIP.split(',').map(Number);
  return { x: a[0], y: a[1], width: a[2], height: a[3], scale: a[4] || 1 };
})() : null;

const profile = path.join(__dirname, 'cprofile-vfy' + process.pid);
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--disable-features=CalculateNativeWinOcclusion',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile,
  '--window-size=' + width + ',' + height,
  '--force-device-scale-factor=1',
  '--hide-scrollbars',
  
  '--no-first-run', '--no-default-browser-check',
  '--disable-extensions',
  /* headless has no real GPU here; SwiftShader still gives a conformant
     WebGL2 context, which is all the encoder pass needs */
  '--enable-unsafe-swiftshader',
  '--allow-file-access-from-files',
  'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ALWAYS DRIVE A TAB WE OPENED OURSELVES.

   This used to take the first `type === 'page'` target in /json/list. The
   profile in tools/cprofile is persistent, so whatever was open when a previous
   run ended is restored on the next one — and the first page target is then
   somebody else's tab. It navigates fine, but the eval and the screenshot can
   land on a DIFFERENT target than the one that was navigated, and the run comes
   back with a screenshot of an unrelated site and a console full of its logs.
   That is not a hypothetical: it produced a React app's DevTools banner and a
   screenshot of an unrelated dashboard in the middle of a build.

   /json/new opens a tab under our control and returns it. Everything after this
   talks to that tab and nothing else. */
async function targets() {
  let up = false;
  for (let i = 0; i < 240 && !up; i++) {
    try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); up = true; }
    catch (e) { await sleep(250); }
  }
  if (!up) throw new Error('chrome never came up on ' + PORT);

  const q = 'http://127.0.0.1:' + PORT + '/json/new?about:blank';
  for (const method of ['PUT', 'GET']) {
    try {
      const r = await fetch(q, { method: method });
      if (!r.ok) continue;
      const t = await r.json();
      if (t && t.webSocketDebuggerUrl) return t;
    } catch (e) {}
  }
  /* older builds: fall back to the list, but take the LAST about:blank rather
     than the first page of any kind */
  const r = await fetch('http://127.0.0.1:' + PORT + '/json/list');
  const j = await r.json();
  const blanks = j.filter(t => t.type === 'page' && t.webSocketDebuggerUrl &&
                               (t.url === 'about:blank' || t.url === ''));
  if (blanks.length) return blanks[blanks.length - 1];
  const page = j.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
  if (page) return page;
  throw new Error('no usable target on ' + PORT);
}

(async () => {
  let code = 0;
  try {
    const page = await targets();
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else if (m.method) events.push(m);
    };
    const send = (method, params) => new Promise(res => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    /* The profile in tools/cprofile persists between runs and Chrome will
       happily serve a cached asset that changed a second ago — which reads as
       "the edit did nothing" and costs an hour. Off, always. */
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: URL_ });
    /* fixed settle rather than a load event: three.js comes off a CDN and the
       first render is a frame or two after that */
    await sleep(wait);

    /* Believe nothing until the tab says it is on the URL we asked for. A
       screenshot of the wrong page is worse than no screenshot: it looks like
       a result. */
    const href = await send('Runtime.evaluate',
      { expression: 'location.href', returnByValue: true });
    const at = href.result && href.result.result && href.result.result.value;
    if (!at || (at.indexOf(URL_) !== 0 && URL_.indexOf(at) !== 0)) {
      throw new Error('WRONG TAB: asked for ' + URL_ + ' but the target is on ' + at);
    }

    let out = null;
    if (EVALFILE && fs.existsSync(EVALFILE)) {
      const src = fs.readFileSync(EVALFILE, 'utf8');
      const r = await send('Runtime.evaluate', {
        expression: '(async()=>{' + src + '})()',
        awaitPromise: true, returnByValue: true
      });
      out = r.result && r.result.result ? r.result.result.value : null;
      if (r.result && r.result.exceptionDetails) {
        console.log('EVAL THREW: ' + JSON.stringify(r.result.exceptionDetails.exception));
      }
      await sleep(900);
      try { fs.writeFileSync('shots/_eval.json', JSON.stringify(out, null, 1)); } catch (e) {}
    }

    const shotArgs = { format: 'png', captureBeyondViewport: false };
    if (clip) shotArgs.clip = clip;
    /* CLIP=auto,<scale>: the eval left a rect on window.__clip. It has to be
       DOCUMENT space, not viewport space — captureScreenshot's clip ignores
       the scroll position, so a viewport rect on a page scrolled to 11000px
       crops the masthead. */
    if (CLIP && CLIP.indexOf('auto') === 0) {
      const r = await send('Runtime.evaluate',
        { expression: 'JSON.stringify(window.__clip||null)', returnByValue: true });
      const v = r.result && r.result.result && r.result.result.value;
      const box = v ? JSON.parse(v) : null;
      if (box) {
        shotArgs.clip = { x: box.x, y: box.y, width: box.w, height: box.h,
                          /* the probe may name its own scale; the arg is the
                             fallback, so one CLIP=auto serves both */
                          scale: box.scale || +(CLIP.split(',')[1] || 1) };
      } else { delete shotArgs.clip; console.log('no window.__clip — full shot'); }
    }
    const shot = await send('Page.captureScreenshot', shotArgs);
    if (shot.result && shot.result.data) {
      fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
      console.log('shot -> ' + OUT);
    } else {
      console.log('NO SCREENSHOT: ' + JSON.stringify(shot).slice(0, 400));
      code = 1;
    }

    try { fs.writeFileSync('shots/_console.json', JSON.stringify(events.filter(e=>e.method==='Runtime.consoleAPICalled'||e.method==='Log.entryAdded'||e.method==='Runtime.exceptionThrown').map(e=>JSON.stringify(e.params).slice(0,400)), null, 1)); } catch (e) {}
    const con = events.filter(e => e.method === 'Runtime.consoleAPICalled')
      .map(e => e.params.type + ': ' + e.params.args.map(a =>
        a.value !== undefined ? String(a.value) :
        (a.description || a.className || a.type)).join(' '));
    if (con.length) console.log('CONSOLE:\n  ' + con.slice(0, 25).join('\n  '));

    const errs = events
      .filter(e => e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      .map(e => e.params.entry.text)
      .concat(events
        .filter(e => e.method === 'Runtime.exceptionThrown')
        .map(e => JSON.stringify(e.params.exceptionDetails.exception || e.params.exceptionDetails.text)));
    if (errs.length) console.log('PAGE ERRORS:\n  ' + errs.slice(0, 12).join('\n  '));
    if (out !== null) console.log('EVAL: ' + JSON.stringify(out, null, 1));

    ws.close();
  } catch (e) {
    console.log('FAILED: ' + e.message);
    code = 1;
  } finally {
    try { chrome.kill(); } catch (e) {}
    setTimeout(() => process.exit(code), 200);
  }
})();
