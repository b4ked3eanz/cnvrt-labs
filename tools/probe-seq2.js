var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol'), cards = document.getElementById('pxCards');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10000; y += 120) { window.scrollTo(0, y); await sleep(20); }
var ev = [], was = {}, t0 = 0;
function snap(y) {
  var s = { arriving: col.classList.contains('is-arriving'),
            priced: col.classList.contains('is-priced'),
            grown: cards.classList.contains('is-grown') };
  for (var k in s) if (s[k] !== was[k]) {
    was[k] = s[k];
    if (k === 'arriving' && s[k]) t0 = performance.now();
    ev.push({ what: k + '=' + s[k], y: y, dt: t0 ? Math.round(performance.now() - t0) : 0 });
  }
}
snap(10000);
for (y = 10000; y <= maxY; y += 20) { window.scrollTo(0, y); await sleep(16); snap(y); if (was.grown) break; }
for (var k2 = 0; k2 < 80; k2++) { await sleep(30); snap(y); }
var seed = document.getElementById('wkSeed');
return JSON.stringify({ events: ev, seedParent: seed.parentNode.id,
  cardH: getComputedStyle(cards).height, cardTop: getComputedStyle(cards).top,
  seedT: getComputedStyle(seed).transform, colTop: Math.round(col.getBoundingClientRect().top) });
