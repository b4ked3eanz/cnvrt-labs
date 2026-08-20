/* ============================================================================
   THE CTA'S INTERNAL SHADER — LIVE CONTROLS. Shift+W.

   Sliders over `CTA_SILK.P` and colour wells over `CTA_SILK.PAL`. Every
   parameter in that material is a guess until it has been looked at on the real
   plate at the real size, and guessing through an edit-reload cycle is how you
   end up shipping the first plausible value instead of the right one.

   SHIFT+W AND NOT W, and not T either. `t` is a letter people type; the lab
   page could get away with a bare key because it had one button and no forms,
   and this page has an email field in the hero and a whole side panel. A
   modified chord cannot be produced by typing. `T` is also already spoken for
   in spirit — tuner.js owns G for section 2's glass asset — so the two panels
   answer to different chords and carry different classes (`.ctuner` here,
   `.tuner` there), because two panels sharing a class means whichever
   stylesheet loads last decides what both look like.

   DEV-ONLY IN THE SAME SENSE tuner.js IS: delete the one <script> tag in
   index.html and nothing about the page changes, because there is no value
   that lives only in this file. Every control writes to something the shader
   reads on the next frame anyway.

   THE PALETTE IS EDITABLE HERE TOO, and that is the point of it as much as the
   floats are. `cta button/README.md` records the reason at length: the
   difference between a muted tan and a saturated amber of the SAME hue is the
   difference between "dirty" and "vibrant", and no amount of tuning the field
   fixes a stop that is the wrong colour. The five come from
   `python tools/ctapal.py <image>` and this is where they get judged.
   ==========================================================================*/
