/* Fast to the approach, then a REALISTIC ~1250 px/s through the exit band —
   20px every 16ms. The first pass used 120px/24ms (5000 px/s), four times a
   normal wheel, and at that rate the timed zoom cannot finish inside its band. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 10500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var at = -1, hits = 0;
for (y = 10500; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  if (col.classList.contains('is-priced')) { at = y; hits++; if (hits > 30) break; }
}
for (var k = 0; k < 60; k++) await sleep(30);
var r = col.getBoundingClientRect();
return JSON.stringify({ pricedAt: at, colTop: Math.round(r.top),
  pops: [].slice.call(document.querySelectorAll('.price__card')).map(function(c){return c.classList.contains('is-pop')?1:0;}).join(''),
  cardsVis: getComputedStyle(document.getElementById('pxCards')).visibility,
  wkx: window.WKEXIT ? window.WKEXIT.state() : null });
