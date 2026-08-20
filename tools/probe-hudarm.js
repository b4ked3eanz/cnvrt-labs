/* THE TWO CASES. A cursor parked where the zone lands must NOT arm the HUD;
   a genuine move once the page is still MUST. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var zone = document.getElementById('footZone');
var maxY = document.documentElement.scrollHeight - innerHeight;
function pe(t, x, y) { zone.dispatchEvent(new PointerEvent(t, { bubbles: true,
  clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse' })); }
function st() { var h = window.FOOT.hud; return { live: h.live, zone: h.zone }; }
var out = {};

/* --- CASE 1: park the cursor mid-screen and scroll the footer up under it --- */
for (var y = 0; y <= maxY - 1400; y += 250) { window.scrollTo(0, y); await sleep(10); }
await sleep(400);
var r0 = zone.getBoundingClientRect();
var px = 960, py = 527;                       /* dead centre of where it lands */
for (y = maxY - 1400; y <= maxY; y += 25) {
  window.scrollTo(0, y); await sleep(16);
  /* the browser re-fires enter as the element slides under a still pointer */
  pe('pointerenter', px, py);
  pe('pointermove',  px, py);                 /* same coords = zero delta */
}
await sleep(200);
out.parkedMidScroll = st();
await sleep(1500);                            /* let the sequence finish */
out.parkedAfterSettle = st();

/* --- CASE 2: an actual move, page still --- */
for (var k = 0; k < 6; k++) { pe('pointermove', px + 8 + k * 9, py + 4 + k * 5); await sleep(40); }
await sleep(200);
out.afterRealMove = st();
out.ready = document.getElementById('footCol').classList.contains('is-bar');
return JSON.stringify(out);
