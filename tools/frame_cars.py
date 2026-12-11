import sys
from PIL import Image
R = sys.argv[1]
BOX = {  # car outline in % of the photo: x0, x1, y0, y1
  'gtr': (10, 85, 42, 62), 'm3t': (15, 88, 44, 70), 'gr86': (10, 89, 41, 61),
  'supra': (9, 92, 38, 58), 'x5m': (14, 87, 37, 59), 'stinger': (6, 93, 39, 62)}
FILL, CY, AR = 0.88, 0.58, 4.4 / 3   # car width share, car centre height in card, card h/w
OW = 900
tiles = []
for n, (x0, x1, y0, y1) in BOX.items():
    im = Image.open(f'{R}/src-{n}.jpg').convert('RGB'); W, H = im.size
    cw = (x1 - x0) / 100 * W; w = cw / FILL; h = w * AR
    cx = (x0 + x1) / 200 * W; cy = (y0 + y1) / 200 * H
    L = min(max(cx - w / 2, 0), W - w); T = min(max(cy - CY * h, 0), H - h)
    assert w <= W + 1 and h <= H + 1, (n, w, h, W, H)
    out = im.crop((round(L), round(T), round(L + w), round(T + h))).resize((OW, round(OW * AR)), Image.LANCZOS)
    out.save(f'{R}/card-{n}.jpg', quality=88, optimize=True, progressive=True); tiles.append(out)
    print(n, 'crop', round(w), 'x', round(h), 'from', W, 'x', H)
sh = Image.new('RGB', (6 * 300, 440))
for i, t in enumerate(tiles): sh.paste(t.resize((300, 440)), (i * 300, 0))
sh.save(f'{R}/cards-sheet.jpg', quality=85)
