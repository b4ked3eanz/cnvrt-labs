/* functional check: park broadcast, jump arithmetic, close, escape */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
try { await document.fonts.ready; } catch (e) {}
await sleep(300);
var out = {};

var held = 0, rel = 0;
addEventListener('cnvrt:hold', function () { held++; });
addEventListener('cnvrt:release', function () { rel++; });

document.getElementById('navMenu').click();
await sleep(900);
out.heldFired = held;
out.pxeLive = window.PXE ? window.PXE.state().live : 'n/a';
out.ariaExpanded = document.getElementById('navMenu').getAttribute('aria-expanded');
out.focusIsClose = document.activeElement && document.activeElement.className;

/* the jump: item 3 (Sigma City). Expected = pinStart + hold0 + (3 + hold/2)*seg */
var beat = window.WK_BEAT(), K = window.WK.K, vh = innerHeight;
out.expect = Math.round(beat.pinStart + K.hold0 * vh + (3 + K.hold / 2) * (K.seg * vh));

var rows = document.querySelectorAll('.sp__lane--sharp .sp__row');
var target = null;
for (var r = 0; r < rows.length; r++)
  if (rows[r].getAttribute('data-i') === '3') { target = rows[r]; break; }
out.clicked = target ? target.querySelector('.sp__name').textContent : 'NOT FOUND';
if (target) target.click();
await sleep(200);
out.scrollY = Math.round(window.scrollY);
out.match = Math.abs(out.scrollY - out.expect) <= 1;
out.releaseFired = rel;

await sleep(1400);                        /* let SY ease all the way in */
out.syAfter = Math.round(window.SY.y);
out.shownAfter = window.WK.state().shown;   /* want 3 */
out.pxeLiveAfter = window.PXE ? window.PXE.state().live : 'n/a';

/* re-open, then Escape */
document.getElementById('navMenu').click();
await sleep(600);
out.reopened = document.getElementById('sidePanel').classList.contains('is-open');
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
await sleep(600);
out.escClosed = !document.getElementById('sidePanel').classList.contains('is-open');
out.holdTotal = held; out.relTotal = rel;
return out;
