/* Filmstrip: one navigation, many screenshots across a scroll band.
     node strip-band.js <url> <outDir> <from> <to> <step> [w] [h] [settleMs]
   Steps the scroll like a real wheel so scroll.js's easing can follow, then
   parks and lets SY catch up before each shot. */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9400 + (process.pid % 400);
const [, , URL_, OUTDIR, FROM, TO, STEP, W, H, SETTLE] = process.argv;
const width = +(W || 1440), height = +(H || 900), settle = +(SETTLE || 700);
fs.mkdirSync(OUTDIR, { recursive: true });
const profile = path.join(__dirname, 'cprofile');
const chrome = spawn(CHROME, ['--headless=new', '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
  '--disable-features=CalculateNativeWinOcclusion', '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile, '--window-size=' + width + ',' + height,
  '--force-device-scale-factor=1', '--hide-scrollbars', '--no-first-run',
  '--no-default-browser-check', '--disable-extensions', '--enable-unsafe-swiftshader',
  'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let code = 0;
  try {
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try { await fetch('http://127.0.0.1:' + PORT + '/json/version'); up = true; }
      catch (e) { await sleep(250); }
    }
    if (!up) throw new Error('chrome never came up');
    let page;
    for (const m of ['PUT', 'GET']) {
      try { const r = await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method: m });
            if (r.ok) { const t = await r.json(); if (t.webSocketDebuggerUrl) { page = t; break; } } } catch (e) {}
    }
    if (!page) throw new Error('no target');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const pending = new Map(); const logs = [];
    ws.onmessage = ev => { const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + JSON.stringify(m.params.exceptionDetails.text));
      else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
        logs.push('ERR ' + (m.params.args[0] || {}).value); };
    const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    const evl = async expr => { const r = await send('Runtime.evaluate',
      { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
      return r.result && r.result.result && r.result.result.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: URL_ });
    await sleep(5000);
    await evl(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
      for(let i=0;i<300&&document.documentElement.scrollHeight<5000;i++)await s(50);
      for(let y=0;y<=${+FROM};y+=200){window.scrollTo(0,y);await s(8);} await s(600);})()`);
    const shots = [];
    for (let y = +FROM; y <= +TO; y += +STEP) {
      await evl(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
        const cur=window.scrollY; const st=cur<${y}?20:-20;
        for(let v=cur;st>0?v<=${y}:v>=${y};v+=st){window.scrollTo(0,v);await s(16);}
        window.scrollTo(0,${y}); await s(${settle});})()`);
      const info = await evl(`(function(){var c=document.getElementById('wkCol');
        var s=document.getElementById('wkSeed').getBoundingClientRect();
        var m=document.getElementById('pxmask');
        var st=document.querySelector('.studio__col');
        var stt=st?Math.round(st.getBoundingClientRect().top):null;
        var cv=document.querySelector('canvas.pxenv,#pxcanvas,canvas');
        return JSON.stringify({sy:Math.round(SY.y),seedTop:Math.round(s.top),
          studioTop:stt, wkx:window.WKEXIT?window.WKEXIT.state():null,
          env:c.classList.contains('is-enveloping')?1:0,
          floor:m?m.style.getPropertyValue('--px-floor'):'',
          alpha:m?m.style.getPropertyValue('--px-alpha'):'',
          px:window.PXENV&&window.PXENV.state?window.PXENV.state():null});})()`);
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const f = path.join(OUTDIR, String(y).padStart(6, '0') + '.png');
      fs.writeFileSync(f, Buffer.from(r.result.data, 'base64'));
      shots.push(y + ' ' + info);
      console.log(y + ' ' + info);
    }
    if (logs.length) console.log('CONSOLE:', logs.slice(0, 10).join(' | '));
  } catch (e) { console.error('FAIL', e.message); code = 1; }
  try { chrome.kill(); } catch (e) {}
  process.exit(code);
})();
