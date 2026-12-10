# Room A's front parts, version 2 (the Lead, 6 December 2026: the rule of 16:45, the brace of 17:31, and de-duplication at 19:25).
#
# A front part is a piece of furniture redrawn over a person standing behind it. Version 1 cut each one to the accepted cast's own
# figure. Version 2 cuts them for anyone who can stand at a place:
#   1. For each place a view draws, each lifted piece's pixels that are nearer the camera than that place by more than 2 cm (version 1's
#      depth test and tolerance: each pixel's ray against the piece's solids in geo-<X>.json, the place's depth Z from the same file).
#   2. Kept only in the columns anyone at the place can draw in, and in every row: the people module's reach at the place
#      (roomPeopleReach, in plate px, without the brace: kit/fronts/reach-room-people-0.2.0.json), widened on each side by the brace's
#      largest sideways offset, ceil(2 x the view's camera.across / 390) plate px, and 16 plate px.
#   3. De-duplicated: a pixel of a piece held by several places' parts is kept only in the part of the nearest of them. The people are
#      drawn far to near and each part right after its own place's person, so that part is drawn last of the parts holding the pixel and
#      over every farther person: the piece is on top exactly where the per-place parts put it, and is laid once at its soft edges.
#   4. Named exceptions (EXCEPTIONS, below; the Lead, 20:09): a part the rule makes that is left out, with its reason and the measurement
#      behind it. The rule takes one depth for each place, its feet's, and a person who leans reaches nearer than that. The excepted
#      place must be the piece's only holder of those pixels, so no other part changes.
#   5. Named adjustments (ADJUSTMENTS, below; the Lead, 20:48): pixels dropped from or added to one place's set of a piece, each by a
#      mask with its sha256, its reason and the measurement behind it, applied before the de-duplication. A dropped pixel a farther
#      place also holds stays in that place's part; an added pixel, the lifted layer's own and inside the place's columns, goes to its
#      nearest holder.
# Every part keeps the lifted layer's own colour and alpha. Writes each view's front/front-<place>-<piece>.png and its version 2 record
# beside version 1's: data/occlusion-v2.json (view A) or data/occlusion-<X>-v2.json, with the order, the places with their reach and
# columns, and the parts. Version 1 stays as it was, its records and front files byte for byte: the Motion & Cinematics builder's
# people sets name some of them by hash. The release reads the version 2 record where there is one.
#
# Usage: python3 -I frontsV2.py make | check
#   check remakes every part and record in memory and fails on any difference; it also checks what de-duplication must keep: no pixel
#   in two parts of the view, every kept pixel in its nearest holder's part, the parts' union equal to the per-place rule's pixel for
#   pixel, every part's pixels the layer's own, and the order: each part after its place's person and before any nearer person. Each
#   named exception is checked by name: in the record with its reason and measurement, its part not made, its place the piece's only
#   holder of those pixels, the parts' union the per-place rule's minus exactly that part, and every other part as it is without it.
#   Each named adjustment is checked by name too: in the record with its reason, measurement and mask's sha256; a drop's pixels in no
#   part held for its place; an add's pixels the lifted layer's own and inside the place's columns; each piece's per-place sets the
#   rule's with exactly the named adjustments, and its parts' union theirs; and the order as it is without the adjustments.
import hashlib, json, math, os, re, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOM = os.path.normpath(os.path.join(HERE, '..', '..'))
REACH_FILE = os.path.join(HERE, 'reach-room-people-0.2.0.json')
TOL, PAD = 0.02, 16
RULE = ("version 2: for each place the view draws, each lifted piece's pixels nearer the camera than the place by more than 2 cm, "
        "in the columns of the people module's reach at the place widened by the brace (ceil(2 x camera.across / 390) plate px) and 16 plate px, "
        "in every row; a pixel held by several places' parts is kept only in the nearest place's part, drawn right after that place's person")
