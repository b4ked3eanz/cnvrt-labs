const H=document.documentElement;
const log=[];
const t0=performance.now();
let n=0;
const id=setInterval(()=>{
  n++;
  log.push([Math.round(performance.now()-t0), H.scrollHeight, Math.round(scrollY),
            H.className||'-', document.body.className||'-',
            (document.getElementById('work')||{}).style ? document.getElementById('work').style.height : '?',
            (document.getElementById('offerings')||{}).offsetHeight]);
}, 200);
// try to scroll every 2s
for (let k=0;k<12;k++){
  await new Promise(r=>setTimeout(r,1000));
  scrollTo(0, 1217);
  await new Promise(r=>setTimeout(r,60));
  log.push(['SCROLLTO1217 -> y='+Math.round(scrollY)+' sh='+H.scrollHeight, Math.round(performance.now()-t0)]);
  scrollTo(0,0);
}
clearInterval(id);
return log;
