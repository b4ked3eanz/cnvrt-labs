"""Render the SHIPPING button at several edgeW values, stacked for comparison.
   The lab swatch cannot show this: edgeW is an absolute px band, so it eats a
   third of a 48px-tall button and almost nothing of a 170px one."""
import os, subprocess, sys
import numpy as np, cv2
HERE=os.path.dirname(os.path.abspath(__file__))
CHROME=r"C:\Program Files\Google\Chrome\Application\chrome.exe"
vals=sys.argv[1:] or ["13","9","6","4"]
rows=[]
for v in vals:
    out=os.path.join(HERE,"shots","raw","edge_%s.png"%v)
    os.makedirs(os.path.dirname(out),exist_ok=True)
    subprocess.run([CHROME,"--headless=new","--disable-gpu","--enable-unsafe-swiftshader",
        "--use-gl=angle","--use-angle=swiftshader","--hide-scrollbars","--no-first-run",
        "--user-data-dir="+os.path.join(HERE,"shots","_profile"),
        "--force-device-scale-factor=2","--window-size=1920,1080","--virtual-time-budget=2500",
        "--screenshot="+out,
        "http://127.0.0.1:8777/index.html?phase=2.1&energy=0&edgeW="+v],
        capture_output=True,timeout=180)
    im=cv2.imread(out)
    if im is None: raise SystemExit("render failed")
    rows.append((v, im[130:250, 2960:3520]))
Z=2
h=rows[0][1].shape[0]*Z; w=rows[0][1].shape[1]*Z
sheet=np.full((len(rows)*(h+22)+8, w+16,3),18,np.uint8)
for i,(v,cr) in enumerate(rows):
    big=cv2.resize(cr,(cr.shape[1]*Z,cr.shape[0]*Z),interpolation=cv2.INTER_NEAREST)
    y=6+i*(h+22)
    sheet[y:y+big.shape[0],8:8+big.shape[1]]=big
    cv2.putText(sheet,"edgeW = %s px"%v,(10,y+big.shape[0]+16),
                cv2.FONT_HERSHEY_SIMPLEX,.5,(210,215,225),1,cv2.LINE_AA)
cv2.imwrite(os.path.join(HERE,"shots","_edge.png"),sheet)
print("shots/_edge.png",sheet.shape)
