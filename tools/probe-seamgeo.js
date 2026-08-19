var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var y = 11000; y <= 16200; y += 100) { window.scrollTo(0, y); await sleep(28); }
for (var i = 0; i < 40; i++) await sleep(30);
function grab(sel, tag) {
  return [].slice.call(document.querySelectorAll(sel)).map(function (el) {
    var r = el.getBoundingClientRect();
    return { who: tag, cls: (el.getAttribute('class') || '') , d: (el.getAttribute('d') || '').slice(0, 46),
             x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
             dash: getComputedStyle(el).strokeDasharray };
  }).filter(function (o) { return o.w < 6 && o.h > 40; });   // verticals only
}
var st = document.getElementById('stCol').getBoundingClientRect();
return JSON.stringify({ seam: Math.round(st.bottom), stTop: Math.round(st.top),
  verticals: grab('.stcons path', 'studio').concat(grab('.faq__cons path', 'faq'))
              .sort(function(a,b){ return a.x - b.x || a.y - b.y; }) }, null, 1);
