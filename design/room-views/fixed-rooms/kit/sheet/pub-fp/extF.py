# The kit's extended test, for sheets FC and FP from version 2 (the Lead, 29 November 2026, about 14:40 UTC), run on the guide's own
# pieces, openings and long painted edges before any picture exists. FH and FJ are painted and do not take it.
#   Openings: no piece's outline covers an opening, in any step, the same step included, and each piece stands 15 px or more clear of
#     every opening. The piece an opening rides on or stands on is not tested against it (the console's screens and keys on the
#     console bank; the food capsule on it). An overlap the plan sets on purpose (the Private Room's door behind the round table) is
#     recorded and not gated.
#   Long painted edges (the shell's corners, the skirting's and dark band's tops, the floor's seams, the frames' outer edges, the
#     rails' edges): a piece's outline and the edge stand 15 px or more apart or cross clearly; they never run within 15 px alongside
#     each other. Every crossing (where the edge passes behind an outline) is at 45 degrees or more to that outline, and wherever the
#     edge and an outline stand within 15 px it is at a crossing: every such point lies within 15 / sin 45 deg = 21.2 px along the edge
#     of one.
#     The same holds where the edge runs hidden behind the piece (the 15 px between them is what keeps the piece's painted outline and
#     the room's line from merging, whichever is in front).
# The measure (the Lead, 28 and 29 November): whole rows or columns of clear wall between the ink lines; on a diagonal, the straight
# gap between the nearest pixels' corners; the continuous figure beside it. An edge's own pixels are those whose centres lie on its
# far side (a corner, a frame, a rail) or within its half-width (a seam).
# Painted lines (from sheet FP version 4; the Lead, 29 November 2026, about 16:31 UTC): once step 1's picture is accepted, the long
#   edges are read again as it paints them (edges-<x>-painted.json, fitedgesF.py: each line's ink centre and half-width, so the gap is
#   measured from the ink's edge) and the test runs against both. Where they differ, the painted ones decide: the gate is the run on
#   the painted lines; the guide's run is reported beside it. The reach counts the same half-width the gap subtracts (the Lead, 29
#   November 2026, about 16:53 UTC): (15 + half-width) / sin 45 deg, so a line drawn thicker never fails where its hairline would pass
#   (21.2 px for a hairline: the shell's corners, the frames and the rails as the guide draws them). A hidden stretch counts only
#   where it lies within about 3 px of the outline (the Lead, about 17:05 UTC): there the two inks, the line's and the piece's
#   outline, would touch; deeper behind a piece nothing of the line shows, so it does not count.
# Usage: python3 -I extF.py <FC|FP>   (prints the report; kitF.py runs it in the build and stops on a failure)
import json, math, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); W, H, MIN = 1024, 1536, 15
HIDDEN = 3   # a hidden stretch counts only within 3 px of the outline, where the inks would touch (the Lead, 29 November, about 17:05 UTC)
REACH = MIN / math.sin(math.radians(45))
HOST = {'FC': {'console screen 1': ['console bank'], 'console screen 2': ['console bank'], 'console screen 3': ['console bank'], 'console screen 4': ['console bank'],
               'console keys': ['console bank'], 'food capsule': ['food capsule', 'console bank']}, 'FP': {}}
PLANNED = {'FP': {('door', 'round table'): 'the plan sets the door behind the round table (approved); code draws the door\'s film under the table\'s lifted layer'}}
J = lambda f: json.load(open(os.path.join(D, f)))
binary = lambda f: np.array(Image.open(os.path.join(D, f)).convert('L')) > 127
grey_of = lambda f: np.array(Image.open(os.path.join(D, f)).convert('L')).astype(int)

