#!/usr/bin/env python
"""Pixel diff two screenshots -> overlay image + region stats (JSON on stdout)."""
import sys, json, argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("a"); ap.add_argument("b")
ap.add_argument("--output", default="diff.png")
ap.add_argument("--threshold", type=float, default=10.0)  # 0-100
ap.add_argument("--grid", type=int, default=40)           # region cell size
args = ap.parse_args()

A = Image.open(args.a).convert("RGB")
B = Image.open(args.b).convert("RGB")
if A.size != B.size:
    B = B.resize(A.size, Image.LANCZOS)

a = np.asarray(A).astype(np.int16)
b = np.asarray(B).astype(np.int16)
delta = np.abs(a - b).max(axis=2)              # worst channel per pixel
mask = delta > (args.threshold / 100.0 * 255.0)

h, w = mask.shape
out = np.asarray(B).copy()
out[mask] = (out[mask] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
Image.fromarray(out).save(args.output)

# Coarse region map so the numbers say WHERE, not just how much.
g = args.grid
regions = []
for y in range(0, h, g):
    for x in range(0, w, g):
        cell = mask[y:y+g, x:x+g]
        frac = cell.mean()
        if frac > 0.12:
            regions.append({"x": x, "y": y, "w": g, "h": g,
                            "frac": round(float(frac), 3),
                            "mean_delta": int(delta[y:y+g, x:x+g][cell].mean()) if cell.any() else 0})
regions.sort(key=lambda r: -r["frac"] * r["mean_delta"])

print(json.dumps({
    "total_pixels": int(h * w),
    "diff_pixels": int(mask.sum()),
    "diff_percentage": round(float(mask.mean() * 100), 3),
    "mean_delta_overall": round(float(delta.mean()), 2),
    "worst_regions": regions[:24],
}, indent=1))
