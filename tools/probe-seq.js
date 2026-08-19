/* Realistic ~1250 px/s through the exit band, recording every state flip with
   a timestamp so the beat spacing can be read off. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol'), ex = document.getElementById('wkExit');
var cards = document.getElementById('pxCards');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var ev = [], was = {}, t0 = 0;
function snap(y) {
  var s = { zoom: ex.classList.contains('is-zoom'),
            priced: col.classList.contains('is-priced'),
            grown: cards.classList.contains('is-grown') };
  for (var k in s) if (s[k] !== was[k]) {
    was[k] = s[k];
    if (k === 'zoom' && s[k]) t0 = performance.now();
    ev.push({ what: k + '=' + s[k], y: y, dt: t0 ? Math.round(performance.now() - t0) : 0 });
  }
}
snap(10500);
for (y = 10500; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16); snap(y);
  if (was.grown) break;
}
for (var k2 = 0; k2 < 70; k2++) { await sleep(30); snap(y); }
return JSON.stringify({ events: ev, cardH: getComputedStyle(cards).height, cardTop: getComputedStyle(cards).top });
