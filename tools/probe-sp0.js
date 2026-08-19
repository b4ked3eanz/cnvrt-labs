(function () {
  var o = {};
  try {
    o.hasWK   = !!window.WK;
    o.items   = window.WK && window.WK.ITEMS ? window.WK.ITEMS.length : null;
    o.hasSP   = !!window.SP;
    o.btn     = !!document.getElementById('navMenu');
    o.panel   = !!document.getElementById('sidePanel');
    var sp = document.getElementById('sidePanel');
    o.lanes   = sp ? sp.querySelectorAll('.sp__lane').length : -1;
    o.rows    = sp ? sp.querySelectorAll('.sp__row').length : -1;
    o.scripts = [].slice.call(document.scripts).map(function(s){return (s.src||'').split('/').pop();}).filter(Boolean);
  } catch (e) { o.threw = String(e); }
  return o;
})()
