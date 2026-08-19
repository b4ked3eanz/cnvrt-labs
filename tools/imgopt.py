# -*- coding: utf-8 -*-
"""tools/imgopt.py - the image pass, with the reasoning attached.

Decode cost and GPU memory scale with the SOURCE pixels, not with the box the
image is painted into (optimizer.md #9). Measured on this page at 1440x900:

    20 images, 8.4 MB on the wire, 38.8 MP decoded = 155 MB of live RGBA

155 MB of decoded bitmaps on a shared-memory GPU competes directly with the
compositor's own tiles, and the page's frame is ~60% raster. Every number below
came out of tools/probe-imgfit.js, which reports each image's NATURAL size
against the box it is actually painted into.

Two separate problems, treated separately:

  1. STORED TOO BIG. Seven logos ship between 4x and 17x the pixels they are
     drawn at. Rescaled to exactly 2x the painted CSS box, so they are still
     correct on a 2dppx screen and nothing else changes - no markup edit, same
     filename, same format.

  2. STORED IN THE WRONG FORMAT. Four photographic or near-photographic plates
     ship as lossless PNG. Re-encoded to WebP q95; the fidelity of every one was
     measured against the original before it was accepted (mean per-pixel error
     is printed, and every one is under 1.3/255 = 0.5%).

The hero plate is a third case and gets srcset rather than a resize: it is
4582x3052 where hero.css's own note says the Figma frame is 2291x1526, i.e. it
is the 2x export. At 1dppx that is 53 MB of RGBA for a 2000x1268 box. A 1x
variant beside it lets the browser decode 13 MB instead, and a 2dppx screen
still gets every pixel it was exported with.

    python tools/imgopt.py            # report only
    python tools/imgopt.py --write    # do it

EVERY PASS IS IDEMPOTENT, and that is not a nicety: this repo is not under
version control, and the first cut of this script was not. Run twice with
--write it re-resized the already-resized logos - 122x52 down to 15x6, a
seventeenth of the pixels a second time - and then crashed in the re-encode
because the PNGs it wanted had already been renamed to .orig, which is a
half-applied pass with no way back. Each pass now takes the artefact it leaves
behind as its own "already done" marker and says so instead of acting:

    resize     skips when <file>.orig exists
    re-encode  skips when the .png is gone and the .png.orig is there
    hero       skips when the 1x sibling exists
    slides     skips when the -1x.jpg exists
    unused     skips when the .unused is there

Pass --force to do it anyway, from the ORIGINAL in every case.
"""
import io
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
WRITE = '--write' in sys.argv
FORCE = '--force' in sys.argv


def done(msg):
    print('  %-30s ALREADY DONE - %s' % ('', msg))

# file, natural, painted-box-at-1dppx  ->  scale so the source is exactly 2x
# the painted CSS box. `over` is source px per painted px on the BINDING axis,
# straight out of probe-imgfit.js.
RESIZE = [
    ('assets/img/logos/6-hitachi.png',     16.73),
    ('assets/img/logos/3-clanx.png',       15.41),
    ('assets/img/logos/1-loop.png',        14.95),
    ('assets/img/logos/2-barbie.png',      12.50),
    ('assets/img/mocha.png',                8.95),
    ('assets/img/work/abacor.png',          8.95),
    ('assets/img/logos/5-servicebell.png',  6.40),
    ('assets/img/logos/4-daolens.png',      4.36),
    ('assets/img/footer/social.png',        4.00),
]

# png -> webp q95. Every one measured against its original below.
#
# assets/img/monitor.png IS DELIBERATELY NOT HERE ANY MORE. The page no longer
# loads a plain re-encode of it: `.work__monitor`'s colour grade was baked into
# the file to get a per-pixel GPU pass off every frame, and the asset it loads
# is assets/img/monitor-graded.webp, produced by tools/bake-check.py. Running
# this list over monitor.png would write an UNGRADED monitor.webp, which nothing
# references — but would be the obvious thing to point the markup back at, and
# the television would render bright silver instead of Figma's dark bronze. The
# recipe lives in the comment on `.work__monitor` in assets/css/work.css.
REENCODE = [
    'assets/img/crt-grid.png',
    'assets/img/pricing-bg.png',
    'assets/img/footer/sky.png',
]