(function () {
  'use strict';

  /* name, min, max, step. A bare [name] is a group heading. */
  var SPEC = [
    ['field'],
    ['scale',      0.5,  8,     0.01],
    ['speed',      0,    1.2,   0.005],
    ['phaseOff',   0,    20,    0.05],
    ['warp',       0,    3,     0.01],
    ['contrast',   0,    1.5,   0.01],
    ['lift',      -1.2,  1.2,   0.005],
    ['spread',     0.2,  6,     0.02],

    ['ramp — where each stop ends'],
    ['r0',         0,    1,     0.005],
    ['r1',         0,    1,     0.005],
    ['r2',         0,    1,     0.005],
    ['r3',         0,    1,     0.005],
    ['blend',      0.005, 0.3,  0.005],

    ['sheen — the light in the ramp'],
    ['bump',       0,    2,     0.005],
    ['lightAng',   0,    6.283, 0.01],
    ['lightZ',     0.05, 2,     0.01],
    ['anisoT',     1.0,  8,     0.05],
    ['sheenPow',   0.5,  24,    0.1],
    ['sheenGain',  0,    3,     0.01],
    ['glintPow',   4,    240,   1],
    ['glintGain',  0,    1.5,   0.01],

    ['legibility — a floor, not a taste'],
    ['lumCap',     0.05, 0.6,   0.005],
    ['lumCapFree', 0.05, 1.0,   0.005],
    ['safePad',    0,    30,    0.5],

    ['glass edge'],
    ['edgeW',      0,    40,    0.5],
    ['edgeFlat',   0,    1,     0.01],
    ['edgeDark',   0,    1,     0.01],
    ['edgeAlpha',  0,    1,     0.01],

    ['hover — values AT FULL ENERGY'],
    ['hoverWarp',  0,    6,     0.01],
    ['hoverSpeed', 1,    10,    0.05],
    ['hoverBump',  1,    6,     0.02],
    ['hoverGlint', 1,    8,     0.02],
    ['hoverOct',   0,    2,     0.01],
    ['hoverPull',  0,    1,     0.01],
    ['riseMs',     40,   1200,  10],
    ['fallMs',     40,   2000,  10]
  ];

  var STOPS = ['c0', 'c1', 'c2', 'c3', 'c4'];

  function hex(a) {
    return '#' + a.map(function (v) {
      v = Math.round(Math.max(0, Math.min(255, v)));
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }
  function unhex(h) {
    var n = parseInt(String(h).replace('#', ''), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }

  /* EVERY INSTANCE, NOT THE MODULE DEFAULT — and this is the difference
     between a panel that works and one that looks like it does.

     `paramsFor(host)` in cta-shader.js CLONES P for any element carrying
     `data-p`, so that a sweep page can put a whole parameter grid on one
     screen. All three of this page's CTAs carry one — ratios, a phase offset —
     so all three read a clone, and a slider that wrote only to
     `CTA_SILK.P` was editing an object nothing on the page had ever looked at.
     Nothing moved, and nothing said why.

     So every write goes to the module default AND to each live instance. The
     default matters because "copy P" pastes it back over the shipped block;
     the instances are what you are actually looking at. */
  /* THE RAMP JOINED THE PALETTE ON THE PER-BUTTON SIDE OF THE LINE.

     It started shared, on the reasoning that r0..r3 are cuts through the ramp
     rather than colours, so a button taking a different palette should still
     take the same bands. That held right up until two buttons were tuned in
     one sitting and the second one's cuts silently replaced the first's — the
     two copied blocks came back differing ONLY in r0..r3, which is not two
     saved states, it is one slider read twice.

     A cut is only meaningful against the palette it is cutting. Five stops
     whose shares should be 27/2/15/25/31 on one plate and 13/26/34/-2/29 on
     another are not the same material wearing two coats; they are two
     materials. So the ramp follows the colour and everything else — the field,
     the sheen, the edge, the hover curve — stays shared. */
  var PER_CTA = { r0: 1, r1: 1, r2: 1, r3: 1, blend: 1, phaseOff: 1 };

  function writeP(k, v) {
    if (PER_CTA[k]) {
      var i = inst();
      if (i && i.P) i.P[k] = v;
      return;
    }
    window.CTA_SILK.P[k] = v;
    window.CTA_SILK.instances.forEach(function (i2) { if (i2.P) i2.P[k] = v; });
  }
  /* COLOUR IS PER-CTA, EVERYTHING ELSE IS SHARED, and that split is the whole
     shape of this panel.

     The five stops are the one thing that legitimately differs per button —
     each sits on its own plate, and tools/ctapal.py derives a different set for
     each. Every float in P is a property of the MATERIAL: warp, spread, the
     sheen lobe, the hover curve. Tuning those on one button and not the others
     gives you three different materials wearing three palettes, which is not a
     design, it is drift. So the sliders go everywhere and the wells go to the
     selected one only.

     Left/Right selects. Arrows and not a dropdown because the point is to flick
     between two buttons while looking at one slider, and a select steals focus
     from the range you are dragging. */
  var sel = 0;
  function inst() { return window.CTA_SILK.instances[sel]; }
  function label(i) {
    var c = String(i.host.className).split(/\s+/)[0] || i.host.tagName.toLowerCase();
    return c.replace(/^(topnav|footer|offerings)__/, '$1 ');
  }
  function writeStop(k, c) {
    var i = inst();
    if (i && i.setStop) i.setStop(k, c);
  }

  function boot() {
    if (!window.CTA_SILK) return;
    /* the panel shows what the FIRST instance is running, for the same reason:
       the module default may be nothing anybody is looking at */
    var P = (window.CTA_SILK.instances[0] && window.CTA_SILK.instances[0].P)
            || window.CTA_SILK.P;
    var PAL = (window.CTA_SILK.instances[0] && window.CTA_SILK.instances[0].PAL)
            || window.CTA_SILK.PAL;

    var el = document.createElement('div');
    el.className = 'ctuner';
    var html = '<h4>cta silk &mdash; shift+w</h4>';

    html += '<div class="grp">palette — <span id="c_which"></span> &nbsp;←/→</div>';
    STOPS.forEach(function (k) {
      html += '<div class="row">' +
                '<label for="c_' + k + '">' + k + '</label>' +
                '<input id="c_' + k + '" type="color" value="' + hex(PAL[k] || PAL.c3) + '">' +
                '<output id="oc_' + k + '">' + hex(PAL[k] || PAL.c3).slice(1) + '</output>' +
              '</div>';
    });

    SPEC.forEach(function (s) {
      if (s.length === 1) { html += '<div class="grp">' + s[0] + '</div>'; return; }
      var k = s[0];
      html += '<div class="row">' +
                '<label for="t_' + k + '" title="' + k + '">' + k + '</label>' +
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
            '<button id="t_copy">copy P + PAL</button>' +
            '<div class="hint">shift+w closes. energy -1 follows the pointer.</div>';

    el.innerHTML = html;
    document.body.appendChild(el);

    /* THE PANEL IS NOT A SCROLL SURFACE FOR THE PAGE. Every driver on this page
       reads SY, and a wheel over a 274px column inside a 1080px viewport would
       otherwise carry the whole document while you are trying to read a slider.
       Not preventDefault unconditionally — the panel is taller than the screen
       and has to scroll ITSELF — so the default is only eaten at the ends. */
    el.addEventListener('wheel', function (e) {
      var atTop = el.scrollTop <= 0 && e.deltaY < 0;
      var atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
      if (atTop || atEnd) e.preventDefault();
      e.stopPropagation();
    }, { passive: false });

    SPEC.forEach(function (s) {
      if (s.length === 1) return;
      var k = s[0];
      var inp = el.querySelector('#t_' + k), out = el.querySelector('#o_' + k);
      inp.addEventListener('input', function () {
        var v = parseFloat(inp.value);
        writeP(k, v);
        out.textContent = v;
      });
    });

    /* THE COLOUR WELLS WRITE THROUGH TO GL, and they have to do it by hand.
       Everything in P is re-uploaded every frame because it is hover-reactive;
       the palette is uploaded ONCE at boot, which is correct for a value that
       never changes at runtime and is exactly why editing it needs this. */
    STOPS.forEach(function (k) {
      var inp = el.querySelector('#c_' + k), out = el.querySelector('#oc_' + k);
      inp.addEventListener('input', function () {
        writeStop(k, unhex(inp.value));
        out.textContent = inp.value.slice(1);
      });
    });

    /* Re-read the wells AND the per-button sliders from whichever CTA is
       selected. The shared ones are not re-read: they are identical on every
       instance by construction, so it would only ever show the same numbers. */
    function showSel() {
      var i = inst();
      if (!i) return;
      el.querySelector('#c_which').textContent = label(i) + '  (' + (sel + 1) + '/' +
        window.CTA_SILK.instances.length + ')';
      STOPS.forEach(function (k) {
        var c = i.PAL[k] || i.PAL.c3;
        el.querySelector('#c_' + k).value = hex(c);
        el.querySelector('#oc_' + k).textContent = hex(c).slice(1);
      });
      Object.keys(PER_CTA).forEach(function (k) {
        var s = el.querySelector('#t_' + k), o = el.querySelector('#o_' + k);
        if (!s) return;
        s.value = i.P[k];
        o.textContent = i.P[k];
      });
      /* A SELECTED BUTTON THAT IS OFF SCREEN IS NOT RUNNING. The
         IntersectionObserver in cta-shader.js stops the loop for anything out
         of view, which is right for a page and wrong while you are editing its
         colours — so the selected one draws a frame on every change whether or
         not anyone can see it. `once()` and not `start()`: leaving a loop
         running off screen is the thing the observer exists to prevent. */
      if (i.once) i.once();
    }
    showSel();

    /* Energy override. -1 hands control back to the pointer; anything >= 0 pins
       it, so the chaos can be held still and looked at while the sliders move. */
    var eInp = el.querySelector('#t_energy'), eOut = el.querySelector('#o_energy');
    eInp.addEventListener('input', function () {
      var v = parseFloat(eInp.value);
      window.CTA_SILK.instances.forEach(function (i) {
        i.energyOverride = (v < 0) ? null : v;
      });
      eOut.textContent = (v < 0) ? 'auto' : v.toFixed(2);
    });

    el.querySelector('#t_copy').addEventListener('click', function () {
      var CUR = (inst() && inst().P) || P;
      var lines = ['  var P = {'];
      SPEC.forEach(function (s) {
        if (s.length === 1) { lines.push('    /* ' + s[0] + ' */'); return; }
        lines.push('    ' + s[0] + ': ' + CUR[s[0]] + ',');
      });
      var CPAL = (inst() && inst().PAL) || PAL;
      lines.push('  };', '', '  /* ' + (inst() ? label(inst()) : '') + ' */',
                 '  var PAL = {');
      STOPS.forEach(function (k) {
        var c = CPAL[k] || CPAL.c3;
        lines.push('    ' + k + ': [0x' + hex(c).slice(1, 3) + ', 0x' + hex(c).slice(3, 5) +
                   ', 0x' + hex(c).slice(5, 7) + '],');
      });
      lines.push('  };');
      var txt = lines.join('\n').replace(/,\n(\s*)\};/g, '\n$1};');
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      console.log(txt);
      var b = el.querySelector('#t_copy');
      b.textContent = 'copied — also in console';
      setTimeout(function () { b.textContent = 'copy P + PAL'; }, 1400);
    });

    /* `event.code`, not `event.key`: with shift held, `key` is the SHIFTED
       character, so a layout where shift+w is not 'W' would never match. `code`
       is the physical key and is the same on every layout. */
    document.addEventListener('keydown', function (ev) {
      var a = document.activeElement;
      var typing = a && /^(TEXTAREA|SELECT)$/.test(a.tagName);

      if (ev.shiftKey && !ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.code === 'KeyW') {
        if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) &&
            a.type !== 'range' && a.type !== 'color') return;
        ev.preventDefault();
        el.classList.toggle('on');
        if (el.classList.contains('on')) showSel();
        return;
      }

      /* ←/→ ONLY WHILE THE PANEL IS OPEN, or the arrow keys stop scrolling the
         page for everybody. `ArrowLeft`/`ArrowRight` off `code`, so it is the
         physical key rather than whatever the layout produces. */
      if (!el.classList.contains('on') || typing) return;
      if (ev.code !== 'ArrowLeft' && ev.code !== 'ArrowRight') return;
      var n = window.CTA_SILK.instances.length;
      if (!n) return;
      ev.preventDefault();
      sel = (sel + (ev.code === 'ArrowRight' ? 1 : n - 1)) % n;
      showSel();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
