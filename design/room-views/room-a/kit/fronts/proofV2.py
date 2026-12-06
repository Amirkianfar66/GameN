# The proof the Lead asked for (6 December 2026, 19:25) that de-duplicating Room A's version 2 front parts changes nothing but soft
# edges: for a view, a stand-in fills each place's reach box (opaque, one colour a place), and the plate, the stand-ins and the parts are
# composed far to near twice, once with the per-place parts and once with the de-duplicated parts. Both are drawn at 390 x 844 (the
# 390 x 844 phone's slice of the plate, at 2x pixels) and compared there and at the plate's own pixels. Every pixel that differs must be
# one where the part's alpha is below 255. Writes <out>/proof-<V>-per-place.png, -dedup.png, -diff.png and proof.json.
# With every stand-in drawn, a nearer place's opaque stand-in covers its whole box, and with it any part laid twice below it. So the
# proof is also made with one place's stand-in at a time (the others left out), where a part laid twice over that stand-in shows:
# <out>/proof-<V>-<place>-*.png, and an 8x crop where the largest difference is.
# Generates nothing for the game. Usage: python3 -I proofV2.py <out> A D
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frontsV2 import REACH_FILE, make_view, view_paths

STAND_INS = [(214, 64, 160), (32, 150, 120), (226, 132, 30), (40, 90, 200), (120, 120, 120)]


def compose(plate, people, R, V, layers, masks, only=None):
    out = plate.astype(np.float64).copy()
    for i, p in enumerate(people):
        x0, y0, x1, y1 = R['views'][V][p['id']]
        if only is None or only == p['id']: out[int(y0):int(y1), int(x0):int(x1)] = STAND_INS[i % len(STAND_INS)]
        for key, (fname, rgba, m, dm) in layers.items():
            k = masks[(p['id'], key)]
            if not k.any(): continue
            a = (rgba[..., 3:4] / 255.0) * k[..., None]
            out = out * (1 - a) + rgba[..., :3] * a
    return out


def main():
    out_dir, views = sys.argv[1], sys.argv[2:] or ['A', 'D']
    os.makedirs(out_dir, exist_ok=True); R = json.load(open(REACH_FILE)); report = {}
    for V in views:
        rec, images, (people, layers, per_place, kept, _rule_without_exceptions) = make_view(V, R)
        folder, data, geo_path, occ_path, v2_path = view_paths(V)
        scene = json.load(open(os.path.join(data, 'scene.json' if V == 'A' else f'scene-{V}.json')))
        plate = np.array(Image.open(os.path.join(folder, os.path.basename(scene['plate']['file']))).convert('RGB'))
        a, b = compose(plate, people, R, V, layers, per_place), compose(plate, people, R, V, layers, kept)
        soft = np.zeros(plate.shape[:2], bool)
        for key, (fname, rgba, m, dm) in layers.items(): soft |= m & (rgba[..., 3] < 255)
        d_plate = np.abs(np.round(a) - np.round(b)).max(axis=2); on = d_plate > 0
        P = scene['phones']['390x844']; k = P['k']; x0, y0 = P['slice']['x0'], P['slice']['y0']; W, H = P['W'], P['SH']   # the stage between the bars
        box = (x0, y0, x0 + W * k, y0 + H * k)
        ia, ib = (Image.fromarray(np.clip(np.round(v), 0, 255).astype(np.uint8), 'RGB').resize((W * 2, H * 2), Image.LANCZOS, box=box) for v in (a, b))
        na, nb = np.array(ia).astype(int), np.array(ib).astype(int); d_stage = np.abs(na - nb).max(axis=2)
        ia.save(os.path.join(out_dir, f'proof-{V}-per-place.png')); ib.save(os.path.join(out_dir, f'proof-{V}-dedup.png'))
        Image.fromarray(((d_stage > 0) * 255).astype(np.uint8), 'L').save(os.path.join(out_dir, f'proof-{V}-diff.png'))
        ys, xs = np.where(d_stage == d_stage.max()) if d_stage.max() > 0 else (np.array([]), np.array([]))
        report[V] = {'plate': {'pixelsDiffer': int(on.sum()), 'largest': int(d_plate.max()), 'allAtSoftEdges': bool((on & ~soft).sum() == 0), 'outsideSoftEdges': int((on & ~soft).sum())},
                     'stage390x844at2x': {'size': [W * 2, H * 2], 'pixelsDiffer': int((d_stage > 0).sum()), 'largest': int(d_stage.max()),
                                          'largestAt': [int(xs[0]), int(ys[0])] if len(xs) else None},
                     'standIns': {p['id']: R['views'][V][p['id']] for p in people}, 'onePlaceAtATime': {}}
        for p in people:
            a1, b1 = compose(plate, people, R, V, layers, per_place, p['id']), compose(plate, people, R, V, layers, kept, p['id'])
            d1 = np.abs(np.round(a1) - np.round(b1)).max(axis=2); on1 = d1 > 0
            ja, jb = (Image.fromarray(np.clip(np.round(v), 0, 255).astype(np.uint8), 'RGB').resize((W * 2, H * 2), Image.LANCZOS, box=box) for v in (a1, b1))
            ds = np.abs(np.array(ja).astype(int) - np.array(jb).astype(int)).max(axis=2)
            entry = {'plate': {'pixelsDiffer': int(on1.sum()), 'largest': int(d1.max()), 'outsideSoftEdges': int((on1 & ~soft).sum())},
                     'stage390x844at2x': {'pixelsDiffer': int((ds > 0).sum()), 'largest': int(ds.max())}}
            if on1.any():
                ys, xs = np.where(d1 == d1.max()); cx, cy = int(xs[0]), int(ys[0]); entry['plate']['largestAt'] = [cx, cy]
                for tag, img in (('per-place', a1), ('dedup', b1)):   # 32 x 32 plate px around it, each pixel 8 x 8, unsmoothed
                    c = np.clip(np.round(img), 0, 255).astype(np.uint8)[max(0, cy - 16):cy + 16, max(0, cx - 16):cx + 16]
                    Image.fromarray(c, 'RGB').resize((c.shape[1] * 8, c.shape[0] * 8), Image.NEAREST).save(os.path.join(out_dir, f"proof-{V}-{p['id']}-8x-{tag}.png"))
                ja.save(os.path.join(out_dir, f"proof-{V}-{p['id']}-per-place.png")); jb.save(os.path.join(out_dir, f"proof-{V}-{p['id']}-dedup.png"))
            report[V]['onePlaceAtATime'][p['id']] = entry
        print(V, json.dumps(report[V]))
    json.dump(report, open(os.path.join(out_dir, 'proof.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
