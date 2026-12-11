"""Shrink the 'iilumo REWARDS' wordmark on a Rewards card face so it is exactly as wide as the cube above it.
usage: wordmark.py face_in face_out
Coordinates are measured on the 1100x692 face and scaled to whatever size the input is."""
import sys
import numpy as np
from PIL import Image

src, out = sys.argv[1:3]
im = Image.open(src).convert('RGB'); W, H = im.size; f = W / 1100.0
a = np.asarray(im).astype(np.float32)

CUBE_L, CUBE_R = 830, 995              # cube's left and right edge
BOX = (792, 193, 1032, 308)            # iilumo + REWARDS block, with a margin
TOP_ROW, BOT_ROW = 190, 312            # clean background rows just above and below it

x0, y0, x1, y1 = [int(round(v * f)) for v in BOX]
ra, rb = int(round(TOP_ROW * f)), int(round(BOT_ROW * f))
# background: blend the clean rows above and below (the gradient runs mostly left to right)
from scipy.ndimage import uniform_filter1d
top = uniform_filter1d(a[ra - 2:ra + 1, x0:x1].mean(0), size=max(3, int(25 * f)), axis=0)
bot = uniform_filter1d(a[rb:rb + 3, x0:x1].mean(0), size=max(3, int(25 * f)), axis=0)
t = ((np.arange(y0, y1) - ra) / float(rb - ra))[:, None, None]
bg = top[None] * (1 - t) + bot[None] * t
# keep the card's fine grain: take the texture (high-pass) from the area just left of the block
grain_src = a[y0:y1, max(0, x0 - (x1 - x0)):x0]
if grain_src.shape[1] == x1 - x0:
    from PIL import ImageFilter
    g = Image.fromarray(grain_src.astype(np.uint8)); gb = np.asarray(g.filter(ImageFilter.GaussianBlur(6 * f))).astype(np.float32)
    bg = bg + (grain_src - gb)

patch = a[y0:y1, x0:x1].copy()
lum = patch.mean(2); bl = bg.mean(2)
TXT = np.percentile(lum, 99.5)
alpha = np.clip((lum - bl - 6) / np.maximum(TXT - bl, 1), 0, 1)
col = np.where(alpha[..., None] > 0.02, (patch - (1 - alpha[..., None]) * bg) / np.maximum(alpha[..., None], 0.02), patch)
col = np.clip(col, 0, 255)

# erase the old wordmark
a[y0:y1, x0:x1] = bg

# the text layer, trimmed to the letters, scaled to the cube's width, centred under the cube, same top
rgba = np.dstack([patch, np.clip((lum - bl - 6) / 40.0, 0, 1) * 255]).astype(np.uint8)  # the letters' own colours
L = Image.fromarray(rgba); bb = L.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
L = L.crop(bb)
cube_w = (CUBE_R - CUBE_L) * f
s = cube_w / L.width
L = L.resize((max(1, round(L.width * s)), max(1, round(L.height * s))), Image.LANCZOS)
cx = (CUBE_L + CUBE_R) / 2 * f
px, py = int(round(cx - L.width / 2)), y0 + bb[1]
base = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
base.paste(L, (px, py), L)
base.save(out, quality=95)
print('wordmark', bb, 'scale', round(s, 3), 'at', px, py)