# A part the rule makes that is left out (the Lead, 6 December 2026, 20:09), each with its reason and the measurement behind it.
EXCEPTIONS = [
    {'view': 'B', 'place': 'A4', 'piece': 'D crates', 'part': 'front-A4-crates.png',
     'reason': ("whoever stands at A4 leans back on the lower crate's side face, which in view B is about 0.1 m nearer the camera than "
                "the place's feet; the rule takes the feet's depth for the place, so it puts the crates over the person, who is nearer than "
                "the crates wherever the two overlap"),
     'measured': {'by': 'the Motion & Cinematics builder, 6 December 2026, sent through the Lead at 20:09',
                  'cast': ("Atlas at A4: the hip, the thigh and the back of the left arm are 0.08 to 0.29 m nearer than the crate there, "
                           "2,140 plate px at x 124 to 178, y 930 to 1110"),
                  'anyOfNine': ("the crates part overlaps each of the nine at A4 by 1,014 to 2,140 px; nowhere in view B is the crate nearer "
                                "than the person where they overlap")}},
]
# Pixels dropped from or added to one place's per-place set of a piece (the Lead, 6 December 2026, 20:48), each with its mask (a plate-size
# PNG in kit/fronts/adjust/, every non-zero pixel in it) and the mask's sha256, its reason and the measurement behind it. The masks came
# from the Motion & Cinematics builder as runs, [y, x0, x1] with both ends in (adjust/*.json): each source names the runs' sha256 (the
# line's bytes, without the line feed) and the bitmap's (1536 rows of 1024 bytes, 255 in the mask, 0 outside), which the PNG decodes to.
ADJUST_DIR = os.path.join(HERE, 'adjust')
MEASURED_BY = 'the Motion & Cinematics builder, 6 December 2026, 21:18 UTC, on the parts at 305366bd'
ADJUSTMENTS = [
    {'view': 'E', 'place': 'A3', 'piece': 'C electrical cabinet', 'kind': 'drop', 'mask': 'E-A3-electrical-cabinet-drop.png',
     'maskSha256': '925fdb2c6755a10ec07f4b8b166dc78019c96403639ae9479f1c9c99aac94d2e',
     'source': {'file': 'E-A3-electrical-cabinet-drop.json', 'sha256': '3b1b664e0890c9fb34aebfdfe991aaf48eb31eb0e839d23830e04a99235e3c0a',
                'bitmapSha256': '21367c83c68747b6e647f50b0dc10b1e53146b89c637884123783bca8781dc31'},
     'reason': ("whoever stands at A3 leans in at the cabinet, both hands and forearms on the breaker row and the junction box; leaning in "
                "brings them nearer the camera than the place's feet, whose depth the rule takes, so the rule put the cabinet over them"),
     'measured': {'by': MEASURED_BY,
                  'who': "any of the nine at A3 in Echo's pose, over the station's cycle: 57 moments, every 200 ms through 11.2 s",
                  'what': ("both hands and forearms on the breaker row and the junction box; for Echo at the first moment, 689 px of the far "
                           "(right) arm and 244 of the near (left) one"),
                  'depth': ("the person nearer than the cabinet by more than 2 cm, up to 24.5 cm (672 px by more than 5 cm); at no moment is "
                            "the cabinet nearer by more than 2 cm in these pixels"),
                  'where': "1,158 px, x 58 to 85, y 835 to 949, every one the part's own"}},
    {'view': 'D', 'place': 'A1', 'piece': 'A PC workstation', 'kind': 'add', 'mask': 'D-A1-pc-workstation-add.png',
     'maskSha256': '451328f3e53ac777a08f12ccdc710901ddec094068e4f20471dc0b940585f96e',
     'source': {'file': 'D-A1-pc-workstation-add.json', 'sha256': 'd685b36db7bf8f5c90edd24748e519613268000c0aaa0ce052bf4e3b90da9663',
                'bitmapSha256': 'cf8b9b7c5753a4171395c5f9533f2fed6a9abef6bbbc1d4543b5959c7135f325'},
     'reason': ("whoever sits at A1 is seated behind the desk; seated, the waist and thigh are farther from the camera than the place's "
                "feet, whose depth the rule takes, so the rule left the desk's front edge off them"),
     'measured': {'by': MEASURED_BY,
                  'who': ("any of the nine at A1 seated as Vega, over the station's cycle: 113 moments, every 100 ms through 11.2 s "
                          "(typing, a reach, and the chair rolling up to 8.75 px)"),
                  'what': ("the far thigh, seen through the gap under the near forearm: 450 px (at most 231 for five of the nine, 176 for "
                           "three, all 450 for Atlas); the near knee by the drawer's handle: 155 px, Atlas only"),
                  'depth': ("the desk nearer than the body by up to 5.8 cm (152 px by more than 5 cm); in these pixels none of the nine, "
                            "at any moment, is nearer than the desk by more than 2 cm"),
                  'leftOut': ("317 of the 922 px where the desk is nearer at some moment, because someone is nearer than the desk there at "
                              "another: 108 px where the body moves in as the chair rolls during the reach, and 209 px along the near "
                              "forearm's lower edge, which moves with the typing and the reach"),
                  'where': "605 px, x 93 to 182, y 1093 to 1151, every one on the layer, inside A1's columns and under no part drawn after A1"}},
    {'view': 'B', 'place': 'A5', 'piece': 'E floor hatch', 'kind': 'drop', 'mask': 'B-A5-floor-hatch-drop.png',
     'maskSha256': 'd383f30503d4978f141407b5ea3f5a7bd9d1c7e6e379748ce70b4a5d720398c1',
     'source': {'file': 'B-A5-floor-hatch-drop.json', 'sha256': 'd53abd6f8b156f4ddd8322c82a5369fb2847c5e5b7db9f947165f729cca57956',
                'bitmapSha256': 'b53ccb83b770542929468a618b17d46f0d3d0a9cabcfc4624713ce939b0ac505'},
     'reason': ("whoever crouches at A5 in view B is on the far side of the opening, and the wrench's jaw sits on a pipe collar the camera "
                "sees, so the wrench stays in sight (the Lead's ruling of 20:47, in place of the cover asked for at 19:46); view D's wrench "
                "stays covered"),
     'measured': {'by': MEASURED_BY,
                  'who': "any of the nine at A5 crouched as Lyra, over the station's cycle: 57 moments, every 200 ms through 11.2 s",
                  'what': ("the wrench, handle and jaw, as drawn: the pixels that change when the wrench is left out of the drawing; the "
                           "fist on the handle's end is above the rim, outside the part"),
                  'basis': "the Lead's ruling, not depth; nothing else is in the mask, so the shadow's edge over the opening stays covered",
                  'where': "702 px, x 782 to 806, y 1081 to 1123; the wrench paints 743 px in all, 41 of them outside the part already"}},
]


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def view_paths(V):
    folder = os.path.join(ROOM, f'view-{V.lower()}'); data = os.path.join(folder, 'data'); sfx = '' if V == 'A' else f'-{V}'
    return folder, data, os.path.join(data, f'geo-{V}.json'), os.path.join(data, f'occlusion{sfx}.json'), os.path.join(data, f'occlusion{sfx}-v2.json')


