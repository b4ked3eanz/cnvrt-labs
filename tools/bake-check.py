# -*- coding: utf-8 -*-
"""tools/bake-check.py - price a baked colour grade before it ships.

tools/bake-filter.mjs renders a CSS `filter` chain through Chrome and reads the
pixels back. This answers the three questions that decide whether the render is
safe to ship as the asset:

  1. WHICH MODEL DID CHROME USE? `brightness() contrast() saturate()` is three
     filter primitives in sRGB. Applied one at a time each result is clamped to
     [0,1]; collapsed into a single colour matrix - which Skia does for adjacent
     matrix filters - the intermediate negatives from contrast() survive into
     saturate() and get mixed across channels. This reports the per-pixel error
     of the render against BOTH, so the next bake does not have to guess.

  2. HOW MUCH ALPHA IS PARTIAL? A transparent screenshot composites premultiplied
     and reads back unpremultiplied, so a pixel at alpha 3 loses ~1 part in 6 on
     the round trip. If the asset is opaque with an antialiased rim this is a
     rounding note; if it is a soft-edged plate it is a reason not to use this
     path at all.

  3. WHAT DOES THE RE-ENCODE COST? The grade compresses the range by ~3.4x
     (brightness .365 x contrast 1.545 x saturate 1.19), so a WebP error e in
     the bright original lands as ~0.67e on screen today, while the same error
     in a baked file lands at 1.0e. The same quality is therefore ~1.5x worse
     after baking, and the sweep below is how the quality gets chosen rather
     than assumed. The reference is the grade of the file that SHIPS TODAY -
     the question is never "is this the ideal render", it is "did the page
     change".

    python tools/bake-check.py ref/monitor-graded-frompng.png \\
           --src=assets/img/monitor.png.orig \\
           --ref=ref/monitor-graded-fromwebp.png \\
           --filter=0.365,1.545,1.19 \\
           --out=assets/img/monitor-graded.webp --write
"""
import io
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A = {}
pos = []
for a in sys.argv[1:]:
    if a.startswith('--'):
        k, _, v = a[2:].partition('=')
        A[k] = v if v else True
    else:
        pos.append(a)

GRADED = os.path.join(ROOT, pos[0])
SRC = os.path.join(ROOT, A['src'])
REF = os.path.join(ROOT, A['ref']) if A.get('ref') else None
BR, CO, SA = [float(x) for x in A.get('filter', '1,1,1').split(',')]
WRITE = A.get('write')
OUT = os.path.join(ROOT, A['out']) if A.get('out') else None


