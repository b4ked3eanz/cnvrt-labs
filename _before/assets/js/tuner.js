/* ============================================================================
   Live control panel for section 2's asset.  Press G to hide/show.

   Dev-only: delete the one <script> tag in index.html and nothing else changes,
   because every control here writes to something the page already reads — a
   data-attribute glass.js parses, a CSS custom property, or a field on
   window.GA_TUNE that offerings.js consults each frame. There are no values
   that live only in this file.

   Three kinds of control, because the three cost very different amounts:
     attr   -> a data-glass-* attribute; needs the filter (and often the whole
               distance field) rebaked, ~40-100ms, so it is debounced
     css    -> a custom property; free, applies on the next paint
     tune   -> window.GA_TUNE; free, applied by the scroll driver
   ==========================================================================*/
(function () {
  'use strict';

  var BASE = '.glasset__l--base';
  var HOST = document.documentElement;

  var bloom = { b1: 145.5, o1: 0.8, b2: 9.4, o2: 0.6 };

  /* Bloom is one attribute holding "stdDeviation:opacity" pairs, but four
     numbers to a human, so it is composed back together on write. */

  var SPEC = [
    ['h', 'LENS — the refraction'],
    ['attr', 'refraction',  'data-glass-refraction',  0,    2,    0.01],
    ['attr', 'depth',       'data-glass-depth',       0,    300,  1   ],
    ['attr', 'dispersion',  'data-glass-dispersion',  0,    1,    0.01],
    ['attr', 'frost',       'data-glass-frost',       0,    40,   0.5 ],
    ['attr', 'splay',       'data-glass-splay',       0,    1,    0.01],
    ['attr', 'smooth',      'data-glass-smooth',      1,    40,   1   ],
    ['attr', 'clamp depth', 'data-glass-clamp',       0,    1,    1   ],
    ['attr', 'solid shape', 'data-glass-solid',       0,    1,    1   ],

    ['h', 'BLOOM — the other two Figma layers'],
    ['bloom', 'blur 1',     'b1',                     0,    300,  0.1 ],
    ['bloom', 'opacity 1',  'o1',                     0,    2,    0.01],
    ['bloom', 'blur 2',     'b2',                     0,    300,  0.1 ],
    ['bloom', 'opacity 2',  'o2',                     0,    2,    0.01],

    ['h', 'FILL — inside the vector'],
    ['fill', 'fill alpha',  'a',                      0,    1,    0.005],
    ['fillc','fill colour', 'c'],

    ['h', 'RIM — the directional emboss'],
    ['css',  'rim lit',     '--rim-hi',               0,    1,    0.01, 0.32],
    ['css',  'rim unlit',   '--rim-lo',               0,    1,    0.01, 0.08],
    ['attr', 'edge soft',   'data-glass-shape-soft',  0.5,  30,   0.5 ],
    ['tune', 'light angle', 'light',                 -180,  180,  1   ],
    ['tune', 'rim width',   'lightD',                 0,    40,   0.5 ],

    ['h', 'MOTION'],
    ['tune', 'parallax',    'parallax',               0.5,  3,    0.01],
    ['tune', 'align top',   'alignTop',              -200,  900,  1   ],
    ['tune', 'deg / px',    'degPerPx',               0,    0.6,  0.001]
  ];

  var fill = { a: 0.045, c: '#000000' };
  var node, panel, rows = [];

  function mk(t, css, txt) {
    var e = document.createElement(t);
    if (css) e.style.cssText = css;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* --- writers ----------------------------------------------------------- */
  var pending = 0;
  function rebake() {
    clearTimeout(pending);
    pending = setTimeout(function () {
      if (!node || !window.CNVRT_GLASS) return;
      node.__glassKey = null;                 // bust the cache or build() no-ops
      window.CNVRT_GLASS.build(node);
    }, 130);
  }
  function writeBloom() {
    node.setAttribute('data-glass-bloom',
      bloom.b1 + ':' + bloom.o1 + ',' + bloom.b2 + ':' + bloom.o2);
    rebake();
  }
  /* The fill is an feFlood inside the filter now, not a CSS background — the
     element is bigger than the shape, so a background would be a big square. */
  function writeFill() {
    node.setAttribute('data-glass-fill', fill.c);
    node.setAttribute('data-glass-fill-alpha', fill.a);
    rebake();
  }

  function apply(kind, key, val) {
    if (kind === 'attr')  { node.setAttribute(key, val); rebake(); }
    else if (kind === 'css')   { HOST.style.setProperty(key, val); }
    else if (kind === 'tune')  { window.GA_TUNE[key] = +val; if (window.GA_REPLACE) window.GA_REPLACE(); }
    else if (kind === 'bloom') { bloom[key] = +val; writeBloom(); }
    else if (kind === 'fill')  { fill.a = +val; writeFill(); }
  }

  function current(kind, key, dflt) {
    if (kind === 'attr')  return parseFloat(node.getAttribute(key));
    if (kind === 'css')   return parseFloat(getComputedStyle(HOST).getPropertyValue(key)) || dflt;
    if (kind === 'tune')  return window.GA_TUNE[key];
    if (kind === 'bloom') return bloom[key];
    if (kind === 'fill')  return fill.a;
    return 0;
  }

  /* --- panel ------------------------------------------------------------- */
  function build() {
    node = document.querySelector(BASE);
    if (!node) return;

    panel = mk('div', [
      'position:fixed;right:0;top:0;bottom:0;width:330px;z-index:99999',
      'background:rgba(10,10,10,.94);border-left:1px solid #2a2a2a',
      'font:11px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:#bbb',
      'overflow-y:auto;padding:10px 12px 40px;box-sizing:border-box',
      '-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)'
    ].join(';'));

    var head = mk('div', 'display:flex;align-items:center;justify-content:space-between;margin:0 0 10px');
    head.appendChild(mk('b', 'color:#fff;font-size:11px;letter-spacing:.06em', 'GLASSET'));
    var g = mk('span', 'color:#666', 'G to hide');
    head.appendChild(g);
    panel.appendChild(head);

    SPEC.forEach(function (s) {
      if (s[0] === 'h') {
        panel.appendChild(mk('div',
          'margin:14px 0 6px;color:#fff;font-size:10px;letter-spacing:.09em;' +
          'border-bottom:1px solid #262626;padding-bottom:4px', s[1]));
        return;
      }
      if (s[0] === 'fillc') {
        var rowc = mk('div', 'display:flex;align-items:center;gap:8px;margin:5px 0');
        rowc.appendChild(mk('label', 'flex:0 0 74px;color:#999', s[1]));
        var ci = document.createElement('input');
        ci.type = 'color'; ci.value = fill.c;
        ci.style.cssText = 'flex:1;height:20px;background:#111;border:1px solid #333;padding:0';
        ci.oninput = function () { fill.c = ci.value; writeFill(); };
        rowc.appendChild(ci);
        panel.appendChild(rowc);
        return;
      }

      var kind = s[0], label = s[1], key = s[2],
          min = s[3], max = s[4], step = s[5], dflt = s[6];

      var row = mk('div', 'display:flex;align-items:center;gap:6px;margin:5px 0');
      row.appendChild(mk('label', 'flex:0 0 74px;color:#999', label));

      var sl = document.createElement('input');
      sl.type = 'range'; sl.min = min; sl.max = max; sl.step = step;
      sl.style.cssText = 'flex:1 1 auto;min-width:70px;accent-color:#2C76FF;height:14px;margin:0';

      var nb = document.createElement('input');
      nb.type = 'number'; nb.step = step;
      nb.style.cssText = 'flex:0 0 58px;background:#141414;border:1px solid #303030;' +
                         'color:#eee;font:inherit;padding:2px 4px;border-radius:2px';

      var v = current(kind, key, dflt);
      if (isNaN(v)) v = dflt != null ? dflt : min;
      v = Math.round(v * 1e4) / 1e4;   // 0.20258103241296518 helps nobody
      sl.value = v; nb.value = v;

      sl.oninput = function () { nb.value = sl.value; apply(kind, key, sl.value); };
      nb.oninput = function () { sl.value = nb.value; apply(kind, key, nb.value); };

      row.appendChild(sl); row.appendChild(nb);
      panel.appendChild(row);
      rows.push({ kind: kind, key: key, label: label, nb: nb });
    });

    var btn = mk('button', 'margin-top:16px;width:100%;padding:7px;background:#1b1b1b;' +
      'border:1px solid #383838;color:#ddd;font:inherit;cursor:pointer;border-radius:3px',
      'copy all values');
    btn.onclick = function () {
      var out = rows.map(function (r) { return r.label + ' = ' + r.nb.value; }).join('\n')
              + '\nfill colour = ' + fill.c;
      navigator.clipboard.writeText(out).then(function () {
        btn.textContent = 'copied'; setTimeout(function () { btn.textContent = 'copy all values'; }, 900);
      }, function () { console.log(out); btn.textContent = 'see console'; });
    };
    panel.appendChild(btn);

    document.body.appendChild(panel);
    writeFill();

    addEventListener('keydown', function (e) {
      if (e.key === 'g' || e.key === 'G') {
        if (/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '')) return;
        panel.style.display = panel.style.display === 'none' ? '' : 'none';
      }
    });
  }

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', build);
  else build();
})();
