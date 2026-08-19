"""Render the SHIPPING button — real size, real plate — idle and hovered.
   The lab swatch is for judging the material; this is for judging the button."""
import os, subprocess, sys
import numpy as np, cv2
HERE=os.path.dirname(os.path.abspath(__file__))
CHROME=r"C:\Program Files\Google\Chrome\Application\chrome.exe"
def shot(name, q):
    out=os.path.join(HERE,"shots","raw",name+".png")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run([CHROME,"--headless=new","--disable-gpu","--enable-unsafe-swiftshader",
        "--use-gl=angle","--use-angle=swiftshader","--hide-scrollbars","--no-first-run",
        "--no-default-browser-check","--user-data-dir="+os.path.join(HERE,"shots","_profile"),
        "--force-device-scale-factor=2","--window-size=1920,1080","--virtual-time-budget=2500",
        "--screenshot="+out,"http://127.0.0.1:8777/index.html?"+q],capture_output=True,timeout=180)
    return cv2.imread(out)

phase = sys.argv[1] if len(sys.argv)>1 else "3.4"
rows=[]
for lbl,q in [("idle","phase=%s&energy=0"%phase),("HOVER","phase=%s&energy=1"%phase)]:
    im=shot("real_"+lbl,q)
    if im is None: raise SystemExit("no render")
    # locate the button: the only strongly non-background region top-right
    roi=im[100:280, 2800:3560]
    g=cv2.cvtColor(roi,cv2.COLOR_BGR2GRAY)
    m=(cv2.absdiff(g, int(np.median(g)))>18).astype(np.uint8)
    ys,xs=np.nonzero(m)
    if len(xs)<50: x0,y0,x1,y1=2900,140,3530,250
    else:
        x0,x1=2800+xs.min()-14, 2800+xs.max()+14
        y0,y1=100+ys.min()-14, 100+ys.max()+14
    crop=im[y0:y1, x0:x1]
    rows.append((lbl, crop, (x1-x0)//2, (y1-y0)//2))
    print(lbl, "button box (css px):", (x1-x0)//2, "x", (y1-y0)//2)

Z=3
h=max(r[1].shape[0] for r in rows)*Z
w=max(r[1].shape[1] for r in rows)*Z
sheet=np.full((len(rows)*(h+26)+8, w+16, 3), 18, np.uint8)
for i,(lbl,crop,cw,ch) in enumerate(rows):
    big=cv2.resize(crop,(crop.shape[1]*Z,crop.shape[0]*Z),interpolation=cv2.INTER_NEAREST)
    y=6+i*(h+26)
    sheet[y:y+big.shape[0], 8:8+big.shape[1]]=big
    cv2.putText(sheet,lbl,(10,y+big.shape[0]+17),cv2.FONT_HERSHEY_SIMPLEX,.5,(210,215,225),1,cv2.LINE_AA)
cv2.imwrite(os.path.join(HERE,"shots","_real.png"),sheet)
print("shots/_real.png", sheet.shape)
