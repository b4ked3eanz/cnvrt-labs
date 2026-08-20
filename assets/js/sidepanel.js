/* ========================================================= THE SIDE PANEL ===
   Figma 984:2879. Opens from the nav's leftmost glyph. The geometry, the probe
   corrections and every colour are in assets/css/sidepanel.css; this file owns
   the four things that cannot be expressed there — the ring buffer, the cursor
   velocity, which item is active, and the jump.

   THE LIST IS THE WORK SECTION'S OWN ITEMS. The file draws six placeholder
   names (Abacor, Bland AI, Nurix, Vartha, Kodeus, Thesys); this reads
   `window.WK.ITEMS`, so the panel cannot drift from the section it indexes. If
   a case study is added to work.js it is in here on the next reload with no
   second list to remember to update.

   ======================================================= THE RING BUFFER ====

   Six items at a 108 pitch is a 648px cycle, and the viewport is 736 — LONGER
   than one cycle, which is why the file draws thirteen rows for six names and
   why `Thesys` appears in it twice. That is not padding, it is the arithmetic:

       ROWS >= (CYCLE + VIEW) / PITCH  =  (648 + 736) / 108  =  12.81  ->  13

   Slot k is placed at k * PITCH once and NEVER MOVES, and it always shows
   ITEMS[k % N]. The whole lane is then translated by -(s mod CYCLE). Because
   the content repeats every N slots and the translate wraps on exactly that
   period, the seam lands where the picture is already identical.

   THE POINT OF DOING IT THAT WAY: nothing is ever re-parented, re-ordered or
   re-written. A ring buffer that reassigns each slot's text as it wraps repaints
   all thirteen rows every 108px of travel — twenty-six text nodes at once, about
   thirteen times a second at the top speed below. Here the only thing that
   changes per frame is one transform on two lanes, which is a compositor move.
   ========================================================================== */
