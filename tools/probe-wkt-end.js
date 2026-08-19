/* after the beat, does the envelope still open and does studio arrive? */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = { log: [] };
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var B = window.WK_BEAT(), K = window.WK.K, vh = innerHeight, N = window.WK.ITEMS.length;
  var relEnd = B.pinStart + (K.hold0 + (N - 1) * K.seg + K.release) * vh;

  window.scrollTo(0, Math.round(relEnd - 400));
  for (var g = 0; g < 90 && Math.abs(window.SY.y - (relEnd - 400)) > 2; g++) await sleep(16);
  async function step(to) {
    var y = window.scrollY;
    while (y < to) { y = Math.min(to, y + 30); window.scrollTo(0, y); await sleep(16); }
    for (var k = 0; k < 80 && Math.abs(window.SY.y - to) > 2; k++) await sleep(16);
  }
  await step(Math.round(relEnd + 40));
  await sleep(3200);                                   /* let the beat finish */
  out.afterBeat = window.WKT.state();

  /* the envelope should have been held shut the whole time */
  out.pxeAtBeat = window.PXE ? window.PXE.state().raw : 'n/a';

  var held = B.held;                                   /* end of the hold */
  await step(Math.round(B.pinStart + held + 700));
  await sleep(300);
  out.envRaw = window.PXE ? +window.PXE.state().raw.toFixed(3) : 'n/a';
  out.envLive = window.PXE ? window.PXE.state().live : 'n/a';
  out.log.push('past the hold: env raw ' + out.envRaw + ' live ' + out.envLive);

  await step(Math.round(B.pinStart + held + B.len + 1400));
  await sleep(400);
  var st = document.querySelector('.studio__col');
  out.studioTop = st ? Math.round(st.getBoundingClientRect().top) : 'none';
  out.wktStill = window.WKT.state().names;
  out.docH = document.documentElement.scrollHeight;
} catch (e) { out.threw = String(e); out.where = (e.stack||'').split('\n')[1]; }
return out;
