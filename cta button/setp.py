#!/usr/bin/env python
"""Set defaults in cta-shader.js's P block:  python setp.py speed=0.22 lift=-0.55

Exists because hand-rolled regex edits silently no-op'd a whole batch once — the
first key already held its target value, the assert fired, and NOTHING was
written while the run carried on and reported numbers for the old build."""
import io, re, sys

P = "assets/js/cta-shader.js"


def set_many(pairs):
    s = io.open(P, encoding="utf-8").read()
    out = []
    for k, v in pairs:
        pat = re.compile(r"(\n    " + re.escape(k) + r":\s*)(-?[0-9.]+)(,?)")
        m = pat.search(s)
        if not m:
            raise SystemExit("no such parameter: " + k)
        old = m.group(2)
        s = s[:m.start()] + m.group(1) + v + m.group(3) + s[m.end():]
        out.append("%-12s %8s -> %-8s%s" % (k, old, v, "" if old != v else "(unchanged)"))
    io.open(P, "w", encoding="utf-8", newline="\n").write(s)
    return out


if __name__ == "__main__":
    pairs = [a.split("=", 1) for a in sys.argv[1:]]
    if not pairs:
        raise SystemExit(__doc__)
    for line in set_many(pairs):
        print(line)
