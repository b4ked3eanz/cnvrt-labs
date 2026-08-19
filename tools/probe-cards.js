var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
for (var i = 0; i < 200 && document.documentElement.scrollHeight < 5000; i++) await sleep(50);
var cards = document.getElementById('pxCards');
var stack = document.getElementById('pxStack');
/* force the end state without scrolling, so this is purely a CSS question */
cards.classList.add('is-popped');
[].forEach.call(cards.children, function (c) { c.classList.add('is-pop'); });
await sleep(200);
function chain(el) {
  var out = [];
  while (el && el !== document.documentElement) {
    var cs = getComputedStyle(el);
    out.push((el.id || el.className || el.tagName) + ' vis=' + cs.visibility +
             ' disp=' + cs.display + ' op=' + cs.opacity);
    el = el.parentElement;
  }
  return out;
}
return JSON.stringify({
  sheets: [].map.call(document.styleSheets, function (s) { return (s.href || '').split('/').pop(); }),
  cardsClass: cards.className,
  stackParent: stack.parentNode.id,
  chain: chain(cards)
}, null, 1);
