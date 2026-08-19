"""Render the SHIPPING button under several palettes, same ratios, side by side.
   The ratios are the user's ask; how far the plate's own SHADOW should be taken
   literally is a taste call, so it gets shown rather than decided."""
import os, subprocess, sys
import numpy as np, cv2
HERE=os.path.dirname(os.path.abspath(__file__))
CHROME=r"C:\Program Files\Google\Chrome\Application\chrome.exe"
VARIANTS=[
 ("A  strict plate",      "c0Hex=0b4871&c1Hex=080a0d&c2Hex=744210&c3Hex=c2996e"),
 ("B  darks lifted",      "c0Hex=0b4871&c1Hex=07182b&c2Hex=8f5415&c3Hex=c2996e"),
 ("C  darks+warms lifted","c0Hex=0d5286&c1Hex=07182b&c2Hex=b06a1e&c3Hex=d8ab7a"),
]
rows=[]
for lbl,q in VARIANTS:
    out=os.path.join(HERE,"shots","raw","var_%s.png"%lbl.split()[0])
    os.makedirs(os.path.dirname(out),exist_ok=True)
    subprocess.run([CHROME,"--headless=new","--disable-gpu","--enable-unsafe-swiftshader",
        "--use-gl=angle","--use-angle=swiftshader","--hide-scrollbars","--no-first-run",
        "--user-data-dir="+os.path.join(HERE,"shots","_profile"),
        "--force-device-scale-factor=2","--window-size=1920,1080","--virtual-time-budget=2500",
        "--screenshot="+out,
        "http://127.0.0.1:8777/index.html?phase=2.1&energy=0&"+q],
        capture_output=True,timeout=180)
    im=cv2.imread(out)
    if im is None: raise SystemExit("render failed "+lbl)
    rows.append((lbl, im[128:250, 2955:3525]))
Z=2
h=rows[0][1].shape[0]*Z; w=rows[0][1].shape[1]*Z
sheet=np.full((len(rows)*(h+24)+8, w+16,3),18,np.uint8)
for i,(lbl,cr) in enumerate(rows):
    big=cv2.resize(cr,(cr.shape[1]*Z,cr.shape[0]*Z),interpolation=cv2.INTER_NEAREST)
    y=6+i*(h+24)
    sheet[y:y+big.shape[0],8:8+big.shape[1]]=big
    cv2.putText(sheet,lbl,(10,y+big.shape[0]+17),cv2.FONT_HERSHEY_SIMPLEX,.55,
                (215,220,230),1,cv2.LINE_AA)
cv2.imwrite(os.path.join(HERE,"shots","_variants.png"),sheet)
print("shots/_variants.png",sheet.shape)
