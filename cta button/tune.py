#!/usr/bin/env python
"""
Fit the CTA shader against the reference recording, numerically.

The eye is a bad judge of "how much grain is too much" at 145x48, so this
measures the same three things on both the reference card and our render and
scores the difference:

  SPECTRUM   1-D horizontal power spectrum of luminance along the text-free
             bands, in cycles per button width. The reference is dominated by
             k=1..2 (features half the button wide or bigger). This is the
             number that catches "it looks like crumpled foil".
  MODULATION luma min/mean/max in those same bands. The reference swings only
             +/-12% about its mean, which is why white text survives on it.
  BRIGHT     fraction of pixels in the top of the range. The reference's glint
             is sparse - 5-10%, not a bright field.

Horizontal 1-D rather than a 2-D radial spectrum because these buttons are ~3:1
and the field's variation is overwhelmingly horizontal; a radial average over a
3:1 window mixes axes that are not comparable.

  python tune.py ref                      re-measure the reference, cache it
  python tune.py shot <name> [k=v ...]    render + measure one parameter set
  python tune.py sweep <key> <v1,v2,..>   sweep one key, print a table
"""
import json, os, subprocess, sys
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
REF_MP4 = os.path.join(HERE, "Screen Recording 2026-08-15 154141.mp4")
CACHE = os.path.join(HERE, "shots", "_ref.json")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
URL = "http://127.0.0.1:8777/index.html#lab"

# Lab swatch on a 1920x1080 viewport at dpr2: CSS x 700..1220, y 300..470.
LAB = (1400, 600, 2440, 940)
# Text-free bands, as fractions of the swatch height. These are the reference
# card's rows 4-14 and 57-66 — ABOVE its title and BELOW its subtitle. Taking a
# fatter band is the obvious mistake: it swallows the white text, whose edges
# are pure high-frequency energy and whose luminance is 240, which wrecks both
# the spectrum and the modulation figure.
BANDS_R = [(0.057, 0.200), (0.814, 0.943)]
XPAD = 0.045                             # fraction of width trimmed each side
NORM_W = 128                             # every band resampled to this width


