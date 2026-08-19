/* tools/strip-sweep.mjs — DRIVE strip.html THROUGH ITS LEVELS AND PRICE EACH BAND.

   strip.html is the thing you flip switches on by hand. This is the same thing
   run to completion while nobody is watching: every level, every bad band, one
   table. It answers the only question that matters when a page is "still
   laggy" — WHAT DO I HAVE TO TURN OFF BEFORE IT IS SMOOTH, and is that a price
   worth paying.

     node tools/strip-sweep.mjs
     node tools/strip-sweep.mjs --bands=work-pin --levels=0,1,2,3

   Level 0 is run FIRST AND LAST and both are reported. If they disagree by more
   than a few fps the box drifted under the sweep and the middle is worthless —
   the same discipline tools/ablate-gpu.mjs learned the hard way on 2026-08-19,
   when a single un-repeated baseline ranked six ablations in canary order and
   produced a control reading of -18.2 ms for a filter that did not exist.

   Console errors are captured per level, because a level that "went smooth" by
   throwing on load is not a finding.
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
const BASE = A.url || 'http://127.0.0.1:8811/strip.html';
const W = +(A.w || 1440), H = +(A.h || 900);
const PORT = +(A.port || (9100 + (process.pid % 190)));
const profile = path.join(__dirname, 'cprofile-strip-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* the same cumulative sets tools/strip-panel.html offers, kept in step by hand;
   if you edit one, edit the other. */
const LEVELS = [
  ['0  everything on', ''],
  ['1  work bloom off', 'f-glow'],
  ['2  + screen bloom', 'f-glow,f-sglow'],
  ['3  + every filter', 'blur'],
  ['4  + shadow/clip/mask', 'blur,shadow,clip'],
  ['5  + all WebGL modules', 'blur,shadow,clip,m-shader,m-prwave,m-three,m-pxenv,m-ftrstars,m-ftrlens'],
  ['6  + blend modes', 'blur,shadow,clip,m-shader,m-prwave,m-three,m-pxenv,m-ftrstars,m-ftrlens,blend'],
  ['7  + the ink masks', 'blur,shadow,clip,m-shader,m-prwave,m-three,m-pxenv,m-ftrstars,m-ftrlens,blend,m-textreveal'],
  ['8  bare DOM', 'blur,shadow,clip,m-shader,m-prwave,m-three,m-pxenv,m-ftrstars,m-ftrlens,blend,m-textreveal,canvas,wc,bdf']
];

/* the three bands the harness has always said are the bad ones, plus the whole
   page for a single headline number */
const BANDS = {
  'offerings-sec2': [1217, 3017],
  'work-pin': [3600, 9600],
  'pricing-turn': [10037, 14087],
  'full-page': [0, 19098]
};

const wantBands = (A.bands || 'offerings-sec2,work-pin,pricing-turn,full-page').split(',');

/* --sets replaces the cumulative levels with an arbitrary list, which is what a
   BISECT needs: once the levels say "clip/mask is the whole story", the next
   question is WHICH clip, and that is one switch at a time against the same
   baseline rather than a staircase.

     --sets="glasset:c-glasset;glow b:c-glowb;screen:c-screen"

   Entry 0 is always the untouched page, so --paired has a baseline to pair to. */
let LV = LEVELS;
if (A.sets) {
  LV = [['0  everything on', '']].concat(A.sets.split(';').filter(Boolean).map(function (s) {
    const i = s.indexOf(':');
    return [s.slice(0, i), s.slice(i + 1)];
  }));
}
const wantLevels = A.levels ? A.levels.split(',').map(Number) : LV.map((_, i) => i);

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
  const pending = new Map(), logs = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push(m.params.entry.text);
    else if (m.method === 'Runtime.exceptionThrown') logs.push(String(
      (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) ||
      m.params.exceptionDetails.text));
  };
  const send = (method, params, ms) => new Promise((res, rej) => {
    const i = ++id;
    const t = setTimeout(() => { if (pending.delete(i)) rej(new Error('CDP timeout: ' + method)); }, ms || 300000);
    pending.set(i, m => { clearTimeout(t); res(m); });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  return { ws, send, logs, ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }) };
}

/* one produced frame per tick, p50 of the gaps — the same driver shape every
   other harness here uses, so the numbers are comparable to theirs */
