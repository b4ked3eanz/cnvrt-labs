/* studio + faq: do both constructions take one mark under FIN?
   node tools/shot.js http://127.0.0.1:8811/finhopefully.html shots/x.png tools/probe-fin2.js 6000 1440 900 */
var st = document.getElementById('stCol');
var fq = document.getElementById('faqCol');
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

function hidden(sel) {
  var p = document.querySelectorAll(sel);
  var n = 0, tot = 0;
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
var out = [];
var stops = [13000, 13600, 14000, 14400, 14800, 15200, 15600, 16000, 16600,
             17200, 17800, 18400, 19000];
for (var i = 0; i < stops.length; i++) {
  window.scrollTo(0, stops[i]);
  await sleep(280);
  out.push({ y: stops[i],
             sec2y: window.SEC2 ? Math.round(window.SEC2.y) : null,
             studio: cls(st), stHidden: hidden('.stcons__line, .stcons__reveal'),
             faq: cls(fq),    fqHidden: hidden('.faq__cons path'),
             stTop: st ? Math.round(st.getBoundingClientRect().top) : null,
             fqTop: fq ? Math.round(fq.getBoundingClientRect().top) : null });
}
return JSON.stringify(out, null, 1);
