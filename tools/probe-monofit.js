/* every element the mono runs on: does its content still fit its authored box?
   The footer's frames are load-bearing - the TRFB reveal bakes its mask from
   the target's own box, so anything sticking out is not merely ugly, it is
   invisible. */
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var maxY = document.documentElement.scrollHeight - innerHeight;
for (var y = 0; y <= maxY; y += 200) { window.scrollTo(0, y); await sleep(10); }
window.scrollTo(0, maxY); await sleep(1800);

var sels = ['.footer__jump', '.footer__reach', '.footer__addr', '.footer__legal',
            '.footer__links', '.footer__mail', '.footer__meta', '.nav a', '.avail span',
            '.work__tag span'];
var out = [];
sels.forEach(function (s) {
  var els = document.querySelectorAll(s);
  for (var i = 0; i < els.length && i < 4; i++) {
    var e = els[i], cs = getComputedStyle(e), r = e.getBoundingClientRect();
    var overX = e.scrollWidth - e.clientWidth, overY = e.scrollHeight - e.clientHeight;
    /* also: does any child stick out of THIS box */
    var kidOut = 0;
    for (var k = 0; k < e.children.length; k++) {
      var kr = e.children[k].getBoundingClientRect();
      if (kr.bottom > r.bottom + 0.5) kidOut = Math.max(kidOut, Math.round(kr.bottom - r.bottom));
    }
    out.push({ sel: s + (els.length > 1 ? '[' + i + ']' : ''),
      box: [Math.round(r.width), Math.round(r.height)],
      css: [cs.width, cs.height],
      scroll: [e.scrollWidth, e.scrollHeight],
      overX: overX, overY: overY, kidOutBy: kidOut,
      wrap: cs.whiteSpace, size: cs.fontSize, ls: cs.letterSpacing,
      txt: (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 34) });
  }
});
return JSON.stringify(out.filter(function (o) {
  return o.overX > 0 || o.overY > 0 || o.kidOutBy > 0; }), null, 1) ||
  JSON.stringify({ clean: true });
