/* CDP payload/load probe. Adapted from tools/shot.js (same spawn + target contract).
   node tools/perf-net.js <url> <outjson> [w] [h] [waitMs] */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9400 + (process.pid % 400);
const [,,URL_, OUT, W, H, WAIT] = process.argv;
const width=+(W||1440), height=+(H||900), wait=+(WAIT||16000);
const profile = path.join(__dirname, 'cprofile-perf');
const chrome = spawn(CHROME, ['--headless=new','--disable-backgrounding-occluded-windows',
 '--disable-renderer-backgrounding','--disable-background-timer-throttling',
 '--disable-features=CalculateNativeWinOcclusion','--remote-debugging-port='+PORT,
 '--user-data-dir='+profile,'--window-size='+width+','+height,'--force-device-scale-factor=1',
 '--hide-scrollbars','--no-first-run','--no-default-browser-check','--disable-extensions',
 '--enable-unsafe-swiftshader','about:blank'], { stdio:'ignore' });
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function target(){let up=false;
 for(let i=0;i<80&&!up;i++){try{await fetch('http://127.0.0.1:'+PORT+'/json/version');up=true;}catch(e){await sleep(250);}}
 if(!up) throw new Error('chrome never came up');
 for(const method of ['PUT','GET']){try{const r=await fetch('http://127.0.0.1:'+PORT+'/json/new?about:blank',{method});
   if(!r.ok)continue;const t=await r.json();if(t&&t.webSocketDebuggerUrl)return t;}catch(e){}}
 throw new Error('no target');}
(async()=>{let code=0;
 try{
  const page=await target();
  const ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  let id=0;const pending=new Map();const ev=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);
    if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}else if(m.method)ev.push(m);};
  const send=(method,params)=>new Promise(res=>{const i=++id;pending.set(i,res);
    ws.send(JSON.stringify({id:i,method,params:params||{}}));});

  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
  await send('Performance.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  // record navigation start marker in page
  await send('Page.addScriptToEvaluateOnNewDocument',{source:
    "window.__marks=[];window.__t0=performance.now();"+
    "(function(){var o=new PerformanceObserver(function(l){l.getEntries().forEach(function(e){"+
    "window.__marks.push({n:e.name,t:e.startTime,ty:e.entryType,size:e.size||0});});});"+
    "try{o.observe({type:'largest-contentful-paint',buffered:true});}catch(e){}"+
    "try{o.observe({type:'paint',buffered:true});}catch(e){}"+
    "try{o.observe({type:'longtask',buffered:true});}catch(e){}"+
    "try{o.observe({type:'layout-shift',buffered:true});}catch(e){}})();"+
    "window.__loaderGone=null;"+
    "var mo=setInterval(function(){var l=document.getElementById('loader');"+
    "if(l&&l.classList.contains('is-done')&&window.__loaderGone===null){window.__loaderGone=performance.now();clearInterval(mo);}},16);"});

  const t0=Date.now();
  await send('Page.navigate',{url:URL_});
  await sleep(wait);

  const evalIn=async src=>{const r=await send('Runtime.evaluate',{expression:'(async()=>{'+src+'})()',awaitPromise:true,returnByValue:true});
    if(r.result&&r.result.exceptionDetails)return{THREW:JSON.stringify(r.result.exceptionDetails.exception)};
    return r.result&&r.result.result?r.result.result.value:null;};

  const nav = await evalIn("var n=performance.getEntriesByType('navigation')[0]||{};"+
   "var res=performance.getEntriesByType('resource').map(function(r){return{name:r.name.replace(location.origin,''),"+
   "type:r.initiatorType,start:+r.startTime.toFixed(1),dur:+r.duration.toFixed(1),"+
   "enc:r.encodedBodySize,dec:r.decodedBodySize,transfer:r.transferSize,"+
   "resStart:+r.responseStart.toFixed(1),resEnd:+r.responseEnd.toFixed(1)};});"+
   "var paints={};performance.getEntriesByType('paint').forEach(function(p){paints[p.name]=+p.startTime.toFixed(1);});"+
   "var lcpE=window.__marks.filter(function(m){return m.ty==='largest-contentful-paint';});"+
   "var lt=window.__marks.filter(function(m){return m.ty==='longtask';});"+
   "var cls=window.__marks.filter(function(m){return m.ty==='layout-shift';});"+
   "return {nav:{domContentLoaded:+n.domContentLoadedEventEnd.toFixed(1),load:+n.loadEventEnd.toFixed(1),"+
   "domInteractive:+n.domInteractive.toFixed(1),responseEnd:+n.responseEnd.toFixed(1),"+
   "domComplete:+n.domComplete.toFixed(1),htmlEnc:n.encodedBodySize,htmlDec:n.decodedBodySize},"+
   "paints:paints,lcp:lcpE.length?+lcpE[lcpE.length-1].t.toFixed(1):null,"+
   "longtasks:lt.length,longtaskMs:+lt.reduce(function(s,m){return s+(m.t,0);},0),"+
   "loaderGone:window.__loaderGone?+window.__loaderGone.toFixed(1):null,"+
   "heapMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(2):null,"+
   "heapTotalMB:performance.memory?+(performance.memory.totalJSHeapSize/1048576).toFixed(2):null,"+
   "resources:res};");

  // long tasks with durations
  const lt = await evalIn("return window.__marks.filter(function(m){return m.ty==='longtask';}).map(function(m){return +m.t.toFixed(0);});");

  const metrics = await send('Performance.getMetrics');
  const M={};(metrics.result.metrics||[]).forEach(m=>M[m.name]=m.value);

  // network events for real transfer + protocol
  const respMap={};
  ev.filter(e=>e.method==='Network.responseReceived').forEach(e=>{
    respMap[e.params.requestId]={url:e.params.response.url,status:e.params.response.status,
      mime:e.params.response.mimeType,fromCache:e.params.response.fromDiskCache,
      timing:e.params.response.timing};});
  const finished=ev.filter(e=>e.method==='Network.loadingFinished').map(e=>({
    id:e.params.requestId,encoded:e.params.encodedDataLength,
    ...(respMap[e.params.requestId]||{})}));

  const out={url:URL_,viewport:width+'x'+height,wallMs:Date.now()-t0,
    perfMetrics:{TaskDuration:M.TaskDuration,ScriptDuration:M.ScriptDuration,
      LayoutDuration:M.LayoutDuration,RecalcStyleDuration:M.RecalcStyleDuration,
      JSHeapUsedSize_MB:+(M.JSHeapUsedSize/1048576).toFixed(2),
      JSHeapTotalSize_MB:+(M.JSHeapTotalSize/1048576).toFixed(2),
      Nodes:M.Nodes,LayoutObjects:M.LayoutObjects,Documents:M.Documents,
      LayoutCount:M.LayoutCount,RecalcStyleCount:M.RecalcStyleCount},
    longtaskStarts:lt, page:nav,
    cdpNetwork:{count:finished.length,
      totalEncodedBytes:finished.reduce((s,f)=>s+(f.encoded||0),0),
      byUrl:finished.map(f=>({url:(f.url||'').replace(URL_.replace(/\/$/,''),''),
        enc:f.encoded,mime:f.mime,status:f.status})).sort((a,b)=>b.enc-a.enc)}};
  fs.writeFileSync(OUT,JSON.stringify(out,null,1));
  console.log('wrote '+OUT);
  console.log(JSON.stringify(out.perfMetrics));
  ws.close();
 }catch(e){console.log('FAILED: '+e.message);code=1;}
 finally{try{chrome.kill();}catch(e){} setTimeout(()=>process.exit(code),300);}
})();
