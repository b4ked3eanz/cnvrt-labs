var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = {};
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var max = document.documentElement.scrollHeight - innerHeight;
  var y = 0;
  window.scrollTo(0, max - 3000);
  for (var g = 0; g < 120 && Math.abs(window.SY.y - (max - 3000)) > 3; g++) await sleep(16);
  y = window.scrollY;
  while (y < max) { y = Math.min(max, y + 40); window.scrollTo(0, y); await sleep(16); }
  for (var k = 0; k < 120 && Math.abs(window.SY.y - max) > 2; k++) await sleep(16);
  await sleep(900);
  out.sy = Math.round(window.SY.y); out.max = max;
  var f = document.getElementById('footZone') || document.querySelector('.footer');
  out.footerClass = f ? f.className : 'none';
  out.els = ['.footer__cta','.footer__meta','.footer__line','.footer__closer','.footer__hud','.footer__sky']
    .map(function (s) { var e = document.querySelector(s); if (!e) return s + ' MISSING';
      var r = e.getBoundingClientRect();
      return s + ' [' + [r.left, r.top, r.width, r.height].map(Math.round).join(',') + ']'; });
  out.detail = [].slice.call(document.querySelectorAll('#footZone [class*=footer__]'))
    .filter(function (e) { return e.children.length === 0 && (e.textContent || '').trim(); })
    .map(function (e) {
      var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { cls: e.className, txt: (e.textContent || '').trim().slice(0, 34),
               box: [r.left, r.top, r.width, r.height].map(Math.round),
               vis: cs.visibility, op: cs.opacity,
               mask: (cs.maskImage || 'none').slice(0, 18) };
    });
  var hair = document.querySelector('.footer__rule, .footer__hr, .footer__divider');
  out.hairline = hair ? hair.className : 'NONE FOUND';
} catch (e) { out.threw = String(e); }
return out;
