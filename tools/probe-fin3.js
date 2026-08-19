var st = document.getElementById('stCol');
var fq = document.getElementById('faqCol');
var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var out = { fin: document.documentElement.hasAttribute('data-fin'),
            faqSvg: null, walk: [] };
var svg = document.querySelector('.faq__cons');
out.faqSvg = svg ? { cls: svg.getAttribute('class'), paths: svg.querySelectorAll('path').length,
                     kids: svg.children.length } : 'NO .faq__cons';
function dash(sel) {
  var p = document.querySelectorAll(sel), n = 0, tot = 0, sample = [];
  for (var i = 0; i < p.length; i++) {
    var o = parseFloat(p[i].style.strokeDashoffset || 'x');
    if (!isFinite(o)) continue;
    tot++; if (o > 0.5) n++;
    if (sample.length < 3) sample.push(p[i].getAttribute('class') + '=' + o);
  }
  return { hid: tot ? +(n / tot).toFixed(2) : null, tot: tot, sample: sample };
}
var stops = [15200, 15450, 15600, 15900, 16600, 17200];
for (var i = 0; i < stops.length; i++) {
  window.scrollTo(0, stops[i]);
  await sleep(280);
  out.walk.push({ y: stops[i],
    stCls: st.getAttribute('class'), fqCls: fq.getAttribute('class'),
    stTop: Math.round(st.getBoundingClientRect().top),
    fqTop: Math.round(fq.getBoundingClientRect().top),
    st: dash('.stcons__line, .stcons__reveal'), fq: dash('.faq__cons path'),
    faqState: window.FAQ && window.FAQ.state ? window.FAQ.state() : null });
}
return JSON.stringify(out, null, 1);
