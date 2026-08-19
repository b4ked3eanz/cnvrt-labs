/* CNVRT_GLASS — prototype v2 */
(function (global) {
'use strict';
var NS = 'http://www.w3.org/2000/svg';
var uid = 0, defs = null;

function edt1d(f, d, v, z, n) {
  var k = 0, q, s;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (q = 1; q < n; q++) {
    s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  for (k = 0, q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}
function edt2d(f, w, h) {
  var m = Math.max(w, h);
  var d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  var col = new Float64Array(h), row = new Float64Array(w), x, y;
  for (x = 0; x < w; x++) {
    for (y = 0; y < h; y++) col[y] = f[y * w + x];
    edt1d(col, d, v, z, h);
    for (y = 0; y < h; y++) f[y * w + x] = d[y];
  }
  for (y = 0; y < h; y++) {
    for (x = 0; x < w; x++) row[x] = f[y * w + x];
    edt1d(row, d, v, z, w);
    for (x = 0; x < w; x++) f[y * w + x] = d[x];
  }
  return f;
}

function fieldFromPath(pathD, W, H, P, SS) {
  var cw = W + 2 * P, ch = H + 2 * P;
  var c = document.createElement('canvas');
  c.width = cw * SS; c.height = ch * SS;
  var ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(SS, 0, 0, SS, P * SS, P * SS);
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(pathD));
  var px = ctx.getImageData(0, 0, cw * SS, ch * SS).data;
  var n = cw * SS * ch * SS, i;
  var fin = new Float64Array(n), fout = new Float64Array(n), cov = new Float32Array(n);
  for (i = 0; i < n; i++) {
    var a = px[i * 4 + 3] / 255;
    cov[i] = a;
    fin[i]  = a > 0.5 ? 1e20 : 0;
    fout[i] = a > 0.5 ? 0 : 1e20;
  }
  edt2d(fin, cw * SS, ch * SS);
  edt2d(fout, cw * SS, ch * SS);
  var sdS = new Float32Array(n);
  for (i = 0; i < n; i++) {
    var d = Math.sqrt(fout[i]) - Math.sqrt(fin[i]);
    d = d > 0 ? Math.max(0, d - 0.5) : Math.min(0, d + 0.5);
    sdS[i] = d / SS;
  }
  var sd = new Float32Array(cw * ch), al = new Float32Array(cw * ch), x, y, sx, sy;
  var inv = 1 / (SS * SS);
  for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) {
    var s = 0, av = 0;
    for (sy = 0; sy < SS; sy++) for (sx = 0; sx < SS; sx++) {
      var j = (y * SS + sy) * cw * SS + (x * SS + sx);
      s += sdS[j]; av += cov[j];
    }
    sd[y * cw + x] = s * inv; al[y * cw + x] = av * inv;
  }
  return { sd: sd, alpha: al, cw: cw, ch: ch };
}

/* separable box blur, 3 passes ~= gaussian. clamps at the edges. */
function blurField(src, w, h, r) {
  if (r < 0.5) return src.slice();
  var a = src.slice(), b = new Float32Array(w * h), pass, x, y, i, k, s, n;
  var R = Math.max(1, Math.round(r));
  for (pass = 0; pass < 3; pass++) {
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      s = 0; n = 0;
      for (k = -R; k <= R; k++) {
        i = x + k; if (i < 0) i = 0; else if (i >= w) i = w - 1;
        s += a[y * w + i]; n++;
      }
      b[y * w + x] = s / n;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      s = 0; n = 0;
      for (k = -R; k <= R; k++) {
        i = y + k; if (i < 0) i = 0; else if (i >= h) i = h - 1;
        s += b[i * w + x]; n++;
      }
      a[y * w + x] = s / n;
    }
  }
  return a;
}

function profileLUT(ior, N) {
  var p = new Float64Array(N + 1), mx = 0, i;
  for (i = 0; i <= N; i++) {
    var u = 1 - i / N;
    var slope = Math.pow(u, 3) / Math.pow(Math.max(1e-9, 1 - Math.pow(u, 4)), 0.75);
    var ti = Math.atan(slope);
    var tt = Math.asin(Math.min(1, Math.sin(ti) / ior));
    p[i] = Math.sin(ti - tt);
    if (p[i] > mx) mx = p[i];
  }
  for (i = 0; i <= N; i++) p[i] /= mx || 1;
  return p;
}

function buildMaps(o) {
  var W = o.W, H = o.H;
  var BAND = Math.max(1, Math.min(o.depth, Math.min(W, H) / 2));
  var STR  = o.refraction * BAND;
  var RB   = Math.max(0, o.ridge);
  var FP   = Math.ceil(3 * RB) + 4;              /* field pad, blur support */
  var SCALE = 2 * STR;
  var F = fieldFromPath(o.path, W, H, FP, o.ss);
  var fw = F.cw, fh = F.ch, sd = F.sd;
  var sdb = blurField(sd, fw, fh, RB);
  var cw = W, ch = H, PAD = 0;
  var prof = profileLUT(o.ior, 512);
  var ux = -Math.cos(o.light), uy = Math.sin(o.light);
  var lobe = 0.5 + 24 * Math.pow(1 - o.splay, 2);
  var rimW = Math.max(0.5, o.rimWidth);

  var dc = document.createElement('canvas'); dc.width = cw; dc.height = ch;
  var dctx = dc.getContext('2d'); var dimg = dctx.createImageData(cw, ch);
  var sc = document.createElement('canvas'); sc.width = cw; sc.height = ch;
  var sctx = sc.getContext('2d'); var simg = sctx.createImageData(cw, ch);
  var mc = document.createElement('canvas'); mc.width = cw; mc.height = ch;
  var mctx = mc.getContext('2d'); var mimg = mctx.createImageData(cw, ch);

  var x, y, i, j, maxShift = 0, clipped = 0;
  for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) {
    i = y * cw + x;
    j = (y + FP) * fw + (x + FP);
    var s = sd[j], dx = 0, dy = 0, spec = 0;
    if (s < 0) {
      var xm = sdb[j - 1], xp = sdb[j + 1];
      var ym = sdb[j - fw], yp = sdb[j + fw];
      var gx = (xp - xm) * 0.5, gy = (yp - ym) * 0.5;
      var gl = Math.hypot(gx, gy);
      if (gl > 1) { gx /= gl; gy /= gl; gl = 1; }
      var inside = -s;
      var t = Math.min(1, inside / BAND);
      var D = prof[(t * 512) | 0] * STR;
      if (o.edgeClamp > 0) D = Math.min(D, inside * o.edgeClamp);
      dx = D * gx; dy = D * gy;
      if (Math.abs(dx) > maxShift) maxShift = Math.abs(dx);
      if (Math.abs(dy) > maxShift) maxShift = Math.abs(dy);
      if (inside < rimW + 1 && gl > 1e-4) {
        var dot = (gx * ux + gy * uy) / gl;
        if (dot > 0) spec = Math.pow(dot, lobe) * o.lightIntensity
                          * Math.max(0, Math.min(1, rimW + 0.5 - inside));
      }
    }
    var b0 = Math.round((0.5 + dx / SCALE) * 255);
    var b1 = Math.round((0.5 + dy / SCALE) * 255);
    if (b0 < 0 || b0 > 255 || b1 < 0 || b1 > 255) clipped++;
    dimg.data[i * 4] = b0 < 0 ? 0 : b0 > 255 ? 255 : b0;
    dimg.data[i * 4 + 1] = b1 < 0 ? 0 : b1 > 255 ? 255 : b1;
    dimg.data[i * 4 + 2] = 128; dimg.data[i * 4 + 3] = 255;
    simg.data[i * 4] = simg.data[i * 4 + 1] = simg.data[i * 4 + 2] = 255;
    simg.data[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, spec)));
    mimg.data[i * 4] = mimg.data[i * 4 + 1] = mimg.data[i * 4 + 2] = 255;
    mimg.data[i * 4 + 3] = Math.round(255 * F.alpha[j]);
  }
  dctx.putImageData(dimg, 0, 0); sctx.putImageData(simg, 0, 0); mctx.putImageData(mimg, 0, 0);
  if (o.smooth > 0) {
    var t2 = document.createElement('canvas'); t2.width = cw; t2.height = ch;
    var t2c = t2.getContext('2d'); t2c.filter = 'blur(' + o.smooth + 'px)';
    t2c.drawImage(dc, 0, 0); dc = t2;
  }
  return { map: dc.toDataURL(), spec: sc.toDataURL(), shape: mc.toDataURL(),
           PAD: PAD, cw: cw, ch: ch, SCALE: SCALE, BAND: BAND, STR: STR,
           stats: { maxShift: Math.round(maxShift * 100) / 100, clipped: clipped } };
}

