function verts(sel, tag) {
  return [].slice.call(document.querySelectorAll(sel)).map(function (el) {
    var r = el.getBoundingClientRect();
    return { who: tag, x: Math.round(r.left * 10) / 10, w: Math.round(r.width), h: Math.round(r.height) };
  }).filter(function (o) { return o.w < 6 && o.h > 300; });
}
var out = verts('#wkCons path', 'work').concat(verts('.stcons path', 'studio'))
          .concat(verts('.faq__cons path', 'faq'));
var pa = {};
['.stcons', '.faq__cons', '#wkCons'].forEach(function (s) {
  var e = document.querySelector(s);
  pa[s] = e ? (e.getAttribute('preserveAspectRatio') || 'default') + ' vb=' + e.getAttribute('viewBox') : '?';
});
return JSON.stringify({ vw: innerWidth, par: pa, verts: out }, null, 1);
