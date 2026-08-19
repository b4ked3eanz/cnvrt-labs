"""Stack figma-vs-build crops of one region, 2x, for eyeballing."""
import sys
from PIL import Image, ImageDraw
A = Image.open('ref/hero-figma-1080.png').convert('RGB')
B = Image.open(sys.argv[5] if len(sys.argv)>5 else 'shots/hero-01.png').convert('RGB')
x,y,w,h = [int(v) for v in sys.argv[1:5]]
Z = 2
ca = A.crop((x,y,x+w,y+h)).resize((w*Z,h*Z), Image.NEAREST)
cb = B.crop((x,y,x+w,y+h)).resize((w*Z,h*Z), Image.NEAREST)
out = Image.new('RGB', (w*Z, h*Z*2+24), (25,25,25))
out.paste(ca,(0,0)); out.paste(cb,(0,h*Z+24))
d = ImageDraw.Draw(out)
d.text((6,h*Z+6), "FIGMA above  /  BUILD below", fill=(255,180,0))
name = sys.argv[6] if len(sys.argv)>6 else 'sxs'
out.save(f'shots/{name}.png'); print(f'shots/{name}.png')