def sat_matrix(s):
    """The feColorMatrix type="saturate" matrix, verbatim from Filter Effects."""
    return np.array([
        [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
    ])


def model(rgb, clamp_between):
    """rgb float [0,1]. brightness -> contrast -> saturate, in sRGB."""
    c = rgb * BR
    if clamp_between:
        c = np.clip(c, 0, 1)
    c = CO * (c - 0.5) + 0.5
    if clamp_between:
        c = np.clip(c, 0, 1)
    c = c @ sat_matrix(SA).T
    return np.clip(c, 0, 1)


src = Image.open(SRC).convert('RGBA')
got = Image.open(GRADED).convert('RGBA')
assert src.size == got.size, (src.size, got.size)
s = np.asarray(src, dtype=np.float64) / 255.0
g = np.asarray(got, dtype=np.uint8)
alpha = np.asarray(src.getchannel('A'), dtype=np.uint8)
vis = alpha > 8

print('%s  %dx%d' % (os.path.basename(SRC), src.shape[1] if hasattr(src, 'shape') else src.size[0],
                     src.size[1]))
print()

# ---- 1. which model ------------------------------------------------------
print('--- 1. which filter model does this Chrome use ---')
for name, cb in (('clamped between primitives', True), ('one composed matrix', False)):
    want = np.rint(model(s[:, :, :3], cb) * 255).astype(np.int16)
    d = np.abs(want - g[:, :, :3].astype(np.int16))
    dv = d[vis]
    print('  %-28s  mean %6.3f/255   max %3d   %6.2f%% of visible px exact' %
          (name, dv.mean(), dv.max(), 100.0 * (dv.max(axis=1) == 0).mean()))

# ---- 2. alpha ------------------------------------------------------------
print()
print('--- 2. alpha, and what the premultiplied round trip costs ---')
n = alpha.size
part = ((alpha > 0) & (alpha < 255)).sum()
print('  opaque %.2f%%   fully transparent %.2f%%   partial %.4f%% (%d px)' %
      (100.0 * (alpha == 255).sum() / n, 100.0 * (alpha == 0).sum() / n,
       100.0 * part / n, part))
ga = np.asarray(got.getchannel('A'), dtype=np.int16)
da = np.abs(ga - alpha.astype(np.int16))
print('  alpha preserved: mean err %.4f   max %d' % (da.mean(), da.max()))

# ---- 3. the re-encode ----------------------------------------------------
if REF:
    ref = np.asarray(Image.open(REF).convert('RGBA'), dtype=np.int16)
    d = np.abs(g.astype(np.int16)[:, :, :3] - ref[:, :, :3])[vis]
    print()
    print('--- graded-from-PNG vs graded-from-the-shipping-WebP (today on screen) ---')
    print('  mean %.3f/255   max %d   >2/255 on %.2f%% of visible px' %
          (d.mean(), d.max(), 100.0 * (d.max(axis=1) > 2).mean()))

print()
print('--- 3. encode sweep, measured against %s ---' %
      (os.path.basename(REF) if REF else 'the render itself'))

# THE BYTES THAT SHIP COME FROM THE MODEL, NOT FROM THE SCREENSHOT.
# Section 1 shows the clamped model agreeing with Chrome to max 1/255 on every
# opaque pixel, and section 2 shows where the two differ at all: the
# antialiased rim, where a transparent capture composites premultiplied and
# reads back unpremultiplied and a pixel at low alpha loses ~1 part in 2*alpha.
# The model has no round trip, so it reproduces the rim exactly. The Chrome
# render's job is to prove the model - once it has, the model is the better
# source. Alpha is carried across untouched: brightness/contrast/saturate are
# all identity on it.
baked = np.dstack([
    np.rint(model(s[:, :, :3], True) * 255).astype(np.uint8),
    alpha,
])
baked = Image.fromarray(baked, 'RGBA')

base = np.asarray(Image.open(REF).convert('RGBA'), dtype=np.int16) if REF else g.astype(np.int16)
rows = []
for kw in ({'lossless': True, 'method': 6},
           {'quality': 100, 'method': 6},
           {'quality': 98, 'method': 6},
           {'quality': 95, 'method': 6},
           {'quality': 92, 'method': 6}):
    buf = io.BytesIO()
    baked.save(buf, 'WEBP', **kw)
    b = buf.getvalue()
    cand = np.asarray(Image.open(io.BytesIO(b)).convert('RGBA'), dtype=np.int16)
    d = np.abs(cand[:, :, :3] - base[:, :, :3])[vis]
    da = np.abs(np.asarray(Image.open(io.BytesIO(b)).getchannel('A'), dtype=np.int16) - alpha)
    label = 'lossless' if kw.get('lossless') else 'q%d' % kw['quality']
    rows.append((label, len(b) / 1024.0, d.mean(), d.max(),
                 100.0 * (d.max(axis=1) > 4).mean(), int(da.max()), b))
    print('  %-9s %7.0f KB   mean %6.3f/255   max %3d   >4/255 on %5.2f%% of visible px'
          '   alpha max err %d' % rows[-1][:6])

if WRITE and OUT:
    pick = A.get('pick', 'q98')
    row = [r for r in rows if r[0] == pick]
    if not row:
        print()
        print('!! --pick=%s is not one of %s' % (pick, [r[0] for r in rows]))
        sys.exit(1)
    with open(OUT, 'wb') as f:
        f.write(row[0][6])
    print()
    print('wrote %s  (%s, %.0f KB)' % (A['out'], pick, row[0][1]))
