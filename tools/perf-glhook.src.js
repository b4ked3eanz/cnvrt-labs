window.__GL = [];
window.__LT = [];
try {
  var o = new PerformanceObserver(function (l) {
    l.getEntries().forEach(function (e) {
      window.__LT.push({ t: +e.startTime.toFixed(0), d: +e.duration.toFixed(0) });
    });
  });
  o.observe({ type: 'longtask', buffered: true });
} catch (e) {}

function __wrap(P, fn, label) {
  var orig = P[fn];
  if (!orig) return;
  P[fn] = function () {
    var s = performance.now();
    var r = orig.apply(this, arguments);
    var d = performance.now() - s;
    if (d > 1) window.__GL.push({ fn: label + '.' + fn, ms: +d.toFixed(1), t: +s.toFixed(0) });
    return r;
  };
}
['WebGLRenderingContext', 'WebGL2RenderingContext'].forEach(function (C) {
  if (!window[C]) return;
  var P = window[C].prototype;
  ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter',
   'getProgramInfoLog', 'texImage2D', 'readPixels', 'finish', 'drawArrays',
   'drawElements'].forEach(function (fn) { __wrap(P, fn, C); });
});
var __GC = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (t) {
  var s = performance.now();
  var r = __GC.apply(this, arguments);
  var d = performance.now() - s;
  if (d > 1) window.__GL.push({ fn: 'getContext:' + t, ms: +d.toFixed(1), t: +s.toFixed(0) });
  return r;
};