const measure = (from, to, step) => `(async () => {
  const raf = () => new Promise(r => requestAnimationFrame(r));
  scrollTo(0, ${from});
  for (let i = 0; i < 60; i++) await raf();
  const d = [];
  let prev = performance.now();
  for (let y = ${from}; y <= ${to}; y += ${step}) {
    scrollTo(0, y);
    await raf();
    const n = performance.now(); d.push(n - prev); prev = n;
  }
  d.sort((a, b) => a - b);
  const p = q => d[Math.min(d.length - 1, Math.floor(d.length * q))];
  return { n: d.length, p50: +p(.5).toFixed(1), p95: +p(.95).toFixed(1), worst: +d[d.length-1].toFixed(0) };
})()`;

function canary() {
  const t = Date.now();
  let x = 0;
  for (let i = 0; i < 8e6; i++) x += Math.sqrt(i);
  return Date.now() - t;
}

const chrome = launch();
const rows = [];
try {
  const t = await target();
  const cdp = connect(t.webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const ev = (e, aw) => cdp.send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: !!aw })
    .then(r => (r.result || {}).result && r.result.result.value);

  /* PAIRED. The first sweep on 2026-08-19 measured level 0 at 24.4 fps at the
     start and 13.1 at the end, so a straight run down the list ranks drift as
     much as it ranks ablations. With --paired the baseline is re-run between
     every level and each one is reported against the mean of its two
     neighbours, which is the same discipline tools/ablate-gpu.mjs needed. */
  const PAIRED = A.paired === undefined ? false : A.paired !== '0';
  const order = [];
  if (PAIRED) {
    order.push(0);
    for (const l of wantLevels) { if (l !== 0) { order.push(l); order.push(0); } }
  } else {
    order.push(...wantLevels, wantLevels[0]);
  }
  /* --urlb turns the sweep into a straight A/B between two SERVERS, which is
     how a change that cannot be expressed as a switch gets measured: build the
     old tree with tools/make-before.py, serve it on another port, and alternate.
     Same box, same minutes, same driver. --reps sets how many times. */
  const URLB = A.urlb || null;
  if (URLB) {
    const reps = +(A.reps || 4);
    const out = { A: {}, B: {} };
    for (const b of wantBands) { out.A[b] = []; out.B[b] = []; }
    for (let i = 0; i < reps * 2; i++) {
      const isB = i % 2 === 1;
      const url = (isB ? URLB : BASE);
      const c0 = canary();
      await cdp.send('Page.navigate', { url: url + (url.indexOf('?') < 0 ? '?' : '&') + 'n=' + i });
      let ok = false;
      for (let k = 0; k < 500; k++) {
        ok = await ev("document.readyState==='complete' && !document.documentElement.classList.contains('is-loading') && document.documentElement.scrollHeight-innerHeight>15000");
        if (ok) break;
        await sleep(150);
      }
      if (!ok) { console.log('not ready — skipped'); continue; }
      const line = [];
      for (const b of wantBands) {
        const [from, to] = BANDS[b];
        const r = await ev(measure(from, to, b === 'full-page' ? 40 : 24), true);
        (isB ? out.B : out.A)[b].push(1000 / r.p50);
        line.push((1000 / r.p50).toFixed(0).padStart(4) + ' fps');
      }
      console.log((isB ? 'B ' : 'A ') + (isB ? URLB : BASE).slice(-28).padEnd(30) + line.join('') + '   canary ' + c0);
    }
    const med = v => { const s = v.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
    console.log();
    console.log('--- A/B, median fps over ' + reps + ' runs each ---');
    console.log('band'.padEnd(18) + 'A'.padStart(8) + 'B'.padStart(8) + 'B-A'.padStart(9));
    for (const b of wantBands) {
      if (!out.A[b].length || !out.B[b].length) continue;
      const a = med(out.A[b]), bb = med(out.B[b]);
      console.log(b.padEnd(18) + a.toFixed(1).padStart(8) + bb.toFixed(1).padStart(8) +
        ((bb - a >= 0 ? '+' : '') + (bb - a).toFixed(1)).padStart(9) +
        '   A ' + out.A[b].map(x => x.toFixed(0)).join(',') + '   B ' + out.B[b].map(x => x.toFixed(0)).join(','));
    }
    if (A.out) fs.writeFileSync(path.join(ROOT, A.out), JSON.stringify(out, null, 1));
    cdp.ws.close();
    throw { __done: true };
  }

  for (let pass = 0; pass < order.length; pass++) {
    const li = order[pass];
    const [label, off] = LV[li];
    const tag = (pass === order.length - 1 ? label + ' (repeat)' : label);
    cdp.logs.length = 0;
    const c0 = canary();
    await cdp.send('Page.navigate', { url: BASE + '?off=' + encodeURIComponent(off) + '&n=' + pass });
    let ok = false;
    for (let i = 0; i < 500; i++) {
      ok = await ev("document.readyState==='complete' && !document.documentElement.classList.contains('is-loading') && document.documentElement.scrollHeight-innerHeight>15000");
      if (ok) break;
      await sleep(150);
    }
    if (!ok) { console.log(tag.padEnd(28) + '  page never became ready — skipped'); continue; }
    const row = { level: tag, off, canary: c0, errors: 0, bands: {} };
    for (const b of wantBands) {
      const [from, to] = BANDS[b];
      const step = b === 'full-page' ? 40 : 24;
      const r = await ev(measure(from, to, step), true);
      row.bands[b] = r;
    }
    row.errors = cdp.logs.length;
    row.errText = cdp.logs.slice(0, 2);
    rows.push(row);
    console.log(tag.padEnd(28) +
      wantBands.map(b => {
        const r = row.bands[b];
        return r ? (1000 / r.p50).toFixed(0).padStart(4) + ' fps' : '   -   ';
      }).join('') +
      '   canary ' + String(c0).padStart(3) +
      (row.errors ? '   ' + row.errors + ' console errors' : ''));
  }

  if (PAIRED) {
    console.log();
    console.log('--- fps vs the MEAN OF THE TWO level-0 RUNS EITHER SIDE ---');
    console.log('level'.padEnd(28) + wantBands.map(b => b.slice(0, 9).padStart(13)).join(''));
    for (let i = 1; i < rows.length; i += 2) {
      const prev = rows[i - 1], cur = rows[i], next = rows[i + 1] || prev;
      if (!cur || cur.off === '') continue;
      console.log(cur.level.padEnd(28) + wantBands.map(b => {
        const c = cur.bands[b], p = prev.bands[b], n = next.bands[b];
        if (!c || !p || !n) return '-'.padStart(13);
        const base = (1000 / p.p50 + 1000 / n.p50) / 2;
        const got = 1000 / c.p50;
        return (got.toFixed(0) + ' (' + (got - base >= 0 ? '+' : '') +
                (got - base).toFixed(0) + ')').padStart(13);
      }).join(''));
    }
  }

  console.log();
  console.log('bands: ' + wantBands.join('  '));
  console.log();
  console.log('--- p50 frame ms per band ---');
  console.log('level'.padEnd(28) + wantBands.map(b => b.slice(0, 9).padStart(11)).join(''));
  for (const r of rows)
    console.log(r.level.padEnd(28) +
      wantBands.map(b => (r.bands[b] ? r.bands[b].p50.toFixed(1) : '-').padStart(11)).join(''));
  console.log();
  console.log('--- worst frame ms per band (the stall you can feel) ---');
  console.log('level'.padEnd(28) + wantBands.map(b => b.slice(0, 9).padStart(11)).join(''));
  for (const r of rows)
    console.log(r.level.padEnd(28) +
      wantBands.map(b => (r.bands[b] ? String(r.bands[b].worst) : '-').padStart(11)).join(''));

  const first = rows[0], lastRow = rows[rows.length - 1];
  if (first && lastRow && first.off === lastRow.off) {
    console.log();
    const a = first.bands['work-pin'], b = lastRow.bands['work-pin'];
    if (a && b) {
      const drift = Math.abs(1000 / a.p50 - 1000 / b.p50);
      console.log('DRIFT   level 0 measured ' + (1000 / a.p50).toFixed(1) + ' fps at the start and ' +
        (1000 / b.p50).toFixed(1) + ' at the end on work-pin' +
        (drift > 6 ? '  <-- more than 6 fps apart; the box moved under the sweep, treat the middle as indicative only'
                   : '  Steady, the ranking holds.'));
    }
  }
  for (const r of rows) if (r.errors)
    console.log('ERRORS  ' + r.level + ': ' + r.errText.join(' | ').slice(0, 200));

  cdp.ws.close();
  if (A.out) fs.writeFileSync(path.join(ROOT, A.out), JSON.stringify({ rows, bands: BANDS }, null, 1));
} catch (e) { if (!(e && e.__done)) throw e; } finally {
  try { chrome.kill(); } catch (e) { }
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { } process.exit(0); }, 500);
}
