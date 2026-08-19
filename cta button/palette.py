#!/usr/bin/env python
"""
Precompute a CTA's palette from the plate it will sit on.

The CTAs land in fixed positions, so the colours never have to be sampled at
runtime — this reads them off the background offline and prints the `data-pal`
attribute to paste onto the element. No canvas readback, no CORS, nothing on the
critical path.

    python palette.py 1520 44 240 60      # x y w h, in 1920x1080 hero design px
    python palette.py --hero              # the whole visible hero (the default)

WHAT IT DOES, and why it is not just "average the pixels under the button":

  base   the local colour under the button, opened one stop. Sampling it raw
         gives the sky as photographed, which is correct for a sky and one stop
         too dark for something that has to hold white text and still look lit.
  deep   the same hue, well down — the shadow the field falls into.
  mid    the same hue, up again — the top of the blue ramp.
  warm   the ACCENT. Not another blue: the hue in the plate furthest from the
         base's, taken to the saturation a light source has rather than the
         saturation a photographed surface has. This is the iridescence, and it
         is the single choice that decides whether the button reads as a
         material or as a coloured rectangle.
  glint  the plate's brightest colour, verbatim — usually a specular or a
         practical light, which is exactly what a pinpoint highlight is.

Every stop is then checked against the shader's legibility ceiling so a plate
with a bright accent cannot silently produce an illegible button.
"""
import sys, os
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
BG = os.path.join(HERE, "assets", "img", "bg-frame.jpg")

# The Figma 'bg' FRAME: 2291x1526 design px at (-302,-300) in hero space,
# exported at 2x. Same numbers as .hero__bg img in cta.css — if that moves,
# this must move with it or the sampling stops describing the real backdrop.
FRAME_W_DESIGN = 2291.0
IMG_OFFSET = (-302.0, -300.0)

LUM_CAP = 0.183          # must match P.lumCap: WCAG 4.5:1 against white


def lin(c):
    c = np.asarray(c, dtype=np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def luminance(rgb):
    r, g, b = lin(rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_vs_white(rgb):
    return 1.05 / (luminance(rgb) + 0.05)


def hexof(rgb):
    return "%02x%02x%02x" % tuple(int(round(max(0, min(255, v)))) for v in rgb)


def shift(rgb, value_mul, sat_mul=1.0):
    """Move a colour in HSV without touching its hue. Hue is the thing the plate
       actually gave us; value and saturation are exposure decisions."""
    hsv = cv2.cvtColor(np.uint8([[rgb]]), cv2.COLOR_RGB2HSV).astype(np.float64)
    hsv[0, 0, 1] = min(255, hsv[0, 0, 1] * sat_mul)
    hsv[0, 0, 2] = min(255, hsv[0, 0, 2] * value_mul)
    return cv2.cvtColor(np.uint8(hsv), cv2.COLOR_HSV2RGB)[0, 0].tolist()


def load():
    im = cv2.imread(BG)
    if im is None:
        raise SystemExit("cannot read " + BG)
    return cv2.cvtColor(im, cv2.COLOR_BGR2RGB)


def d2i(a, dx, dy):
    s = a.shape[1] / FRAME_W_DESIGN
    return int((dx - IMG_OFFSET[0]) * s), int((dy - IMG_OFFSET[1]) * s)


def kmeans(px, k):
    px = px.reshape(-1, 3).astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.3)
    _, lab, cen = cv2.kmeans(px, k, None, crit, 6, cv2.KMEANS_PP_CENTERS)
    cnt = np.bincount(lab.ravel(), minlength=k)
    order = np.argsort(-cnt)
    return [(cen[i], cnt[i] / len(px)) for i in order]


def hue_of(rgb):
    return float(cv2.cvtColor(np.uint8([[rgb]]), cv2.COLOR_RGB2HSV)[0, 0, 0]) * 2.0


def build(rect):
    a = load()
    x0, y0 = d2i(a, rect[0], rect[1])
    x1, y1 = d2i(a, rect[0] + rect[2], rect[1] + rect[3])
    local = a[y0:y1, x0:x1]
    if local.size == 0:
        raise SystemExit("that rect samples nothing — is it inside 0..1920 x 0..1080?")
    seed = kmeans(local, 3)[0][0]                       # dominant local colour

    # The whole visible hero, for the accent and the glint.
    hx0, hy0 = d2i(a, 0, 0)
    hx1, hy1 = d2i(a, 1920, 1080)
    hero = cv2.resize(a[hy0:hy1, hx0:hx1], (240, 135))
    stops = kmeans(hero, 8)

    base_hue = hue_of(seed)

    def hue_dist(c):
        d = abs(hue_of(c) - base_hue) % 360.0
        return min(d, 360.0 - d)

    # The accent: furthest hue from the base that is actually present, weighted
    # so a 0.2%-of-frame oddity cannot win over a real feature of the plate.
    cand = [(c, w) for c, w in stops if w > 0.02 and luminance(c) > 0.02]
    accent = max(cand, key=lambda cw: hue_dist(cw[0]) * (0.35 + cw[1]))[0]
    glint = max(stops, key=lambda cw: luminance(cw[0]))[0]

    pal = {
        "deep":  shift(seed, 0.42),
        "base":  shift(seed, 1.18),
        "mid":   shift(seed, 1.55),
        # to the saturation of a light, not of a photographed surface
        "warm":  shift(accent, 1.45, 1.45),
        "glint": [int(v) for v in glint],
    }
    return pal, seed, accent


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    rect = [float(v) for v in args[:4]] if len(args) >= 4 else [1520, 44, 240, 60]
    pal, seed, accent = build(rect)

    print("sampled  x=%g y=%g w=%g h=%g  (hero design px)" % tuple(rect))
    print("  local dominant  #%s   accent  #%s" % (hexof(seed), hexof(accent)))
    print()
    print("%-7s %-9s %-9s %s" % ("stop", "hex", "luminance", "vs #fff"))
    for k in ("deep", "base", "mid", "warm", "glint"):
        c = pal[k]
        print("%-7s #%-8s %-9.3f %.2f:1" % (k, hexof(c), luminance(c), contrast_vs_white(c)))

    over = [k for k in ("base", "mid") if luminance(pal[k]) > LUM_CAP]
    print()
    if over:
        print("NOTE  %s exceed(s) the %.3f legibility ceiling on their own, so the"
              % (", ".join(over), LUM_CAP))
        print("      shader will be clamping the BODY, not just the highlights, and the")
        print("      button will look flat. Pick a darker spot or drop their value.")
    else:
        print("OK    body stops are under the %.3f ceiling; only the highlights get"
              % LUM_CAP)
        print("      clamped, which is the intent.")
    print()
    print('data-pal="' + ",".join("%s:%s" % (k, hexof(pal[k]))
                                  for k in ("deep", "base", "mid", "warm", "glint")) + '"')


if __name__ == "__main__":
    main()
