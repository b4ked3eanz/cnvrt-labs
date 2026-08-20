/* scroll to the footer's landed state, arm the HUD zone, hold it open */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= maxY; y += 200) { window.scrollTo(0, y); await sleep(10); }
window.scrollTo(0, maxY); await sleep(1400);

var zone = document.getElementById('footZone');
var r = zone.getBoundingClientRect();
var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
function fire(t, x, y) { zone.dispatchEvent(new PointerEvent(t, {
  bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse' })); }
fire('pointerenter', cx, cy);
for (var k = 0; k < 50; k++) {
  document.getElementById('footCol').dispatchEvent(new PointerEvent('pointermove', {
    bubbles: true, clientX: cx + k, clientY: cy, pointerId: 1, pointerType: 'mouse' }));
  await sleep(30);
}
await sleep(700);
var F = window.FOOT ? window.FOOT.hud : null;
var hud = document.getElementById('footHud');
return JSON.stringify({ maxY: maxY, zoneRect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
  hud: F ? { live: F.live, zone: F.zone, cta: F.cta } : null,
  htmlCls: document.documentElement.className,
  hudRect: hud ? [Math.round(hud.getBoundingClientRect().left), Math.round(hud.getBoundingClientRect().top),
                  Math.round(hud.getBoundingClientRect().width), Math.round(hud.getBoundingClientRect().height)] : null,
  lens: window.FTR_LENS && window.FTR_LENS.state ? window.FTR_LENS.state() : null });
