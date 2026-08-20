#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
THE CTA'S PALETTE, PULLED FROM THE MOST VIBRANT BITS OF A PLATE.

    python tools/ctapal.py assets/img/bg-frame-2291.jpg
    python tools/ctapal.py assets/img/footer/sky.webp --k 5
    python tools/ctapal.py <img> --rect x y w h --of W H     # a sub-region

Prints the `data-pal` and `data-ratio` attributes to paste onto the element, and
the shares the shader has to cut the ramp at.

HOW THIS DIFFERS FROM `cta button/palette.py`, WHICH IT REPLACES FOR THIS USE.

That one takes the DOMINANT clusters — the biggest ones by pixel count. On a
photograph that is mostly the dark half of the frame: the hero's four came out
#0b4871 / #080a0d / #744210 / #c2996e, and two of those are near-black. It is
the honest answer to "what colour is this picture" and it is the wrong answer to
"what are this picture's colours", which is what a CTA wants — asked for as "the
4-5 most vibrant saturated bits".

So the clusters are ranked by VIBRANCY and not by area:

    vibrancy = S * V * (0.30 + share)

S and V are HSV, both 0..1, so a stop has to be both saturated AND lit to score
— a saturated near-black is a hue nobody can see. The share term is a weight and
not a filter: it stops a 0.2%-of-frame speck of pure red beating a real feature
of the plate, without letting area decide the way it used to. `--k` clusters are
found and the top `--n` by that score are kept.

AND THERE IS A HARD FLOOR UNDER IT, because ranking alone is not enough.

Ranked, the hero still gave up `#04345c` at V 0.36 and the footer sky `#0d1f37`
at V 0.21 — they were the best of what was there, and they are still navy and
near-black. On a plate whose vibrant parts are a small minority the top five by
score can include something nobody would call a colour. Asked for as "no black
or dark shit", which is the right instinct: a CTA is 29px tall and a dark stop
in it does not read as a shade of the material, it reads as a hole in it.

    --minv   discard any cluster below this V before ranking   (default 0.34)
    --mins   ...and below this S                               (default 0.22)
    --floor  then LIFT what survives to at least this V        (default 0.55)

The floor is a lift and not a clamp: V is multiplied so the hue and the
saturation are untouched, which is the same move `cta button/palette.py` makes
for its exposure and for the same reason — the hue is what the plate gave us and
the exposure is a decision. A plate with nothing above the floor at all falls
back to the best `--n` it has and says so, rather than silently shipping four
copies of one colour.

THE SHARES STILL SHIP, BUT THEY ARE PULLED PART OF THE WAY TOWARD EVEN.

The README's point stands — reproducing the colours without the proportions
gives a button that is nominally from the background and looks nothing like it.
But there is a second thing in that README, recorded as a bug: a segment only
0.067 wide meant one stop "measured at exactly 0% — a stop in the palette that
was never once drawn".

Vibrant bits are, by definition, the SMALL parts of a photograph. Measured on
the hero plate, the five most vibrant clusters have real shares of
.354 / .442 / .055 / .059 / .090 — two of them under six percent, which is that
bug by construction rather than by accident. So `--mix` (default 0.5) lerps each
share toward 1/n:

    share = (1 - mix) * real + mix * (1 / n)

At 0 you get the plate's own proportions and two invisible stops; at 1 every
stop gets an equal band and the plate's character is gone. Half keeps the
ordering and the relative weight of the plate — the sky still dominates — while
guaranteeing every colour that was chosen is actually drawn.

THE ORDER IS SOLVED, NOT CHOSEN, and this is the part that matters most.

`cta button/README.md` records the rule the hard way: never lerp between
near-complementary colours, because a 50/50 of teal and amber is olive and it
reads as dirt on the glass. Its four were ordered "as the photograph stacks",
which put the near-black between the blue and the brown and kept them apart. A
generic extractor cannot know how a photograph stacks, so the same requirement
is stated as a cost and minimised over every ordering (24 for four stops, 120
for five — brute force is instant):

    cost = sum over adjacent pairs of  hueDist(a,b) * (1 - dark(a,b))