function ensureDefs() {
  if (defs) return defs;
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none';
  defs = document.createElementNS(NS, 'defs');
  svg.appendChild(defs); document.body.appendChild(svg);
  return defs;
}

function filterMarkup(id, m, o) {
  var P = m.PAD, S = m.SCALE, k = 0.20 * o.dispersion;
  var sR = (S * (1 - 0.325 * k)).toFixed(3);
  var sG = S.toFixed(3);
  var sB = (S * (1 + 0.675 * k)).toFixed(3);
  var box = ' x="' + (-P) + '" y="' + (-P) + '" width="' + m.cw + '" height="' + m.ch + '"';
  var pass = function (n, sc, mat) {
    return '<feDisplacementMap in="pre" in2="map" scale="' + sc +
      '" xChannelSelector="R" yChannelSelector="G" result="' + n + '"/>' +
      '<feColorMatrix in="' + n + '" type="matrix" values="' + mat + '" result="c' + n + '"/>';
  };
  return '<filter id="' + id + '" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse"' +
    box + ' color-interpolation-filters="sRGB">' +
    '<feImage href="' + m.map + '" preserveAspectRatio="none"' + box + ' result="map"/>' +
    (o.mask ? '<feImage href="' + m.shape + '" preserveAspectRatio="none"' + box + ' result="shape"/>' : '') +
    '<feColorMatrix in="SourceGraphic" type="saturate" values="' + o.saturate + '" result="sat"/>' +
    (o.frost > 0 ? '<feGaussianBlur in="sat" stdDeviation="' + o.frost + '" result="pre"/>'
                 : '<feOffset in="sat" dx="0" dy="0" result="pre"/>') +
    (o.dispersion > 0
      ? pass('dR', sR, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0') +
        pass('dG', sG, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0') +
        pass('dB', sB, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0') +
        '<feBlend in="cdR" in2="cdG" mode="screen" result="rg"/>' +
        '<feBlend in="rg" in2="cdB" mode="screen" result="lit"/>'
      : '<feDisplacementMap in="pre" in2="map" scale="' + sG +
        '" xChannelSelector="R" yChannelSelector="G" result="lit"/>') +
    (o.mask ? '<feComposite in="lit" in2="shape" operator="in"/>'
            : '<feOffset in="lit" dx="0" dy="0"/>') +
    '</filter>';
}

function apply(el, opts) {
  var o = Object.assign({
    refraction: 0.8, depth: 100, dispersion: 1.0, frost: 1.7,
    lightAngle: -45, lightIntensity: 0.8, splay: 0.98,
    ior: 1.5, saturate: 1.0, smooth: 0.6, rimWidth: 1.5,
    ridge: 3, edgeClamp: 0.92, ss: 2, mask: true, spec: true, specClass: 'glass__spec'
  }, opts || {});
  var W = Math.round(el.offsetWidth), H = Math.round(el.offsetHeight);
  var pathD = o.path;
  if (!pathD) {
    var m0 = (el.style.clipPath || '').match(/path\(\s*(?:evenodd,\s*)?"([^"]+)"/);
    pathD = m0 ? m0[1] : null;
  }
  if (!pathD || !W || !H) return null;
  o.W = W; o.H = H; o.path = pathD;
  o.light = o.lightAngle * Math.PI / 180;
  var mm = buildMaps(o);
  var id = 'cg' + (++uid);
  var host = document.createElementNS(NS, 'g');
  host.innerHTML = filterMarkup(id, mm, o);
  ensureDefs().appendChild(host.firstChild);
  el.style.backdropFilter = 'url(#' + id + ')';
  el.style.webkitBackdropFilter = 'url(#' + id + ')';
  if (o.spec && o.lightIntensity > 0) {
    var sp = el.querySelector('.' + o.specClass);
    if (!sp) { sp = document.createElement('span'); sp.className = o.specClass;
               sp.setAttribute('aria-hidden', 'true'); el.appendChild(sp); }
    sp.style.cssText = 'position:absolute;inset:' + (-mm.PAD) + 'px;pointer-events:none;' +
      'background-image:url(' + mm.spec + ');background-size:100% 100%;' +
      'mix-blend-mode:plus-lighter;z-index:2';
  }
  el.__glass = mm;
  return { id: id, maps: mm };
}
global.CNVRT_GLASS = { apply: apply, buildMaps: buildMaps, fieldFromPath: fieldFromPath, profileLUT: profileLUT };
})(window);
