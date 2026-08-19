#!/usr/bin/env python
"""Static preflight on the generated fragment shader.

A GLSL compile error draws NOTHING, and a blank canvas reads downstream as a
perfect score — zero correlation, infinite contrast, clean ratios. Two real
bugs got that far (`float L` shadowing the light vector, `float t` shadowing
the phase), so the two cheap classes of mistake are checked before any render:
redeclaration inside main(), and uniforms used or declared but not both.

    python glslcheck.py        -> exits non-zero and explains, or prints OK
"""
import collections, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def dump():
    out = os.path.join(HERE, "shots", "_frag.glsl")
    subprocess.run(["node", os.path.join(HERE, "shots", "_dump.js")],
                   cwd=HERE, capture_output=True, timeout=60)
    if not os.path.exists(out):
        raise SystemExit("could not generate the shader source")
    return open(out, encoding="utf-8").read()


def check(g):
    errs = []
    declared = set()
    for d in re.findall(r"uniform\s+\w+\s+([^;]+);", g):
        declared.update(n.strip() for n in d.split(","))
    used = set(re.findall(r"\bu_[A-Za-z0-9_]+", g))
    if used - declared:
        errs.append("used but not declared: " + ", ".join(sorted(used - declared)))
    if declared - used:
        errs.append("declared but never used: " + ", ".join(sorted(declared - used)))

    # GLSL ES 1.00 (WebGL1) is missing a lot of what modern GLSL has. Calling
    # any of these compiles to a blank canvas with a message nobody reads.
    ES100_MISSING = ("sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
                     "trunc", "round", "roundEven", "modf", "isnan", "isinf",
                     "packSnorm2x16", "unpackSnorm2x16", "textureLod",
                     "determinant", "inverse", "outerProduct", "transpose")
    for fn in ES100_MISSING:
        if re.search(r"(?<![A-Za-z0-9_])" + fn + r"[ ]*[(]", g):
            errs.append("`%s()` does not exist in GLSL ES 1.00 (WebGL1); "
                        "it is ES 3.00 only" % fn)

    body = g[g.index("void main()"):]
    names = re.findall(r"^\s*(?:float|vec2|vec3|vec4|int|bool)\s+([A-Za-z_]\w*)",
                       body, re.M)
    dupes = [k for k, c in collections.Counter(names).items() if c > 1]
    if dupes:
        errs.append("redeclared in main() (a COMPILE ERROR, draws nothing): "
                    + ", ".join(dupes))
    return errs


if __name__ == "__main__":
    errs = check(dump())
    for e in errs:
        print("FAIL  " + e)
    if errs:
        sys.exit(1)
    print("OK    shader passes the static check")
