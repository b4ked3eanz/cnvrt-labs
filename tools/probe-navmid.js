var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(500);
var H = document.documentElement.scrollHeight - innerHeight;
var t = Math.round(H * 0.5), y = 0;
while (y < t) { y = Math.min(t, y + 60); window.scrollTo(0, y); await sleep(16); }
for (var k = 0; k < 120; k++) await sleep(16);
var r = document.getElementById('topnav').getBoundingClientRect();
return JSON.stringify({ sy: Math.round(SY.y), top: r.top, pct: document.getElementById('navPct').textContent });
