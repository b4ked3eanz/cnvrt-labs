/* WHEN does each one-time GL operation happen? Compile, link and texture upload
   are the precomputable half; anything firing after the loader is gone is work
   landing under a moving scroll. Counting and timestamping is structural - it
   does not depend on SwiftShader's idea of milliseconds. */
var log = [];
var t0 = performance.now();
['compileShader','linkProgram','texImage2D','texSubImage2D','readPixels',
 'createProgram','bufferData','generateMipmap'].forEach(function (m) {
  [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(function (C) {
    if (!C || !C.prototype[m] || C.prototype[m].__hooked) return;
    var orig = C.prototype[m];
    var f = function () {
      var a = performance.now();
      var r = orig.apply(this, arguments);
      log.push({ m: m, at: Math.round(performance.now() - t0), ms: +(performance.now() - a).toFixed(2),
                 cv: this.canvas ? (this.canvas.id || this.canvas.className || '?') : '?' });
      return r;
    };
    f.__hooked = true;
    C.prototype[m] = f;
  });
});
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 400 && document.documentElement.getAttribute('class').indexOf('is-loading') >= 0; i++) await sleep(50);
var loaderGone = Math.round(performance.now() - t0);
await sleep(300);
var atOpen = log.length;
/* now walk into the pricing envelope */
for (var y = 0; y <= 15400; y += 40) { window.scrollTo(0, y); await sleep(9); }
await sleep(800);
var after = log.slice(atOpen);
function tally(rows) { var t = {}; rows.forEach(function (r) {
  var k = r.cv + ' ' + r.m; t[k] = t[k] || { n: 0, ms: 0 }; t[k].n++; t[k].ms += r.ms; });
  return Object.keys(t).sort(function(a,b){return t[b].ms-t[a].ms;}).slice(0,12)
    .map(function (k) { return k + ' x' + t[k].n + ' = ' + t[k].ms.toFixed(1) + 'ms'; }); }
return JSON.stringify({
  loaderGoneAt: loaderGone,
  duringLoad: { calls: atOpen, top: tally(log.slice(0, atOpen)) },
  afterLoad:  { calls: after.length, top: tally(after),
                firstAt: after.length ? after[0].at : null,
                heaviest: after.slice().sort(function(a,b){return b.ms-a.ms;}).slice(0,6) }
}, null, 1);
