var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
var exitEl = document.getElementById('wkExit');
var stack = document.getElementById('pxStack');
var plate = document.querySelector('.wkx__plate');
var ev = [], was = {};
function snap(y) {
  var s = { zoom: exitEl.classList.contains('is-zoom'),
            zooming: col.classList.contains('is-zooming'),
            priced: col.classList.contains('is-priced'),
            pops: [].slice.call(document.querySelectorAll('.price__card')).map(function(c){return c.classList.contains('is-pop')?1:0;}).join('') };
  for (var k in s) if (String(s[k]) !== String(was[k])) {
    ev.push({ k: k, v: s[k], y: y, t: Math.round(performance.now()) });
    was[k] = s[k];
  }
}
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= maxY; y += 120) {
  window.scrollTo(0, y); await sleep(24); snap(y);
}
for (var j = 0; j < 90; j++) { await sleep(30); snap(maxY); }
return JSON.stringify({
  stackParent: stack ? stack.parentNode.id || stack.parentNode.className : null,
  plateExists: !!plate,
  ghosts: document.querySelectorAll('.wkx__ghost').length,
  exitTransform: getComputedStyle(exitEl).transform.slice(0, 60),
  maxY: maxY, events: ev }, null, 1);
