var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 300 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
await sleep(600);
function at(x, y) {
  var els = document.elementsFromPoint(x, y).slice(0, 4).map(function (e) {
    var r = e.getBoundingClientRect();
    return e.tagName + '.' + (typeof e.className === 'string' ? e.className : (e.className.baseVal||''))
         + ' @' + Math.round(r.left) + ',' + Math.round(r.top)
         + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)
         + (e.getAttribute && e.getAttribute('src') ? ' src=' + e.getAttribute('src') : '');
  });
  return { pt: x + ',' + y, stack: els };
}
return JSON.stringify([at(96,34), at(28,34), at(1889,34), at(60,34)], null, 1);
