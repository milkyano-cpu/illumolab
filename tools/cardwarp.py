"""Put the real card face onto a rendered card so the print follows the card's perspective.
usage: cardwarp.py render.png face.jpg out.png x0,y0 x1,y1 x2,y2 x3,y3 [radius_frac] [shade]
corners: top-left, top-right, bottom-right, bottom-left of the card FACE in the render."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

render, face, out = sys.argv[1:4]
dst = [tuple(map(float, c.split(','))) for c in sys.argv[4:8]]
rad = float(sys.argv[8]) if len(sys.argv) > 8 else .055
shade = float(sys.argv[9]) if len(sys.argv) > 9 else .35

R = Image.open(render).convert('RGB'); F = Image.open(face).convert('RGB')
W, H = F.size
src = [(0, 0), (W, 0), (W, H), (0, H)]

def coeffs(frm, to):  # PIL wants output->input mapping
    A, B = [], []
    for (x, y), (u, v) in zip(to, frm):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A), np.array(B)).tolist()

c = coeffs(src, dst)
warped = F.transform(R.size, Image.PERSPECTIVE, c, Image.BICUBIC)
# rounded-rect mask in face space, warped the same way
m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, W - 1, H - 1), radius=int(rad * W), fill=255)
mask = m.transform(R.size, Image.PERSPECTIVE, c, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
# keep the render's light on the glass: lift the face by the render's highlights (screen of the bright parts)
lum = R.convert('L')
hi = lum.point(lambda v: max(0, v - 200) * 3)  # only real specular highlights
hl = Image.merge('RGB', [hi, hi, hi])
lit = ImageChops.screen(warped, Image.blend(Image.new('RGB', R.size), hl, shade))
R.paste(lit, (0, 0), mask)
R.save(out)
print('ok', R.size)
