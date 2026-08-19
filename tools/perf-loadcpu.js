/* CPU-profiles the whole load, attributes self-time to script URL.
   node tools/perf-loadcpu.js <url> <out.json> [w] [h] [waitMs] */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9400 + (process.pid % 400);
const [,,URL_, OUT, W, H, WAIT] = process.argv;
const width=+(W||1440), height=+(H||900), wait=+(WAIT||20000);
const profile = path.join(__dirname,'cprofile-perf');
const chrome=spawn(CHROME,['--headless=new','--disable-backgrounding-occluded-windows',
 '--disable-renderer-backgrounding','--disable-background-timer-throttling',
 '--disable-features=CalculateNativeWinOcclusion','--remote-debugging-port='+PORT,
 '--user-data-dir='+profile,'--window-size='+width+','+height,'--force-device-scale-factor=1',
 '--hide-scrollbars','--no-first-run','--no-default-browser-check','--disable-extensions',
 '--enable-unsafe-swiftshader','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function target(){let up=false;
 for(let i=0;i<80&&!up;i++){try{await fetch('http://127.0.0.1:'+PORT+'/json/version');up=true;}catch(e){await sleep(250);}}
 if(!up)throw new Error('no chrome');
 for(const m of['PUT','GET']){try{const r=await fetch('http://127.0.0.1:'+PORT+'/json/new?about:blank',{method:m});
  if(!r.ok)continue;const t=await r.json();if(t&&t.webSocketDebuggerUrl)return t;}catch(e){}}
 throw new Error('no target');}
(async()=>{let code=0;
 try{
  const page=await target();
  const ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let id=0;const pending=new Map();
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
  const send=(m,p)=>new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
  await send('Profiler.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await send('Profiler.setSamplingInterval',{interval:200});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.__p0=performance.now();"});
  await send('Profiler.start');
  await send('Page.navigate',{url:URL_});
  await sleep(wait);
  const r=await send('Profiler.stop');
  const p=r.result.profile;
  // self time per node from timeDeltas
  const byId={};p.nodes.forEach(n=>byId[n.id]=n);
  const self={};
  for(let i=0;i<p.samples.length;i++){const dt=(p.timeDeltas[i]||0)/1000;
    self[p.samples[i]]=(self[p.samples[i]]||0)+dt;}
  const byUrl={};const byFn=[];
  Object.keys(self).forEach(k=>{const n=byId[k];if(!n)return;
    const cf=n.callFrame||{};const u=(cf.url||'(no url)').replace(URL_.replace(/\/$/,''),'')||'(inline)';
    byUrl[u]=(byUrl[u]||0)+self[k];
    byFn.push({fn:cf.functionName||'(anon)',url:u,line:(cf.lineNumber||0)+1,ms:+self[k].toFixed(1)});});
  byFn.sort((a,b)=>b.ms-a.ms);
  const urls=Object.entries(byUrl).map(([u,ms])=>({url:u,ms:+ms.toFixed(1)})).sort((a,b)=>b.ms-a.ms);
  const totalMs=Object.values(self).reduce((s,v)=>s+v,0);
  fs.writeFileSync(OUT,JSON.stringify({totalSampledMs:+totalMs.toFixed(1),byUrl:urls,topFns:byFn.slice(0,50)},null,1));
  console.log('total sampled CPU ms during load window: '+totalMs.toFixed(0));
  console.log('--- self time by script ---');
  urls.forEach(u=>console.log(String(u.ms.toFixed(1)).padStart(9)+'ms  '+u.url));
  console.log('--- top functions ---');
  byFn.slice(0,25).forEach(f=>console.log(String(f.ms.toFixed(1)).padStart(9)+'ms  '+f.fn.padEnd(28)+' '+f.url+':'+f.line));
  ws.close();
 }catch(e){console.log('FAILED: '+e.message);code=1;}
 finally{try{chrome.kill();}catch(e){}setTimeout(()=>process.exit(code),300);}
})();
