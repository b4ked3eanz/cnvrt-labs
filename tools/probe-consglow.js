/* the draw-on glow must still ease in, and must NOT leave a filtered surface
   behind when it is not drawing */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var cons = document.querySelector('.cons');
var out = { atRest: getComputedStyle(cons).filter };
/* walk into section 2 so the draw fires */
for (var y = 0; y <= 3400; y += 60) { window.scrollTo(0, y); await sleep(14); }
var seen = [];
for (i = 0; i < 14; i++) { seen.push(getComputedStyle(cons).filter); await sleep(90); }
out.drawing = seen.filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 6);
out.isDrawing = document.querySelector('.offerings').classList.contains('is-drawing');
out.wcons = getComputedStyle(document.getElementById('wkCons')).filter;
return JSON.stringify(out, null, 1);
