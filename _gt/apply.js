/* apply the prototype to the two cards */
(function () {
  function go() {
    var t0 = performance.now();
    var out = { built: [] };
    var P = (window.__P || {});
    document.querySelectorAll('.card').forEach(function (el) {
      var r = CNVRT_GLASS.apply(el, Object.assign({
        refraction: 0.8, depth: 100, dispersion: 1.0, frost: 1.7,
        lightAngle: -45, lightIntensity: 0.8, splay: 0.98,
        saturate: 1.0, rimWidth: 1.5
      }, P));
      if (r) out.built.push({ id: r.id, w: el.offsetWidth, h: el.offsetHeight,
                              band: r.maps.BAND, str: r.maps.STR, pad: r.maps.PAD,
                              stats: r.maps.stats, bytes: r.maps.map.length });
    });
    out.ms = Math.round(performance.now() - t0);
    window.__out = out;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
    setTimeout(go, 50);
  });
})();
