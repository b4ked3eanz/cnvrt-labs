/* the release band: does the copy lead a section that moves as one body? */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var content = document.getElementById('wkContent');
var cons    = document.getElementById('wkCons');
var exitEl  = document.getElementById('wkExit');
var dev     = document.getElementById('wkDev');
function ty(el){ if(!el) return null; var t=getComputedStyle(el).transform;
  if(!t||t==='none') return 0; var m=t.match(/matrix(3d)?\(([^)]+)\)/); if(!m) return 0;
  var a=m[2].split(',').map(Number); return Math.round(m[1]?a[13]:a[5]); }
for (var y = 0; y <= 8400; y += 150) { window.scrollTo(0, y); await sleep(10); }
await sleep(500);
var rows = [];
for (y = 8400; y <= 10600; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  if (y % 160) continue;
  var st = window.WK ? window.WK.state() : {};
  rows.push({ y: y, sy: Math.round(SY.y),
    copy: content.style.getPropertyValue('--wk-par'),
    cons: cons.style.getPropertyValue('--wk-par'),
    exitY: ty(exitEl),
    devTop: dev ? Math.round(dev.getBoundingClientRect().top) : null,
    relP: st.relP });
}
return JSON.stringify(rows);
