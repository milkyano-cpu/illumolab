# 360 car set (the recipe)

When James says **"360 car set"**, do every remaining car in the finder exactly like the BMW M2 (G87),
which is the approved standard (live as `360/m2/v10-*`, built 22-23 Nov 2026).

**Only start once James confirms the client has paid.** It needs about 2,000-2,400 Higgsfield credits.

## The set: 22 cars (all done, 10-11 Dec 2026)

| Done | Car | Finder key |
|---|---|---|
| yes | BMW M2 (G87) | m2g87 |
| yes | BMW M2 (F87) | m2f87 |
| yes | BMW M3 (G80) | m3g80 |
| yes | BMW M4 (G82) | m4g82 |
| yes | Toyota GR86 (ZN8) | gr86 |
| yes | Toyota 86 (ZN6) | zn6 |
| yes | Toyota GR Supra (A90) | supra |
| yes | Subaru BRZ (ZD8) | brz |
| yes | Subaru WRX (VB) | wrxvb |
| yes | Tesla Model 3 | model3 |
| yes | Tesla Model Y | modely |
| yes | Kia EV6 | ev6 |
| yes | Kia Stinger | stinger |
| yes | VW Golf R (Mk7/7.5) | golfr7 |
| yes | VW Golf GTI (Mk8) | gti8 |
| yes | Audi RS3 (8Y) | rs3 |
| yes | Audi S3 (8Y) | s3 |
| yes | Ford Focus RS (Mk3) | focusrs |
| yes | Nissan GT-R (R35) | gtr |
| yes | Nissan 370Z | z370 |
| yes | Honda Civic Type R (FL5) | ctr |
| yes | Mercedes-AMG A45 S | a45 |

## Rules (from James)

- iilumo only: no ADRO, Zero Offset, Maxton or Zaero branding, plates, decals or dealer details. Everything is iilumolab's own.
- No front plate. Rear plate = matte black plate with the grey iilumo cube (reference: the M2 rear still, Higgsfield job `3b6d1c39-7163-4925-8435-14521b845b22`).
- Same look as the M2: pure white studio, soft shadow, crisp photoreal render, the car's own colour.
- Same quality: 2K upscale, 48 frames, arrow stops on the exact straight front/side/rear views, car centred, turns on the spot (no sliding, no bobbing), 1600 px computer / 640 px phone frames.
- Check the audit: the old "golfr7" photos are really a GTI and "gti8" are really a Golf R. Render the right car.

## Steps per car (about 90-95 credits)

1. **Start image** (3-7 credits): a clean three-quarter front studio render of the car (FLUX 3 or GPT Image 2, 2K), iilumo look, no front plate. Pad it onto a **21:9** white canvas at its natural size (do NOT shrink the car: a small car made Seedance zoom in and stop at 3/4 of a turn).
2. **Rear still** (3 credits): the car from behind with the iilumo rear plate (edit with the plate reference), used as a reference image.
3. **Turntable** (70 credits): Seedance 2.5, `omni_reference`, 10 s, 720p, **aspect 21:9**, no audio. start_image = end_image = the padded start image; image_references = a front view, a side view, the rear still. Prompt: the M2 prompt (exactly one full 360 orbit, clockwise, constant speed/height/distance, never zooms, car always fully in frame and centred, white studio, iilumo rear plate, no front plate).
4. **Check** the video: full loop back to the start, never touches the frame edge, steady size. If not, re-render (70).
5. **Upscale** (about 17 credits): `upscale_video`, provider bytedance, preset `aigc`, 2k, 24 fps, source 1470x630.
6. **Frames**: `FFMPEG=<imageio-ffmpeg binary> python3 tools/turntable.py <2k.mp4> <out> <key> --stops [--keys keys.json --order ...]`
   (finds the exact straight views, puts the 8 stops on them, pins the car's spin point, cleans floor marks, writes meta.json).
   Leave `--level` off unless the camera leans over ~1 degree.
7. **Site**: copy frames as `360/<key>/v1-tNN.jpg` (+ `-s`) to the design site and `cx-360-<key>-v1-*` to the theme, then
   `python3 tools/turntable_js.py <out>/meta.json <CONST>_TURN <key> <KEYVIEW> v1 main.js ../iilumolab-theme/assets/concept.js`
   and point that car's VIEWS entry at the new const. Bump the version name on every re-render (cache).
7b. **Centre**: `python3 tools/turntable_centre.py <key>` measures where the car BODY sits in each frame (not its floor shadow) and
   writes it as `"c"` in the car's concept.js entry, so the viewer keeps the car dead centre at every angle (James, 11 Dec:
   "car is also not in the centre"). Run it again after every turntable_gen.py (which drops the `"c"`).
   Video check: also look for a jump cut (one frame-to-frame change far bigger than the rest); render 2 videos and keep the clean one.
