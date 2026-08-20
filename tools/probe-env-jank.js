/* THE ENVELOPE BAND, 13547..14957 — what does a frame actually cost there, and
   is it fill-rate? Reports the canvas the envelope renders into, then walks the
   band at a realistic wheel speed recording rAF deltas. Long frames, not means:
   jank is what is felt, and a mean hides it. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(600);

var cv = document.getElementById('pxenv');
var info = { dpr: window.devicePixelRatio,
             px: (location.search.match(/px=([\d.]+)/) || [,'default'])[1] };

/* step into the band first so the walk starts warm */
var y = 0;
while (y < 13300) { y = Math.min(13300, y + 120); window.scrollTo(0, y); await sleep(8); }
for (var k = 0; k < 40; k++) await sleep(16);

/* OPEN THE BEAT BEFORE MEASURING THE CANVAS. Parked it is display:none and
   resize() has never run, so it reads 300x150 and 0x0 - the default canvas. */
while (y < 14200) { y = Math.min(14200, y + 20); window.scrollTo(0, y); await sleep(16); }
for (var k3 = 0; k3 < 30; k3++) await sleep(16);
var rr = cv.getBoundingClientRect();
info.cssBox = Math.round(rr.width) + 'x' + Math.round(rr.height);
info.backing = cv.width + 'x' + cv.height;
info.backingMpx = +((cv.width * cv.height) / 1e6).toFixed(3);
info.midAlpha = window.PXE ? window.PXE.state().alpha : null;

/* now walk 13547 -> 14957 at ~20px per frame, a realistic wheel */
var deltas = [], t0 = performance.now(), lastT = t0, running = true;
function tick(now) { if (!running) return; deltas.push(now - lastT); lastT = now;
                     requestAnimationFrame(tick); }
requestAnimationFrame(function (n) { lastT = n; requestAnimationFrame(tick); });

while (y < 15100) { y = Math.min(15100, y + 20); window.scrollTo(0, y); await sleep(16); }
await sleep(200);
running = false;

deltas = deltas.slice(2);
deltas.sort(function (a, b) { return a - b; });
var n = deltas.length;
var sum = 0; for (var j = 0; j < n; j++) sum += deltas[j];
var over = function (ms) { var c = 0; for (var j = 0; j < n; j++) if (deltas[j] > ms) c++; return c; };
info.frames = n;
info.meanMs = +(sum / n).toFixed(1);
info.medianMs = +deltas[n >> 1].toFixed(1);
info.p95Ms = +deltas[Math.floor(n * .95)].toFixed(1);
info.worstMs = +deltas[n - 1].toFixed(1);
info.over33 = over(33);
info.over50 = over(50);
info.over100 = over(100);
info.envState = window.PXE ? window.PXE.state() : null;
return JSON.stringify(info);
