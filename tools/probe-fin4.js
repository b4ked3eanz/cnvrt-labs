/* studio + faq under FIN. SETTLES THE EASED SCROLL AT EVERY STOP — scroll.js
   smooths SY, so window.scrollTo followed by a fixed sleep measures a stage
   that has not arrived yet. An earlier pass did exactly that and reported
   "nothing ever plays" on both pages. Poll SEC2.y until it stops moving. */
var st = document.getElementById('stCol');
var fq = document.getElementById('faqCol');
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

async function settle(y) {
  window.scrollTo(0, y);
  var last = null, same = 0;
  for (var i = 0; i < 120 && same < 8; i++) {
    await sleep(16);
    var v = window.SEC2 ? Math.round(window.SEC2.y) : 0;
    if (v === last) same++; else { same = 0; last = v; }
  }
  await sleep(120);
  return last;
}
function dash(sel) {
  var p = document.querySelectorAll(sel), n = 0, tot = 0;
  for (var i = 0; i < p.length; i++) {
    var o = parseFloat(p[i].style.strokeDashoffset || 'x');
    if (!isFinite(o)) continue;
    tot++; if (o > 0.5) n++;
  }
  return tot ? +(n / tot).toFixed(2) : null;
}
function cls(el) {
  return el.classList.contains('is-drawing') ? 'draw'
       : el.classList.contains('is-settled') ? 'set' : '-';
}
var out = { fin: document.documentElement.hasAttribute('data-fin'), walk: [] };
var stops = [13000, 14000, 14600, 15000, 15400, 15800, 16200, 16800,
             17400, 18000, 18600, 19050];
for (var i = 0; i < stops.length; i++) {
  var sy = await settle(stops[i]);
  out.walk.push({ y: stops[i], sec2y: sy,
    stTop: Math.round(st.getBoundingClientRect().top),
    fqTop: Math.round(fq.getBoundingClientRect().top),
    studio: cls(st), stHid: dash('.stcons__line, .stcons__reveal'),
    faq: cls(fq),    fqHid: dash('.faq__cons path') });
}
return JSON.stringify(out, null, 1);