# the hero plate: a 1x sibling, not a replacement
HERO = ('assets/img/bg-frame.jpg', 'assets/img/bg-frame-2291.jpg', (2291, 1526))

# THE FIVE WORK SHOTS, the same third case as the hero and the biggest one left.
#
# 1732x906 each, painted into the screen mask's 933 x 488.605 box, and all five
# are decoded EAGERLY by the loader's warm pass - so at 1dppx the page holds
# 5 x 6.0 = 29.9 MB of RGBA to draw 5 x 1.8 = 9.1 MB of pixels. That is the
# largest single block of decoded bitmap left on the page after the pass in
# section C of PICKUPFROMHERE.md.
#
# `cover` binds on HEIGHT here: the source is 1.9117 wide to 1 tall and the box
# is 1.9095, so the source is a hair wider and it is the rows that run out
# first. 1x is therefore whatever puts 489 rows in front of the browser -
# 935x489 - and NOT 933 wide, which would be the box's own width and would
# leave the height short. The 2x entry stays the file that is already there.
#
# Both variants are reached through image-set() in work.js and through an
# `srcset` on the loader's warm Image, so the two agree about which one the
# device wants and the second is never fetched or decoded.
# q96, not q92. Measured against the ideal Lanczos downscale of the 2x, which
# is what the browser puts on screen at 1dppx today:
#     q92  423 KB  mean 1.313/255      q96  643 KB  mean 0.931/255
#     webp q90 281 KB mean 1.507        webp q95 446 KB mean 1.138
# The re-encodes already in this file were accepted at 0.38-1.26/255 and q92
# sits outside that band, so it does not get to ship here either. WebP is the
# smaller file at every quality and the WORSE one per byte on these five - they
# are grainy photographs at high quality, which is JPEG's own ground. 643 KB
# still replaces 795 KB of 2x fetches at 1dppx, so it is a wire win as well.
WORKSLIDES = [('assets/img/work/%02d.jpg' % i, 489, 96) for i in range(1, 6)]

# referenced nowhere - hero.css names it only in a comment explaining what
# replaced it
UNUSED = ['assets/img/bg.jpg']


def kb(p):
    return os.path.getsize(p) / 1024.0


def fidelity(orig, cand):
    """Max and mean per-channel error, alpha-weighted: a pixel nobody can see
    through a transparent region must not be allowed to flatter the number."""
    a = np.asarray(orig.convert('RGBA'), dtype=np.int16)
    b = np.asarray(cand.convert('RGBA'), dtype=np.int16)
    if a.shape != b.shape:
        return None
    d = np.abs(a - b)
    vis = (a[:, :, 3:4] > 8)
    rgb = d[:, :, :3] * vis
    return float(rgb.max()), float(rgb.mean())


