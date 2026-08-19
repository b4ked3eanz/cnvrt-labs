/* Instruments loader.js phase-by-phase + long tasks + decode cost.
   node tools/perf-loadphase.js <url> <out.json> [w] [h] [waitMs] */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9400 + (process.pid % 400);
const [,,URL_, OUT, W, H, WAIT] = process.argv;
const width=+(W||1440), height=+(H||900), wait=+(WAIT||22000);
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
 if(!up) throw new Error('no chrome');
 for(const m of ['PUT','GET']){try{const r=await fetch('http://127.0.0.1:'+PORT+'/json/new?about:blank',{method:m});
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
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});

  /* Injected BEFORE any page script. Wraps Image.prototype.decode and
     document.fonts.ready so each loader phase is timestamped, and samples the
     loader pct so a stalled phase is visible. */
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.__L={t0:performance.now(),phases:[],decodes:[],lt:[],pct:[],warm:null};
   var mark=function(n,extra){window.__L.phases.push(Object.assign({n:n,t:+performance.now().toFixed(1)},extra||{}));};
   mark('doc-start');
   try{var o=new PerformanceObserver(function(l){l.getEntries().forEach(function(e){
     window.__L.lt.push({t:+e.startTime.toFixed(0),d:+e.duration.toFixed(0)});});});
     o.observe({type:'longtask',buffered:true});}catch(e){}
   /* decode() timing per image */
   var D=Image.prototype.decode;
   if(D)Image.prototype.decode=function(){var s=performance.now(),src=this.src;
     return D.call(this).then(function(v){window.__L.decodes.push({src:src.split('/').slice(-2).join('/'),
       start:+s.toFixed(0),ms:+(performance.now()-s).toFixed(1)});return v;},
       function(e){window.__L.decodes.push({src:src,start:+s.toFixed(0),ms:-1});throw e;});};
   /* fonts.ready */
   document.addEventListener('DOMContentLoaded',function(){mark('DOMContentLoaded');
     if(document.fonts)document.fonts.ready.then(function(){mark('fonts.ready');});});
   addEventListener('load',function(){mark('window.load');});
   /* WK.warm cost */
   var iv=setInterval(function(){
     if(window.WK&&window.WK.warm&&!window.WK.__wrapped){window.WK.__wrapped=1;
       var f=window.WK.warm;window.WK.warm=function(){var s=performance.now();
         var r=f.apply(this,arguments);window.__L.warm={start:+s.toFixed(0),ms:+(performance.now()-s).toFixed(1)};return r;};}
     var l=document.getElementById('loader');
     if(l){var p=l.querySelector('.loader__pct');
       var v=p?p.textContent:null;var last=window.__L.pct[window.__L.pct.length-1];
       if(!last||last.v!==v)window.__L.pct.push({t:+performance.now().toFixed(0),v:v});
       if(l.classList.contains('is-done')&&!window.__L.done){window.__L.done=+performance.now().toFixed(0);}}
     else if(!window.__L.removed&&window.__L.done){window.__L.removed=+performance.now().toFixed(0);clearInterval(iv);}
   },16);
  `});

  await send('Page.navigate',{url:URL_});
  await sleep(wait);
  const r=await send('Runtime.evaluate',{expression:
    "JSON.stringify(Object.assign({},window.__L,{"+
    "paints:performance.getEntriesByType('paint').map(function(p){return{n:p.name,t:+p.startTime.toFixed(0)};}),"+
    "nav:(function(){var n=performance.getEntriesByType('navigation')[0]||{};"+
    "return{responseEnd:+n.responseEnd.toFixed(0),domInteractive:+n.domInteractive.toFixed(0),"+
    "domContentLoaded:+n.domContentLoadedEventEnd.toFixed(0),load:+n.loadEventEnd.toFixed(0)};})(),"+
    "heapMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(2):null}))",
    returnByValue:true});
  const v=r.result&&r.result.result?r.result.result.value:null;
  fs.writeFileSync(OUT,v||'null');
  const j=JSON.parse(v);
  console.log('nav',JSON.stringify(j.nav));
  console.log('paints',JSON.stringify(j.paints));
  console.log('phases',JSON.stringify(j.phases));
  console.log('warm',JSON.stringify(j.warm));
  console.log('loader is-done at',j.done,' removed at',j.removed,' heapMB',j.heapMB);
  console.log('decodes:');(j.decodes||[]).forEach(d=>console.log('  '+String(d.start).padStart(6)+'  '+String(d.ms).padStart(8)+'ms  '+d.src));
  console.log('longtasks (start,dur):',(j.lt||[]).map(x=>x.t+':'+x.d).join(' '));
  console.log('total longtask ms:',(j.lt||[]).reduce((s,x)=>s+x.d,0));
  console.log('pct timeline:',(j.pct||[]).map(p=>p.t+'='+p.v).join(' '));
  ws.close();
 }catch(e){console.log('FAILED: '+e.message);code=1;}
 finally{try{chrome.kill();}catch(e){}setTimeout(()=>process.exit(code),300);}
})();
