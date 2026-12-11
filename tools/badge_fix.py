#!/usr/bin/env python3
"""Fix warped maker badges on 360 frames: crop the car's face, an image model redraws the badges, paste back only what changed.

    python3 tools/badge_fix.py crops <car-key> <version> <view order> <crops dir>
        writes the face crops (3x) of the frames around the straight front and rear views, plus crops.json
    python3 tools/badge_fix.py paste <crops dir> <fixed dir> [skip,list]
        for each crop with a fixed version in <fixed dir> (same file name), pastes the changed pixels
        (the badges) back into the theme frame (1600 px) and its phone copy (640 px), design site copy too

Only pixels the model clearly changed are pasted, through a soft mask, so paint, reflections and the
rest of the car stay exactly as rendered.
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
THEME = os.path.join(HERE, '..', '..', 'iilumolab-theme', 'assets')
SITE = os.path.join(HERE, '..', 'assets', '360')


def frame_path(key, ver, k, suf=''):
    return os.path.join(THEME, f'cx-360-{key}-{ver}-t{k:02d}{suf}.jpg')


def boxes_for(key):
    import re
    s = open(os.path.join(THEME, 'concept.js')).read()
    if key == 'm2':   # the hand-built M2 turntable: its own block, front at frame 6, rear at frame 30
        b = json.loads(re.search(r'const M2_TURN = \(\(\) => \{\n    const B = (\[.*?\]);', s, re.S).group(1))
        return {'size': [2926, 1645], 'b': b, 'views': ['FR', 'F', 'FL', 'L', 'BR', 'B', 'BL', 'R']}
    m = re.search(r'const TURNS = (\{.*?\});\n', s, re.S)
    return json.loads(m.group(1))[key]


def crops(key, ver, views, out):
    views = views.split(','); t = boxes_for(key); CW, CH = t['size']; N = len(t['b']); per = N // 8
    os.makedirs(out, exist_ok=True); meta = json.load(open(os.path.join(out, 'crops.json'))) if os.path.exists(os.path.join(out, 'crops.json')) else {}
    for vw in ('F', 'B'):
        if vw not in views: continue
        c = views.index(vw) * per
        for k in [(c + d) % N for d in (-2, -1, 0, 1, 2)]:
            im = Image.open(frame_path(key, ver, k)).convert('RGB'); W, H = im.size; s = W / CW
            x0, y0, x1, y1 = [v * s for v in t['b'][k]]; w, h = x1 - x0, y1 - y0; cx = (x0 + x1) / 2
            box = [int(max(0, cx - w * .30)), int(max(0, y0 + h * .12)), int(min(W, cx + w * .30)), int(min(H, y0 + h * .92))]
            name = f'{key}-t{k:02d}.png'
            im.crop(box).resize(((box[2] - box[0]) * 3, (box[3] - box[1]) * 3), Image.LANCZOS).save(os.path.join(out, name))
            meta[name] = {'key': key, 'ver': ver, 'k': k, 'box': box, 'view': vw}
    json.dump(meta, open(os.path.join(out, 'crops.json'), 'w'), indent=1)
    print(key, 'crops:', sum(1 for v in meta.values() if v['key'] == key))


def crops_angled(key, ver, views, out, reach=9):
    """Crops for the turning frames 3..reach either side of the straight front and rear views. The badge
    slides towards the side the car turns to, so the crop window follows it across the car."""
    views = views.split(','); t = boxes_for(key); CW, CH = t['size']; N = len(t['b']); per = N // 8
    os.makedirs(out, exist_ok=True); meta = json.load(open(os.path.join(out, 'crops.json'))) if os.path.exists(os.path.join(out, 'crops.json')) else {}
    for vw in ('F', 'B'):
        if vw not in views: continue
        i = views.index(vw); c = i * per
        nxt = views[(i + 1) % 8]   # the three-quarter view reached by turning forwards
        for d in list(range(-reach, -2)) + list(range(3, reach + 1)):
            k = (c + d) % N
            side = ('L' in nxt) if d > 0 else ('L' not in nxt)   # does the face slide to the left?
            a = abs(d); f = 0.5 + (-1 if side else 1) * min(0.045 * a if a <= 3 else 0.135 + 0.065 * (a - 3), 0.42)
            im = Image.open(frame_path(key, ver, k)).convert('RGB'); W, H = im.size; s = W / CW
            x0, y0, x1, y1 = [v * s for v in t['b'][k]]; w, h = x1 - x0, y1 - y0
            cx = x0 + w * f; hw = w * .26
            box = [int(max(0, cx - hw)), int(max(0, y0 + h * .10)), int(min(W, cx + hw)), int(min(H, y0 + h * .92))]
            name = f'{key}-t{k:02d}.png'
            im.crop(box).resize(((box[2] - box[0]) * 3, (box[3] - box[1]) * 3), Image.LANCZOS).save(os.path.join(out, name))
            meta[name] = {'key': key, 'ver': ver, 'k': k, 'box': box, 'view': vw}
    json.dump(meta, open(os.path.join(out, 'crops.json'), 'w'), indent=1)
    print(key, 'angled crops:', sum(1 for v in meta.values() if v['key'] == key))

def align(o, f):
    """The image model often returns the crop shifted or zoomed by a few pixels: line it up with the original."""
    import cv2
    sc = 0.35
    g = lambda im: cv2.GaussianBlur(cv2.resize(cv2.cvtColor(im, cv2.COLOR_RGB2GRAY), None, fx=sc, fy=sc).astype(np.float32), (5, 5), 0)
    W = np.eye(2, 3, dtype=np.float32)
    try:
        _, W = cv2.findTransformECC(g(o), g(f), W, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-5), None, 5)
    except cv2.error:
        return f
    W[:, 2] /= sc
    out = cv2.warpAffine(f, W, (o.shape[1], o.shape[0]), flags=cv2.INTER_LANCZOS4 + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    # where the model's picture does not reach, the warp only smears its edge pixels: never paste there
    cover = cv2.warpAffine(np.ones(f.shape[:2], np.uint8), W, (o.shape[1], o.shape[0]), flags=cv2.INTER_NEAREST + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    align.valid = cv2.erode(cover, np.ones((25, 25), np.uint8))
    return out


def badge_mask(a, b, min_std=25):
    """Soft mask of the redrawn badges. Changes on flat paint (a badge the model invented where the
    frame has none) are dropped, so nothing pops in and out while the car turns."""
    import cv2
    d = np.abs(cv2.GaussianBlur(a, (7, 7), 0).astype(float) - cv2.GaussianBlur(b, (7, 7), 0).astype(float)).max(axis=2)
    raw = ((d > 40) * 255).astype('uint8')
    raw = cv2.morphologyEx(raw, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    raw = cv2.dilate(raw, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(raw)
    gray = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY).astype(float)
    keep = np.zeros_like(raw)
    for i in range(1, n):
        x, y, w, h, area = st[i]
        if ((lab == i) & (d > 90)).sum() < 300: continue   # small or soft change: edge noise, not a redrawn badge
        if gray[y:y + h, x:x + w].std() < min_std: continue     # plain paint or trim in the original: invented badge
        if w > .3 * a.shape[1] or h > .3 * a.shape[0]: continue   # a badge is small: big redrawn areas (wheels, lamps) are not badges
        if x < .03 * a.shape[1] or y < .03 * a.shape[0] or x + w > .97 * a.shape[1] or y + h > .97 * a.shape[0]: continue  # touches the crop edge
        keep[lab == i] = 255
    m = Image.fromarray(keep).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4))
    return np.asarray(m).astype(float)[..., None] / 255


def paste(cdir, fdir, skip=''):
    meta = json.load(open(os.path.join(cdir, 'crops.json'))); n = 0
    skip = [x for x in skip.split(',') if x]
    for name, m in meta.items():
        fx = os.path.join(fdir, name)
        if not os.path.exists(fx) or any(name.startswith(x) for x in skip): continue
        a = np.asarray(Image.open(os.path.join(cdir, name)).convert('RGB'))
        align.valid = None
        b = align(a, np.asarray(Image.open(fx).convert('RGB').resize((a.shape[1], a.shape[0]), Image.LANCZOS)))
        if align.valid is not None: b = np.where(align.valid[..., None] > 0, b, a)
        mk = badge_mask(a, b, 3 if any(name.startswith(x) for x in os.environ.get('BF_LOOSE', '').split(',') if x) else 25)
        if mk.mean() > float(os.environ.get('BF_MAX', '.12')):   # the model redrew too much of the crop: skip rather than risk changing the car
            print('skip (too much changed):', name, round(mk.mean(), 3)); continue
        if mk.max() == 0: print('nothing to paste:', name); continue
        # only the badge pixels go back, blended into the frame as it is now (so later fixes, e.g. the floor-line clean, are kept)
        box = m['box']; bw, bh = box[2] - box[0], box[3] - box[1]
        b_small = np.asarray(Image.fromarray(b.astype('uint8')).resize((bw, bh), Image.LANCZOS)).astype(np.float32)
        m_small = cv2.resize(mk[..., 0] if mk.ndim == 3 else mk, (bw, bh), interpolation=cv2.INTER_AREA)[..., None]
        for suf in ('', '-s'):
            p = frame_path(m['key'], m['ver'], m['k'], suf); im = Image.open(p).convert('RGB')
            s = im.size[0] / Image.open(frame_path(m['key'], m['ver'], m['k'])).size[0] if suf else 1
            bx = [int(round(v * s)) for v in box]; w, h = bx[2] - bx[0], bx[3] - bx[1]
            bb = b_small if not suf else cv2.resize(b_small, (w, h), interpolation=cv2.INTER_AREA)
            mm = m_small if not suf else cv2.resize(m_small, (w, h), interpolation=cv2.INTER_AREA)[..., None]
            arr = np.asarray(im).astype(np.float32); reg = arr[bx[1]:bx[3], bx[0]:bx[2]]
            arr[bx[1]:bx[3], bx[0]:bx[2]] = reg * (1 - mm) + bb * mm
            im = Image.fromarray(arr.clip(0, 255).astype('uint8'))
            im.save(p, quality=84, optimize=True, progressive=True)
            os.makedirs(os.path.join(SITE, m['key']), exist_ok=True)
            im.save(os.path.join(SITE, m['key'], f"{m['ver']}-t{m['k']:02d}{suf}.jpg"), quality=84, optimize=True, progressive=True)
        n += 1
    print('pasted', n)

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'crops': crops(*sys.argv[2:6])
    elif cmd == 'angled': crops_angled(*sys.argv[2:6])
    elif cmd == 'paste': paste(*sys.argv[2:5])
