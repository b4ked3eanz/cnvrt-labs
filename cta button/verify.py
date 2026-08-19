"""Verification pass. Three things the eye cannot check reliably:

  MOTION      does the field actually change, and on the reference's ~3s cycle?
              Measured as autocorrelation vs phase offset, the same statistic
              used on the recording (which went negative at ~1.5s).
  LEGIBILITY  the WORST-CASE WCAG contrast of white text over the shader, taken
              across the whole cycle and both energies. A material that is
              legible on the frame you happened to screenshot is not legible.
  COST        fragment count and the per-frame snoise budget.
"""
import os, re, subprocess, sys
import numpy as np, cv2

import glslcheck

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PAD, GAP, CELL_H, VW, COLS = 14, 14, 132, 1200, 3

# phaseOff is in NOISE UNITS; seconds depend on P.speed, so read it from the
# source rather than hardcoding it — the last run mislabelled every row because
# speed had changed underneath a baked-in constant.
SPEED = float(re.search('\\s*speed:\\s*([0-9.]+)',
              open(os.path.join(HERE, "assets", "js", "cta-shader.js"))
              .read()).group(1))


def srgb_lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def wcag_vs_white(bgr):
    b, g, r = [srgb_lin(bgr[..., i].astype(np.float64)) for i in range(3)]
    L = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return 1.05 / (L + 0.05)


def grid(name, phases, energy):
    cells = ["phaseOff:%s" % p for p in phases]
    rows = (len(cells) + COLS - 1) // COLS
    vh = PAD * 2 + rows * (CELL_H + GAP)
    url = ("http://127.0.0.1:8777/sweep.html?cells=%s&cols=%d&phase=0&energy=%s&nolabel=1"
           % ("|".join(cells), COLS, energy))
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
    # A GLSL compile error draws NOTHING, and a blank canvas silently reports as
    # a perfect score - zero correlation, infinite contrast. Catch it here.
    if float(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).std()) < 3.0:
        raise SystemExit("BLANK RENDER (%s) - shader almost certainly failed to "
                         "compile; check the browser console" % out)
    cw = (VW - 2 * PAD - (COLS - 1) * GAP) / COLS
    # Fixed crop SIZE, not fixed corners: cw is fractional, so deriving both
    # edges by rounding gives cells that differ by a pixel and the correlation
    # below then cannot broadcast.
    CH = int(CELL_H * 2) - 60
    CWpx = int(cw * 2) - 80
    crops = []
    for i in range(len(cells)):
        r, c = divmod(i, COLS)
        x, y = PAD + c * (cw + GAP), PAD + r * (CELL_H + GAP)
        x0, y0 = int(x * 2) + 40, int(y * 2) + 30      # inset past rim + edge band
        crops.append(im[y0:y0 + CH, x0:x0 + CWpx])
    # Also the LABEL box itself. The 4.5:1 guarantee is scoped to the glyphs —
    # away from them the ceiling is deliberately looser (u_lumCapFree) so the
    # gold stays gold — so measuring the whole swatch tests the wrong promise.
    labs = []
    for i in range(len(cells)):
        r, c = divmod(i, COLS)
        x, y = PAD + c * (cw + GAP), PAD + r * (CELL_H + GAP)
        cx, cy = int((x + cw / 2) * 2), int((y + CELL_H / 2) * 2)
        labs.append(im[cy - 26:cy + 26, cx - 150:cx + 150])   # 26px label + pad
    return crops, labs


if __name__ == "__main__":
    # Preflight: a compile error renders blank, and blank looks like a
    # perfect score in every metric below.
    _e = glslcheck.check(glslcheck.dump())
    if _e:
        raise SystemExit("shader static check FAILED - " +
                         "; ".join(_e))

    # phaseOff in noise units; at speed 0.15 u/s, 0.15 units == 1 second.
    phases = [round(SPEED * t, 4) for t in (0.0, 0.25, 0.5, 1.0, 1.5, 2.0)]
    print("=" * 74)
    print("MOTION — autocorrelation of the field vs elapsed time")
    print("  (the reference recording goes NEGATIVE at ~1.5s; that is the target)")
    idle, idle_lab = grid("v_idle", phases, 0)
    base = cv2.cvtColor(idle[0], cv2.COLOR_BGR2GRAY).astype(np.float64)
    base -= base.mean()
    for ph, cr in zip(phases, idle):
        g = cv2.cvtColor(cr, cv2.COLOR_BGR2GRAY).astype(np.float64)
        g -= g.mean()
        den = np.sqrt((base ** 2).sum() * (g ** 2).sum())
        c = (base * g).sum() / den if den else 0
        print("   +%4.2fs   corr %+.3f   (ref: +0.97 / +0.80 / +0.68 / +0.56 / -0.64)"
              % (ph / SPEED, c) if ph == 0 else "   +%4.2fs   corr %+.3f" % (ph / SPEED, c))

    print()
    print("LEGIBILITY — WCAG contrast of #fff over the shader, worst case")
    hov, hov_lab = grid("v_hover", phases, 1)
    for tag, crops in (("idle  UNDER LABEL", idle_lab), ("hover UNDER LABEL", hov_lab),
                       ("idle  whole button", idle), ("hover whole button", hov)):
        worst, worstpct = 99.0, 99.0
        for cr in crops:
            r = wcag_vs_white(cr)
            worst = min(worst, float(r.min()))
            worstpct = min(worstpct, float(np.percentile(r, 1)))
        need = 4.5 if "UNDER LABEL" in tag else 3.0
        verdict = ("PASS" if worstpct >= need else "FAIL") + " (need %.1f)" % need
        print("   %-19s abs min %.2f:1   1st-pct %.2f:1   -> %s"
              % (tag, worst, worstpct, verdict))
    print("=" * 74)