8. Push the theme (draft #168316534946 only), redeploy the design site, check in the browser: centred stops, no wobble.

## Clean-up after the frames (floor line + badges, done for all 22 on 10-11 Dec 2026)

James: no black turntable line under the car, and no warped badges or logos in any frame.

1. **Floor line**: `python3 tools/clean_floor_line2.py --out <dir> <frames...>` finds the thin dark line on the floor
   right under the car and paints it out. Check white cars and low sills after (it must not touch the car).
2. **Badges** (`tools/badge_fix.py`, GPT Image 2.6 high, about 1.25 credits a crop):
   - `crops` cuts each badge area (straight views) or the whole car (angled views), 3x size.
   - Upload the crops as public `cx-bf-*.jpg` theme assets, import into Higgsfield, edit with the prompt
     "redraw only the badges as crisp correct official versions, same size/position/angle, add nothing, change nothing else".
   - `paste <crops> <results> [skip,list]` lines the result up with the frame and blends back ONLY the badge pixels.
     It drops: changes on plain paint (invented logos), big redrawn areas (wheels, lamps), anything touching the crop edge,
     and anything the model's picture didn't cover. `BF_LOOSE=stinger` for the Stinger's flat script badge.
   - Make before/after contact sheets and look at every one. Revert anything invented (logo on a side or fuel cap,
     roundel instead of an M badge, wheel glitches) from the backup, then redo hard ones on a tighter crop.
   - Delete the temporary `cx-bf-*` assets from the theme afterwards.
   - **Always give the cleaned frames a NEW version name** (e.g. v2, M2 v11) and change the `v` in concept.js. Browsers keep
     frame pictures for a year, so the same file name keeps showing the old frames (James saw the old line and badge, 11 Dec).
   - Upload in parallel: `ls /tmp/pushchunk_* | xargs -P 5 -n 1 pushone.sh` (5 batches at once, about 10 min for 2,112 files).
3. Cost for all 22 cars: about 905 image edits, about 1,130 credits (about 51 a car).


## Do NOT re-stage with cut-outs (11 Dec 2026)

Tried cutting cars out with rembg and redrawing shadow + halo (tools/restage.py): it damaged bodywork (white bonnet/windscreen
bits cut away) and James rejected it: "pretty messed up... m3 and m2 are perfect example please use that method". Stick to the steps above.

## Camera must not bob up and down (11 Dec 2026, M3 v6)

James: "lock the camera... it doesn't go up and down... same as the M2". The bobbing comes from the reference pictures:
if the front, side and rear references were shot from different heights, Seedance moves the camera between them.
- Make the start image first, then make the front, side and rear references FROM the start image with GPT Image
  ("the camera has only moved around the car on a level circle: exactly the same camera height, distance and lens").
- Put the right details into the references (grille mesh, badges reading the right model, the iilumo plate):
  then the video needs no badge patching.
- Prompt: the M2 orbit wording plus "the camera height and its slight downward angle never change".
  Do NOT say "turntable" or "car turns in place": that gave a grey studio with a disc on the floor.

## Level re-renders (11-12 Dec 2026)
James: every car except the M2 G87 and M3 G80 bobbed. Redoing all of them the M3 v6 way, as v5:
- Start image: the car's own t00 plus the M3 v6 t00 as the camera-height reference (gpt image, 1:1, high).
- Front, side and rear references are made FROM that start image ("camera only moved around the car on a level circle").
- Rear plate reference: use the car's OWN old rear frame (v4 t30). The M3 rear made the M2 F87 and GR86 copy M3 tail lights.
- Kit parts (wings, splitters) must come from the real Zero Offset photos (cx-360-<key>-f0..f4). The M4 v3/v4 had a chunky made-up wing; the real one is a slim wing on thin swan-neck stands.
- Padding: pad219.py (crop 1024x600 round the car, white 1400x600 canvas), push as a temp cx-bf-L<key>-start219.jpg, delete those afterwards.
- turntable.py: if a side view lands at the very end of the clip, set `TT_KEYS=front,rear,side1,side2` by hand from the frames sheet.
- Done as v5: M4 G82 (real wing), GT-R, Supra, M2 F87, GR86, 86 ZN6, BRZ, Stinger (2nd try: spell out "front, side, rear, OTHER side, back to front" or it skips a side).
- WRX VB render only turned ~200 degrees (stays on v4 for now; references are ready: start a4c2f41d, refs ce1e9c47 c72ea0f7 d162b9ae).
- Still to do (needs credits, about 93 each): wrxvb (re-render only, ~87), model3, ctr, s3, gti8, golfr7, rs3, z370, ev6, focusrs, modely, a45.
