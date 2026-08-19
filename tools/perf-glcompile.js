/* node tools/perf-glcompile.js <url> [w] [h] [waitMs] — times every GL
   shader compile/link and program-status read, before page scripts run. */
const { spawn }=require('child_process');const path=require('path');
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT=9400+(process.pid%400);
const [,,URL_,W,H,WAIT]=process.argv;
const width=+(W||1440),height=+(H||900),wait=+(WAIT||22000);
const chrome=spawn(CHROME,['--headless=new','--disable-backgrounding-occluded-windows',
 '--disable-renderer-backgrounding','--disable-background-timer-throttling',
 '--disable-features=CalculateNativeWinOcclusion','--remote-debugging-port='+PORT,
 '--user-data-dir='+path.join(__dirname,'cprofile-gl'),'--window-size='+width+','+height,
 '--force-device-scale-factor=1','--hide-scrollbars','--no-first-run',
 '--no-default-browser-check','--disable-extensions','--enable-unsafe-swiftshader',
 'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function target(){let up=false;
 for(let i=0;i<80&&!up;i++){try{await fetch('http://127.0.0.1:'+PORT+'/json/version');up=true;}catch(e){await sleep(250);}}
 if(!up)throw new Error('no chrome');
 for(const m of['PUT','GET']){try{const r=await fetch('http://127.0.0.1:'+PORT+'/json/new?about:blank',{method:m});
  if(!r.ok)continue;const t=await r.json();if(t&&t.webSocketDebuggerUrl)return t;}catch(e){}}
 throw new Error('no target');}
(async()=>{let code=0;try{
 const page=await target();const ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
 let id=0;const pending=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
 const send=(m,p)=>new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 await send('Network.setCacheDisabled',{cacheDisabled:true});
 await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 const _as=await send('Page.addScriptToEvaluateOnNewDocument',{source:require('fs').readFileSync(require('path').join(__dirname,'perf-glhook.src.js'),'utf8')});
 console.log('addScript resp: '+JSON.stringify(_as).slice(0,300));
 await send('Page.navigate',{url:URL_});
 await sleep(wait);
 const r=await send('Runtime.evaluate',{expression:
  "JSON.stringify({gl:window.__GL,lt:window.__LT,"+
  "totalGLms:window.__GL.reduce(function(s,x){return s+x.ms;},0),"+
  "totalLTms:window.__LT.reduce(function(s,x){return s+x.d;},0),"+
  "docStart:0,resEnd:performance.getEntriesByType('navigation')[0].responseEnd,"+
  "dcl:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd})",returnByValue:true});
 if(r.result&&r.result.exceptionDetails){console.log('EVAL THREW '+JSON.stringify(r.result.exceptionDetails).slice(0,600));}
 const raw=r.result&&r.result.result?r.result.result.value:null;
 if(!raw){const q=await send('Runtime.evaluate',{expression:"typeof window.__GL+'|'+(window.__GL?window.__GL.length:'-')",returnByValue:true});
  console.log('probe state: '+JSON.stringify(q.result));throw new Error('no payload');}
 const j=JSON.parse(raw);
 const base=j.resEnd;
 console.log('responseEnd='+base.toFixed(0)+'  DCL=+'+(j.dcl-base).toFixed(0)+'ms');
 console.log('TOTAL GL blocking ms: '+j.totalGLms.toFixed(0)+'   TOTAL longtask ms: '+j.totalLTms);
 console.log('--- GL calls >1ms (t relative to responseEnd) ---');
 j.gl.sort((a,b)=>b.ms-a.ms).slice(0,30).forEach(g=>
   console.log(String(g.ms.toFixed(1)).padStart(8)+'ms  @+'+String((g.t-base).toFixed(0)).padStart(6)+'  '+g.fn.padEnd(20)+' '+(g.stack||'').trim().slice(0,90)));
 console.log('--- longtasks (rel, dur) ---');
 console.log(j.lt.map(x=>'+'+(x.t-base).toFixed(0)+':'+x.d).join(' '));
 ws.close();
}catch(e){console.log('FAILED: '+e.message);code=1;}
finally{try{chrome.kill();}catch(e){}setTimeout(()=>process.exit(code),300);}})();
