# -*- coding: utf-8 -*-
"""
UNDO THE DOUBLE RESIZE.  python tools/logofix.py [--write]

imgopt.py's own header describes this failure and then it happened anyway:

    "Run twice with --write it re-resized the already-resized logos - 122x52
     down to 15x6, a seventeenth of the pixels a second time"

Every one of the nine files in imgopt's RESIZE list is at the TWICE size, not
the once size. Measured, shipped against `<file>.orig`:

    file                      orig       shipped   intended   drawn at
    logos/6-hitachi.png       1024x435     15x6      122x52    74.77x25.882
    logos/3-clanx.png         1024x262     17x4      133x34    67.375x16.844
    logos/1-loop.png           658x312     12x6       88x42    44.369x22.184
    logos/2-barbie.png         700x400     18x10     112x64    63.267x32.044
    logos/5-servicebell.png    256x256     25x25      80x80    111.724x40
    logos/4-daolens.png        354x96      74x20     162x44    88.327x22.184
    mocha.png                  188x187      9x9       42x42    20.756x20.645
    work/abacor.png            188x187      9x9       42x42    28x28
    footer/social.png          152x56      38x14      76x28    38x14

So HITACHI ships fifteen pixels wide and is painted at seventy-five, and the
strip renders as six smears. The `.orig` files are all still here, which is what
makes this repairable rather than a re-export.

TWO PIXELS PER PAINTED PIXEL, ON BOTH AXES, AND THAT IS NOT WHAT IMGOPT DID.

imgopt scales by `over` — source px per painted px on the BINDING axis — which
is the right rule for `object-fit: contain` and the wrong one for `fill`. Every
logo in the strip is `object-fit: fill` (hero.css:427), which stretches both
axes independently, so there is no binding axis and the source's own aspect
ratio is not preserved at draw time either way. Under that fit the honest target
is simply 2x the painted box on both axes: the GPU then maps the bitmap 1:1 at
2dppx, and whatever aspect correction the design asks for is baked by LANCZOS
here instead of being done by the sampler at draw time.

The difference is visible on the two logos whose source is padded well away from
the box's proportion — hitachi (content 991x171 inside 1024x435) and servicebell
(199x86 inside 256x256). imgopt gave hitachi 122x52 and the page then stretched
it to 150x52, a 1.23x horizontal resample of an already-small bitmap.

RE-RUNNING THIS IS SAFE, and deliberately so, because that is the property whose
absence caused the damage: it reads `<file>.orig` every time and writes the same
answer, so a second pass is a no-op rather than a second reduction. It never
writes a `.orig` and never reads the shipped file.
"""
import io, os, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WRITE = '--write' in sys.argv

try:
    from PIL import Image
except ImportError:
    print('Pillow required:  python -m pip install pillow')
    sys.exit(1)

# file, painted CSS box (w, h). The box is the element's own, off the markup and
# the stylesheet, NOT off the source: see the note above.
TARGETS = [
    ('assets/img/logos/1-loop.png',        44.369,  22.184),  # hero.css .logostrip__row
    ('assets/img/logos/2-barbie.png',      63.267,  32.044),
    ('assets/img/logos/3-clanx.png',       67.375,  16.844),
    ('assets/img/logos/4-daolens.png',     88.327,  22.184),
    ('assets/img/logos/5-servicebell.png', 111.724, 40.0),
    ('assets/img/logos/6-hitachi.png',     74.77,   25.882),
    ('assets/img/mocha.png',               20.756,  20.645),  # hero.css .recent .favicon img
    ('assets/img/work/abacor.png',         28.0,    28.0),    # work.css .work__brandtop img
    ('assets/img/footer/social.png',       38.0,    14.0),    # footer.css .footer__social
]

DPR = 2


def main():
    bad = 0
    print('%-36s %-11s %-11s %-11s' % ('file', 'orig', 'shipped', '-> 2x box'))
    for rel, bw, bh in TARGETS:
        p = os.path.join(R, rel)
        o = p + '.orig'
        if not os.path.exists(o):
            print('%-36s NO .orig - nothing to restore from' % rel)
            bad += 1
            continue
        src = Image.open(o).convert('RGBA')
        cur = Image.open(p).size if os.path.exists(p) else (0, 0)
        tw, th = int(round(bw * DPR)), int(round(bh * DPR))
        print('%-36s %-11s %-11s %-11s %s' % (
            rel, '%dx%d' % src.size, '%dx%d' % cur, '%dx%d' % (tw, th),
            'ok' if cur == (tw, th) else 'REBUILD'))
        if not WRITE or cur == (tw, th):
            continue
        # LANCZOS, the same filter imgopt uses, and from the ORIGINAL every time
        out = src.resize((tw, th), Image.LANCZOS)
        out.save(p, 'PNG', optimize=True)
    if not WRITE:
        print('\nreport only - pass --write to rebuild')
    return 1 if bad else 0


sys.exit(main())
