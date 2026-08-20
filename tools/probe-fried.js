/* Walk the settle->envelope beat at a realistic wheel speed and record, PER
   FRAME, where everything actually is. A "sudden jump" is a large frame-to-
   frame delta in seedTop; find it rather than reason about it. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);

var seed = document.getElementById('wkSeed');
var col  = document.getElementById('wkCol');
var mask = document.getElementById('pxmask');
var rig  = document.querySelector('.wkx__rig');
var lens = document.getElementById('wkLens');
var maxY = document.documentElement.scrollHeight - innerHeight;

/* coarse approach, then step */
for (var y = 0; y <= 11000; y += 200) { window.scrollTo(0, y); await sleep(8); }
await sleep(400);

var rows = [];
function ty(el) {           /* translateY out of a matrix, in px */
  if (!el) return null;
  var t = getComputedStyle(el).transform;
  if (!t || t === 'none') return 0;
  var m = t.match(/matrix(3d)?\(([^)]+)\)/); if (!m) return 0;
  var a = m[2].split(',').map(Number);
  return m[1] ? a[13] : a[5];
}
function sample(y) {
  var r = seed.getBoundingClientRect();
  var st = window.WKEXIT ? window.WKEXIT.state() : {};
  var bt = window.WK_BEAT ? window.WK_BEAT() : {};
  return { y: y, sy: Math.round(SY.y),
    seedTop: Math.round(r.top), seedH: Math.round(r.height),
    q: st.q, shift: st.shift, priced: st.priced ? 1 : 0,
    rigY: Math.round(ty(rig)), lensY: Math.round(ty(lens)),
    sec2: Math.round(parseFloat(getComputedStyle(col).getPropertyValue('--sec2-y')) || 0),
    env: col.classList.contains('is-enveloping') ? 1 : 0,
    floor: mask ? mask.style.getPropertyValue('--px-floor') : '',
    alpha: mask ? mask.style.getPropertyValue('--px-alpha') : '' };
}
/* 20px per 16ms ~= 1250 px/s, a realistic wheel — see PICKUP-FIN */
for (y = 11000; y <= Math.min(maxY, 17600); y += 20) {
  window.scrollTo(0, y);
  await sleep(16);
  rows.push(sample(y));
}
/* biggest frame-to-frame moves in the pricing frame's own position */
var jumps = [];
for (i = 1; i < rows.length; i++) {
  var d = rows[i].seedTop - rows[i-1].seedTop;
  jumps.push({ y: rows[i].y, d: d, from: rows[i-1].seedTop, to: rows[i].seedTop,
               env: rows[i].env, q: rows[i].q, shift: rows[i].shift });
}
jumps.sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); });
return JSON.stringify({ maxY: maxY, beat: window.WK_BEAT ? window.WK_BEAT() : null,
  worst: jumps.slice(0, 14),
  around: rows.filter(function (r) { return r.env || r.priced; })
              .filter(function (r, i) { return i % 4 === 0; }).slice(0, 26) });
