# -*- coding: utf-8 -*-
"""tools/fonts-extract.py - take the six inlined faces back out of fonts.css.

assets/fonts/fonts.css is 167 KB of base64 woff2 inside a RENDER-BLOCKING
stylesheet. Four of the six faces already exist as standalone .woff2 beside it,
unused; two - OT Marmo 450 and OT Marmo 500 - exist only as base64, which is
the reason the file could not simply be switched to url() references.

This writes those two out (and verifies the four that already exist byte for
byte), so the switch becomes a one-edit change rather than an export job.

    python tools/fonts-extract.py            # report
    python tools/fonts-extract.py --write    # write the missing files

IT DOES NOT TOUCH fonts.css. Externalising the faces changes WHEN text can
paint, not just how many bytes move, and that is a call for a person:

  * base64 costs 33% over the binary. 167 KB of CSS carries 127 KB of font.
  * every byte of it is in the critical path, because a stylesheet blocks
    render. Switching to url() + <link rel=preload> takes the critical CSS to
    about 1 KB and lets the six faces download in parallel with it.
  * but all six are `font-display: block`, which is currently free - the bytes
    arrive WITH the stylesheet, so there is never a moment where the face is
    missing. Externalised, `block` becomes a real invisible-text window on a
    slow connection, and `swap` becomes a real reflow.
  * and the page sits behind loader.js's deliberate 5-second floor, which
    already waits on document.fonts.ready. So the win is real on the network
    and close to invisible to a first-time visitor here.

assets/js/ftr-hudfont.js keeps its own inlined copy of VCR OSD Mono either way,
and that one IS load-bearing: the footer HUD is rasterised by loading an SVG
into an <img>, which is an isolated document that the page's stylesheets do not
reach. See the note at the top of that file.

Two of the six are `...UnlicensedTrial`, which is a licensing question before it
is a payload one.
"""
import base64
import hashlib
import io
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FONTS = os.path.join(ROOT, 'assets', 'fonts')
WRITE = '--write' in sys.argv

# what to call each face on disk. Keyed by (family, weight) so a re-export that
# reorders the file cannot silently rename anything.
NAMES = {
    ('Neue Montreal', '500'): 'NeueMontreal-Medium.woff2',
    ('VCR OSD Mono', '400'): 'VCR_OSD_MONO_1.001.woff2',
    ('OT Marmo', '400'): 'OTMarmoUnlicensedTrial-Regular.woff2',
    ('OT Scholar', '350'): 'OTScholarUnlicensedTrial-Regular.woff2',
    ('OT Marmo', '450'): 'OTMarmoUnlicensedTrial-Book.woff2',
    ('OT Marmo', '500'): 'OTMarmoUnlicensedTrial-Medium.woff2',
}

css = io.open(os.path.join(FONTS, 'fonts.css'), encoding='utf-8').read()
faces = re.findall(r'@font-face\s*\{(.*?)\}', css, re.S)

print('fonts.css is %.0f KB' % (len(css) / 1024.0))
print()
print('%-16s %-7s %9s  %-40s %s' % ('family', 'weight', 'bytes', 'file', 'state'))

total = 0
missing = 0
for b in faces:
    fam = re.search(r"font-family:\s*'([^']+)'", b).group(1)
    wt = re.search(r'font-weight:\s*(\d+)', b)
    wt = wt.group(1) if wt else '400'
    m = re.search(r'base64,([A-Za-z0-9+/=]+)', b)
    if not m:
        print('%-16s %-7s %9s  %-40s NOT INLINE - already a url()' % (fam, wt, '-', ''))
        continue
    raw = base64.b64decode(m.group(1))
    total += len(raw)
    name = NAMES.get((fam, wt))
    if not name:
        print('%-16s %-7s %9d  %-40s ?? no filename in NAMES' % (fam, wt, len(raw), ''))
        continue
    p = os.path.join(FONTS, name)
    if os.path.exists(p):
        same = hashlib.md5(open(p, 'rb').read()).hexdigest() == hashlib.md5(raw).hexdigest()
        state = 'on disk, identical' if same else 'ON DISK BUT DIFFERENT - not overwritten'
    else:
        missing += 1
        state = 'WRITTEN' if WRITE else 'missing (pass --write)'
        if WRITE:
            with open(p, 'wb') as f:
                f.write(raw)
    print('%-16s %-7s %9d  %-40s %s' % (fam, wt, len(raw), name, state))

print()
print('%d faces, %.0f KB of woff2 carried as %.0f KB of base64 in render-blocking CSS'
      % (len(faces), total / 1024.0, len(css) / 1024.0))
print('%d face(s) had no standalone file%s' % (missing, '' if WRITE else ' - pass --write'))
