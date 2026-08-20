/* Park the page at one beat of Figma 990:4328 so shot.js can photograph it.
   URL hash picks the beat: #pine, #mid, #final */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = {};
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var B = window.WK_BEAT(), K = window.WK.K, vh = innerHeight, N = window.WK.ITEMS.length;
  var relEnd = B.pinStart + (K.hold0 + (N - 1) * K.seg + K.release) * vh;
  var want = location.hash.slice(1) || 'final';
  var to = want === 'pine' ? relEnd - 60 : relEnd + 40;

  window.scrollTo(0, Math.round(relEnd - 900));
  for (var g = 0; g < 90 && Math.abs(window.SY.y - (relEnd - 900)) > 2; g++) await sleep(16);
  var y = window.scrollY;
  while (y < to) { y = Math.min(to, y + 24); window.scrollTo(0, y); await sleep(16); }
  for (var k = 0; k < 60 && Math.abs(window.SY.y - to) > 2; k++) await sleep(16);

  /* shot.js photographs 900ms after this returns, so hand back with that much
     of the beat still to run when a mid-zoom frame is wanted. */
  if (want === 'mid')   await sleep(360);      /* -> ~1260ms into the 1400 */
  /* the switch is at 1400 and the pop starts 400 after it; shot.js photographs
     900ms after this returns, so 1000 here lands ~500ms into the 999. */
  if (want === 'pop')   await sleep(1000);
  if (want === 'final') await sleep(3200);
  out.state = window.WKT.state();
  out.want = want;
} catch (e) { out.threw = String(e); }
return out;