def raster(polys):   # the pixels whose centres lie inside any of the polygons (as kitF.py)
    m = np.zeros((H, W), bool)
    for poly in polys:
        P = np.array(poly, float); x0, y0 = P[:, 0], P[:, 1]; x1, y1 = np.roll(x0, -1), np.roll(y0, -1)
        for r in range(max(0, int(np.floor(y0.min()))), min(H, int(np.ceil(y0.max())) + 1)):
            yc = r + 0.5; cross = ((y0 <= yc) & (y1 > yc)) | ((y1 <= yc) & (y0 > yc))
            if not cross.any(): continue
            xs = np.sort(x0[cross] + (yc - y0[cross]) * (x1[cross] - x0[cross]) / (y1[cross] - y0[cross]))
            for a, b in zip(xs[0::2], xs[1::2]): m[r, max(0, int(np.ceil(a - 0.5))):min(W, int(np.ceil(b - 0.5)))] = True
    return m

def shift(m, dy, dx):
    o = np.zeros_like(m); ys, yd = (slice(dy, None), slice(None, -dy or None)) if dy >= 0 else (slice(None, dy), slice(-dy, None))
    xs, xd = (slice(dx, None), slice(None, -dx or None)) if dx >= 0 else (slice(None, dx), slice(-dx, None)); o[ys, xs] = m[yd, xd]; return o
def inner_edge(m): return m & ~(shift(m, 1, 0) & shift(m, -1, 0) & shift(m, 0, 1) & shift(m, 0, -1))
def outer_edge(m): return ~m & (shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1))

def to_squares(qx, qy, px, py, chunk=256):   # each point's distance to the nearest pixel square (x px..px+1, y py..py+1), and which
    d = np.full(len(qx), np.inf, np.float32); k = np.full(len(qx), -1)
    if not len(px): return d, k
    px, py = px.astype(np.float32), py.astype(np.float32)
    for s in range(0, len(qx), chunk):
        X, Y = qx[s:s + chunk, None].astype(np.float32), qy[s:s + chunk, None].astype(np.float32)
        dd = np.hypot(np.maximum(np.maximum(px[None] - X, 0), X - px[None] - 1), np.maximum(np.maximum(py[None] - Y, 0), Y - py[None] - 1))
        i = dd.argmin(1); d[s:s + chunk] = dd[np.arange(len(i)), i]; k[s:s + chunk] = i
    return d, k

def corner_gap(a, b, win=48):   # the Lead's measure between two pixel sets: -1 if they overlap; None if more than win px apart
    if (a & b).any(): return -1.0
    ay, ax = np.where(inner_edge(a)); by, bx = np.where(inner_edge(b))
    if not len(ax) or not len(bx): return None
    sa = (ax >= bx.min() - win) & (ax <= bx.max() + win) & (ay >= by.min() - win) & (ay <= by.max() + win); ax, ay = ax[sa], ay[sa]
    sb = (bx >= ax.min() - win) & (bx <= ax.max() + win) & (by >= ay.min() - win) & (by <= ay.max() + win) if len(ax) else np.zeros(0, bool); bx, by = bx[sb], by[sb]
    if not len(ax) or not len(bx): return None
    best = np.inf
    for s in range(0, len(ax), 256):
        dx = np.maximum(np.abs(ax[s:s + 256, None] - bx[None]) - 1, 0); dy = np.maximum(np.abs(ay[s:s + 256, None] - by[None]) - 1, 0)
        best = min(best, float(np.hypot(dx, dy).min()))
    return None if best > win else round(best, 1)

def segs_of(polys): return np.array([[p[i], p[(i + 1) % len(p)]] for p in polys for i in range(len(p))], float).reshape(-1, 2, 2)
def pt_seg(P, A, B):   # distances from points P (n, 2) to segments A-B (m, 2): (n, m)
    AB = B - A; L2 = np.maximum((AB ** 2).sum(-1), 1e-12); t = np.clip(((P[:, None] - A[None]) * AB[None]).sum(-1) / L2[None], 0, 1)
    return np.hypot(*np.moveaxis(P[:, None] - (A[None] + t[..., None] * AB[None]), -1, 0))
