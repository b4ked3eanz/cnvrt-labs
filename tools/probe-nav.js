/* Does the nav land on Figma 979:2542's own geometry at a 1920 stage?
   Every expected number below is derived in nav.css's header comment. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(400);
try { await document.fonts.ready; } catch (e) {}
await sleep(200);

var q = function (s) { return document.querySelector(s); };
var R = function (s) {
  var el = q(s); if (!el) return null;
  var r = el.getBoundingClientRect();
  return { x: +r.left.toFixed(2), y: +r.top.toFixed(2),
           w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
};

var bar = R('.topnav'), row = R('.topnav__row');
var out = {
  bar: bar, menu: R('.topnav__menu'), row: row, corner: R('.topnav__corner'),
  logo: R('.topnav__logo'), mark: R('.topnav__mark'),
  end: R('.topnav__end'), pct: R('.topnav__pct'),
  deck: R('.topnav__deck'), cta: R('.topnav__cta')
};
/* row-local, which is the frame Figma's numbers are in */
if (row) {
  ['logo','end','pct','deck','cta'].forEach(function (k) {
    if (out[k]) out[k].rowX = +(out[k].x - row.x).toFixed(2);
  });
  if (out.pct) out.pct.rowRight = +(out.pct.x + out.pct.w - row.x).toFixed(2);
  if (out.cta) out.cta.rowRight = +(out.cta.x + out.cta.w - row.x).toFixed(2);
}
out.gaps = bar && row ? {
  menuToRow: +(row.x - (out.menu.x + out.menu.w)).toFixed(2),
  rowToCorner: +(out.corner.x - (row.x + row.w)).toFixed(2)
} : null;
out.clip = { cta: (q('.topnav__cta') || {}).style ? q('.topnav__cta').style.clipPath.slice(0, 40) : '' };
out.pctText = q('.topnav__pct').textContent;

/* and the counter: step down and read it */
var seen = [];
for (var y = 0; y <= 4000; y += 20) { window.scrollTo(0, y); await sleep(16); }
await sleep(200);
seen.push({ sy: Math.round(SY.y), pct: q('.topnav__pct').textContent });
var H = document.documentElement.scrollHeight - innerHeight;
for (var y2 = 4000; y2 <= H; y2 += 60) { window.scrollTo(0, y2); await sleep(16); }
await sleep(400);
seen.push({ sy: Math.round(SY.y), max: H, pct: q('.topnav__pct').textContent });
out.counter = seen;
return JSON.stringify(out);
