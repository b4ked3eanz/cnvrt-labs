# Retro monitor asset — cnvrt showcase

Target: the monitor's screen must match Figma frame `774:8989` (hero `758:5065`)
= **930 x 486.478 px @ (495, 175)** in the 1920x1080 hero. Ratio **1.9117:1**.

## Use this
`final/r3_FINAL.png` — 2147 x 1125.
Screen is exactly 930 x 486.478 at (610.1, 259.4) inside the PNG.

**Place the PNG at x = -115, y = -84** in the 1920x1080 hero.
The screen then lands dead on frame 774:8989. Do not rescale it.

Alternates, same treatment: `r1_FINAL.png` (place -113,-81), `r2_FINAL.png` (place -113,-84).
r1 is the dimmest, r3 the brightest/cleanest.

Proofs: `final/r3_FINAL_proof.png` (orange frame on the screen),
`final/in_situ.png` (full hero composite).

## How they were made
Round 1 (`*.png` in root): 6 concept directions from the two Panasonic TR-005 refs.
Round 2 (`round2/`): v3 locked as the identity reference, stand removed, pitch-black
bg, dimmer + more reflective. r1-r3 = nano_banana, r4-r6 = seedream (screens came out
2.9-3.2:1, unusable).

Raw screen ratios were ~1.78-1.80:1, so each FINAL has a **+6.5% horizontal stretch**
applied to land exactly on 1.9117:1. Imperceptible on this form.

`final/r3_4k_UNUSED.png` — a 4K upscale fired before the "no 4k" call. Not used.

## Watch out
The screen sits inside a stadium-shaped bezel surround. The 930x486 rectangle's corners
tuck just inside the screen's corner radius — correct, but don't scale the asset up
further or the corners will ride onto the bezel.
