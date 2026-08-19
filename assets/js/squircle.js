// iOS "continuous" corner rounding (squircle) as a clip-path.
//
// Figma's cornerSmoothing is NOT border-radius, and it is not a superellipse
// either. A smoothed corner eats (1 + smoothing) x radius along each edge and
// spends that extra run easing the curvature in, so the arc meets the straight
// edge without the curvature jump you get from a plain circular corner.
//
// The cards in this hero are smoothing = 1.0. That was read off the geometry
// rather than guessed: Figma's own SVG export of card 784:14016 starts its top
// edge at "M32 0.5" on a 16px radius, and 32 = (1 + 1.0) * 16. The email field
// exports as a plain <rect rx="10">, i.e. smoothing 0. So the value genuinely
// differs per element here and is passed per element below.
//
//   <div data-squircle="16 16 4 4" data-smoothing="1">   tl tr br bl
//   <div data-squircle="10" data-smoothing="0">          all four
//
// Falls back to --squircle-smoothing on :root when data-smoothing is absent.

(function () {
  'use strict';

  var RAD = Math.PI / 180;

  // Figma's corner construction: two bezier "tails" with a circular arc between
  // them. At smoothing 0 the tails vanish and it is a pure quarter circle; at
  // smoothing 1 the arc vanishes and it is all bezier.
  function cornerParams(R, s) {
    var p = (1 + s) * R;
    var arcMeasure = 90 * (1 - s);
    var arc = Math.sin((arcMeasure / 2) * RAD) * R * Math.SQRT2;
    var angleAlpha = (90 - arcMeasure) / 2;
    var angleBeta = 45 * s;
    var p3p4 = R * Math.tan((angleBeta / 2) * RAD);
    var c = p3p4 * Math.cos(angleAlpha * RAD);
    var d = c * Math.tan(angleAlpha * RAD);
    var b = (p - arc - c - d) / 3;
    var a = 2 * b;
    return { p: p, a: a, b: b, c: c, d: d, arc: arc, R: R };
  }

  // Canonical corner: corner point at the origin, entered from -x, left towards
  // +y. Every real corner is this shape under one of four rotations.
  function cornerPoints(k) {
    var p = k.p, a = k.a, b = k.b, c = k.c, d = k.d, arc = k.arc;
    var e2x = -p + a + b + c + arc, e2y = d + arc;
    return {
      s:  [-p, 0],
      c1: [-p + a, 0],
      c2: [-p + a + b, 0],
      e1: [-p + a + b + c, d],
      e2: [e2x, e2y],
      c3: [e2x + d, e2y + c],
      c4: [e2x + d, e2y + b + c],
      e3: [0, p]
    };
  }

  // rot: 0 = top-right, 1 = bottom-right, 2 = bottom-left, 3 = top-left
  function place(pt, rot, ox, oy) {
    var x = pt[0], y = pt[1], u, v;
    if (rot === 0)      { u =  x; v =  y; }
    else if (rot === 1) { u = -y; v =  x; }
    else if (rot === 2) { u = -x; v = -y; }
    else                { u =  y; v = -x; }
    return [ox + u, oy + v];
  }

  function f(n) { return (Math.round(n * 1000) / 1000); }

  function path(w, h, radii, smoothing, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    // Figma clamps a corner so opposing radii can never overlap.
    var k = Math.min(1,
      w / Math.max(1e-6, radii[0] + radii[1]),
      w / Math.max(1e-6, radii[3] + radii[2]),
      h / Math.max(1e-6, radii[0] + radii[3]),
      h / Math.max(1e-6, radii[1] + radii[2]));
    var R = radii.map(function (r) { return Math.max(0, r * k); });

    // Also cap the smoothing run so (1+s)r never exceeds half a side.
    var budget = Math.min(w, h) / 2;
    var corners = R.map(function (r) {
      var s = smoothing;
      if (r > 0 && (1 + s) * r > budget) s = Math.max(0, budget / r - 1);
      return cornerParams(r, s);
    });

    // clockwise: TL(3) TR(0) BR(1) BL(2), each placed at its own corner point
    var order = [
      { rot: 3, ox: ox,     oy: oy,     k: corners[0] },  // top-left
      { rot: 0, ox: ox + w, oy: oy,     k: corners[1] },  // top-right
      { rot: 1, ox: ox + w, oy: oy + h, k: corners[2] },  // bottom-right
      { rot: 2, ox: ox,     oy: oy + h, k: corners[3] }   // bottom-left
    ];

    var d = '';
    for (var i = 0; i < 4; i++) {
      var o = order[i];
      if (o.k.R <= 0) {                       // square corner
        d += (i === 0 ? 'M' : 'L') + f(o.ox) + ' ' + f(o.oy);
        continue;
      }
      var P = cornerPoints(o.k);
      var S  = place(P.s,  o.rot, o.ox, o.oy);
      var C1 = place(P.c1, o.rot, o.ox, o.oy);
      var C2 = place(P.c2, o.rot, o.ox, o.oy);
      var E1 = place(P.e1, o.rot, o.ox, o.oy);
      var E2 = place(P.e2, o.rot, o.ox, o.oy);
      var C3 = place(P.c3, o.rot, o.ox, o.oy);
      var C4 = place(P.c4, o.rot, o.ox, o.oy);
      var E3 = place(P.e3, o.rot, o.ox, o.oy);

      d += (i === 0 ? 'M' : 'L') + f(S[0]) + ' ' + f(S[1]);
      d += 'C' + f(C1[0]) + ' ' + f(C1[1]) + ' ' + f(C2[0]) + ' ' + f(C2[1]) +
                 ' ' + f(E1[0]) + ' ' + f(E1[1]);
      if (o.k.arc > 1e-6) {
        d += 'A' + f(o.k.R) + ' ' + f(o.k.R) + ' 0 0 1 ' + f(E2[0]) + ' ' + f(E2[1]);
      }
      d += 'C' + f(C3[0]) + ' ' + f(C3[1]) + ' ' + f(C4[0]) + ' ' + f(C4[1]) +
                 ' ' + f(E3[0]) + ' ' + f(E3[1]);
    }
    return d + 'Z';
  }

  function radiiOf(el) {
    var raw = (el.getAttribute('data-squircle') || '0').trim().split(/\s+/).map(parseFloat);
    if (raw.length === 1) return [raw[0], raw[0], raw[0], raw[0]];
    if (raw.length === 2) return [raw[0], raw[1], raw[0], raw[1]];
    if (raw.length === 3) return [raw[0], raw[1], raw[2], raw[1]];
    return [raw[0], raw[1], raw[2], raw[3]];
  }

  function smoothingOf(el) {
    var own = el.getAttribute('data-smoothing');
    if (own !== null && own !== '') return parseFloat(own);
    var root = getComputedStyle(document.documentElement)
      .getPropertyValue('--squircle-smoothing').trim();
    return root ? parseFloat(root) : 0.6;
  }

  function apply(el) {
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // The 1px border liner sits inset, so its radii shrink by that inset to stay
    // concentric with the outer edge.
    var inset = parseFloat(el.getAttribute('data-squircle-inset') || '0');
    var base = radiiOf(el);
    var sm = smoothingOf(el);
    var ring = parseFloat(el.getAttribute('data-squircle-ring') || '0');

    if (ring > 0) {
      var outer = path(r.width, r.height, base, sm);
      var inner = path(r.width - 2 * ring, r.height - 2 * ring,
                       base.map(function (v) { return Math.max(0, v - ring); }), sm, ring, ring);
      el.style.clipPath = 'path(evenodd, "' + outer + ' ' + inner + '")';
      return;
    }
    var radii = base.map(function (v) { return Math.max(0, v - inset); });
    el.style.clipPath = 'path("' + path(r.width, r.height, radii, sm) + '")';
  }

  function applyAll() {
    var els = document.querySelectorAll('[data-squircle]');
    for (var i = 0; i < els.length; i++) apply(els[i]);
  }

  window.CNVRT_SQUIRCLE = { applyAll: applyAll, apply: apply, path: path };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyAll);
  } else {
    applyAll();
  }
  // Card height is set by type metrics, so the clip is wrong until the real
  // faces have loaded.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(applyAll);

  var raf = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(applyAll);
  });
})();
