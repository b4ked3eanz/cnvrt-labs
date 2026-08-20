var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var svg = document.querySelector('.stcons');
var col = document.querySelector('.studio__col');
function snap(t) { return { at: t, sy: Math.round(SY.y),
  masked: svg.querySelectorAll('[mask]').length,
  maskNodes: svg.querySelectorAll('mask').length,
  drawing: col.classList.contains('is-drawing') ? 1 : 0,
  settled: col.classList.contains('is-settled') ? 1 : 0,
  marked: col.classList.contains('is-marked') ? 1 : 0 }; }
var rows = [snap('load')];
for (var y = 0; y <= 14200; y += 90) { window.scrollTo(0, y); await sleep(11); }
for (y = 14200; y <= 15400; y += 25) { window.scrollTo(0, y); await sleep(16); }
window.scrollTo(0, 15400);
await sleep(1200); rows.push(snap('parked +1.2s'));
await sleep(3000); rows.push(snap('parked +4.2s'));
await sleep(3000); rows.push(snap('parked +7.2s'));
return JSON.stringify(rows);
