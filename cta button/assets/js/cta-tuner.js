/* ============================================================================
   CTA TUNER — press T.

   Live sliders over CTA_SILK.P. Every parameter in the material is a guess
   until it has been looked at on the real plate at the real size, and guessing
   through an edit-reload cycle is how you end up shipping the first plausible
   value instead of the right one. Hit "copy P" when it looks right and paste
   the block back over the defaults in cta-shader.js.

   The energy override at the bottom holds the button in its hover state without
   the pointer, which is the only way to judge the chaos while also looking at
   the sliders.
   ==========================================================================*/
(function () {
  'use strict';

  var SPEC = [
    ['field'],
    ['scale',      0.5,  8,    0.01],
    ['speed',      0,    1.2,  0.005],
    ['phaseOff',   0,    20,   0.05],
    ['warp',       0,    3,    0.01],
    ['contrast',   0,    1.5,  0.01],
    ['lift',      -0.4,  0.4,  0.005],
    ['spread',     0.2,  6,    0.02],
    ['lumCap',     0.05, 0.6,  0.005],
    ['lumCapFree', 0.05, 1.0,  0.005],
    ['safePad',    0,    30,   0.5],

    ['sheen'],
    ['bump',       0,    0.2,  0.001],
    ['lightAng',   0,    6.283, 0.01],
    ['lightZ',     0.05, 2,    0.01],
    ['anisoT',     1.0,  8,    0.05],
    ['sheenPow',   0.5,  24,   0.1],
    ['sheenGain',  0,    3,    0.01],
    ['glintPow',   4,    240,  1],
    ['glintGain',  0,    1.5,  0.01],

    ['ratios'],
    ['r0',         0,    1,    0.005],
    ['r1',         0,    1,    0.005],
    ['r2',         0,    1,    0.005],
    ['blend',      0.005,0.3,  0.005],

    ['glass edge'],
    ['edgeW',      0,    40,   0.5],
    ['edgeFlat',   0,    1,    0.01],
    ['edgeDark',   0,    1,    0.01],
    ['edgeAlpha',  0,    1,    0.01],

    ['hover'],
    ['hoverWarp',  0,    6,    0.01],
    ['hoverSpeed', 1,    10,   0.05],
    ['hoverBump',  1,    6,    0.02],
    ['hoverGlint', 1,    8,    0.02],
    ['hoverOct',   0,    2,    0.01],
    ['hoverPull',  0,    1,    0.01],
    ['riseMs',     40,   1200, 10],
    ['fallMs',     40,   2000, 10]
  ];

  function boot() {
    if (!window.CTA_SILK) return;
    var P = window.CTA_SILK.P;

    var el = document.createElement('div');
    el.className = 'tuner';
    var html = '<h4>cta silk</h4>';

    SPEC.forEach(function (s) {
      if (s.length === 1) { html += '<div class="grp">' + s[0] + '</div>'; return; }
      var k = s[0];
      html += '<div class="row">' +
                '<label for="t_' + k + '">' + k + '</label>' +
                '<input id="t_' + k + '" type="range" min="' + s[1] + '" max="' + s[2] +
                       '" step="' + s[3] + '" value="' + P[k] + '">' +
                '<output id="o_' + k + '">' + P[k] + '</output>' +
              '</div>';
    });

    html += '<div class="grp">preview</div>' +
            '<div class="row">' +
              '<label for="t_energy">energy</label>' +
              '<input id="t_energy" type="range" min="-1" max="1" step="0.01" value="-1">' +
              '<output id="o_energy">auto</output>' +
            '</div>' +
            '<button id="t_copy">copy P</button>' +
            '<div class="hint">T closes. energy -1 = follow the pointer.</div>';

    el.innerHTML = html;
    document.body.appendChild(el);

    SPEC.forEach(function (s) {
      if (s.length === 1) return;
      var k = s[0];
      var inp = el.querySelector('#t_' + k), out = el.querySelector('#o_' + k);
      inp.addEventListener('input', function () {
        P[k] = parseFloat(inp.value);
        out.textContent = P[k];
      });
    });

    /* Energy override. -1 hands control back to the pointer; anything >=0 pins
       it, so the chaos can be held still and looked at. */
    var eInp = el.querySelector('#t_energy'), eOut = el.querySelector('#o_energy');
    eInp.addEventListener('input', function () {
      var v = parseFloat(eInp.value);
      window.CTA_SILK.instances.forEach(function (i) {
        i.energyOverride = (v < 0) ? null : v;
      });
      eOut.textContent = (v < 0) ? 'auto' : v.toFixed(2);
    });

    el.querySelector('#t_copy').addEventListener('click', function () {
      var lines = ['  var P = {'];
      SPEC.forEach(function (s) {
        if (s.length === 1) { lines.push('    /* ' + s[0] + ' */'); return; }
        lines.push('    ' + s[0] + ': ' + P[s[0]] + ',');
      });
      lines.push('  };');
      var txt = lines.join('\n').replace(/,\n  \};/, '\n  };');
      if (navigator.clipboard) { navigator.clipboard.writeText(txt); }
      console.log(txt);
      var b = el.querySelector('#t_copy');
      b.textContent = 'copied — also in console';
      setTimeout(function () { b.textContent = 'copy P'; }, 1400);
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 't' && ev.key !== 'T') return;
      var a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      el.classList.toggle('on');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