def inside_poly(P, poly):
    x, y = P[:, 0], P[:, 1]; c = np.zeros(len(P), bool); q = np.array(poly, float)
    for i in range(len(q)):
        (xi, yi), (xj, yj) = q[i], q[i - 1]; c ^= ((yi > y) != (yj > y)) & (x < (xj - xi) * (y - yi) / np.where(yj == yi, 1e-12, yj - yi) + xi)
    return c
def poly_dist(A, B):   # the continuous gap between two sets of polygons (0 if they meet)
    if not A or not B: return None
    va, vb = np.array([p for q in A for p in q], float), np.array([p for q in B for p in q], float)
    if any(inside_poly(va, q).any() for q in B) or any(inside_poly(vb, q).any() for q in A): return 0.0
    sa, sb = segs_of(A), segs_of(B)
    d = min(pt_seg(sa[:, 0], sb[:, 0], sb[:, 1]).min(), pt_seg(sa[:, 1], sb[:, 0], sb[:, 1]).min(), pt_seg(sb[:, 0], sa[:, 0], sa[:, 1]).min(), pt_seg(sb[:, 1], sa[:, 0], sa[:, 1]).min())
    p, r = sa[:, None, 0], sb[None, :, 0]; dp, dr = sa[:, None, 1] - p, sb[None, :, 1] - r; den = dp[..., 0] * dr[..., 1] - dp[..., 1] * dr[..., 0]
    with np.errstate(divide='ignore', invalid='ignore'):
        t = ((r - p)[..., 0] * dr[..., 1] - (r - p)[..., 1] * dr[..., 0]) / den; u = ((r - p)[..., 0] * dp[..., 1] - (r - p)[..., 1] * dp[..., 0]) / den
    return 0.0 if ((t >= 0) & (t <= 1) & (u >= 0) & (u <= 1) & (den != 0)).any() else round(float(d), 1)

def load(CODE, quick=False):   # quick (layout trials only): the masks rasterised here from the outlines, not read from the rendered maps
    X = CODE.lower(); PIECES, OPEN, EDGES, OUTL = J(f'pieces-{X}.json'), J(f'openings-{X}.json'), J(f'edges-{X}.json'), J(f'outlines-{X}.json')
    polys = {o['name']: o['polygons'] for o in OUTL['pieces']}; pieces = []
    if quick:
        lab = np.zeros((H, W), int)
        for p in sorted([p for p in PIECES if p['step'] == 2], key=lambda p: -p['depthM']): lab[raster(polys[p['name']])] = p['grey']
    else: lab = grey_of(f'{X}-stations.png')
    for p in PIECES:
        if p['step'] == 2: m = np.abs(lab - p['grey']) <= 2
        elif quick: m = raster(polys[p['name']])
        else: m = np.abs(grey_of(f'{X}-capsule-label.png') - p['grey']) <= 2
        pieces.append({'name': p['name'], 'step': p['step'], 'own': m, 'polys': polys[p['name']]})
    U = np.zeros((H, W), bool); label = np.full((H, W), -1)
    for i, p in enumerate(pieces): U |= p['own']; label[p['own']] = i   # the step-3 piece last: painted over step 2
    return X, pieces, OPEN, EDGES, OUTL, U, label

def openings_test(CODE, pieces, OPEN):
    rows, host, planned = [], HOST[CODE], PLANNED.get(CODE, {})
    for o in OPEN['openings']:
        m = raster(o['polygons'])
        for p in pieces:
            if p['name'] in host.get(o['name'], []): continue
            over = int((m & p['own']).sum()); gap = corner_gap(m, p['own']); cont = poly_dist(o['polygons'], p['polys']); plan = planned.get((o['name'], p['name']))
            r = {'opening': o['name'], 'kind': o['kind'], 'piece': p['name'], 'pieceStep': p['step'], 'coversPx': over, 'clearPx': gap if gap is not None else '> 48', 'continuousPx': cont}
            if plan: r.update({'planned': plan, 'gated': False, 'passes': True})
            else: r['passes'] = bool(over == 0 and (gap is None or gap >= MIN))
            rows.append(r)
    return rows

