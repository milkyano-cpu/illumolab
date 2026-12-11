#!/usr/bin/env python3
"""360 car set: keep each car dead centre in the viewer.

    python3 tools/turntable_centre.py [--theme <theme dir>] [key ...]

The frames centre the car's spin point plus its floor shadow, so at three-quarter views the car itself sits off to one side
(James, 11 Dec 2026: "car is also not in the centre"). This measures where the car BODY is in every frame
(ignoring the floor band where the shadow spreads), smooths it a little so nothing jitters, and writes it as "c"
into each car's entry in the TURNTABLE GEN block of concept.js. The viewer shifts each frame so that point is centred.
Run it after turntable_gen.py (which rewrites the entry without "c").
"""
import argparse, json, os, re
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('keys', nargs='*')
ap.add_argument('--theme', default=os.path.join(os.path.dirname(__file__), '..', '..', 'iilumolab-theme'))
a = ap.parse_args()
A = os.path.join(a.theme, 'assets'); js = os.path.join(A, 'concept.js')
s = open(js).read()

def body_centre(path, W):
    im = Image.open(path).convert('RGB'); x = np.asarray(im).astype(int)
    g = x.mean(2); sat = x.max(2) - x.min(2)
    ys, xs = np.where(g < 235); y0, y1 = ys.min(), ys.max()
    body = (g < 200) | (sat > 45)
    body[int(y1 - (y1 - y0) * 0.16):] = False          # the floor band: shadow, not car
    cols = np.where(body.sum(0) > 3)[0]
    return (cols.min() + cols.max()) / 2 * W / im.size[0]

for key, ver, W, H in re.findall(r'"([a-z0-9]+)": \{"v":"(v\d+)","size":\[(\d+),(\d+)\]', s):
    if a.keys and key not in a.keys: continue
    W = int(W); n = len(re.search(r'"%s": \{.*?"b":\[(.*?)\]\]' % key, s).group(1).split('],['))
    c = np.array([body_centre(os.path.join(A, f'cx-360-{key}-{ver}-t{k:02d}.jpg'), W) for k in range(n)])
    c = (np.roll(c, 1) + 2 * c + np.roll(c, -1)) / 4    # light smoothing, wraps round the loop
    val = '"c":[' + ','.join(str(int(round(v))) for v in c) + ']'
    pat = re.compile(r'("%s": \{"v":"%s","size":\[\d+,\d+\],)("c":\[[^\]]*\],)?' % (key, ver))
    s = pat.sub(lambda m: m.group(1) + val + ',', s, count=1)
    print(key, 'max off-centre before: %.1f%%' % (np.abs(c - W / 2).max() / W * 100))
open(js, 'w').write(s)