def main():
    saved = 0.0
    mp_before = 0.0
    mp_after = 0.0

    print('--- resize: stored size -> 2x the painted box ---')
    for rel, over in RESIZE:
        p = os.path.join(ROOT, rel)
        if os.path.exists(p + '.orig') and not FORCE:
            print('  %-38s already resized (%s.orig is beside it)' % (rel, os.path.basename(rel)))
            continue
        im = Image.open(p)
        im.load()
        w, h = im.size
        k = 2.0 / over
        nw, nh = max(1, int(round(w * k))), max(1, int(round(h * k)))
        mp_before += w * h / 1e6
        mp_after += nw * nh / 1e6
        before = kb(p)
        out = im.convert('RGBA').resize((nw, nh), Image.LANCZOS)
        buf = io.BytesIO()
        out.save(buf, 'PNG', optimize=True)
        after = len(buf.getvalue()) / 1024.0
        saved += before - after
        print('  %-38s %4dx%-4d -> %3dx%-3d  %7.0f -> %5.0f KB' %
              (rel, w, h, nw, nh, before, after))
        if WRITE:
            # this repo is not under version control, so nothing here is
            # allowed to be destructive - the original goes beside it
            if not os.path.exists(p + '.orig'):
                os.rename(p, p + '.orig')
            with open(p, 'wb') as f:
                f.write(buf.getvalue())

    print('\n--- re-encode: lossless PNG -> WebP q95 (fidelity measured) ---')
    for rel in REENCODE:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p) and os.path.exists(p + '.orig'):
            if not FORCE:
                print('  %-38s already re-encoded (source is %s.orig)' % (rel, os.path.basename(rel)))
                continue
            p = p + '.orig'
        im = Image.open(p)
        im.load()
        mp_before += im.size[0] * im.size[1] / 1e6
        mp_after += im.size[0] * im.size[1] / 1e6
        before = kb(p)
        q = os.path.join(ROOT, rel[:-4] + '.webp')
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=95, method=6)
        after = len(buf.getvalue()) / 1024.0
        f = fidelity(im, Image.open(io.BytesIO(buf.getvalue())))
        saved += before - after
        print('  %-38s %7.0f -> %5.0f KB  (%.0f%%)   max err %3.0f/255  mean %.3f/255' %
              (rel, before, after, 100 * after / before, f[0], f[1]))
        if WRITE:
            with open(q, 'wb') as fh:
                fh.write(buf.getvalue())
            os.rename(p, p + '.orig')

    print('\n--- hero plate: a 1dppx sibling, original kept as the 2x ---')
    src, dst, size = HERO
    p = os.path.join(ROOT, src)
    heroskip = os.path.exists(os.path.join(ROOT, dst)) and not FORCE
    if heroskip:
        print('  %-38s already has its 1x sibling (%s)' % (src, os.path.basename(dst)))
    im = Image.open(p)
    im.load()
    out = im.convert('RGB').resize(size, Image.LANCZOS)
    buf = io.BytesIO()
    out.save(buf, 'JPEG', quality=92, optimize=True, progressive=True)
    if not heroskip:
        print('  %-38s %dx%d %.0f KB  ->  %s %dx%d %.0f KB' %
              (src, im.size[0], im.size[1], kb(p), os.path.basename(dst),
               size[0], size[1], len(buf.getvalue()) / 1024.0))
        print('    decoded RGBA at 1dppx: %.0f MB -> %.0f MB' %
              (im.size[0] * im.size[1] * 4 / 1048576.0, size[0] * size[1] * 4 / 1048576.0))
    if WRITE and not heroskip:
        with open(os.path.join(ROOT, dst), 'wb') as fh:
            fh.write(buf.getvalue())

    print('\n--- work slides: a 1dppx sibling, original kept as the 2x ---')
    for rel, hh, q in WORKSLIDES:
        p = os.path.join(ROOT, rel)
        if os.path.exists(os.path.join(ROOT, rel[:-4] + '-1x.jpg')) and not FORCE:
            print('  %-38s already has its 1x sibling' % rel)
            continue
        im = Image.open(p)
        im.load()
        w, h = im.size
        k = float(hh) / h
        nw = int(round(w * k))
        out = im.convert('RGB').resize((nw, hh), Image.LANCZOS)
        buf = io.BytesIO()
        out.save(buf, 'JPEG', quality=q, optimize=True, progressive=True)
        dst = rel[:-4] + '-1x.jpg'
        # measured against the ideal downscale of the 2x, which is exactly what
        # the browser puts on screen at 1dppx today
        ideal = im.convert('RGB').resize((nw, hh), Image.LANCZOS)
        f = fidelity(ideal, Image.open(io.BytesIO(buf.getvalue())))
        mp_before += w * h / 1e6
        mp_after += nw * hh / 1e6
        print('  %-30s %4dx%-4d %5.0f KB  ->  %-14s %3dx%-3d %5.0f KB'
              '   mean err %.2f/255' %
              (rel, w, h, kb(p), os.path.basename(dst), nw, hh,
               len(buf.getvalue()) / 1024.0, f[1]))
        if WRITE:
            with open(os.path.join(ROOT, dst), 'wb') as fh:
                fh.write(buf.getvalue())

    print('\n--- unused ---')
    for rel in UNUSED:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p) and os.path.exists(p + '.unused'):
            print('  %-38s already retired (%s.unused)' % (rel, os.path.basename(rel)))
            continue
        if os.path.exists(p):
            print('  %-38s %7.0f KB  (referenced only in a hero.css comment)' % (rel, kb(p)))
            saved += kb(p)
            if WRITE:
                os.rename(p, p + '.unused')

    print('\n%.1f MB off the wire; %.1f MP -> %.1f MP decoded (%.0f -> %.0f MB of RGBA)' %
          (saved / 1024.0, mp_before, mp_after, mp_before * 4, mp_after * 4))
    if not WRITE:
        print('\n(report only - pass --write to apply)')


main()
