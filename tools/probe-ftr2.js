var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = {};
try {
  for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
  try { await document.fonts.ready; } catch (e) {}
  await sleep(400);
  var max = document.documentElement.scrollHeight - innerHeight;
  window.scrollTo(0, max - 2500);
  for (var g = 0; g < 120 && Math.abs(window.SY.y - (max - 2500)) > 3; g++) await sleep(16);
  var y = window.scrollY;
  while (y < max) { y = Math.min(max, y + 40); window.scrollTo(0, y); await sleep(16); }
  for (var k = 0; k < 150 && Math.abs(window.SY.y - max) > 2; k++) await sleep(16);
  await sleep(5000);   /* let any staggered reveal finish */

  function rep(sel) {
    var e = document.querySelector(sel); if (!e) return sel + ' MISSING';
    var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return { sel: sel, box: [r.left, r.top, r.width, r.height].map(Math.round),
             vis: cs.visibility, op: cs.opacity, disp: cs.display,
             mask: (cs.maskImage || cs.webkitMaskImage || 'none').slice(0, 40),
             inlineMask: (e.style.mask || e.style.webkitMask || '').slice(0, 40),
             clip: (cs.clipPath || 'none').slice(0, 30),
             xform: cs.transform.slice(0, 40), color: cs.color,
             parentOverflow: getComputedStyle(e.parentNode).overflow,
             txt: (e.textContent || '').trim().slice(0, 30) };
  }
  out.closer = rep('.footer__closer');
  out.addr   = rep('.footer__addr');
  out.legal  = rep('.footer__legal');
  var col = document.querySelector('.footer__col');
  out.colClass = col ? col.className : 'none';
  out.rootClass = document.documentElement.className;
  out.zone = (function(){ var z=document.getElementById('footZone'); if(!z) return 'none';
    var r=z.getBoundingClientRect(); var cs=getComputedStyle(z);
    return { box:[r.left,r.top,r.width,r.height].map(Math.round), overflow:cs.overflow, cls:z.className }; })();
} catch (e) { out.threw = String(e); }
return out;
