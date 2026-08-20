/* Did the split land? #env (hero) must keep pxBudget 2.0; #pxenv (envelope)
   must now size to pxBudgetEnv 0.75. Read at scroll 0 for the hero and
   mid-beat for the envelope, because parked the envelope reads 300x150. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(700);
function box(id) {
  var c = document.getElementById(id); if (!c) return null;
  return { backing: c.width + 'x' + c.height, mpx: +((c.width*c.height)/1e6).toFixed(3) };
}
var hero = box('env');
var y = 0;
while (y < 14200) { y = Math.min(14200, y + 40); window.scrollTo(0, y); await sleep(10); }
for (var k = 0; k < 40; k++) await sleep(16);
return JSON.stringify({ dpr: devicePixelRatio, heroAtTop: hero,
                        envMidBeat: box('pxenv'),
                        alpha: window.PXE ? window.PXE.state().alpha : null });
