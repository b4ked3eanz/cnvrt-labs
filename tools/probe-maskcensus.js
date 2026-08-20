/* WHICH ELEMENTS ACTUALLY CARRY A MASK during the work pin, and how big is each.

   The bisect has now spent three runs pricing selectors chosen by reading the
   stylesheets: m-group (-1.4), m-stroke (-6.7 after the shed), h-mask (~0) and
   g-rim (~0) together account for about 8 of m-css's 22. So something is masked
   that none of those four selectors name, and guessing which is what has cost
   the time. Enumerate instead. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);

/* step, do not seek - scroll.js's easing will not follow a far jump */
for (var y = 0; y <= 6000; y += 20) { window.scrollTo(0, y); await sleep(16); }
for (var k = 0; k < 40; k++) await sleep(16);

var out = [], seen = 0;
var all = document.querySelectorAll('*');
for (var n = 0; n < all.length; n++) {
  var el = all[n];
  var cs = getComputedStyle(el);
  var mi = cs.maskImage || cs.webkitMaskImage || 'none';
  var attr = el.getAttribute && el.getAttribute('mask');
  if ((mi === 'none' || !mi) && !attr) continue;
  seen++;
  var r = el.getBoundingClientRect();
  out.push({
    tag: el.tagName,
    id: el.id || '',
    cls: (typeof el.className === 'string' ? el.className
          : (el.className && el.className.baseVal) || '').slice(0, 46),
    src: attr ? 'attr' : 'css',
    mi: mi.slice(0, 54),
    w: Math.round(r.width), h: Math.round(r.height),
    mpx: +((r.width * r.height) / 1e6).toFixed(2),
    /* is it on screen at the pin? an off-screen mask still costs if its layer
       is being updated, but on-screen is the first thing to know */
    on: (r.bottom > 0 && r.top < innerHeight && r.width > 0) ? 1 : 0,
    vis: cs.visibility === 'visible' && cs.display !== 'none' ? 1 : 0
  });
}
out.sort(function (a, b) { return b.mpx - a.mpx; });
return JSON.stringify({ sy: Math.round(SY.y), total: seen, list: out });