(function () {
  'use strict';

  var panel = document.getElementById('sidePanel');
  var openBtn = document.getElementById('navMenu');
  if (!panel || !openBtn) return;

  var listEl = panel.querySelector('.sp__list');
  var markEl = panel.querySelector('.sp__marker');
  var closeEl = panel.querySelector('.sp__close');
  if (!listEl || !markEl || !closeEl) return;

  /* ---------------------------------------------------------------- knobs ---
     Live-tunable in the same shape work.js and offerings.js use, so a value
     poked from the console takes effect on the next frame. */
  var K = window.SP_TUNE = window.SP_TUNE || {};
  function knob(k, v) { if (K[k] == null) K[k] = v; }

  knob('pitch', 108);   /* 84 row + 24 gap. Both are the file's. */
  knob('view',  736);   /* 990:3071's own height */
  knob('rowH',  84);    /* 10 + 64 + 10 */

  /* THE CURSOR VELOCITY. The brief asks for
         v = sign * ((|dy| - dead) / (half - dead))^2 * vmax
     and the SQUARE is the whole design: linear, the list lurches the instant
     the pointer leaves the dead zone and there is no slow speed to be had at
     all, because the usable band is only ~290px wide. Squared, the first third
     of that band spends itself getting to a ninth of vmax. */
  knob('dead',  70);    /* px either side of centre where nothing moves */
  knob('vmax', 1500);   /* px/s at the very edge of the viewport */

  /* AND A NORMAL SCROLL BESIDE IT. The cursor velocity above is the file's own
     idea and it is kept, but it was the ONLY way to move the list: the wheel
     was swallowed whole so the page could not move under the glass, which left
     a list you could not scroll with the one gesture everybody reaches for
     first. 1:1 with the wheel, so it feels like every other list on the
     machine; the velocity still runs underneath it and the two simply add. */
  knob('wheel', 1);
  /* px of travel before a pointerdown counts as a drag rather than a click. Any
     smaller and a hand that moves two pixels on the way to a click loses the
     jump; any larger and a short flick reads as a click on whatever it landed
     on. */
  knob('dragSlop', 6);

  knob('stagger', 45);  /* ms between rows on open */

  var ITEMS = (window.WK && window.WK.ITEMS) || [];
  var N = ITEMS.length;
  if (!N) return;

  var CYCLE = N * K.pitch;
  /* floor + 1, not ceil: covering a span of (CYCLE + VIEW) needs one more row
     than the number of whole pitches in it, and that is true whether or not the
     division comes out even. (648 + 736) / 108 is 12.81, so 13 — which is
     exactly the number of rows the file draws, and the check that the file's
     thirteen are the ring buffer rather than an arbitrary amount of padding. */
  var ROWS  = Math.floor((CYCLE + K.view) / K.pitch) + 1;

  /* ------------------------------------------------------------- THE LANES --
     Two copies of one list. The sharp one is the real thing — real buttons,
     real labels, in the tab order. The soft one is a clone that exists only to
     be 14px out of focus behind it, so it is aria-hidden and every control in
     it is taken out of the tab order by hand: `aria-hidden` alone does not do
     that, and a focusable node inside an aria-hidden subtree is exactly the
     combination screen readers report as broken. */
  var laneSharp = document.createElement('div');
  laneSharp.className = 'sp__lane sp__lane--sharp';

  var slots = [];                       /* the sharp rows, by slot */

  for (var k = 0; k < ROWS; k++) {
    var item = ITEMS[k % N];
    var row = document.createElement('button');
    row.className = 'sp__row';
    row.type = 'button';
    row.style.top = (k * K.pitch) + 'px';
    row.setAttribute('data-i', String(k % N));

    var hit = document.createElement('span');
    hit.className = 'sp__hit';
    /* order matters and it is the file's own: the two blurred copies are
       BEHIND the pill (990:3076/3078 sit under 990:3073), the pill is behind
       the label. z-index carries it; the DOM order agrees so the two cannot
       disagree if a z-index is ever dropped. */
    hit.innerHTML =
      '<i class="sp__bloom sp__bloom--b"></i>' +
      '<i class="sp__bloom sp__bloom--a"></i>' +
      '<i class="sp__pill" data-squircle="4" data-smoothing="1"></i>';

    var name = document.createElement('span');
    name.className = 'sp__name';
    name.textContent = item.brand;
    hit.appendChild(name);

    var idx = document.createElement('span');
    idx.className = 'sp__idx';
    /* 001-based, so `cnvrt` reads 001 and `Higgsfield` reads 006. The file
       shows `001` on its THIRD row, which is a placeholder rather than a rule —
       there is no numbering in it that 001 on row three could be consistent
       with. */
    idx.textContent = '00' + ((k % N) + 1);

    row.appendChild(hit);
    row.appendChild(idx);
    laneSharp.appendChild(row);
    slots.push(row);
  }

  var laneSoft = laneSharp.cloneNode(true);
  laneSoft.className = 'sp__lane sp__lane--soft';
  laneSoft.setAttribute('aria-hidden', 'true');
  var softSlots = laneSoft.querySelectorAll('.sp__row');
  for (var i = 0; i < softSlots.length; i++) {
    softSlots[i].tabIndex = -1;
    softSlots[i].disabled = true;
  }

  /* the sharp lane goes inside a STATIC wrapper that carries the mask — see the
     note on `.sp__band`. The mask cannot ride the same element as the ring's
     transform or the plane of focus travels with the rows instead of with the
     viewport. */
  var band = document.createElement('div');
  band.className = 'sp__band';
  band.appendChild(laneSharp);

  listEl.appendChild(laneSoft);          /* under, out of focus */
  listEl.appendChild(band);              /* over, sharp through the middle */

  /* THE SQUIRCLES ARE SOLVED ON OPEN, NOT HERE, AND THAT IS NOT AN OVERSIGHT.

     squircle.js solves the path from the element's MEASURED box, and the pill
     is `inset: 0` on a span whose width is the label's text — so it has no size
     of its own until the label has one. This panel starts `hidden`, which is
     `display: none`, and a node inside it measures 0x0: solved now, every pill
     gets an empty path and the active row renders with no pill at all. The same
     trap shader.js:1512 records for a retired canvas ("hidden canvases measure
     0"). Solved in setOpen() instead, on the frame the panel is laid out.

     The close button would survive being solved here — it is a fixed 28x28 —
     but doing half of them in one place and half in another is how the next
     person concludes the rule is something else. */
  /* ------------------------------------------------------------- fitWidth ---
     THE FILE'S 406 IS A CROP ONCE THE LIST IS THE REAL ITEMS.

     984:2879 solves its 444 column and 406 list against the six names drawn in
     it, none of which is long. The names this panel actually shows come from
     work.js — that was decided before any of it was built — and `Superreach`
     alone sets at 437.9px at OT Marmo 64. With the row's 24 inset and the
     pill's 14 a side it wanted about 510, so it was cut mid-word and
     `Higgsfield`'s `001` was clipped off the edge.

     Measured rather than typed: a case study with a longer name is one commit
     away, and a literal here would put the crop straight back. `scrollWidth`
     rather than `offsetWidth` because the row is already clipped by the list —
     offsetWidth would report the crop as the answer.

     Never NARROWER than the file, so short lists still get the drawn box. */
  var RIGHT_PAD = 12;                  /* so the longest name is not flush */
  function fitWidth() {
    var wide = 0;
    for (var m = 0; m < ROWS; m++) {
      var w = slots[m].scrollWidth;
      if (w > wide) wide = w;
    }
    if (!wide) return;                 /* not laid out yet — see setOpen */
    var listw = Math.max(406, Math.ceil(24 + wide + RIGHT_PAD));
    panel.style.setProperty('--sp-listw', listw + 'px');
    panel.style.setProperty('--sp-colw', (15 + listw) + 'px');
  }

  function solveSquircles() {
    if (!window.CNVRT_SQUIRCLE) return;
    var q = panel.querySelectorAll('[data-squircle]');
    for (var m = 0; m < q.length; m++) window.CNVRT_SQUIRCLE.apply(q[m]);
  }
  /* and again when the real faces land, because they change every label's width
     and therefore every pill's box. squircle.js does this for the document; the
     panel is not in the document's measurable part when it fires. */
  if (document.fonts && document.fonts.ready)
    document.fonts.ready.then(function () { if (open) { fitWidth(); solveSquircles(); } });
  /* and on resize, because squircle.js re-solves its own paths there and would
     otherwise be solving them against a width nothing had re-measured. */
  addEventListener('resize', function () { if (open) { fitWidth(); solveSquircles(); } },
                   { passive: true });

  /* ------------------------------------------------------------ THE SCROLL --
     `s` is the list's own offset in px, unbounded in both directions. Nothing
     clamps it — the list is a ring and there is no end to reach. */
  var s = 0, vel = 0, ptrY = null, raf = 0, lastT = 0;
  var open = false, activeIdx = 0, lastWrap = -1, lastMark = '';

  function writeLane() {
    /* ONE modulo, written once, read by both lanes through a custom property.
       Two style writes would be two chances for the copies to land a frame
       apart, and 14px of blur is exactly wide enough to show it. */
    var wrap = s % CYCLE;
    if (wrap < 0) wrap += CYCLE;
    /* to two decimals: this is a composited transform, and the site's own
       lesson (offerings.js:168, nav.js:61) is that WHOLE pixels matter for
       crisp glyphs on a promoted layer. The list is type at 64px and moving,
       where resampling is invisible, so it keeps the sub-pixel smoothness —
       the nav's counter is 16px type at rest, which is the opposite case. */
    if (Math.abs(wrap - lastWrap) < 0.01) return;
    lastWrap = wrap;
    listEl.style.setProperty('--sp-y', (-wrap).toFixed(2) + 'px');
  }

  /* WHERE ITEM i IS ON SCREEN RIGHT NOW, AND WHICH OF ITS COPIES.

     THE VIEWPORT IS LONGER THAN THE CYCLE — 736 against 648 — so the active
     item is on screen TWICE for most of the ring's travel. That is not an edge
     case to guard, it is the normal state, and the file's own render shows it:
     `Thesys` appears in it twice. So "the marker tracks the active row" has to
     answer WHICH row, every frame, and the answer has to be stable.

     Nearest-to-the-middle alone is not stable. Measured with the ring at rest
     and `cnvrt` active, its two copies sat at 326 and -322 against a middle of
     368 — four pixels apart in distance — so the marker chose the lower one,
     and the smallest drift would have flipped it 648px up the ruler between one
     frame and the next.

     So the choice is LATCHED. `markJ` is which repeat of the item the marker is
     riding, in the infinite list's own numbering, and it is only re-taken when
     that repeat has actually left the box. Re-taking then is free: the copy
     going off one end and the copy arriving at the other are the same picture,
     so there is nothing to see at the handover. */
  var markJ = null;

  function yOfRepeat(i, j) { return (i + j * N) * K.pitch - s; }

  function rowYof(i) {
    if (markJ != null) {
      var y = yOfRepeat(i, markJ);
      if (y + K.rowH > 0 && y < K.view) return y;     /* still in shot: keep */
    }
    var mid = K.view / 2;
    /* the repeat whose row centre lands nearest the middle, solved rather than
       searched — j0 inverts (i + j*N) * pitch - s + rowH/2 = mid, and the true
       best is within one of it either way. */
    var j0 = Math.round((s + mid - K.rowH / 2 - i * K.pitch) / CYCLE);
    var best = j0, bestD = Infinity;
    for (var j = j0 - 1; j <= j0 + 1; j++) {
      var d = Math.abs(yOfRepeat(i, j) + K.rowH / 2 - mid);
      if (d < bestD) { bestD = d; best = j; }
    }
    markJ = best;
    return yOfRepeat(i, best);
  }

  function writeMarker() {
    var y = rowYof(activeIdx);
    if (y == null) return;
    /* centred on the row: the marker is 20 tall and the row is 84, so its top
       is the row's top plus (84 - 20) / 2. The file has it at exactly that
       against its own 68-tall active row. */
    var top = y + (K.rowH - 20) / 2;
    /* off when the row it points at is not in the band. The ruler is 681 and
       the list is 736, and a marker parked at either end pointing at a row that
       is not there reads as a bug rather than as a limit. */
    var vis = (y + K.rowH > 0 && y < K.view) ? '1' : '0';
    var w = 'translate3d(0,' + top.toFixed(1) + 'px,0)|' + vis;
    if (w === lastMark) return;
    lastMark = w;
    markEl.style.transform = 'translate3d(0,' + top.toFixed(1) + 'px,0)';
    markEl.style.opacity = vis;
  }

  /* which row wears the pill. The ACTIVE ITEM IS THE PAGE'S, not the list's:
     work.js publishes `shown`, the item its own scheduler currently has on the
     screen, and this is a readout of that. Scrolling the list does not re-elect
     anything — hovering a row is the feedback for that, and clicking one is how
     you change it. Outside the work pin `shown` is already clamped at either
     end by work.js, so there is nothing to clamp here. */
  var warnedState = false;
  function readActive() {
    /* IN A TRY, AND NOT BECAUSE THE THROW IS EXPECTED — it is the consumer half
       of a fix whose cause is in work.js.

       WK.state() ended on `ITEMS[shown].glow` and `shown` was allowed to become
       the index of work's seventh SLIDE, which is not an item. So it threw for
       the whole second half of the release and everywhere past it, and because
       this is called inside a rAF the throw took the rest of the frame with it
       — no marker, no pill, nothing in the console, on every frame the panel
       was open past the work section. work.js keeps `shown` on a real item now
       (see the note in its release()), so this cannot fire; it is here so that
       the next module to publish a getter this reads on every frame cannot
       silently blank the panel again.

       The last known index is kept rather than snapping to 0: a reader whose
       page is mid-work should not watch the highlight jump to the first case
       study because one frame's read failed. */
    var st = null;
    try { st = window.WK && window.WK.state && window.WK.state(); }
    catch (e) {
      if (!warnedState) { warnedState = true; console.warn('[sp] WK.state() threw:', e); }
    }
    var n = st && typeof st.shown === 'number' ? st.shown
          : activeIdx >= 0 ? activeIdx : 0;
    if (n === activeIdx) return;
    activeIdx = n;
    for (var m = 0; m < ROWS; m++) {
      var on = (m % N) === n;
      slots[m].classList.toggle('is-active', on);
      softSlots[m].classList.toggle('is-active', on);
    }
    /* a different item is a different set of repeats, so the latch has nothing
       left to hold on to — see rowYof(). */
    markJ = null;
    lastMark = '';
  }

  /* ------------------------------------------------------------- THE LOOP --
     Runs ONLY while the panel is open. Everything behind the glass has been
     told to stand down (see the broadcast below), so this is the one thing on
     the page still asking for frames. */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = lastT ? Math.min((now - lastT) / 1000, 0.1) : 1 / 60;
    lastT = now;

    if (ptrY != null) {
      var half = K.view / 2;
      var dy = ptrY - half;
      var a = Math.abs(dy) - K.dead;
      if (a <= 0) vel = 0;
      else {
        var t = a / (half - K.dead);
        if (t > 1) t = 1;
        vel = (dy < 0 ? -1 : 1) * t * t * K.vmax;
      }
    } else vel = 0;

    if (vel) s += vel * dt;
    writeLane();
    readActive();
    writeMarker();
  }

  /* ------------------------------------------------------- OPEN AND CLOSE --
     PARKING THE PAGE. The brief's own note: nothing behind a 34px blur
     justifies 60ms/tick of GPU, and the envelope band measures exactly that.

     Broadcast rather than called, in the shape offerings.js already uses for
     `cnvrt:cons` — the panel has no business holding references to three WebGL
     modules, and any future one can listen without this file learning about it.
     Each of them handles it at the point it already handles `visibilitychange`,
     because "the panel is open" and "the tab is hidden" are the same
     instruction: stop drawing, keep your state, resume where you were. */
  var lastFocus = null;

  function setOpen(v) {
    if (v === open) return;
    open = v;

    if (v) {
      lastFocus = document.activeElement;
      panel.hidden = false;
      /* a frame between `hidden` coming off and `is-open` going on, or the
         transition has no start value to run from and the whole thing cuts. */
      requestAnimationFrame(function () {
        /* the panel is laid out now, so the rows finally have a width to be
           measured and the pills one to be solved against. fitWidth FIRST: it
           changes the list's box, and a squircle solved against the old one
           would be re-solved on the next resize and not before. */
        fitWidth();
        solveSquircles();
        listBox = null;            /* fitWidth just moved the box this measures */
        panel.classList.add('is-open');
        /* the stagger is written here rather than in CSS because nth-child
           would number the RING — thirteen slots for six names — and the rows
           would come in out of order and twice. */
        for (var m = 0; m < ROWS; m++)
          slots[m].style.setProperty('--sp-d', (m * K.stagger) + 'ms');
        setTimeout(function () { panel.classList.add('is-settled'); },
                   ROWS * K.stagger + 560);
        /* AND THE FOCUS GOES HERE, not beside the other open-state writes.

           `.sp` is `visibility: hidden` until `is-open` lands, and a
           visibility-hidden element cannot take focus — measured, the call
           outside this frame left document.activeElement on <body>, so the
           first Tab went into the page behind the glass instead of into the
           panel. Same class of trap as work.js:1903's note that an opacity-0
           element is still in the tab order, from the other direction. */
        closeEl.focus();
      });
      openBtn.setAttribute('aria-expanded', 'true');
      lastWrap = -1; lastMark = ''; activeIdx = -1; markJ = null;
      readActive();
      /* OPEN ON THE ITEM THE PAGE IS ON, centred in the band.

         Without this the ring opens wherever it was left and the active item
         can be anywhere — including behind the depth of field at the top or
         bottom edge, or off screen entirely, with the marker parked and faded
         and nothing saying where you are. The panel's first job is to answer
         "where am I", so it answers it before you touch anything.

         Solves `rowY + rowH/2 = view/2` for the offset. It lands the item in
         the middle of the sharp band, which is the same place the file's own
         render has its pill. */
      s = activeIdx * K.pitch + K.rowH / 2 - K.view / 2;
      writeLane(); writeMarker();
      lastT = 0;
      if (!raf) raf = requestAnimationFrame(frame);
      window.dispatchEvent(new CustomEvent('cnvrt:hold'));
    } else {
      panel.classList.remove('is-open', 'is-settled');
      openBtn.setAttribute('aria-expanded', 'false');
      ptrY = null; vel = 0;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      window.dispatchEvent(new CustomEvent('cnvrt:release'));
      /* hidden only after the fade, or the panel vanishes on the first frame
         and there is nothing to watch leave. Matches the 360ms in the CSS. */
      setTimeout(function () { if (!open) panel.hidden = true; }, 380);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
  }

  openBtn.addEventListener('click', function () { setOpen(!open); });
  closeEl.addEventListener('click', function () { setOpen(false); });

  /* the scrim is the click target for "outside", and it is a sibling of the
     column rather than its parent, so this cannot fire on a row by bubbling. */
  var scrim = panel.querySelector('.sp__scrim');
  if (scrim) scrim.addEventListener('click', function () { setOpen(false); });

  document.addEventListener('keydown', function (e) {
    if (!open) return;
    if (e.key === 'Escape') { setOpen(false); return; }
    if (e.key !== 'Tab') return;
    /* THE TRAP. The page behind is still in the document and still focusable —
       it is only invisible — so without this, three tabs walk out of the panel
       and into a hero nobody can see. */
    var f = panel.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---- the pointer ---------------------------------------------------------
     Position, not delta: the velocity is a function of WHERE the cursor is in
     the list box, so it keeps moving while the pointer is held still near an
     edge. Read in the list's own coordinates.

     THE RECT IS CACHED, in the shape offerings.js, studio.js and faq.js all
     use: scroll and resize INVALIDATE it and the read happens on the next
     move. This was a getBoundingClientRect() per pointermove — a forced layout
     at trackpad rates, several a frame, for a box that only changes when the
     panel opens or the window resizes. */
  var listBox = null;
  function listTop() {
    if (!listBox) listBox = listEl.getBoundingClientRect();
    return listBox.top;
  }
  addEventListener('resize', function () { listBox = null; }, { passive: true });
  addEventListener('scroll', function () { listBox = null; }, { passive: true });

  /* ---- THE DRAG ------------------------------------------------------------
     Grab the list and move it. Pointer events, so this is the touch gesture as
     well — there is no separate touch path and no second idea of what a drag is.

     CAPTURED, so a pointer that leaves the list box mid-drag keeps driving it
     rather than stopping dead at the edge; without the capture the drag ends
     the moment the cursor crosses onto the scrim, which is where a fast throw
     usually finishes.

     `dragMoved` is what stops a drag ending in a jump: the rows are real
     buttons, so a pointerup after 200px of travel would otherwise click
     whichever one happened to be under the cursor. */
  var dragId = null, dragY = 0, dragS = 0, dragMoved = 0;

  listEl.addEventListener('pointerdown', function (e) {
    if (e.button) return;                       /* left / touch / pen only */
    dragId = e.pointerId; dragY = e.clientY; dragS = s; dragMoved = 0;
    try { listEl.setPointerCapture(dragId); } catch (err) {}
  });
  function dragEnd() {
    if (dragId == null) return;
    try { listEl.releasePointerCapture(dragId); } catch (err) {}
    dragId = null;
  }
  listEl.addEventListener('pointerup', dragEnd);
  listEl.addEventListener('pointercancel', dragEnd);

  listEl.addEventListener('pointermove', function (e) {
    if (dragId != null && e.pointerId === dragId) {
      var dy = e.clientY - dragY;
      if (Math.abs(dy) > dragMoved) dragMoved = Math.abs(dy);
      s = dragS - dy;
      /* THE CURSOR VELOCITY STANDS DOWN WHILE A DRAG IS RUNNING. The two are
         both writers of `s` and both are position-derived, so left on they
         would fight: the drag puts a row under your finger and the velocity
         immediately carries it out again, because holding the pointer near an
         edge is exactly what a drag does. */
      ptrY = null;
      writeLane(); writeMarker();
      return;
    }
    ptrY = e.clientY - listTop();
  });
  listEl.addEventListener('pointerleave', function () { ptrY = null; });

  /* ---- THE HOVER, MIRRORED ONTO BOTH LANES ---------------------------------
     `:hover` alone cannot do this. The soft lane is a CLONE — a separate
     subtree behind the sharp one, taken out of the tab order and out of hit
     testing — so the pointer only ever reaches the sharp copy and the two
     lanes would disagree about which row is lit. Every other per-row state on
     this panel is written to both slots by index (see readActive), and this is
     the same write. */
  function hoverSlot(k) {
    for (var m = 0; m < ROWS; m++) {
      slots[m].classList.toggle('is-hover', m === k);
      softSlots[m].classList.toggle('is-hover', m === k);
    }
  }
  laneSharp.addEventListener('pointerover', function (e) {
    var row = e.target.closest ? e.target.closest('.sp__row') : null;
    hoverSlot(row ? slots.indexOf(row) : -1);
  });
  laneSharp.addEventListener('pointerleave', function () { hoverSlot(-1); });

  /* ---- THE WHEEL, AND IT IS A REAL SCROLL ---------------------------------
     THE PAGE STILL DOES NOT MOVE UNDER IT. preventDefault, and NOT
     `overflow: hidden` on the document — the stage is position:fixed and every
     driver on this page reads SY, so changing the document's scroll height
     would move the whole page under the glass AND trip nav.js's ResizeObserver
     into remeasuring the bar's travel while the panel is up. passive: false or
     the preventDefault is ignored.

     What is new is that the delta is not thrown away. It used to be eaten and
     nothing else, so the list could only be moved by parking the cursor near an
     edge and waiting — the wheel, the trackpad and a touch flick all did
     nothing at all.

     deltaMode IS READ, because Firefox and a real mouse wheel report LINES and
     a page-mode device reports PAGES; taking deltaY raw gives three lines of
     travel where a hundred pixels were asked for. `s` is unbounded in both
     directions and the ring wraps, so there is nothing to clamp. */
  function wheelPx(e) {
    if (e.deltaMode === 1) return e.deltaY * K.rowH;      /* lines */
    if (e.deltaMode === 2) return e.deltaY * K.view;      /* pages */
    return e.deltaY;
  }
  panel.addEventListener('wheel', function (e) {
    if (!open) return;
    e.preventDefault();
    s += wheelPx(e) * K.wheel;
    writeLane(); writeMarker();
  }, { passive: false });
  /* touch is the drag above; this is only here to stop the document scrolling
     behind a gesture that started on the scrim */
  panel.addEventListener('touchmove', function (e) { if (open) e.preventDefault(); },
                         { passive: false });

  /* ---------------------------------------------------------- THE JUMP -----
     Inverting work.js's scheduler. It reads

         k = (itemT - hold0) / seg      idx = floor(k)
         f = k - idx                    w   = f <= K.hold ? 0 : ...

     so item i is settled and NOT mid-transition for f in [0, K.hold], and the
     middle of that hold is k = i + K.hold / 2. itemT is pinT inside the pin and
     pinT is `SY.y - pinStart`, so the scroll that lands item i square is

         pinStart + hold0 + (i + K.hold / 2) * seg

     with hold0 and seg in viewport heights, which is why they are multiplied
     out here rather than cached — a resize changes both.

     ONE EASE, AND IT IS THE PAGE'S OWN. Set the native scroll and stop. SY
     (scroll.js) already lerps 14% of the remaining distance per 60Hz frame
     towards window.scrollY, so the travel is exponential — fast off the mark,
     settled in about forty frames — and every driver on the page follows it
     because they are all subscribed to that one number. Scripting a second
     ease on top of it would compound two curves and read mushy, and under
     prefers-reduced-motion scroll.js sets its own EASE to 1, which turns this
     into a cut with nothing to switch off here. */
  function jump(i) {
    var beat = window.WK_BEAT && window.WK_BEAT();
    var WK = window.WK;
    if (!beat || !WK || !WK.K) return;
    var vh = window.innerHeight || 1080;
    var hold0 = WK.K.hold0 * vh, seg = WK.K.seg * vh;
    var y = beat.pinStart + hold0 + (i + WK.K.hold / 2) * seg;
    setOpen(false);
    window.scrollTo(0, Math.round(y));
    if (window.SY && window.SY.kick) window.SY.kick();
  }

  laneSharp.addEventListener('click', function (e) {
    /* a drag that ends on a row is not a click on it — see dragMoved */
    if (dragMoved > K.dragSlop) { dragMoved = 0; return; }
    var row = e.target.closest ? e.target.closest('.sp__row') : null;
    if (!row) return;
    jump(+row.getAttribute('data-i') || 0);
  });

  /* ------------------------------------------------------------ published --
     The same debug shape every other module on this page carries. */
  window.SP = {
    K: K,
    open: function (v) { setOpen(v !== false); },
    state: function () {
      return { open: open, s: +s.toFixed(1), vel: Math.round(vel),
               active: activeIdx, rows: ROWS, cycle: CYCLE,
               markY: rowYof(activeIdx) };
    }
  };
})();