def layer_file(folder, key, st):
    if 'layer' in st:
        return os.path.join(folder, 'layers', os.path.basename(st['layer']))
    # view A's geometry names its pieces without their files: its layers end in the piece's name (RA-A-3-E-floor-hatch.png)
    hits = [f for f in sorted(os.listdir(os.path.join(folder, 'layers'))) if f.endswith(f'-{slug(st["name"])}.png')]
    return os.path.join(folder, 'layers', hits[0]) if len(hits) == 1 else None


def depth_map(G, key, m):
    CAM = G['camera']; C = np.array(CAM['C']); yaw = CAM['yaw']
    fwd = np.array([math.sin(yaw), 0, math.cos(yaw)]); right = np.array([math.cos(yaw), 0, -math.sin(yaw)]); up = np.array([0.0, 1.0, 0.0])
    ys, xs = np.where(m)
    d = (right[None, :] * ((xs + 0.5 - CAM['cx']) / CAM['f'])[:, None] + up[None, :] * ((CAM['hy'] - (ys + 0.5)) / CAM['f'])[:, None] + fwd[None, :])
    best = np.full(len(xs), np.inf)
    for so in G['stations'][key]['solids']:
        for face in so['faces']:
            P = np.array(face, float); n = np.cross(P[1] - P[0], P[2] - P[0]); nn = np.linalg.norm(n)
            if nn < 1e-12: continue
            n = n / nn; den = d @ n; ok = np.abs(den) > 1e-9; t = np.where(ok, ((P[0] - C) @ n) / np.where(ok, den, 1), np.inf)
            Hh = C[None, :] + t[:, None] * d; inside = ok & (t > 0)
            for i in range(len(P)):
                e = P[(i + 1) % len(P)] - P[i]; inside &= (np.cross(e[None, :], Hh - P[i][None, :]) @ n) >= -1e-9
            best = np.where(inside & (t < best), t, best)
    dm = np.full(m.shape, np.inf); dm[ys, xs] = best; k = 0
    # as version 1: a painted pixel whose ray meets none of the piece's solids takes its nearest neighbour's depth, a pixel at a time
    while (m & ~np.isfinite(dm)).any() and k < 400:
        sh = np.full(dm.shape, np.inf)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx: sh = np.minimum(sh, np.roll(np.roll(dm, dy, 0), dx, 1))
        fill = m & ~np.isfinite(dm) & np.isfinite(sh); dm[fill] = sh[fill]; k += 1
    if (m & ~np.isfinite(dm)).any(): sys.exit(f'STOP: {key} has pixels no depth reaches')
    return dm