where `dark` is the darker of the pair. A big hue jump is cheap when one side of
it is dark and expensive when both are lit — which is exactly "the hills are
what separate them", derived rather than observed.
"""
import sys, os, argparse, itertools

try:
    import numpy as np
    from PIL import Image
except ImportError:
    raise SystemExit("needs pillow + numpy:  python -m pip install pillow numpy")

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LUM_CAP = 0.183          # WCAG 4.5:1 against white; must match P.lumCap


def lin(c):
    c = np.asarray(c, dtype=np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def luminance(rgb):
    r, g, b = lin(rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def hexof(rgb):
    return "%02x%02x%02x" % tuple(int(round(max(0, min(255, v)))) for v in rgb)


def hsv(rgb):
    r, g, b = [v / 255.0 for v in rgb]
    mx, mn = max(r, g, b), min(r, g, b)
    d = mx - mn
    if d == 0:            h = 0.0
    elif mx == r:         h = (60 * ((g - b) / d)) % 360
    elif mx == g:         h = 60 * ((b - r) / d) + 120
    else:                 h = 60 * ((r - g) / d) + 240
    return h, (0.0 if mx == 0 else d / mx), mx


def hue_dist(a, b):
    d = abs(hsv(a)[0] - hsv(b)[0]) % 360.0
    return min(d, 360.0 - d) / 180.0        # 0..1


def kmeans(px, k, iters=30):
    """Plain Lloyd with k-means++ seeding. No OpenCV — this repo does not carry
       it, and the whole job is a few thousand samples."""
    rng = np.random.RandomState(7)          # deterministic: the palette ships
    px = px.astype(np.float64)
    cen = [px[rng.randint(len(px))]]
    for _ in range(k - 1):
        d = np.min(((px[:, None, :] - np.array(cen)[None, :, :]) ** 2).sum(2), axis=1)
        s = d.sum()
        cen.append(px[rng.choice(len(px), p=(d / s) if s > 0 else None)])
    cen = np.array(cen)
    lab = np.zeros(len(px), dtype=int)
    for _ in range(iters):
        d = ((px[:, None, :] - cen[None, :, :]) ** 2).sum(2)
        nl = d.argmin(1)
        if (nl == lab).all():
            break
        lab = nl
        for i in range(k):
            m = lab == i
            if m.any():
                cen[i] = px[m].mean(0)
    cnt = np.bincount(lab, minlength=k)
    return [(cen[i], cnt[i] / float(len(px))) for i in range(k)]


def order(stops):
    """The ordering that never lerps two lit complements into each other."""
    best, bestc = None, 1e9
    for perm in itertools.permutations(range(len(stops))):
        c = 0.0
        for i in range(len(perm) - 1):
            a, b = stops[perm[i]][0], stops[perm[i + 1]][0]
            dark = min(hsv(a)[2], hsv(b)[2])
            c += hue_dist(a, b) * (1.0 - dark)
        if c < bestc:
            bestc, best = c, perm
    return [stops[i] for i in best], bestc


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--k", type=int, default=10, help="clusters to find")
    ap.add_argument("--n", type=int, default=5, help="stops to keep (4 or 5)")
    ap.add_argument("--rect", type=float, nargs=4, metavar=("X", "Y", "W", "H"))
    ap.add_argument("--of", type=float, nargs=2, metavar=("W", "H"),
                    help="design-space size the --rect is expressed in")
    ap.add_argument("--lift", type=float, default=1.0,
                    help="exposure multiplier on V, for a plate that is all shadow")
    ap.add_argument("--mix", type=float, default=0.5,
                    help="0 = the plate's real shares, 1 = an even band each")
    ap.add_argument("--minv", type=float, default=0.34, help="reject V below this")
    ap.add_argument("--mins", type=float, default=0.22, help="reject S below this")
    ap.add_argument("--floor", type=float, default=0.55, help="lift survivors to this V")
    a = ap.parse_args()

    p = a.image if os.path.isabs(a.image) else os.path.join(R, a.image)
    im = Image.open(p).convert("RGB")
    if a.rect:
        W, H = (a.of if a.of else im.size)
        sx, sy = im.size[0] / float(W), im.size[1] / float(H)
        im = im.crop((int(a.rect[0] * sx), int(a.rect[1] * sy),
                      int((a.rect[0] + a.rect[2]) * sx), int((a.rect[1] + a.rect[3]) * sy)))
    im = im.resize((160, max(1, int(160 * im.size[1] / float(im.size[0])))), Image.LANCZOS)
    px = np.asarray(im).reshape(-1, 3)

    stops = kmeans(px, a.k)

    def vib(cw):
        h, s, v = hsv(cw[0])
        return s * v * (0.30 + cw[1])

    ranked = sorted(stops, key=vib, reverse=True)

    # THE FLOOR, applied before the ranking is spent. Anything too dark or too
    # grey is not a candidate at all; if that leaves fewer than --n, the best of
    # the rejects fill in and the run says so rather than shipping duplicates.
    bright = [cw for cw in ranked
              if hsv(cw[0])[2] >= a.minv and hsv(cw[0])[1] >= a.mins]
    rest = [cw for cw in ranked if not any(cw is b for b in bright)]
    short = max(0, a.n - len(bright))
    keep = (bright + rest)[:a.n]

    def liftv(c, to):
        """Multiply V up to `to`, leaving hue and saturation untouched."""
        h, s, v = hsv(c)
        c = np.asarray(c, dtype=np.float64)
        if v >= to or v <= 0:
            return c
        return np.clip(c * (to / v), 0, 255)

    keep = [(liftv(c, a.floor), w) for c, w in keep]

    if a.lift != 1.0:
        keep = [(np.clip(c * a.lift, 0, 255), w) for c, w in keep]

    keep, cost = order(keep)
    tot = sum(w for _, w in keep) or 1.0
    n = float(len(keep))
    share = [(1.0 - a.mix) * (w / tot) + a.mix * (1.0 / n) for _, w in keep]
    s = sum(share)
    share = [v / s for v in share]

    print("image   %s  (%d clusters, keeping the %d most vibrant, mix %.2f)"
          % (a.image, a.k, a.n, a.mix))
    print("floor   reject V<%.2f S<%.2f, then lift to V>=%.2f%s"
          % (a.minv, a.mins, a.floor,
             "   [%d stop(s) had to come from below the floor]" % short if short else ""))
    print("order cost %.3f  — lower means no lit complement sits next to another\n" % cost)
    print("%-4s %-9s %-7s %-7s %-7s %-8s %s" % ("i", "hex", "band", "S", "V", "lum", "vs #fff"))
    for i, ((c, w), sh) in enumerate(zip(keep, share)):
        h, s, v = hsv(c)
        L = luminance(c)
        print("%-4d #%-8s %-7.3f %-7.2f %-7.2f %-8.3f %.2f:1"
              % (i, hexof(c), sh, s, v, L, 1.05 / (L + 0.05)))

    cum, acc = [], 0.0
    for sh in share[:-1]:
        acc += sh
        cum.append(acc)

    print()
    over = [i for i, (c, _) in enumerate(keep) if luminance(c) > LUM_CAP]
    if over:
        print("NOTE  stop(s) %s are over the %.3f legibility ceiling on their own, so"
              % (", ".join(str(i) for i in over), LUM_CAP))
        print("      the shader clamps the BODY as well as the highlights. That is not")
        print("      fatal — it is what lumCap is for — but the button will read flatter.")
    else:
        print("OK    every stop is under the %.3f ceiling; only the highlights clamp." % LUM_CAP)

    print()
    print('data-pal="' + ",".join("c%d:%s" % (i, hexof(c)) for i, (c, _) in enumerate(keep)) + '"')
    # the shader's paramsFor() already parses data-p for any key in P, so the
    # ratios ride the same attribute rather than inventing a second one
    print('data-p="' + ",".join("r%d:%.3f" % (i, v) for i, v in enumerate(cum)) + '"')


if __name__ == "__main__":
    main()
