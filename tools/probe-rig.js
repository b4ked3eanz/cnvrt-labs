var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var col = document.getElementById('wkCol');
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var want = +(location.hash.slice(1) || 1);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= 9500; y += 120) { window.scrollTo(0, y); await sleep(20); }
var hit = null;
for (y = 9500; y <= maxY; y += 20) {
  window.scrollTo(0, y); await sleep(16);
  var st = window.WKEXIT.state();
  if (st.q >= want - 0.001) { hit = { y: y, q: st.q }; break; }
}
for (var k = 0; k < 30; k++) await sleep(30);
var rig = document.querySelector('.wkx__rig'), join = document.querySelector('.wkx__join');
var seed = document.getElementById('wkSeed'), cards = document.getElementById('pxCards');
function r(e){var b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)];}
return JSON.stringify({ hit: hit, wkx: window.WKEXIT.state(),
  rig: r(rig), bridge: r(document.querySelector('.wkx__bridge')),
  seed: r(seed), join: r(join), cards: r(cards),
  joinFilter: getComputedStyle(join).filter,
  cardsVis: getComputedStyle(cards).visibility });