def make_view(V, R):
    folder, data, geo_path, occ_path, v2_path = view_paths(V)
    G = json.load(open(geo_path)); v1_bytes = open(occ_path, 'rb').read(); v1 = json.loads(v1_bytes)
    people = sorted(G['people'], key=lambda p: -p['Z'])   # the drawing order: far to near
    if len({p['Z'] for p in people}) != len(people): sys.exit(f'STOP: view {V}: two places at the same depth, so "nearest" is not one place')
    if sorted(p['id'] for p in people) != sorted(R['views'][V]): sys.exit(f'STOP: view {V}: the reach is not for the places the view draws')
    brace = math.ceil(2 * R['across'][V] / 390)
    layers = {}
    for key, st in G['stations'].items():
        f = layer_file(folder, key, st)
        if not f or not st.get('solids'): continue
        rgba = np.array(Image.open(f).convert('RGBA')); m = rgba[..., 3] > 0
        layers[key] = (os.path.basename(f), rgba, m, depth_map(G, key, m))
    places, per_place = {}, {}
    for p in people:
        box = R['views'][V][p['id']]; c0 = max(0, math.floor(box[0]) - brace - PAD); c1 = min(1024, math.ceil(box[2]) + brace + PAD)
        places[p['id']] = {'name': p['name'], 'Z': p['Z'], 'reach': box, 'bracePx': brace, 'padPx': PAD, 'columns': [c0, c1]}
        for key, (fname, rgba, m, dm) in layers.items():
            cols = np.zeros(m.shape, bool); cols[:, c0:c1] = True
            per_place[(p['id'], key)] = m & cols & (dm < p['Z'] - TOL)
    # de-duplication: nearest place first; a pixel already kept by a nearer place's part leaves the farther one's
    def dedup(pp):
        kept, taken = {}, {key: np.zeros(layers[key][2].shape, bool) for key in layers}
        for p in reversed(people):
            for key in layers:
                k = pp[(p['id'], key)] & ~taken[key]; taken[key] |= pp[(p['id'], key)]; kept[(p['id'], key)] = k
        return kept
    def order_from(km):   # the people far to near, each followed by their parts, in the layers' order
        o = [v1['order'][0]]
        for p in people:
            o.append(p['name'])
            o += [f"{key}'s part in front of {p['id']} (front-{p['id']}-{slug(G['stations'][key]['name'])}.png)" for key in layers if km[(p['id'], key)].any()]
        return o
    full = {'perPlace': per_place, 'kept': dedup(per_place)}   # the rule without its named exceptions and adjustments, for check
    exceptions = [e for e in EXCEPTIONS if e['view'] == V]; per_place = dict(per_place)
    for e in exceptions:
        P, K = e['place'], e['piece']
        if (P, K) not in per_place or not full['kept'][(P, K)].any(): sys.exit(f"STOP: view {V}: the exception names {P}'s {K}, a part the rule doesn't make")
        if f"front-{P}-{slug(G['stations'][K]['name'])}.png" != e['part']: sys.exit(f"STOP: view {V}: the exception's file is not the part's name")
        per_place[(P, K)] = np.zeros_like(per_place[(P, K)])
    full['perPlaceExc'] = dict(per_place); full['keptExc'] = dedup(per_place); full['orderExc'] = order_from(full['keptExc'])
    # the named adjustments, each applied to its place's per-place set before the de-duplication: a dropped pixel that a farther place
    # also holds stays in that place's part, and an added pixel goes to its nearest holder
    adjustments = [a for a in ADJUSTMENTS if a['view'] == V]; full['masks'] = []
    for a in adjustments:
        P, K = a['place'], a['piece']; path = os.path.join(ADJUST_DIR, a['mask'])
        if (P, K) not in per_place: sys.exit(f"STOP: view {V}: the adjustment names {P}'s {K}, which the view doesn't have")
        if any((e['place'], e['piece']) == (P, K) for e in exceptions): sys.exit(f"STOP: view {V}: the adjustment names {P}'s {K}, an excepted part")
        if a['kind'] not in ('drop', 'add'): sys.exit(f"STOP: view {V}: an adjustment is a drop or an add, not {a['kind']}")
        if hashlib.sha256(open(path, 'rb').read()).hexdigest() != a['maskSha256']: sys.exit(f"STOP: view {V}: {a['mask']} is not the mask its sha256 names")
        mk = np.array(Image.open(path).convert('L')) > 0
        if mk.shape != per_place[(P, K)].shape: sys.exit(f"STOP: view {V}: {a['mask']} is not the plate's size")
        per_place[(P, K)] = (per_place[(P, K)] & ~mk) if a['kind'] == 'drop' else (per_place[(P, K)] | mk); full['masks'].append(mk)
    kept = dedup(per_place)
    parts, images = [], {}
    for p in people:
        for key, (fname, rgba, m, dm) in layers.items():
            k = kept[(p['id'], key)]
            if not k.any(): continue
            img = rgba.copy(); img[..., 3] = np.where(k, img[..., 3], 0); img[..., :3] *= (img[..., 3:] > 0)
            name = f"front-{p['id']}-{slug(G['stations'][key]['name'])}.png"; images[name] = img
            ys, xs = np.where(k)
            parts.append({'place': p['id'], 'name': p['name'], 'piece': key, 'layer': fname, 'file': name, 'px': int(k.sum()),
                          'perPlacePx': int(per_place[(p['id'], key)].sum()), 'box': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1],
                          'pixelsSha256': hashlib.sha256(img.tobytes()).hexdigest()})
    order = order_from(kept)
    rec = {'view': V, 'version': 2, 'rule': RULE, 'toleranceM': TOL,
           'reach': {'file': os.path.relpath(REACH_FILE, ROOM), 'module': R['module']},
           'places': places, 'parts': parts}
    if exceptions:   # only a view with an exception carries the key, so the others' records stay as they were
        rec['exceptions'] = [{'place': e['place'], 'name': places[e['place']]['name'], 'piece': e['piece'], 'part': e['part'],
                              'perPlacePx': int(full['perPlace'][(e['place'], e['piece'])].sum()), 'reason': e['reason'], 'measured': e['measured']}
                             for e in exceptions]
    if adjustments:   # likewise: only a view with an adjustment carries the key
        rec['adjustments'] = [{'place': a['place'], 'name': places[a['place']]['name'], 'piece': a['piece'], 'kind': a['kind'],
                               'mask': os.path.relpath(os.path.join(ADJUST_DIR, a['mask']), ROOM), 'maskSha256': a['maskSha256'],
                               'source': dict(a['source'], file=os.path.relpath(os.path.join(ADJUST_DIR, a['source']['file']), ROOM)), 'maskPx': int(mk.sum()),
                               'changedPx': int(((full['perPlaceExc'][(a['place'], a['piece'])] & mk) if a['kind'] == 'drop'
                                                 else (mk & ~full['perPlaceExc'][(a['place'], a['piece'])])).sum()),
                               'reason': a['reason'], 'measured': a['measured']}
                              for a, mk in zip(adjustments, full['masks'])]
    rec['order'] = order
    rec['dedup'] = {'perPlacePx': sum(int(v.sum()) for v in full['perPlace'].values()), 'keptPx': sum(q['px'] for q in parts)}
    if exceptions: rec['dedup']['exceptedPx'] = sum(x['perPlacePx'] for x in rec['exceptions'])
    rec['version1'] = {'file': os.path.basename(occ_path), 'sha256': hashlib.sha256(v1_bytes).hexdigest(),
                       'frontParts': [q['file'] for q in v1.get('frontParts', [])], 'kept': 'as it was: its record and front files, unchanged'}
    return rec, images, (people, layers, per_place, kept, full)


