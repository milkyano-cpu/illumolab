#!/usr/bin/env python3
"""Second pass on 360 frames: remove what is left of the turntable-disc line right next to the car
(at the bumper corners and under the car's ends), which clean_disc_line.py leaves alone.

    python3 tools/clean_floor_line2.py [--out DIR] frame.jpg ...

A pixel is cleaned when it is part of a thin dark line (morphological black-hat), the floor around it
is bright on both sides, and it lies below the lowest dark part of the car in that column (tyres, sills,
splitter, diffuser), so the car itself, white cars' panel gaps included, is never touched.
"""
import argparse, os
import numpy as np, cv2
from PIL import Image


LINE_T = 25


def clean(img):
    a = np.asarray(img.convert('RGB')).copy(); H, W = a.shape[:2]
    sc = W / 1600; k = lambda n: max(3, int(round(n * sc)) | 1)
    g = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY)
    ys, xs = np.where(g < 200)
    if not len(ys): return img, 0
    y0, y1 = ys.min(), ys.max()
    # lowest solid dark part of the car in each column
    dark = cv2.morphologyEx((g < 62).astype(np.uint8), cv2.MORPH_OPEN, np.ones((k(5), k(5)), np.uint8))
    has = dark.any(axis=0)
    if not has.any(): return img, 0
    bottom = np.where(has, H - 1 - np.argmax(dark[::-1], axis=0), -1).astype(np.int32)
    ground = bottom.max()
    bottom = cv2.dilate(bottom.reshape(1, -1).astype(np.float32), np.ones((1, k(81)), np.float32)).ravel()
    # columns with no dark car part nearby (the ends of white cars): only the ground band counts as floor
    bottom[bottom < 0] = ground - (y1 - y0) * 0.10
    yy = np.arange(H)[:, None]
    floor = (yy > bottom[None, :] + 2 * sc) & (yy > y0 + (y1 - y0) * 0.45)
    ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k(11), k(11)))
    closed = cv2.morphologyEx(a, cv2.MORPH_CLOSE, ker)
    cg = cv2.cvtColor(closed, cv2.COLOR_RGB2GRAY).astype(np.int16)
    hsv = cv2.cvtColor(closed, cv2.COLOR_RGB2HSV)
    line = ((cg - g.astype(np.int16)) > LINE_T) & (cg > 85) & (hsv[..., 1] < 40) & floor
    # keep only line-shaped pieces (long and thin), never blobs
    n, lab, st, _ = cv2.connectedComponentsWithStats(line.astype(np.uint8), connectivity=8)
    keep = np.zeros_like(line)
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if max(w, h) >= 12 * sc and ar <= 0.5 * w * h + 4: keep[lab == i] = True
    line = keep
    line = cv2.dilate(line.astype(np.uint8), np.ones((3, 3), np.uint8))
    m = cv2.GaussianBlur(line.astype(np.float32), (0, 0), 1.2 * sc)[..., None]
    out = a * (1 - m) + closed * m
    return Image.fromarray(out.clip(0, 255).astype('uint8')), int(line.sum())


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out'); ap.add_argument('files', nargs='+')
    o = ap.parse_args(); tot = 0
    for f in o.files:
        im, n = clean(Image.open(f)); tot += n
        dst = os.path.join(o.out, os.path.basename(f)) if o.out else f
        im.save(dst, quality=84, optimize=True, progressive=True)
    print('files', len(o.files), 'line px', tot)
