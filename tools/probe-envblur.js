/* WHICH blurs are live in the envelope band, and how big is each surface?
   `blur` ablates to -12.3 GPU per tick across 13547..14957 on a steady canary,
   so this names the elements that number is paying for. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(500);
var y = 0;
while (y < 14200) { y = Math.min(14200, y + 40); window.scrollTo(0, y); await sleep(10); }
for (var k = 0; k < 40; k++) await sleep(16);

var out = [];
var all = document.querySelectorAll('*');
for (var n = 0; n < all.length; n++) {
  var el = all[n], cs = getComputedStyle(el);
  var f = cs.filter, bf = cs.backdropFilter || cs.webkitBackdropFilter;
  var hasF = f && f !== 'none', hasB = bf && bf !== 'none';
  if (!hasF && !hasB) continue;
  if (cs.visibility !== 'visible' || cs.display === 'none') continue;
  var r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) continue;
  var onScreen = r.bottom > 0 && r.top < innerHeight;
  out.push({
    tag: el.tagName,
    id: el.id || '',
    cls: (typeof el.className === 'string' ? el.className : (el.className.baseVal||'')).slice(0, 44),
    filter: (hasF ? f : bf).slice(0, 58),
    kind: hasB ? 'backdrop' : 'filter',
    w: Math.round(r.width), h: Math.round(r.height),
    mpx: +((r.width * r.height) / 1e6).toFixed(2),
    on: onScreen ? 1 : 0
  });
}
out.sort(function (a, b) { return (b.on - a.on) || (b.mpx - a.mpx); });
return JSON.stringify({ sy: Math.round(SY.y), n: out.length, list: out.slice(0, 16) });
