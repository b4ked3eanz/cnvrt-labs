/* WHO IS DRAWING during the envelope, 13547..14957?
   PXE calls #pxenv "the fifth WebGL context this page asks for" — shader.js's
   #env, pxenv's #pxenv and prwave's three card grids. Hooks every context's
   draw entry points and counts calls per canvas while walking the band. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(600);

var counts = {}, live = false;
function tag(gl) {
  var c = gl.canvas;
  return (c && (c.id || c.className)) || 'anon';
}
['drawArrays', 'drawElements'].forEach(function (m) {
  [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(function (K) {
    if (!K || !K.prototype[m]) return;
    var orig = K.prototype[m];
    K.prototype[m] = function () {
      if (live) { var k = tag(this); counts[k] = (counts[k] || 0) + 1; }
      return orig.apply(this, arguments);
    };
  });
});

function census() {
  return [].slice.call(document.querySelectorAll('canvas')).map(function (c) {
    var r = c.getBoundingClientRect();
    return { id: c.id || c.className || '(anon)', backing: c.width + 'x' + c.height,
             mpx: +((c.width * c.height) / 1e6).toFixed(3),
             css: Math.round(r.width) + 'x' + Math.round(r.height),
             shown: getComputedStyle(c).display !== 'none' };
  });
}

var y = 0;
while (y < 13300) { y = Math.min(13300, y + 120); window.scrollTo(0, y); await sleep(8); }
for (var k = 0; k < 40; k++) await sleep(16);

/* INTO THE BEAT BEFORE MEASURING ANYTHING. Parked, #pxenv is display:none and
   resize() has never run, so it reads 300x150 - the default canvas - and 0x0 on
   screen. Every number about it has to be taken with the envelope OPEN. */
while (y < 14200) { y = Math.min(14200, y + 20); window.scrollTo(0, y); await sleep(16); }
for (var k2 = 0; k2 < 30; k2++) await sleep(16);
var canvases = census();
var midEnv = window.PXE ? window.PXE.state() : null;

live = true;
var frames = 0, t0 = performance.now(), stop = false;
(function count() { if (stop) return; frames++; requestAnimationFrame(count); })();
while (y < 15100) { y = Math.min(15100, y + 20); window.scrollTo(0, y); await sleep(16); }
stop = true; live = false;

var per = {};
for (var kk in counts) per[kk] = { calls: counts[kk], perFrame: +(counts[kk] / frames).toFixed(2) };
return JSON.stringify({ frames: frames, ms: Math.round(performance.now() - t0),
                        drawsPerFrame: per, canvases: canvases,
                        midEnv: midEnv,
                        endEnv: window.PXE ? window.PXE.state() : null }, null, 1);
