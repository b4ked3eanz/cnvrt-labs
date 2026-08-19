function box(sel) {
  var el = document.querySelector(sel); if (!el) return sel + ' MISSING';
  var r = el.getBoundingClientRect(), p = el.offsetParent;
  return { sel: sel, w: Math.round(r.width), h: Math.round(r.height),
           cssW: getComputedStyle(el).width,
           viewBox: el.getAttribute && el.getAttribute('viewBox'),
           parent: p ? (p.className || p.tagName) + ' w=' + Math.round(p.getBoundingClientRect().width) : null };
}
return JSON.stringify([box('.studio__col'), box('.stcons'),
                       box('.faq__col'), box('.faq__cons'),
                       box('.offerings__frame'), box('.work__col')], null, 1);
