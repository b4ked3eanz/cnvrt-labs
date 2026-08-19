/* Profiles ONLY the window from navigate to DOMContentLoaded (= parse+compile+
   top-level execute of every script), then reports self-time per script.
   node tools/perf-preDCL.js <url> <out.json> [w] [h] */
const { spawn } = require('child_process');
const fs=require('fs'),path=require('path');
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT=9400+(process.pid%400);
const [,,URL_,OUT,W,H]=process.argv;
const width=+(W||1440),height=+(H||900);
const profile=path.join(__dirname,'cprofile-perf');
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
  let id=0;const pending=new Map();const ev=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
    else if(m.method)ev.push(m);};
  const send=(m,p)=>new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
  await send('Profiler.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await send('Profiler.setSamplingInterval',{interval:150});
  await send('Profiler.start');
  await send('Page.navigate',{url:URL_});
  // stop the instant DOMContentLoaded lands
  let hit=false;
  for(let i=0;i<600&&!hit;i++){
    if(ev.some(e=>e.method==='Page.domContentEventFired'))hit=true;else await sleep(20);}
  const r=await send('Profiler.stop');
  const p=r.result.profile;
  const byId={};p.nodes.forEach(n=>byId[n.id]=n);
  const self={};
  for(let i=0;i<p.samples.length;i++){self[p.samples[i]]=(self[p.samples[i]]||0)+(p.timeDeltas[i]||0)/1000;}
  const byUrl={},fns=[];
  Object.keys(self).forEach(k=>{const n=byId[k];if(!n)return;const cf=n.callFrame||{};
    const u=(cf.url||'(engine)').replace(URL_.replace(/\/$/,''),'')||'(inline)';
    byUrl[u]=(byUrl[u]||0)+self[k];
    fns.push({fn:cf.functionName||'(top-level)',at:u+':'+((cf.lineNumber||0)+1),ms:+self[k].toFixed(1)});});
  fns.sort((a,b)=>b.ms-a.ms);
  const urls=Object.entries(byUrl).map(([u,ms])=>({url:u,ms:+ms.toFixed(1)})).sort((a,b)=>b.ms-a.ms);
  const total=Object.values(self).reduce((s,v)=>s+v,0);
  const idle=byUrl['(engine)']||0;
  const win=(p.endTime-p.startTime)/1000;
  const outObj={reachedDCL:hit,profileWindowMs:+win.toFixed(0),totalSampledMs:+total.toFixed(0),byUrl:urls,topFns:fns.slice(0,40)};
  fs.writeFileSync(OUT,JSON.stringify(outObj,null,1));
  console.log('reachedDCL='+hit+'  profile window='+win.toFixed(0)+'ms');
  console.log('--- self time by script, navigate -> DOMContentLoaded ---');
  urls.forEach(u=>console.log(String(u.ms.toFixed(1)).padStart(9)+'ms  '+u.url));
  console.log('--- top functions ---');
  fns.slice(0,20).forEach(f=>console.log(String(f.ms.toFixed(1)).padStart(9)+'ms  '+f.fn.padEnd(24)+' '+f.at));
  ws.close();
 }catch(e){console.log('FAILED: '+e.message);code=1;}
 finally{try{chrome.kill();}catch(e){}setTimeout(()=>process.exit(code),300);}
})();