def bands_of(img):
    """Text-free luminance bands, each area-resampled to a common NORM_W.

       Normalising the width is what makes a 167px reference card and a 1040px
       render comparable at all: after this, bin k means 'k cycles across the
       button' for both. INTER_AREA box-filters on the way down, which also
       takes the reference's H.264 noise out of the high bins — without it the
       compression, not the material, dominates everything above k=4."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    h, w = g.shape
    x0, x1 = int(w * XPAD), int(w * (1 - XPAD))
    out = []
    for a, b in BANDS_R:
        y0, y1 = int(h * a), max(int(h * b), int(h * a) + 2)
        band = g[y0:y1, x0:x1]
        out.append(cv2.resize(band, (NORM_W, 8), interpolation=cv2.INTER_AREA))
    return out


def stats(img):
    bs = bands_of(img)
    allpx = np.concatenate([b.ravel() for b in bs])

    # ---- modulation -----------------------------------------------------
    lo, mid, hi = np.percentile(allpx, [2, 50, 98])
    modulation = (hi - lo) / 2.0 / max(mid, 1e-6)
    bright = float((allpx > mid + 0.55 * (hi - mid)).mean())

    # ---- 1-D horizontal spectrum, cycles per button width ---------------
    cum = np.zeros(9)
    n = 0
    for b in bs:
        sig = b.mean(0)                       # collapse across the band's height
        sig = sig - sig.mean()
        sig = sig * np.hanning(len(sig))
        P = np.abs(np.fft.rfft(sig)) ** 2
        P[0] = 0.0
        tot = P[1:].sum()
        if tot <= 0:
            continue
        c = np.cumsum(P) / tot
        for k in range(1, 9):
            cum[k] += c[min(k, len(c) - 1)]
        n += 1
    if n:
        cum /= n
    return {
        "modulation": float(modulation),
        "bright": bright,
        "mean": float(mid),
        "k1": float(cum[1]), "k2": float(cum[2]),
        "k3": float(cum[3]), "k4": float(cum[4]), "k6": float(cum[6]),
    }


def measure_reference():
    cap = cv2.VideoCapture(REF_MP4)
    X, Y, W, H = 8, 49, 167, 70
    segs = [(4.0, 4.6), (5.4, 6.8), (11.8, 13.0), (13.6, 15.0)]
    acc = []
    for t0, t1 in segs:
        for t in np.arange(t0, t1, 1 / 10):
            cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
            ok, fr = cap.read()
            if not ok:
                continue
            acc.append(stats(fr[Y:Y + H, X:X + W]))
    cap.release()
    if not acc:
        raise SystemExit("could not read the reference")
    keys = acc[0].keys()
    ref = {k: float(np.median([a[k] for a in acc])) for k in keys}
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(ref, open(CACHE, "w"), indent=1)
    return ref


def load_reference():
    if os.path.exists(CACHE):
        return json.load(open(CACHE))
    return measure_reference()


# sweep.html's own geometry, in CSS px. Must track its <style>.
PAD, GAP, CELL_H, VW = 14, 14, 132, 1200


def chrome(url, out, vw, vh):
    """One headless render. --user-data-dir is NOT optional: without it every
       invocation fights the default profile's lock and the second one hangs
       forever instead of failing."""
    prof = os.path.join(HERE, "shots", "_profile")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu",
                    "--enable-unsafe-swiftshader", "--use-gl=angle",
                    "--use-angle=swiftshader", "--hide-scrollbars",
                    "--no-first-run", "--no-default-browser-check",
                    "--user-data-dir=" + prof,
                    "--force-device-scale-factor=2",
                    "--window-size=%d,%d" % (vw, vh),
                    "--virtual-time-budget=2500", "--screenshot=" + out, url],
                   capture_output=True, timeout=180)
    im = cv2.imread(out)
    if im is None:
        raise SystemExit("render failed: " + out)
    return im


def render_cells(name, cells, cols=3, phase=3.4, pal0=""):
    """Render N parameter sets as one grid, in ONE Chrome launch, and hand back
       the cropped swatches. Through swiftshader a launch is ~20-60s, so doing
       this per candidate is what makes a sweep unaffordable."""
    rows = (len(cells) + cols - 1) // cols
    vh = PAD * 2 + rows * (CELL_H + GAP)
    cell_w = (VW - 2 * PAD - (cols - 1) * GAP) / cols
    q = "cells=%s&cols=%d&phase=%s" % ("|".join(cells).replace(" ", ""), cols, phase)
    if pal0:
        q += "&pal0=" + pal0
    url = "http://127.0.0.1:8777/sweep.html?" + q
    out = os.path.join(HERE, "shots", "raw", "%s.png" % name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im = chrome(url, out, VW, vh)

    crops = []
    for i in range(len(cells)):
        r, c = divmod(i, cols)
        x = PAD + c * (cell_w + GAP)
        y = PAD + r * (CELL_H + GAP)
        # x2 for dpr, and trim 3px off every side so the tag chip and the
        # rim's own hairline stay out of the statistics.
        crops.append(im[int(y * 2) + 3:int((y + CELL_H) * 2) - 3,
                        int(x * 2) + 3:int((x + cell_w) * 2) - 3])
    return crops


def render(name, params, phase=3.4):
    p = ",".join("%s:%s" % (k, v) for k, v in params.items())
    return render_cells(name, [p], cols=1, phase=phase)[0]


def score(s, ref):
    """Lower is better. Spectrum is weighted hardest - it is the failure mode
       that makes the material read as the wrong thing entirely."""
    return (3.0 * abs(s["k2"] - ref["k2"])
            + 2.0 * abs(s["k4"] - ref["k4"])
            + 1.0 * abs(s["k1"] - ref["k1"])
            + 1.2 * abs(s["modulation"] - ref["modulation"])
            + 0.8 * abs(s["bright"] - ref["bright"]))


HDR = "%-22s %6s %6s %6s %6s  %8s %7s  %7s" % (
    "name", "k1", "k2", "k4", "k6", "modul", "bright", "SCORE")


def line(name, s, ref):
    return "%-22s %6.3f %6.3f %6.3f %6.3f  %8.3f %7.3f  %7.4f" % (
        name, s["k1"], s["k2"], s["k4"], s["k6"],
        s["modulation"], s["bright"], score(s, ref))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "ref"
    if cmd == "ref":
        r = measure_reference()
        print("reference (median over 4 colour segments):")
        for k, v in r.items():
            print("   %-11s %.4f" % (k, v))
    elif cmd == "shot":
        ref = load_reference()
        name = sys.argv[2]
        params = dict(kv.split("=", 1) for kv in sys.argv[3:])
        s = stats(render(name, params))
        print(HDR)
        print(line("REFERENCE", ref, ref))
        print(line(name, s, ref))
    elif cmd == "sweep":
        # python tune.py sweep <key> <v1,v2,...> [base_k=v ...]
        ref = load_reference()
        key, vals = sys.argv[2], sys.argv[3].split(",")
        base = dict(kv.split("=", 1) for kv in sys.argv[4:])
        cells, tags = [], []
        for v in vals:
            p = dict(base); p[key] = v
            cells.append(",".join("%s:%s" % (a, b) for a, b in p.items()))
            tags.append("%s=%s" % (key, v))
        crops = render_cells("sw_" + key, cells, cols=3)
        print(HDR)
        print(line("REFERENCE", ref, ref))
        best = None
        for tag, crop in zip(tags, crops):
            s = stats(crop)
            print(line(tag, s, ref))
            sc = score(s, ref)
            if best is None or sc < best[0]:
                best = (sc, tag)
        print("\nbest %s  (score %.4f)   grid: shots/raw/sw_%s.png"
              % (best[1], best[0], key))
    elif cmd == "grid":
        # python tune.py grid <name> <p1|p2|...>   arbitrary candidates
        ref = load_reference()
        name, cells = sys.argv[2], sys.argv[3].split("|")
        crops = render_cells(name, cells, cols=3)   # cells may be "p;pal"
        print(HDR)
        print(line("REFERENCE", ref, ref))
        for c, crop in zip(cells, crops):
            print(line(c[:22], stats(crop), ref))
        print("\ngrid: shots/raw/%s.png" % name)
