var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var ex = document.getElementById('wkExit');
var cs = getComputedStyle(ex);
var decl = { dur: cs.transitionDuration, prop: cs.transitionProperty, fn: cs.transitionTimingFunction };
/* arm it directly — no scrolling, so nothing else can be writing styles */
ex.classList.add('is-zoom');
var t0 = performance.now(), samples = [];
for (var k = 0; k < 34; k++) {
  await sleep(50);
  var m = getComputedStyle(ex).transform.match(/matrix\(([-\d.]+)/);
  samples.push([Math.round(performance.now() - t0), m ? +m[1] : null]);
}
return JSON.stringify({ decl: decl, samples: samples });
