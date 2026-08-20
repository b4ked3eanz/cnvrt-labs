/* park at a given relP (URL hash, e.g. #0.78) so the halo can be photographed */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = {};
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var B = window.WK_BEAT(), K = window.WK.K, vh = innerHeight, N = window.WK.ITEMS.length;
  var relStart = B.pinStart + (K.hold0 + (N - 1) * K.seg) * vh, relLen = K.release * vh;
  var f = parseFloat(location.hash.slice(1) || '0.5');
  var to = Math.round(relStart + relLen * f);
  window.scrollTo(0, Math.round(relStart - 500));
  for (var g = 0; g < 120 && Math.abs(window.SY.y - (relStart - 500)) > 3; g++) await sleep(16);
  var y = window.scrollY;
  while (y < to) { y = Math.min(to, y + 26); window.scrollTo(0, y); await sleep(16); }
  for (var k = 0; k < 80 && Math.abs(window.SY.y - to) > 2; k++) await sleep(16);
  var cs = getComputedStyle(document.getElementById('wkCol'));
  out.relP = f;
  out.glow = cs.getPropertyValue('--wk-glow').trim();
  out.sgA = cs.getPropertyValue('--wk-sg-a').trim();
  out.sgO = cs.getPropertyValue('--wk-sg-o').trim();
  var g2 = document.querySelector('.work__glow');
  out.glowOpacity = g2 ? getComputedStyle(g2).opacity : '?';
  out.shown = window.WK.state ? 'state() ok' : 'no state';
  try { out.shownIdx = window.WK.state().shown; } catch (e) { out.stateTHREW = String(e); }
} catch (e) { out.threw = String(e); }
return out;
