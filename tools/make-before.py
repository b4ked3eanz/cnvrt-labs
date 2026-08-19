# -*- coding: utf-8 -*-
"""tools/make-before.py - a servable copy of the page with one change reversed.

WHY A COPY AND NOT A REVERT-IN-PLACE. Proving that a restructure is pixel
identical needs the old rendering and the new one from the same box, minutes
apart. Reverting the live tree to capture the old one and then re-applying is
two chances to leave the repo half-reverted, in a project with no version
control. A copy under `_before/` costs 14 MB and cannot damage anything.

    python tools/make-before.py
    python -m http.server 8812 --bind 127.0.0.1 --directory _before
    node tools/mirror.mjs --url=http://127.0.0.1:8812/ --out=shots/mirror/before

The reversal is expressed as the same exact-match edits that made the change,
with the arguments swapped, so a drift between this and the real patch is a
loud failure rather than a quiet one.
"""
import io
import os
import shutil
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DST = os.path.join(ROOT, '_before')

COPY = ['index.html', 'assets', 'vendor']

_ok = [0]
_bad = [0]


def edit(rel, frm, to, label):
    p = os.path.join(DST, rel)
    raw = io.open(p, encoding='utf-8', newline='').read()
    crlf = '\r\n' in raw
    s = raw.replace('\r\n', '\n')
    f = frm.replace('\r\n', '\n')
    if s.count(f) != 1:
        print('!! %s: matched %d - SKIPPED' % (label, s.count(f)))
        _bad[0] += 1
        return
    out = s.replace(f, to.replace('\r\n', '\n'))
    if crlf:
        out = out.replace('\n', '\r\n')
    io.open(p, 'w', encoding='utf-8', newline='').write(out)
    print('ok  ' + label)
    _ok[0] += 1


if os.path.isdir(DST):
    shutil.rmtree(DST)
os.makedirs(DST)
for c in COPY:
    src = os.path.join(ROOT, c)
    dst = os.path.join(DST, c)
    if os.path.isdir(src):
        shutil.copytree(src, dst)
    else:
        shutil.copy2(src, dst)
print('copied %s -> _before/' % ', '.join(COPY))
print()

# ============================================================================
# REVERSE the devcut restructure: put the television back inside the entrance
# transform, with the per-frame compensated inset clip it used to carry.
# ============================================================================
edit('index.html',
"""      <!-- THE TELEVISION'S CUT, and it is OUTSIDE the entrance transform on
           purpose. `.work__devcut` never scales, so cutting to its own box cuts
           on the section's real top and bottom edges at every scale — which is
           exactly what the compensated clip inside `.work__dev` used to compute
           per frame, and it is free. See the note on `.work__devclip`. -->
      <div class="work__devcut">
        <div class="work__devclip">
          <img class="work__monitor" src="assets/img/monitor-graded.webp" alt=""
               width="2147" height="1125">
          <i class="work__monitor work__monitor--veil" aria-hidden="true"></i>
        </div>
      </div>

      <!-- the piece. ONE transform on .work__dev drives everything else in the
           entrance; the television carries its own copy of the same transform
           inside the cut above, because it is the one thing that has to be
           clipped and the glow beside it must not be. -->
      <div class="work__dev" id="wkDev">
""",
"""      <div class="work__dev" id="wkDev">

        <div class="work__devclip">
          <img class="work__monitor" src="assets/img/monitor-graded.webp" alt=""
               width="2147" height="1125">
          <i class="work__monitor work__monitor--veil" aria-hidden="true"></i>
        </div>
""",
     'index.html: television back inside .work__dev')

edit('assets/css/work.css',
""".work__devcut {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.work__devclip {
  position: absolute;
  inset: 0;""",
""".work__devcut { }
.work__devclip {
  position: absolute;
  inset: 0;
  -webkit-clip-path: inset(calc(241.42px - 241.42px / var(--wk-dev-s, 1)) 0
                           calc(838.58px - 838.58px / var(--wk-dev-s, 1)) 0);
          clip-path: inset(calc(241.42px - 241.42px / var(--wk-dev-s, 1)) 0
                           calc(838.58px - 838.58px / var(--wk-dev-s, 1)) 0);""",
     'work.css: the compensated clip back')

edit('assets/css/work.css',
"""  transform-origin: 50% 241.42px;
  transform: translate3d(0,0,0) scale(var(--wk-dev-s, 1));
  will-change: transform;
}
.work__monitor {""",
"""}
.work__monitor {""",
     'work.css: drop the duplicated transform')

print()
print('%d applied, %d failed' % (_ok[0], _bad[0]))
if _bad[0]:
    sys.exit(1)
print()
print('serve it:  python -m http.server 8812 --bind 127.0.0.1 --directory _before')
