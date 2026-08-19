var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var pic = document.getElementById('wkPic');
var out = [].map.call(pic.children, function (d, i) {
  var cs = getComputedStyle(d);
  return { i: i, bg: (cs.backgroundImage || '').slice(0, 90), vis: cs.visibility,
           size: cs.backgroundSize, pos: cs.backgroundPosition };
});
return JSON.stringify({ n: pic.children.length, items: window.WK ? window.WK.ITEMS.length : null,
                        last: out.slice(-2) }, null, 1);
