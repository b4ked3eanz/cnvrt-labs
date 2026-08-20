/* Composited-layer census at one scroll position. Structural, not timed — it
   answers "what does the compositor actually build here", which SwiftShader
   cannot lie about the way it lies about milliseconds.
     node layers.js <url> <scrollY> [w] [h] */
const { spawn } = require('child_process');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9400 + (process.pid % 400);
const [, , URL_, AT, W, H] = process.argv;
const width = +(W || 1440), height = +(H || 900);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + path.join(__dirname, 'cprofile'),
  '--window-size=' + width + ',' + height, '--force-device-scale-factor=1',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let code = 0;
  try {
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); up = true; }
      catch (e) { await sleep(250); } }
    let page;
    for (const m of ['PUT', 'GET']) {
      try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method: m });
        if (r.ok) { const t = await r.json(); if (t.webSocketDebuggerUrl) { page = t; break; } } } catch (e) {} }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const pending = new Map(); let layers = [];
    ws.onmessage = ev => { const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else if (m.method === 'LayerTree.layerTreeDidChange') layers = m.params.layers || layers; };
    const send = (mm, p) => new Promise(res => { const i = ++id; pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method: mm, params: p || {} })); });
    const evl = async e => { const r = await send('Runtime.evaluate',
      { expression: e, returnByValue: true, awaitPromise: true });
      return r.result && r.result.result && r.result.result.value; };
    await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable');
    await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: URL_ });
    await sleep(5000);
    await evl(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
      for(let i=0;i<300&&document.documentElement.scrollHeight<5000;i++)await s(50);
      for(let y=0;y<=${+AT - 700};y+=200){window.scrollTo(0,y);await s(8);}
      for(let y=${+AT - 700};y<=${+AT};y+=20){window.scrollTo(0,y);await s(16);}
      window.scrollTo(0,${+AT}); await s(900);})()`);
    await send('LayerTree.enable');
    await sleep(1200);
    /* nudge one frame so paintCounts advance, then read again */
    await evl(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
      for(let k=0;k<12;k++){window.scrollTo(0,${+AT}+k*4);await s(16);} await s(600);})()`);
    await sleep(1200);
    const big = layers.filter(l => l.width * l.height > 200000)
      .sort((a, b) => b.width * b.height - a.width * a.height);
    const rows = [];
    for (const l of big.slice(0, 12)) {
      let why = [];
      try { const r = await send('LayerTree.compositingReasons', { layerId: l.layerId });
        why = (r.result && (r.result.compositingReasonIds || r.result.compositingReasons)) || []; } catch (e) {}
      let name = '';
      if (l.backendNodeId) { try { const d = await send('DOM.describeNode', { backendNodeId: l.backendNodeId });
        const n = d.result && d.result.node;
        if (n) { name = n.nodeName.toLowerCase();
          const a = n.attributes || [];
          for (let i = 0; i < a.length; i += 2) if (a[i] === 'id') name += '#' + a[i+1];
          for (let i = 0; i < a.length; i += 2) if (a[i] === 'class') name += '.' + a[i+1].trim().split(/\s+/).join('.'); } } catch (e) {} }
      rows.push({ node: name || ('layer' + l.layerId), w: Math.round(l.width), h: Math.round(l.height),
                  mpx: +((l.width * l.height) / 1e6).toFixed(2), paints: l.paintCount, why: why.join(',') });
    }
    console.log(JSON.stringify({ at: +AT, totalLayers: layers.length,
      totalMpx: +(layers.reduce((s, l) => s + l.width * l.height, 0) / 1e6).toFixed(2),
      big: rows }, null, 1));
  } catch (e) { console.error('FAIL', e.message); code = 1; }
  try { chrome.kill(); } catch (e) {}
  process.exit(code);
})();
