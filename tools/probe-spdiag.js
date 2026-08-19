/* open the panel, then apply whatever kill the URL hash names, so successive
   runs can subtract one suspect at a time. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
try { await document.fonts.ready; } catch (e) {}
await sleep(300);
document.getElementById('navMenu').click();
await sleep(1500);

var kill = decodeURIComponent(location.hash.slice(1) || '');
if (kill) {
  var st = document.createElement('style');
  st.textContent = kill;
  document.head.appendChild(st);
}
await sleep(400);

/* what is actually painting at a point inside a row's box but clear of glyphs?
   x 430 is past the end of every label; y 220 is inside row 1. */
var out = { kill: kill };
out.at430 = (function () {
  var e = document.elementFromPoint(430, 220);
  return e ? e.className + ' | ' + e.tagName : 'none';
})();
var b = document.querySelector('.sp__lane--sharp .sp__row .sp__bloom');
if (b) { var cs = getComputedStyle(b);
  out.bloom = { op: cs.opacity, blend: cs.mixBlendMode, filter: cs.filter, bg: cs.backgroundImage.slice(0,40) }; }
var p = document.querySelector('.sp__lane--sharp .sp__row:not(.is-active) .sp__pill');
if (p) { var cp = getComputedStyle(p);
  out.pill = { op: cp.opacity, bg: cp.backgroundImage.slice(0,40), shadow: cp.boxShadow.slice(0,50) }; }
var r0 = document.querySelector('.sp__lane--sharp .sp__row');
if (r0) out.rowBg = getComputedStyle(r0).backgroundColor;
var h0 = document.querySelector('.sp__hit');
if (h0) out.hitBg = getComputedStyle(h0).backgroundColor;
return out;
