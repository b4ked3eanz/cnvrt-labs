var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var want = +(location.hash.slice(1) || 0.5);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 9500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var hit = null;
for (y = 9500; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  var st = window.WK.state();
  if (st.relP >= want) { hit = { y: y, relP: st.relP }; break; }
}
for (var k = 0; k < 30; k++) await sleep(30);
var ex = document.getElementById('wkExit'), ct = document.getElementById('wkContent');
return JSON.stringify({ hit: hit,
  exitT: getComputedStyle(ex).transform,
  contentPar: getComputedStyle(ct).getPropertyValue('--wk-par'),
  devTop: Math.round(document.querySelector('.work__screen').getBoundingClientRect().top),
  contentTop: Math.round(ct.getBoundingClientRect().top) });