def edge_samples(e, cam):
    a, b = np.array(e['a'], float), np.array(e['b'], float); L = float(np.hypot(*(b - a)))
    n = max(2, int(math.ceil(L / 0.5)) + 1); t = np.linspace(0, L, n); u = (b - a) / max(L, 1e-9); q = a[None] + t[:, None] * u[None]
    hw = np.zeros(n)
    if 'hwPx' in e: hw = np.full(n, float(e['hwPx']))   # a painted line: its ink's half-width, as fitted on step 1's picture
    elif e['kind'] == 'seam':   # the strip's width across its line, from its two sides on the floor
        f, cx, hy, eye, y0 = cam['f'], cam['cx'], cam['hy'], cam['eye'], e['a3'][1]; z = f * (eye - y0) / np.maximum(q[:, 1] - hy, 1e-6); x = (q[:, 0] - cx) * z / f
        s = np.array(e['across'], float) * e['widthM'] / 2; P = lambda X, Z: np.stack([cx + f * X / Z, hy + f * (eye - y0) / Z], 1)
        dv = P(x + s[0], z + s[2]) - P(x - s[0], z - s[2]); hw = np.abs(dv[:, 0] * u[1] - dv[:, 1] * u[0]) / 2
    return t, q, u, hw

def edges_test(pieces, EDGES, OUTL, U, label, extra=None):
    cam, out = EDGES['camera'], []
    iy, ix = np.where(inner_edge(U)); oy, ox = np.where(outer_edge(U))
    segs = [(i, s) for i, p in enumerate(pieces) for s in segs_of(p['polys'])]
    SA = np.array([s[0] for _, s in segs]); SB = np.array([s[1] for _, s in segs]); SP = np.array([i for i, _ in segs])
    for e in EDGES['edges']:
        t, q, u, hw = edge_samples(e, cam)
        cy, cx = np.clip(q[:, 1].astype(int), 0, H - 1), np.clip(q[:, 0].astype(int), 0, W - 1); inside = U[cy, cx]
        x0, x1, y0, y1 = q[:, 0].min() - 50, q[:, 0].max() + 50, q[:, 1].min() - 50, q[:, 1].max() + 50
        si = (ix >= x0) & (ix <= x1) & (iy >= y0) & (iy <= y1); so = (ox >= x0) & (ox <= x1) & (oy >= y0) & (oy <= y1)
        d = np.full(len(t), np.inf); who = np.full(len(t), -1)
        if (~inside).any():
            dd, kk = to_squares(q[~inside, 0], q[~inside, 1], ix[si], iy[si]); d[~inside] = dd
            who[~inside] = np.where(kk >= 0, label[iy[si][np.maximum(kk, 0)], ix[si][np.maximum(kk, 0)]] if si.any() else -1, -1)
        if inside.any():
            dd, _ = to_squares(q[inside, 0], q[inside, 1], ox[so], oy[so]); d[inside] = dd; who[inside] = label[cy[inside], cx[inside]]
        clear = np.floor(d - hw + 0.5); near = (clear < MIN) & (~inside | (clear <= HIDDEN)); RCH = (MIN + hw) / math.sin(math.radians(45))   # the reach counts the half-width; a hidden point counts within 3 px
        flips = np.where(inside[1:] != inside[:-1])[0]; xt = (t[flips] + t[flips + 1]) / 2
        crossings = []
        for k, tk in zip(flips, xt):   # the angle between the edge and the outline it passes, from the nearest boundary segment
            c = q[k] + u * (tk - t[k]); dd = pt_seg(c[None], SA, SB)[0]; order = np.argsort(dd)[:6]; pick = order[0]
            for j in order:
                if dd[j] > 3: break
                v = SB[j] - SA[j]; nv = np.array([-v[1], v[0]]) / max(np.hypot(*v), 1e-9); A2 = SA[j] + np.clip(((c - SA[j]) * v).sum() / max((v ** 2).sum(), 1e-12), 0, 1) * v
                s1, s2 = A2 + 1.5 * nv, A2 - 1.5 * nv
                if U[int(np.clip(s1[1], 0, H - 1)), int(np.clip(s1[0], 0, W - 1))] != U[int(np.clip(s2[1], 0, H - 1)), int(np.clip(s2[0], 0, W - 1))]: pick = j; break
            v = SB[pick] - SA[pick]; ang = math.degrees(math.acos(min(1, abs(float((v / max(np.hypot(*v), 1e-9)) @ u)))))
            pc = int(who[k + 1] if inside[k + 1] else who[k]); crossings.append({'atPx': round(float(tk), 1), 'point': [round(float(c[0]), 1), round(float(c[1]), 1)], 'piece': pieces[pc]['name'] if pc >= 0 else None, 'angleDeg': round(ang, 1)})
        runs, ok = [], True   # every stretch where the edge and an outline stand within 15 px, showing or hidden, is explained by crossings
        k = 0
        while k < len(t):
            if not near[k]: k += 1; continue
            j = k
            while j + 1 < len(t) and near[j + 1]: j += 1
            fx = [(t[i] + t[i + 1]) / 2 for i in range(k, j) if inside[i] != inside[i + 1]]
            reach = np.min(np.abs(t[k:j + 1, None] - np.array(fx)[None]), 1) if fx else np.full(j + 1 - k, np.inf); bad = reach > RCH[k:j + 1]
            pcs = sorted(set(pieces[int(w)]['name'] for w in who[k:j + 1] if w >= 0)); seg = slice(k, j + 1)
            r = {'fromPx': round(float(t[k]), 1), 'toPx': round(float(t[j]), 1), 'lengthPx': round(float(t[j] - t[k]) + 0.5, 1), 'minClearPx': int(clear[seg].min()), 'minContinuousPx': round(float((d - hw)[seg].min()), 1),
                 'pieces': pcs, 'crossingsAtPx': [round(float(x), 1) for x in fx], 'farthestFromCrossingPx': None if not fx else round(float(reach.max()), 1),
                 'showingPx': round(float((~inside[seg]).sum()) * 0.5, 1), 'hiddenPx': round(float(inside[seg].sum()) * 0.5, 1),
                 'from': [round(float(q[k, 0]), 1), round(float(q[k, 1]), 1)], 'to': [round(float(q[j, 0]), 1), round(float(q[j, 1]), 1)], 'passes': bool(not bad.any())}
            if r['passes']: r['what'] = 'the approach to a crossing' if fx else 'none'
            else:
                bs, bh = (bad & ~inside[seg]).any(), (bad & inside[seg]).any(); where = 'showing' if bs and not bh else 'hidden behind the piece' if bh and not bs else 'showing and hidden'
                r['what'] = (f'runs alongside the outline, {where}' if not fx else f'crosses at less than 45 degrees, or runs alongside beyond a crossing ({where})')
                r['failingPx'] = round(float(bad.sum()) * 0.5, 1)
            runs.append(r); ok &= r['passes']; k = j + 1
        for c in crossings:   # and every crossing itself at 45 degrees or more, measured against the outline it passes
            c['passes'] = c['angleDeg'] >= 45; ok &= c['passes']
        row = {'edge': e['name'], 'kind': e['kind'], 'a': e['a'], 'b': e['b'], 'lengthPx': round(float(t[-1]), 1), 'hiddenPx': round(float(inside.sum()) * 0.5, 1),
               'crossings': crossings, 'near': runs, 'passes': bool(ok)}
        if e['kind'] == 'seam': row['widthPx'] = [round(float(hw.min() * 2), 1), round(float(hw.max() * 2), 1)]
        free = ~inside & np.isfinite(d)
        if free.any(): row['minClearShowingPx'] = int(clear[free].min()); row['minClearShowingContinuousPx'] = round(float((d - hw)[free].min()), 1)
        away = free & (np.min(np.abs(t[:, None] - xt[None]), 1) > RCH if len(xt) else True)   # where it shows, beyond every crossing's reach
        row['minClearAwayFromCrossingsPx'] = int(clear[away].min()) if away.any() else None
        row['minClearAwayFromCrossingsContinuousPx'] = round(float((d - hw)[away].min()), 1) if away.any() else None
        out.append(row)
    return out

