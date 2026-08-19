# -*- coding: utf-8 -*-
import io, os, sys
R = 'D:/ultron jits/cnvrt run 4/'
_ok = [0]; _bad = [0]
CR = chr(13); LF = chr(10)
def edit(rel, frm, to, label):
    p = R + rel
    raw = io.open(p, encoding='utf-8', newline='').read()
    crlf = (CR + LF) in raw
    s = raw.replace(CR + LF, LF)
    f = frm.replace(CR + LF, LF)
    n = s.count(f)
    if n != 1:
        print('!! %s (%s): matched %d - SKIPPED' % (label, rel, n)); _bad[0] += 1; return False
    out = s.replace(f, to.replace(CR + LF, LF))
    if crlf: out = out.replace(LF, CR + LF)
    io.open(p, 'w', encoding='utf-8', newline='').write(out)
    print('ok  ' + label); _ok[0] += 1; return True
def report():
    print(); print('%d applied, %d failed' % (_ok[0], _bad[0]))
    if _bad[0]: sys.exit(1)
