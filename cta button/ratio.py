#!/usr/bin/env python
"""
Does the button actually show the plate's colours in the plate's proportions?

The four stops are cut at cumulative 0.505 / 0.780 / 0.933, but those are cuts
in `t`, and `t` only means "share of pixels" if it is UNIFORMLY distributed.
The raw field is roughly Gaussian, so without the tanh remap the middle stop
swallows almost everything and the ratios are fiction. u_spread sets that remap
and there is no closed form for it once the sheen is folded in — so it gets
fitted here instead.

Classification is nearest-stop in CIELab, which is the only space where
"nearest colour" means what the eye means.

    python ratio.py                 measure the shipped values
    python ratio.py 1.2,1.9,2.6     sweep u_spread and pick the best
"""
import os, re, subprocess, sys
import numpy as np
import cv2

import glslcheck

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PAD, GAP, CELL_H, VW, COLS = 14, 14, 132, 1200, 3

SRC = open(os.path.join(HERE, "assets", "js", "cta-shader.js")).read()


def num(key):
    return float(re.search(r"\n\s*" + key + r":\s*(-?[0-9.]+)", SRC).group(1))


def pal():
    out = []
    for k in ("c0", "c1", "c2", "c3"):
        m = re.search(r"\n\s*" + k + r":\s*\[([^\]]+)\]", SRC)
        out.append([int(v, 0) for v in m.group(1).split(",")])
    return np.array(out, dtype=np.uint8)


# Cumulative cuts -> the target share of each stop.
R = [num("r0"), num("r1"), num("r2")]
TARGET = np.array([R[0], R[1] - R[0], R[2] - R[1], 1.0 - R[2]])
PAL = pal()


def render(name, specs):
    """specs are full data-p strings, so any combination of knobs can be fitted,
       not just u_spread — the ratios depend on u_lift and u_sheenGain too,
       because both move the driver's centre."""
    # The clamp is OFF while measuring. It is a legibility overlay applied over
    # the material near the glyphs, not part of the material — and on a sweep
    # swatch the label's safe box covers the whole crop, so leaving it on meant
    # every pixel measured at exactly lumCap and the brightest stop could never
    # appear at all. It read as "that colour is never drawn" when the truth was
    # "it is never drawn WHERE I WAS LOOKING".
    cells = [c + ",lumCap:1,lumCapFree:1" for c in specs]
    rows = (len(cells) + COLS - 1) // COLS
    vh = PAD * 2 + rows * (CELL_H + GAP)
    url = ("http://127.0.0.1:8777/sweep.html?cells=%s&cols=%d&phase=2.1&nolabel=1"
           % ("|".join(cells), COLS))
    out = os.path.join(HERE, "shots", "raw", "%s.png" % name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--enable-unsafe-swiftshader",
                    "--use-gl=angle", "--use-angle=swiftshader", "--hide-scrollbars",
                    "--no-first-run", "--no-default-browser-check",
                    "--user-data-dir=" + os.path.join(HERE, "shots", "_profile"),
                    "--force-device-scale-factor=2", "--window-size=%d,%d" % (VW, vh),
                    "--virtual-time-budget=2500", "--screenshot=" + out, url],
                   capture_output=True, timeout=240)
    im = cv2.imread(out)
    if im is None:
        raise SystemExit("render failed")
    if float(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).std()) < 3.0:
        raise SystemExit("BLANK RENDER — the shader almost certainly failed to compile")
    cw = (VW - 2 * PAD - (COLS - 1) * GAP) / COLS
    CH, CW = int(CELL_H * 2) - 60, int(cw * 2) - 80
    crops = []
    for i in range(len(cells)):
        r, c = divmod(i, COLS)
        x, y = PAD + c * (cw + GAP), PAD + r * (CELL_H + GAP)
        # well inside the rim and the edge band, which are not the material
        crops.append(im[int(y * 2) + 30:int(y * 2) + 30 + CH,
                        int(x * 2) + 40:int(x * 2) + 40 + CW])
    return crops


def shares(bgr):
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2Lab).reshape(-1, 3).astype(np.float32)
    ref = cv2.cvtColor(PAL.reshape(1, 4, 3)[:, :, ::-1], cv2.COLOR_BGR2Lab)
    ref = ref.reshape(4, 3).astype(np.float32)
    d = ((lab[:, None, :] - ref[None, :, :]) ** 2).sum(2)
    idx = d.argmin(1)
    return np.bincount(idx, minlength=4) / len(idx)


def hexof(c):
    return "%02x%02x%02x" % (c[0], c[1], c[2])


if __name__ == "__main__":
    # Preflight: a compile error renders blank, and blank looks like a
    # perfect score in every metric below.
    _e = glslcheck.check(glslcheck.dump())
    if _e:
        raise SystemExit("shader static check FAILED - " +
                         "; ".join(_e))

    arg = sys.argv[1] if len(sys.argv) > 1 else str(num("spread"))
    if "|" in arg or ":" in arg:
        specs = arg.split("|")                       # full data-p strings
    else:
        specs = ["spread:%s" % v for v in arg.split(",")]
    crops = render("ratio", specs)

    print("target shares, straight off bg-frame.jpg:")
    print("   " + "   ".join("#%s %4.1f%%" % (hexof(PAL[i]), TARGET[i] * 100)
                             for i in range(4)))
    print()
    print("%-30s %8s %8s %8s %8s   %s" %
          ("params", "#" + hexof(PAL[0]), "#" + hexof(PAL[1]),
           "#" + hexof(PAL[2]), "#" + hexof(PAL[3]), "err"))
    best = None
    for sp, cr in zip(specs, crops):
        got = shares(cr)
        err = float(np.abs(got - TARGET).sum())
        print("%-30s %7.1f%% %7.1f%% %7.1f%% %7.1f%%   %.3f"
              % (sp, got[0] * 100, got[1] * 100, got[2] * 100, got[3] * 100, err))
        if best is None or err < best[0]:
            best = (err, sp)
    print()
    print("best: %s   (total abs error %.3f)" % (best[1], best[0]))
    print("grid: shots/raw/ratio.png")