def run(CODE, quick=False):
    X, pieces, OPEN, EDGES, OUTL, U, label = load(CODE, quick)
    op = openings_test(CODE, pieces, OPEN); ed = edges_test(pieces, EDGES, OUTL, U, label)
    res = {'rule': {'openings': f'no piece\'s outline covers an opening, in any step, the same step included; each piece stands {MIN}+ px clear of every opening (the piece an opening rides or stands on apart); an overlap the plan sets on purpose is recorded, not gated',
                    'edges': f'a piece\'s outline and a long painted edge stand {MIN}+ px apart or cross clearly; they never run within {MIN} px alongside each other, whether the edge shows or runs hidden behind the piece (hidden, within {HIDDEN} px of the outline): every crossing is at 45 degrees or more to the outline it passes, and every point where they stand within {MIN} px is within ({MIN} + the edge\'s half-width) / sin 45 deg ({REACH:.1f} px for a hairline), along the edge, of a crossing',
                    'measure': 'whole rows or columns of clear wall between the ink lines; on a diagonal, the straight gap between the nearest pixels\' corners; the continuous figure beside it (the Lead, 28 and 29 November)',
                    'edgePixels': 'an edge\'s own pixels are those whose centres lie on its far side (a corner, a frame, a rail) or within its half-width (a seam)', 'reachPx': round(REACH, 1), 'reachRule': '(15 + the half-width the gap subtracts) / sin 45 deg: a seam\'s half-width on the guide, a painted line\'s ink half-width (the Lead, 29 November 2026, about 16:53 UTC)', 'hiddenRule': f'a hidden stretch counts only within {HIDDEN} px of the outline, where the line\'s ink and the outline\'s would touch; deeper behind a piece nothing shows (the Lead, 29 November 2026, about 17:05 UTC)', 'by': 'the Lead, 29 November 2026, about 14:40 UTC; the reach rule about 16:53 UTC'},
           'openings': op, 'edges': ed}
    efail = lambda rows: [f"{r['edge']}: " + '; '.join(f"{x['what']} ({', '.join(x['pieces'])}) at {x['from']}-{x['to']}, {x['lengthPx']} px long, clear {x['minClearPx']} px" for x in r['near'] if not x['passes']) + ''.join(f"; crosses {c['piece']} at {c['angleDeg']} degrees at {c['point']}" for c in r['crossings'] if not c['passes']) for r in rows if not r['passes']]
    ofail = [f"{r['opening']} / {r['piece']}: covers {r['coversPx']} px, clear {r['clearPx']}" for r in op if not r['passes']]
    res['guideFailures'] = efail(ed); res['guidePassed'] = not ofail and not res['guideFailures']
    PE = os.path.join(D, f'edges-{X}-painted.json')
    if os.path.exists(PE):   # the painted lines decide
        PJ = J(f'edges-{X}-painted.json'); pd = edges_test(pieces, PJ, OUTL, U, label)
        res['painted'] = {'file': f'edges-{X}-painted.json', 'from': PJ.get('note', ''), 'edges': pd, 'failures': efail(pd), 'passed': not efail(pd),
                          'fits': [{'edge': f['name'], **{k: f['painted'][k] for k in ('fitted', 'offsetPx', 'hwPx', 'read', 'samples', 'used', 'residualPx', 'why') if k in f['painted']}} for f in PJ['edges']]}
        res['rule']['painted'] = "the long edges are read again as step 1's picture paints them (each line's ink centre and half-width; the gap from the ink's edge), and the test runs against both; where they differ, the painted ones decide (the Lead, 29 November 2026, about 16:31 UTC)"
        res['failures'] = ofail + [f'painted: {f}' for f in res['painted']['failures']]
    else: res['failures'] = ofail + res['guideFailures']
    res['passed'] = not res['failures']
    # step 1's own objects (the Private Room's lamp), against the edges: reported, not gated
    if OUTL.get('step1'):
        s1 = [{'name': o['name'], 'step': 1, 'own': raster(o['polygons']), 'polys': o['polygons']} for o in OUTL['step1']]; U1 = np.zeros((H, W), bool); lab1 = np.full((H, W), -1)
        for i, p in enumerate(s1): U1 |= p['own']; lab1[p['own']] = i
        res['step1Objects'] = {'note': 'step 1 paints these with the room: their outlines against the long edges, reported, not gated', 'edges': [r for r in edges_test(s1, EDGES, OUTL, U1, lab1) if r['crossings'] or r['near']]}
    return res

