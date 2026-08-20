/* which elements carry a live filter / mask / clip-path in the work band, and
   what they cost in area. A filter at zero strength still forces the subtree
   onto a filtered surface every frame - work.js says so about the lens. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
for (var y = 0; y <= 6000; y += 150) { window.scrollTo(0, y); await sleep(10); }
await sleep(700);
var out = [];
document.querySelectorAll('*').forEach(function (e) {
  var cs = getComputedStyle(e), r = e.getBoundingClientRect();
  var f = cs.filter, m = cs.maskImage || cs.webkitMaskImage, c = cs.clipPath;
  var has = (f && f !== 'none') || (m && m !== 'none') || (c && c !== 'none');
  if (!has || !r.width || !r.height) return;
  out.push({ el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') +
      (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''),
    mpx: +((r.width * r.height) / 1e6).toFixed(2),
    onScreen: r.bottom > 0 && r.top < innerHeight ? 1 : 0,
    filter: f !== 'none' ? f.slice(0, 46) : '',
    mask: (m && m !== 'none') ? 'yes' : '',
    clip: c !== 'none' ? c.slice(0, 34) : '' });
});
out.sort(function (a, b) { return b.mpx - a.mpx; });
return JSON.stringify(out.slice(0, 16), null, 1);
