#!/usr/bin/env python3
"""360 car set, badge fix v2 (11 Dec 2026): redraw ONE badge at a time, in a small square around it.

    python3 tools/badge_box.py tiles <jobs.txt> <work dir> [--only key,key] [--first N]
        cuts a square around each listed badge, puts 4 squares on one 1024 px picture (2x2 grid, white gutters)
        and writes the picture plus the edit prompt (work/tiles.json). One image-model edit fixes 4 badges.
    python3 tools/badge_box.py paste <work dir> <results dir> <src frames dir> <dst frames dir> [--skip tile:cell,...]
        cuts the edited grid back into squares, lines each up with the original (ECC), evens out any colour
        shift, and blends back only a soft box round the badge (the paint around it stays as rendered).
        Writes the 1600 px frame and its 640 px phone copy into <dst>, plus before/after sheets in <results dir>.

jobs.txt lines: `<key> <ver> <frame> x0 y0 x1 y1 <F|D> <what or @alias>`; `@alias=text` defines a badge;
F = redraw as that badge, D = remove (plain surface). Boxes are in the 1600x900 frame.
Why: the first pass (badge_fix.py) redrew whole car faces and kept only "badge pixels", which left smears,
doubles and invented logos. A tight square with one named badge gives the model nothing else to change.
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image, ImageDraw

CELL, GUT = 504, 16          # 2x2 grid of 504 px cells, 16 px white gutters -> 1024 px


def read_jobs(path):
    alias, jobs = {}, []
    for line in open(path):
        line = line.strip()
        if not line or line.startswith('#'): continue
        if line.startswith('@'):
            k, v = line[1:].split('=', 1); alias[k] = v; continue
        p = line.split(None, 8)
        what = p[8]; what = alias.get(what, what)
        jobs.append(dict(key=p[0], ver=p[1], t=int(p[2]), box=[int(v) for v in p[3:7]], kind=p[7], what=what))
    return jobs


def square(box):
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0
    side = int(np.clip(5 * max(w, h), 150, 320))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    sx = int(np.clip(cx - side / 2, 0, 1600 - side)); sy = int(np.clip(cy - side / 2, 0, 900 - side))
    return [sx, sy, side]


def src_path(sdir, j):
    return os.path.join(sdir, j['key'], f"{j['key']}-t{j['t']:02d}.jpg")


CORNER = ['top-left', 'top-right', 'bottom-left', 'bottom-right']


def tiles(jobs_txt, work, sdir, only=None, first=None):
    jobs = read_jobs(jobs_txt)
    if only: jobs = [j for j in jobs if j['key'] in only]
    if first: jobs = jobs[:first]
    os.makedirs(work, exist_ok=True)
    out = []
    for n in range(0, len(jobs), 4):
        grp = jobs[n:n + 4]
        g = Image.new('RGB', (1024, 1024), 'white'); lines = []
        for c, j in enumerate(grp):
            sx, sy, side = j['sq'] = square(j['box'])
            im = Image.open(src_path(sdir, j)).convert('RGB').crop((sx, sy, sx + side, sy + side)).resize((CELL, CELL), Image.LANCZOS)
            g.paste(im, ((c % 2) * (CELL + GUT), (c // 2) * (CELL + GUT)))
            if j['kind'] == 'F':
                lines.append(f"{CORNER[c]} photo: the badge in the exact centre is smudged or garbled; redraw it as {j['what']}, crisp and correct, same size, position, perspective angle, colour and lighting as the original")
            else:
                lines.append(f"{CORNER[c]} photo: the exact centre must become {j['what']}; match the surrounding surface, reflections and lighting")
        name = f'g{n // 4:03d}'
        g.save(os.path.join(work, name + '.jpg'), quality=95)
        prompt = ("This image is " + str(len(grp)) + " separate close-up photos of cars in a 2x2 grid with white gaps. Edit each photo only at its centre. "
                  + '. '.join(lines) + ". Keep every other pixel, the white gaps and the grid layout exactly the same. Do not add any other badge, logo or text.")
        out.append(dict(name=name, prompt=prompt, jobs=grp))
    json.dump(out, open(os.path.join(work, 'tiles.json'), 'w'), indent=1)
    print(len(jobs), 'badges on', len(out), 'grid pictures in', work)


def align(fixed, orig):
    """warp `fixed` onto `orig` (both HxWx3 float) with an ECC affine fit; identity if it fails"""
    a = cv2.GaussianBlur(cv2.cvtColor(orig.astype(np.float32), cv2.COLOR_RGB2GRAY), (5, 5), 0)
    b = cv2.GaussianBlur(cv2.cvtColor(fixed.astype(np.float32), cv2.COLOR_RGB2GRAY), (5, 5), 0)
    M = np.eye(2, 3, dtype=np.float32)
    try:
        _, M = cv2.findTransformECC(a, b, M, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-5), None, 5)
    except cv2.error:
        M = np.eye(2, 3, dtype=np.float32)
    H, W = orig.shape[:2]
    return cv2.warpAffine(fixed.astype(np.float32), M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)


def paste(work, res, sdir, ddir, skip=()):
    T = json.load(open(os.path.join(work, 'tiles.json')))
    frames = {}
    def frame(j):
        k = (j['key'], j['t'])
        if k not in frames:
            frames[k] = np.asarray(Image.open(src_path(sdir, j)).convert('RGB')).astype(np.float32)
        return frames[k]
    report, sheet = [], []
    for tile in T:
        rp = os.path.join(res, tile['name'] + '.png')
        if not os.path.exists(rp): rp = rp[:-4] + '.jpg'
        if not os.path.exists(rp): continue
        r = Image.open(rp).convert('RGB').resize((1024, 1024), Image.LANCZOS)
        for c, j in enumerate(tile['jobs']):
            if f"{tile['name']}:{c}" in skip: continue
            sx, sy, side = j['sq']
            cell = r.crop(((c % 2) * (CELL + GUT), (c // 2) * (CELL + GUT), (c % 2) * (CELL + GUT) + CELL, (c // 2) * (CELL + GUT) + CELL))
            fixed = np.asarray(cell.resize((side, side), Image.LANCZOS)).astype(np.float32)
            F = frame(j); orig = F[sy:sy + side, sx:sx + side].copy()
            fixed = align(fixed, orig)
            x0, y0, x1, y1 = j['box']; m = int(0.3 * max(x1 - x0, y1 - y0)) + 5
            mask = np.zeros((side, side), np.float32)
            cv2.rectangle(mask, (x0 - m - sx, y0 - m - sy), (x1 + m - sx, y1 + m - sy), 1, -1)
            fe = max(3, m // 2) | 1
            mask = cv2.GaussianBlur(mask, (2 * fe + 1, 2 * fe + 1), 0)[..., None]
            ring = (mask[..., 0] < 0.02)
            shift = np.median((orig - fixed)[ring], axis=0) if ring.sum() > 50 else np.zeros(3)
            fixed = fixed + shift
            err = float(np.abs(orig - fixed)[ring].mean()) if ring.sum() > 50 else 0
            F[sy:sy + side, sx:sx + side] = orig * (1 - mask) + fixed * mask
            report.append(f"{tile['name']}:{c} {j['key']} t{j['t']:02d} ring-err {err:.1f}")
            # before / after strip for review
            z = lambda a: Image.fromarray(a.clip(0, 255).astype('uint8')).resize((240, 240), Image.LANCZOS)
            t = Image.new('RGB', (490, 262), 'white'); t.paste(z(orig), (0, 22)); t.paste(z(F[sy:sy + side, sx:sx + side]), (250, 22))
            ImageDraw.Draw(t).text((3, 4), f"{tile['name']}:{c} {j['key']} t{j['t']:02d} {j['kind']} e{err:.0f}", fill=(200, 0, 0))
            sheet.append(t)
    for (key, t), F in frames.items():
        os.makedirs(os.path.join(ddir, key), exist_ok=True)
        im = Image.fromarray(F.clip(0, 255).astype('uint8'))
        im.save(os.path.join(ddir, key, f'{key}-t{t:02d}.jpg'), quality=90, optimize=True, progressive=True)
        im.resize((640, 360), Image.LANCZOS).save(os.path.join(ddir, key, f'{key}-t{t:02d}-s.jpg'), quality=84, optimize=True, progressive=True)
    for n in range(0, len(sheet), 12):
        s = Image.new('RGB', (490 * 3, 262 * 4), 'white')
        for i, t in enumerate(sheet[n:n + 12]): s.paste(t, ((i % 3) * 490, (i // 3) * 262))
        s.save(os.path.join(res, f'review{n // 12:02d}.jpg'), quality=85)
    open(os.path.join(res, 'report.txt'), 'w').write('\n'.join(report) + '\n')
    print(len(report), 'badges pasted into', len(frames), 'frames;', (len(sheet) + 11) // 12, 'review sheets')


if __name__ == '__main__':
    cmd = sys.argv[1]; args = sys.argv[2:]
    opt = lambda k: (args[args.index(k) + 1] if k in args else None)
    if cmd == 'tiles':
        only = opt('--only'); first = opt('--first')
        tiles(args[0], args[1], args[2], only.split(',') if only else None, int(first) if first else None)
    elif cmd == 'paste':
        sk = opt('--skip')
        paste(args[0], args[1], args[2], args[3], set(sk.split(',')) if sk else set())
