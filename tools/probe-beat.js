/* #<e>,<waitMs> — creep to that point in the exit band, hold waitMs, shoot. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var a = (location.hash.slice(1) || '0.2,0').split(',');
var wantE = +a[0], wait = +a[1] || 0;
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var st = function () { return window.WKEXIT ? window.WKEXIT.state() : { e: 0 }; };
for (y = 10500; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  if (st().e >= wantE) break;
}
await sleep(wait);
return JSON.stringify({ y: y, wait: wait, st: st(),
  exitT: getComputedStyle(document.getElementById('wkExit')).transform.slice(0, 44) });
