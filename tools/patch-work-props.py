# -*- coding: utf-8 -*-
import sys
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ed import edit, report

F = 'assets/js/work.js'

# ---- 1. the refs, beside the ones the exit already keeps -------------------
edit(F,
"""  var exitEl  = document.getElementById('wkExit');
  var gridEl  = col.querySelector('.work__grid');
  var glowEl  = col.querySelector('.work__glow');""",
"""  var exitEl  = document.getElementById('wkExit');
  var gridEl  = col.querySelector('.work__grid');
  var glowEl  = col.querySelector('.work__glow');
  /* THE SMALLEST ELEMENT THAT READS EACH VALUE.
     A custom property is inherited, so setProperty on #wkCol invalidates the
     computed style of the whole work column — the device, the CRT grid, the
     three glow plates, every item, the cards — and setProperty on
     documentElement invalidates the entire document. Both were happening every
     frame of the longest band on the page. Measured across a full-page scroll,
     moving section 2's five writes off the stage in offerings.js halved
     RecalcStyleDuration on its own (2.99 s -> 1.78 s); these are the same fix
     applied to work's own writes, and each value now goes to the one element
     whose rule names it:
         --px-zoom  -> .work__seed__img   (work.css:348)
         --px-dark  -> .work__seed__veil  (work.css:363)
         --px-floor -> #pxmask            (work.css:442)
         --px-alpha -> #pxmask            (work.css:447)
         --wk-shut  -> .work__glow        (work.css:598, 625, 627, 636)
         --wk-dev-s -> .work__dev         (work.css:455, 494) - .work__devclip is
                                           inside it, so inheritance reaches it
         --wk-par   -> #wkContent, #wkCons (work.css:793, 129)
     #pxmask is a SIBLING of the column rather than a descendant, which is what
     put --px-floor on the root in the first place; on the plate itself the
     reach is not in question and the invalidation is one childless element. */
  var pxMaskEl = document.getElementById('pxmask');
  var pxImgEl  = document.querySelector('.work__seed__img');
  var pxVeilEl = document.querySelector('.work__seed__veil');""",
     '1 refs')

# ---- 2. --px-zoom, --px-dark ----------------------------------------------
edit(F,
"""    col.style.setProperty('--px-zoom',
      (K.envZoom - (K.envZoom - 1) * raw * amt).toFixed(5));""",
"""    if (pxImgEl) pxImgEl.style.setProperty('--px-zoom',
      (K.envZoom - (K.envZoom - 1) * raw * amt).toFixed(5));""",
     '2 px-zoom')

edit(F,
"""    col.style.setProperty('--px-dark', (raw * ENV_DARK * amt).toFixed(4));""",
"""    if (pxVeilEl) pxVeilEl.style.setProperty('--px-dark', (raw * ENV_DARK * amt).toFixed(4));""",
     '3 px-dark')

# ---- 3. --px-floor, --px-alpha, off documentElement ------------------------
edit(F,
"""    /* ON THE ROOT, not on the column. The plate is a SIBLING of `.work__col`
       inside the stage, so a custom property set on the column cannot reach it
       — custom properties inherit down, and there is no path. --sec2-y, which
       the plate's own top is written against, lives on the root for the same
       reason. (--px-zoom and --px-dark stay on the column because the photo and
       the veil genuinely are inside it.) */
    docEl.style.setProperty('--px-floor', (fY + 120).toFixed(1) + 'px');
    docEl.style.setProperty('--px-alpha', fa.toFixed(4));""",
"""    /* ON THE PLATE ITSELF. This used to go on documentElement, for a real
       reason — the plate is a SIBLING of `.work__col` inside the stage, so a
       property set on the column cannot reach it, and custom properties only
       inherit downward. But the root is the largest possible target: every
       write invalidated the computed style of the whole document, once a frame,
       for two numbers one childless <i> consumes. On the plate the reach is not
       in question and the invalidation is one element. --sec2-y reached it the
       same way and is now written the same way, in offerings.js. */
    if (pxMaskEl) {
      pxMaskEl.style.setProperty('--px-floor', (fY + 120).toFixed(1) + 'px');
      pxMaskEl.style.setProperty('--px-alpha', fa.toFixed(4));
    }""",
     '4 px-floor / px-alpha')

# ---- 4. --wk-shut ---------------------------------------------------------
edit(F,
"""    col.style.setProperty('--wk-shut', open.toFixed(4));""",
"""    if (glowEl) glowEl.style.setProperty('--wk-shut', open.toFixed(4));""",
     '5 wk-shut write')

edit(F,
"""      col.style.removeProperty('--wk-shut');""",
"""      if (glowEl) glowEl.style.removeProperty('--wk-shut');""",
     '6 wk-shut hand-back')

# ---- 5. --wk-dev-s -------------------------------------------------------
edit(F,
"""  function pose(s) { col.style.setProperty('--wk-dev-s', s); }""",
"""  function pose(s) { if (devEl) devEl.style.setProperty('--wk-dev-s', s); }""",
     '7 wk-dev-s')

# ---- 6. --wk-par, and --wk-rel which nothing reads -----------------------
edit(F,
"""    var par = parAt();
    col.style.setProperty('--wk-par', par.toFixed(2) + 'px');""",
"""    var par = parAt();
    /* TWO ELEMENTS, NOT THE COLUMN. work.css:129 and :793 are the only rules
       that name it — .wcons and .work__content — and they are siblings, so
       there is no ancestor to put it on that is smaller than the column. */
    var parPx = par.toFixed(2) + 'px';
    if (contentEl) contentEl.style.setProperty('--wk-par', parPx);
    if (consEl)    consEl.style.setProperty('--wk-par', parPx);""",
     '8 wk-par')

edit(F,
"""    var rp = relP();
    col.style.setProperty('--wk-rel', rp.toFixed(4));""",
"""    var rp = relP();
    /* --wk-rel is NOT written. Nothing in any stylesheet reads it — the release
       progress reaches CSS through the opacity and visibility writes below, and
       WK.state() reports `relP` from the same call. A per-frame setProperty on
       the whole work column for a value with no consumer is the most expensive
       possible no-op. */""",
     '9 wk-rel dropped')

# ---- 7. THE HAND-BACK. Every write above has a matching removeProperty in
#         setEnv's e<=0 branch, and they were left pointing at the old targets.
#         Moving a write without moving its removal leaves the last non-zero
#         value stuck on the new element forever after the beat closes: the
#         seed photo would stay receded and the veil stay dark for the rest of
#         the page. Same elements, same order, same discipline. -----------
edit(F,
"""      col.style.removeProperty('--px-zoom');
      col.style.removeProperty('--px-dark');""",
"""      if (pxImgEl)  pxImgEl.style.removeProperty('--px-zoom');
      if (pxVeilEl) pxVeilEl.style.removeProperty('--px-dark');""",
     '10 px-zoom / px-dark hand-back')

edit(F,
"""      docEl.style.removeProperty('--px-floor');
      docEl.style.removeProperty('--px-alpha');""",
"""      if (pxMaskEl) {
        pxMaskEl.style.removeProperty('--px-floor');
        pxMaskEl.style.removeProperty('--px-alpha');
      }""",
     '11 px-floor / px-alpha hand-back')

report()
