#!/usr/bin/env python3
"""360 car set: add (or update) one car's turntable in the site script, and copy its frames.

    python3 tools/turntable_gen.py <out-folder from turntable.py> <car-key> <version> <view order> [--theme <theme dir>] [--site <design site dir>]

<view order> = the 8 stop views going round, comma separated, as they look in the picture
(e.g. FR,F,FL,L,BR,B,BL,R: FR = three-quarter front with the nose on the right, L = side with the nose on the left).
The tap dots at each stop come from the viewer's view templates (TPL), the parts from the car's own catalogue (partsFor).

All cars live in one data block in concept.js between "// TURNTABLE GEN start" and "// TURNTABLE GEN end",
read by a small loop that turns each entry into a viewer (like the M2's, but with generic dots).
"""
import argparse, json, os, re, shutil

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('key'); ap.add_argument('ver'); ap.add_argument('views')
ap.add_argument('--theme', default=os.path.join(os.path.dirname(__file__), '..', '..', 'iilumolab-theme'))
ap.add_argument('--site', default=os.path.join(os.path.dirname(__file__), '..'))
a = ap.parse_args()

views = a.views.split(',')
assert len(views) == 8 and all(v in ('F', 'B', 'FL', 'FR', 'L', 'R', 'BL', 'BR') for v in views), views
m = json.load(open(os.path.join(a.out, 'meta.json')))
N = len(m['boxes'])

# 1. frames: theme assets (cx-360-<key>-<ver>-tNN.jpg) and the design site (assets/360/<key>/<ver>-tNN.jpg)
os.makedirs(os.path.join(a.site, 'assets', '360', a.key), exist_ok=True)
for k in range(N):
    for suf in ('', '-s'):
        src = os.path.join(a.out, f'{a.key}-t{k:02d}{suf}.jpg')
        shutil.copy(src, os.path.join(a.theme, 'assets', f'cx-360-{a.key}-{a.ver}-t{k:02d}{suf}.jpg'))
        shutil.copy(src, os.path.join(a.site, 'assets', '360', a.key, f'{a.ver}-t{k:02d}{suf}.jpg'))

# 2. data block
js = os.path.join(a.theme, 'assets', 'concept.js')
s = open(js).read()
LOOP = """  Object.entries(TURNS).forEach(([id, t]) => {
    const per = t.b.length / t.views.length, stops = {};
    t.views.forEach((vw, i) => { stops[i * per] = vw; });
    VIEWS[id] = { turntable: true, gen: true, parts: null, size: t.size, zero: Number(Object.keys(stops).find(k => stops[k] === 'F') || 0),
      frames: t.b.map((b, k) => [`360/${id}/${t.v}-t${String(k).padStart(2, '0')}.jpg`, [t.size[0], t.size[1], ...b], 0, stops[k] ? tplFor(stops[k]) : [], stops[k] != null, t.c ? t.c[k] : null]) };
  });
"""
mk = re.search(r'  // TURNTABLE GEN start\n.*?  // TURNTABLE GEN end\n', s, re.S)
turns = {}
if mk:
    turns = json.loads(re.search(r'const TURNS = (\{.*?\});\n', mk.group(0), re.S).group(1))
turns[a.key] = {'v': a.ver, 'size': m['crop'], 'views': views, 'b': m['boxes']}
body = ',\n'.join(f'    {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in turns.items())
block = ("  // TURNTABLE GEN start\n"
         "  // 360 car set: smooth 48-frame studio turntables made from each car's real photos (tools/turntable_gen.py);\n"
         "  // the arrows stop on the 8 straight and three-quarter views, where the tap dots sit\n"
         f"  const TURNS = {{\n{body}\n  }};\n" + LOOP + "  // TURNTABLE GEN end\n")
if mk:
    s = s[:mk.start()] + block + s[mk.end():]
else:
    anchor = re.search(r"  Object\.entries\(PHOTO_SETS\)\.forEach\(\(\[id, frames\]\) => \{\n.*?\n  \}\);\n", s, re.S)
    s = s[:anchor.end()] + block + s[anchor.end():]
open(js, 'w').write(s)
print(f'{a.key}: {N} frames copied, {len(turns)} car(s) in the block')