if __name__ == '__main__':
    CODE = sys.argv[1]; res = run(CODE)
    for r in res['openings']:
        if not r['passes'] or r.get('planned') or (isinstance(r['clearPx'], float) and r['clearPx'] < 30): print('opening', r['opening'].ljust(18), '/', r['piece'].ljust(20), 'covers', str(r['coversPx']).rjust(5), 'clear', str(r['clearPx']).rjust(6), 'cont', r['continuousPx'], '' if r['passes'] else 'FAIL', r.get('planned', '')[:30])
    for r in res['edges']:
        if r['crossings'] or r['near']:
            print('edge', r['edge'].ljust(40), 'PASS' if r['passes'] else 'FAIL', '| crossings', ' '.join(f"{c['piece']}@{c['point']}:{c['angleDeg']}°" for c in r['crossings']))
            for x in r['near']: print('     near', 'ok ' if x['passes'] else 'BAD', x['what'], x['pieces'], x['from'], x['to'], 'len', x['lengthPx'], 'showing', x['showingPx'], 'hidden', x['hiddenPx'], 'clear', x['minClearPx'], 'far', x['farthestFromCrossingPx'])
    for r in res.get('step1Objects', {}).get('edges', []):
        print('step1', r['edge'].ljust(40), 'ok' if r['passes'] else 'near', '| crossings', ' '.join(f"{c['point']}:{c['angleDeg']}°" for c in r['crossings']), '| near', [(x['from'], x['to'], x['minClearPx'], x['passes'], x['what']) for x in r['near']])
    for r in res.get('painted', {}).get('edges', []):
        if r['crossings'] or r['near']:
            print('painted', r['edge'].ljust(37), 'PASS' if r['passes'] else 'FAIL', '| crossings', ' '.join(f"{c['piece']}@{c['point']}:{c['angleDeg']}°" for c in r['crossings']))
            for x in r['near']:
                if not x['passes'] or x['minClearPx'] < 15: print('     near', 'ok ' if x['passes'] else 'BAD', x['what'], x['pieces'], x['from'], x['to'], 'len', x['lengthPx'], 'clear', x['minClearPx'], 'far', x['farthestFromCrossingPx'])
    print(CODE, 'extended test:', 'PASS' if res['passed'] else 'FAIL', len(res['failures']), 'failures', '| on the guide\'s lines:', 'pass' if res['guidePassed'] else f"fail ({len(res['guideFailures'])})", '| on the painted lines:', ('pass' if res['painted']['passed'] else f"fail ({len(res['painted']['failures'])})") if 'painted' in res else 'not run')