def checks(V, rec, images, state):
    people, layers, per_place, kept, full = state; problems = []
    rank = {p['id']: i for i, p in enumerate(people)}   # larger is nearer
    for key, (fname, rgba, m, dm) in layers.items():
        holders = [p['id'] for p in people]
        union_pp = np.zeros(m.shape, bool); union_k = np.zeros(m.shape, bool); count = np.zeros(m.shape, np.int32)
        nearest = np.full(m.shape, -1)
        for P in holders:
            union_pp |= per_place[(P, key)]; union_k |= kept[(P, key)]; count += kept[(P, key)]
            nearest = np.where(per_place[(P, key)], np.maximum(nearest, rank[P]), nearest)
        if (count > 1).any(): problems.append(f'{V} {key}: {int((count > 1).sum())} px in two parts')
        if not np.array_equal(union_pp, union_k): problems.append(f'{V} {key}: the parts\' union is not the per-place rule\'s')
        for P in holders:
            bad = kept[(P, key)] & (nearest != rank[P])
            if bad.any(): problems.append(f'{V} {key} {P}: {int(bad.sum())} kept px not in their nearest holder\'s part')
    # no pixel in two parts of the view, whatever their pieces
    every = sum((images[q['file']][..., 3] > 0).astype(np.int32) for q in rec['parts']) if rec['parts'] else None
    if every is not None and (every > 1).any(): problems.append(f'{V}: {int((every > 1).sum())} px in two parts of the view')
    for q in rec['parts']:
        img = images[q['file']]; rgba = layers[q['piece']][1]; on = img[..., 3] > 0
        if not np.array_equal(img[on], rgba[on]): problems.append(f"{V} {q['file']}: pixels not the layer's own")
    # the order: each person far to near, each part right after its own place's person and before any nearer person
    names = {p['name']: p['id'] for p in people}; seen = []; last = None
    for e in rec['order'][1:]:
        f = re.search(r'\((front-[^)]+\.png)\)', e)
        if f:
            q = next((q for q in rec['parts'] if q['file'] == f.group(1)), None)
            if q is None: problems.append(f'{V}: the order names {f.group(1)}, which is not a part')
            elif q['place'] != last: problems.append(f'{V}: {q["file"]} is not right after {q["place"]}')
        else:
            last = names[e]; seen.append(last)
    if seen != [p['id'] for p in people]: problems.append(f'{V}: the people are not drawn far to near')
    # each named exception, by name
    exceptions = [e for e in EXCEPTIONS if e['view'] == V]
    if len(rec.get('exceptions', [])) != len(exceptions): problems.append(f'{V}: the record\'s exceptions are not the named ones')
    for e in exceptions:
        P, K, part = e['place'], e['piece'], e['part']; ex = full['kept'][(P, K)]
        on = [x for x in rec.get('exceptions', []) if (x['place'], x['piece'], x['part']) == (P, K, part)]
        if len(on) != 1 or on[0]['reason'] != e['reason'] or on[0]['measured'] != e['measured']: problems.append(f'{V}: {part}: the exception is not in the record by name, with its reason and measurement')
        if part in images or any(q['file'] == part for q in rec['parts']) or any(f'({part})' in o for o in rec['order']): problems.append(f'{V}: {part} is excepted but still made')
        if not np.array_equal(ex, full['perPlace'][(P, K)]): problems.append(f'{V}: {part}: a nearer place holds some of its pixels')
        for p in people:
            if p['id'] != P and (full['perPlace'][(p['id'], K)] & full['perPlace'][(P, K)]).any(): problems.append(f"{V}: {part}: {p['id']} holds some of its pixels too")
        union_rule = np.zeros(ex.shape, bool); union_k = np.zeros(ex.shape, bool)   # with the exceptions, before any adjustment
        for p in people: union_rule |= full['perPlace'][(p['id'], K)]; union_k |= full['keptExc'][(p['id'], K)]
        if not np.array_equal(union_k, union_rule & ~ex): problems.append(f"{V}: {K}: the parts' union is not the per-place rule's minus exactly {part}")
        for pk in full['keptExc']:
            if pk != (P, K) and not np.array_equal(full['keptExc'][pk], full['kept'][pk]): problems.append(f'{V}: {pk[0]}\'s {pk[1]} changes with the exception')
    # each named adjustment, by name
    adjustments = [a for a in ADJUSTMENTS if a['view'] == V]; ids = [p['id'] for p in people]
    if len(rec.get('adjustments', [])) != len(adjustments): problems.append(f'{V}: the record\'s adjustments are not the named ones')
    expected = {pk: v.copy() for pk, v in full['perPlaceExc'].items()}   # the rule with its exceptions, then exactly the named adjustments
    for a, mk in zip(adjustments, full['masks']):
        P, K = a['place'], a['piece']; tag = f"{a['kind']} {a['mask']}"
        on = [x for x in rec.get('adjustments', []) if (x['place'], x['piece'], x['kind'], os.path.basename(x['mask'])) == (P, K, a['kind'], a['mask'])]
        if len(on) != 1 or on[0]['maskSha256'] != a['maskSha256'] or on[0]['reason'] != a['reason'] or on[0]['measured'] != a['measured']:
            problems.append(f'{V}: {tag}: the adjustment is not in the record by name, with its reason, measurement and mask\'s sha256')
        if hashlib.sha256(open(os.path.join(ADJUST_DIR, a['mask']), 'rb').read()).hexdigest() != a['maskSha256']: problems.append(f'{V}: {tag}: the mask is not the one its sha256 names')
        if on and on[0]['source'] != dict(a['source'], file=os.path.relpath(os.path.join(ADJUST_DIR, a['source']['file']), ROOM)): problems.append(f'{V}: {tag}: the record\'s source is not the named one')
        # the mask's source: the runs as sent, their hash and their bitmap's, and the PNG decoding to that bitmap
        raw = open(os.path.join(ADJUST_DIR, a['source']['file']), 'rb').read(); raw = raw[:-1] if raw.endswith(b'\n') else raw
        if hashlib.sha256(raw).hexdigest() != a['source']['sha256']: problems.append(f'{V}: {tag}: the runs are not the ones their sha256 names')
        j = json.loads(raw); bm = np.zeros((j['height'], j['width']), np.uint8)
        for y, x0, x1 in j['runs']: bm[y, x0:x1 + 1] = 255
        if j['mask'] != a['mask'] or hashlib.sha256(bm.tobytes()).hexdigest() != a['source']['bitmapSha256']: problems.append(f'{V}: {tag}: the runs do not make the bitmap its sha256 names')
        png = np.array(Image.open(os.path.join(ADJUST_DIR, a['mask'])))
        if png.dtype != np.uint8 or not np.array_equal(png, bm): problems.append(f'{V}: {tag}: the PNG does not decode to the runs\' bitmap')
        if a['kind'] == 'drop':
            if (kept[(P, K)] & mk).any(): problems.append(f'{V}: {tag}: {int((kept[(P, K)] & mk).sum())} dropped px still in a part held for {P}')
            if not (full['perPlaceExc'][(P, K)] & mk).any(): problems.append(f'{V}: {tag}: the drop takes nothing from {P}\'s {K}')
            expected[(P, K)] &= ~mk
        else:
            if (mk & ~layers[K][2]).any(): problems.append(f"{V}: {tag}: {int((mk & ~layers[K][2]).sum())} added px are not the lifted layer's own")
            c0, c1 = rec['places'][P]['columns']; out = mk.copy(); out[:, c0:c1] = False
            if out.any(): problems.append(f'{V}: {tag}: {int(out.sum())} added px are outside {P}\'s columns')
            if not (mk & ~full['perPlaceExc'][(P, K)]).any(): problems.append(f'{V}: {tag}: the add gives {P}\'s {K} nothing new')
            expected[(P, K)] |= mk
    for key in layers:
        union_e = np.zeros(layers[key][2].shape, bool); union_k = np.zeros(layers[key][2].shape, bool)
        for P in ids:
            if not np.array_equal(per_place[(P, key)], expected[(P, key)]): problems.append(f"{V}: {P}'s {key}: not the rule's set with exactly the named adjustments")
            union_e |= expected[(P, key)]; union_k |= kept[(P, key)]
        if not np.array_equal(union_k, union_e): problems.append(f"{V}: {key}: the parts' union is not the rule's with exactly the named adjustments")
    if adjustments and rec['order'] != full['orderExc']: problems.append(f'{V}: the order is not as it is without the adjustments')
    return problems


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode not in ('make', 'check'): sys.exit('usage: python3 -I frontsV2.py make | check')
    R = json.load(open(REACH_FILE)); failed = []
    for V in 'ABCDE':
        rec, images, state = make_view(V, R); problems = checks(V, rec, images, state)
        folder, data, geo_path, occ_path, v2_path = view_paths(V); front = os.path.join(folder, 'front')
        if mode == 'make':
            if problems: sys.exit('STOP: ' + '; '.join(problems))
            os.makedirs(front, exist_ok=True)
            for name, img in images.items(): Image.fromarray(img, 'RGBA').save(os.path.join(front, name), optimize=True)
            for e in EXCEPTIONS:   # the one file make removes: an excepted part it made before
                if e['view'] == V and os.path.exists(os.path.join(front, e['part'])): os.remove(os.path.join(front, e['part']))
            json.dump(rec, open(v2_path, 'w'), indent=1); open(v2_path, 'a').write('\n')
        else:
            on_disk = json.load(open(v2_path))
            if on_disk != json.loads(json.dumps(rec)): problems.append(f'{V}: {os.path.basename(v2_path)} differs from the remade record')
            files = sorted(os.listdir(front)) if os.path.isdir(front) else []
            v1 = sorted(rec['version1']['frontParts'])
            if files != sorted(set(images) | set(v1)): problems.append(f'{V}: front/ holds {files}: the remade parts are {sorted(images)}, version 1 kept {v1}')
            for name, img in images.items():
                p = os.path.join(front, name)
                if os.path.exists(p) and not np.array_equal(np.array(Image.open(p).convert('RGBA')), img): problems.append(f'{V}: {name} differs from the remade part')
        failed += problems
        print(V, f"{len(rec['parts'])} parts, kept {rec['dedup']['keptPx']} of {rec['dedup']['perPlacePx']} per-place px:",
              ', '.join(f"{q['file']} {q['px']}" for q in rec['parts']) or 'none',
              ''.join(f"| left out by exception: {x['part']} {x['perPlacePx']} " for x in rec.get('exceptions', [])) + '| problems:', len(problems))
    if failed:
        print('\n'.join(failed)); sys.exit(1)
    print('passed' if mode == 'check' else 'made')


if __name__ == '__main__':
    main()
