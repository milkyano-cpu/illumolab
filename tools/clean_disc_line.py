#!/usr/bin/env python3
"""Remove the thin dark turntable-disc edge (the curved line on the studio floor) from finished 360 frames.

    python3 tools/clean_disc_line.py <frame.jpg> [<frame.jpg> ...]        # cleans in place
    python3 tools/clean_disc_line.py --out <dir> <frame.jpg> ...           # writes cleaned copies to <dir>

How: the car's outline is found from its solid dark parts (thin lines dropped first), row by row.
Everything outside that outline, and the floor below the car, gets a morphological "closing":
thin dark marks (the disc edge, stray specks) are filled from the floor around them, while the soft
contact shadow, which is wide and smooth, stays. Pixels inside the car's outline are never touched,
so badges, panel gaps and splitters stay sharp.
"""
import argparse, os
import numpy as np
from PIL import Image, ImageFilter


def clean(img):
    W, H = img.size
    sc = W / 1600                                   # kernels are tuned at 1600 px wide
    k = lambda n: max(3, int(round(n * sc)) | 1)   # odd kernel size
    g = img.convert('L')
    dark = g.point(lambda v: 255 if v < 185 else 0)
    solid = dark.filter(ImageFilter.MinFilter(k(9))).filter(ImageFilter.MaxFilter(k(9)))   # thin lines gone
    sa = np.asarray(solid) > 0
    rows = np.where(sa.any(axis=1))[0]
    if not len(rows): return img
    bottom = rows.max()
    car = np.zeros_like(sa)
    pad = int(8 * sc)
    for y in rows:                                   # the car's horizontal extent on each row
        xs = np.where(sa[y])[0]
        car[y, max(0, xs.min() - pad):xs.max() + pad + 1] = True
    car[bottom + int(4 * sc):] = False               # below the tyres is all floor
    closed = img.filter(ImageFilter.MaxFilter(k(11))).filter(ImageFilter.MinFilter(k(11)))
    a = np.asarray(img).astype(float); c = np.asarray(closed).astype(float)
    m = Image.fromarray((~car * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2 * sc))
    m = np.asarray(m).astype(float)[..., None] / 255
    out = a * (1 - m) + c * m
    # the floor fades to pure white a little way out from the car (the disc's grey edge goes; the contact shadow stays)
    dist = np.full((H, W), 1e9)
    xx = np.arange(W)
    lo, hi = rows.min(), bottom
    for y in range(lo, hi + 1):
        r = car[y]
        if r.any():
            xs = np.where(r)[0]; dist[y] = np.maximum(0, np.maximum(xs.min() - xx, xx - xs.max()))
    for y in range(hi + 1, H):
        dist[y] = np.minimum(dist[hi] + (y - hi) * 2.5, 1e9) if hi < H else 1e9
    dist[:lo] = 1e9 * 0 + np.inf
    d0, d1 = 35 * sc, 60 * sc
    f = np.clip((dist - d0) / d1, 0, 1)[..., None]
    out = out * (1 - f) + 255 * f
    return Image.fromarray(out.clip(0, 255).astype('uint8'))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out'); ap.add_argument('files', nargs='+')
    a = ap.parse_args()
    for f in a.files:
        im = clean(Image.open(f).convert('RGB'))
        dst = os.path.join(a.out, os.path.basename(f)) if a.out else f
        im.save(dst, quality=84, optimize=True, progressive=True)
