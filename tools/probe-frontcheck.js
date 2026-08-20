/* THE REGRESSION TEST for "the shader comes up in front of the pricing frame".
   Hit testing walks the same paint order the compositor does, so making the
   plate and the canvas hit-testable for one frame asks the browser directly
   which of them is on top. Restored immediately after.

   SAMPLED BETWEEN THE FRONT'S ROW AND STUDIO'S TOP, and that band is the only
   honest place to look: studio is a LATER child of the stage than the plate and
   is meant to paint over it, so a sample inside studio's box proves nothing.
   Below the front and above studio, the plate must be the topmost thing —
   anything from the pricing frame there is the frame painting over the shader. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
for (var y = 0; y <= 13600; y += 200) { window.scrollTo(0, y); await sleep(8); }
for (y = 13600; y <= 14350; y += 20) { window.scrollTo(0, y); await sleep(16); }
window.scrollTo(0, 14350); await sleep(900);

var mask = document.getElementById('pxmask');
var cv   = document.getElementById('pxenv');
var col  = document.getElementById('wkCol');
var stTop = document.querySelector('.studio__col').getBoundingClientRect().top;
var floor = parseFloat(mask.style.getPropertyValue('--px-floor')) || 0;
var alpha = parseFloat(mask.style.getPropertyValue('--px-alpha')) || 0;

var lo = floor + 25, hi = stTop - 25;
var rows = [lo, (lo + hi) / 2, hi].filter(function (v) { return v > 0 && v < innerHeight; });

var oldM = mask.style.pointerEvents, oldC = cv ? cv.style.pointerEvents : '';
mask.style.pointerEvents = 'auto'; if (cv) cv.style.pointerEvents = 'auto';
var hits = rows.map(function (v) {
  var e = document.elementFromPoint(720, v);
  return { at: Math.round(v), id: e ? (e.id || e.tagName.toLowerCase()) : null };
});
mask.style.pointerEvents = oldM; if (cv) cv.style.pointerEvents = oldC;

var ok = hits.filter(function (h) { return h.id === 'pxmask' || h.id === 'pxenv'; }).length;
return JSON.stringify({
  scroll: Math.round(SY.y), floor: floor, alpha: alpha, studioTop: Math.round(stTop),
  band: [Math.round(lo), Math.round(hi)],
  enveloping: col.classList.contains('is-enveloping'),
  rigZ: getComputedStyle(document.querySelector('.wkx__rig')).zIndex,
  hits: hits,
  RESULT: (rows.length === 3 && ok === 3 && alpha > 0.99)
        ? 'PASS - the front is in front' : 'FAIL - ' + ok + '/3 covered' });
