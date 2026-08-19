# -*- coding: utf-8 -*-
"""tools/mirror-diff.py - compare two tools/mirror.mjs runs.

    python tools/mirror-diff.py shots/mirror/base shots/mirror/after
    python tools/mirror-diff.py base after --write-diffs

Per stop: the share of pixels that moved at all, the share that moved more than
a hair, the worst single channel delta, and the mean. An optimisation that is
meant to be invisible has to come back as ~0% on the second column; a lossy
re-encode shows up in the first column and nowhere else.
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
WRITE = '--write-diffs' in sys.argv
A_DIR = os.path.join(ROOT, args[0]) if len(args) > 0 else os.path.join(ROOT, 'shots/mirror/base')
B_DIR = os.path.join(ROOT, args[1]) if len(args) > 1 else os.path.join(ROOT, 'shots/mirror/after')
OUT = os.path.join(ROOT, 'shots/mirror/diff')

names = sorted(f for f in os.listdir(A_DIR) if f.endswith('.png'))
if WRITE:
    os.makedirs(OUT, exist_ok=True)

print('%-16s %8s %8s %6s %7s' % ('stop', 'moved%', '>8/255%', 'max', 'mean'))
worst = []
for n in names:
    pa, pb = os.path.join(A_DIR, n), os.path.join(B_DIR, n)
    if not os.path.exists(pb):
        print('%-16s  MISSING in b' % n[:-4]); continue
    a = np.asarray(Image.open(pa).convert('RGB'), dtype=np.int16)
    b = np.asarray(Image.open(pb).convert('RGB'), dtype=np.int16)
    if a.shape != b.shape:
        print('%-16s  SIZE MISMATCH %s vs %s' % (n[:-4], a.shape, b.shape)); continue
    d = np.abs(a - b).max(axis=2)
    moved = float((d > 0).mean()) * 100
    real = float((d > 8).mean()) * 100
    print('%-16s %8.2f %8.2f %6d %7.3f' % (n[:-4], moved, real, d.max(), d.mean()))
    worst.append((real, n))
    if WRITE and real > 0.01:
        ov = np.asarray(Image.open(pb).convert('RGB')).copy()
        ov[d > 8] = [255, 0, 255]
        Image.fromarray(ov).save(os.path.join(OUT, n))

worst.sort(reverse=True)
if worst:
    print()
    top = [w for w in worst if w[0] > 0.01]
    if not top:
        print('every stop under 0.01% of pixels changed by more than 8/255 - visually identical')
    else:
        print('stops with real change: ' + ', '.join('%s (%.2f%%)' % (n[:-4], r) for r, n in top[:6]))
        if WRITE:
            print('overlays -> shots/mirror/diff')
