# Room A view A: measures of the accepted painting (RA-A-4, AI-generated) that the people are fitted to, read from its
# own pixels: the hatch's opening (the dark inside, to the inner edge of its rim), the food unit's paper-white hatch
# and its lens, and the cabinet's three breaker rows. Painting pixels (1024 x 1536).
# Usage: python3 -I measure-painting.py <RA-A-4.png> <floor-hatch layer> <lid layer> <toolbox layer> <capsule layer> <cabinet layer> <out json> <out overlay png>
import sys, json
import numpy as np
from PIL import Image, ImageDraw

src, f_hatch, f_lid, f_tool, f_cap, f_cab, out_json, out_png = sys.argv[1:9]
rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float64) / 255.0
H, W = rgb.shape[:2]
alpha = lambda f: np.asarray(Image.open(f).convert('RGBA'))[:, :, 3] > 127
a_hatch, a_lid, a_tool, a_cap, a_cab = alpha(f_hatch), alpha(f_lid), alpha(f_tool), alpha(f_cap), alpha(f_cab)
lum = 0.2126 * rgb[:, :, 0] + 0.7152 * rgb[:, :, 1] + 0.0722 * rgb[:, :, 2]
mx, mn = rgb.max(axis=2), rgb.min(axis=2)
sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0)

def box_of(mask):
    ys, xs = np.nonzero(mask)
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if len(xs) else None

def largest(mask):
    # the largest 4-connected part, by a flood fill over the mask
    seen = np.zeros(mask.shape, bool); best = None
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if seen[y0, x0]: continue
        stack = [(y0, x0)]; seen[y0, x0] = True; part = []
        while stack:
            y, x = stack.pop(); part.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < mask.shape[0] and 0 <= xx < mask.shape[1] and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; stack.append((yy, xx))
        if best is None or len(part) > len(best): best = part
    out = np.zeros(mask.shape, bool)
    for y, x in best or []: out[y, x] = True
    return out

def hull(points):
    pts = sorted(set(map(tuple, points)))
    if len(pts) < 3: return pts
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0: lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0: upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]

def fit_line(pts):
    # total least squares: returns a point on the line and its unit direction
    p = np.asarray(pts, float); c = p.mean(axis=0); u, s, vt = np.linalg.svd(p - c); return c, vt[0]

def meet(l1, l2):
    (c1, d1), (c2, d2) = l1, l2
    A = np.array([[d1[0], -d2[0]], [d1[1], -d2[1]]]); t = np.linalg.solve(A, c2 - c1); return (c1 + d1 * t[0]).tolist()

record = {'picture': 'RA-A-4', 'size': [W, H], 'note': 'painting pixels; x right, y down'}

# ---- the hatch's opening: the dark inside, within the lifted hatch piece, not under the lid or the toolbox
inside = a_hatch & ~a_lid & ~a_tool & (lum < 0.16)
dark = largest(inside)
ys, xs = np.nonzero(dark)
# the opening's outline: for every row its first and last dark pixel (the pipes inside are lighter, and are filled over)
rows = {}
for y, x in zip(ys, xs):
    r = rows.setdefault(int(y), [int(x), int(x)]); r[0] = min(r[0], int(x)); r[1] = max(r[1], int(x))
left = [(r[0], y) for y, r in sorted(rows.items())]; right = [(r[1], y) for y, r in sorted(rows.items())]
hl = hull(left + right)
record['opening'] = {'how': 'the largest dark part (luminance under 0.16) of the lifted floor-hatch piece, outside the lid and the toolbox; its convex outline', 'px': int(dark.sum()), 'box': box_of(dark), 'hull': [[int(x), int(y)] for x, y in hl]}

# ---- the food unit: the paper-white hatch and the lens
cb = box_of(a_cap)
paper = a_cap & (lum > 0.62) & (sat < 0.3)
paper = largest(paper)
pb = box_of(paper)
ys, xs = np.nonzero(paper)
# its four edges, each fitted to the outline's points away from the rounded corners
def edge(points): return fit_line(points)
h_span, w_span = pb[3] - pb[1], pb[2] - pb[0]
rows = {}
for y, x in zip(ys, xs):
    r = rows.setdefault(int(y), [int(x), int(x)]); r[0] = min(r[0], int(x)); r[1] = max(r[1], int(x))
cols = {}
for y, x in zip(ys, xs):
    c = cols.setdefault(int(x), [int(y), int(y)]); c[0] = min(c[0], int(y)); c[1] = max(c[1], int(y))
mid_rows = [y for y in rows if pb[1] + 0.15 * h_span <= y <= pb[1] + 0.8 * h_span]
mid_cols = [x for x in cols if pb[0] + 0.15 * w_span <= x <= pb[0] + 0.85 * w_span]
L = edge([(rows[y][0] - 0.5, y) for y in mid_rows]); R = edge([(rows[y][1] + 0.5, y) for y in mid_rows])
T = edge([(x, cols[x][0] - 0.5) for x in mid_cols]); B = edge([(x, cols[x][1] + 0.5) for x in mid_cols])
quad = [meet(T, L), meet(T, R), meet(B, R), meet(B, L)]
record['unit'] = {'layerBox': cb, 'paper': {'how': 'the largest pale part (luminance over 0.62, saturation under 0.3) of the lifted capsule piece; its four edges fitted to the outline between the rounded corners, and where they meet', 'px': int(paper.sum()), 'box': pb, 'corners': [[round(x, 1), round(y, 1)] for x, y in quad]}}
# the handle: the dark-blue bar low on the paper
hb = [pb[0], int(pb[1] + 0.7 * h_span), pb[2], pb[3]]
sub = np.zeros((H, W), bool); sub[hb[1]:hb[3] + 1, hb[0]:hb[2] + 1] = True
handle = largest(sub & (lum < 0.5) & (rgb[:, :, 2] > rgb[:, :, 0] + 0.08))
record['unit']['handle'] = {'box': box_of(handle), 'px': int(handle.sum())}
# the lens: the dark glass above the paper, inside the capsule piece
lb = [pb[0], cb[1], pb[2], pb[1] - 2]
sub = np.zeros((H, W), bool); sub[lb[1]:lb[3] + 1, lb[0]:lb[2] + 1] = True
glass = largest(sub & a_cap & (lum < 0.3) & (rgb[:, :, 2] > rgb[:, :, 0] + 0.1))
gy, gx = np.nonzero(glass)
record['unit']['lens'] = {'how': 'the largest dark blue part above the paper; centre of its pixels; radius from its area', 'centre': [round(float(gx.mean()) + 0.5, 1), round(float(gy.mean()) + 0.5, 1)], 'radius': round(float(np.sqrt(glass.sum() / np.pi)), 1), 'box': box_of(glass), 'px': int(glass.sum())}

# ---- the cabinet's breaker rows: the pale toggles, by rows
kb = box_of(a_cab)
sub = np.zeros((H, W), bool); sub[kb[1] + 55:kb[3] - 15, kb[0] + 55:kb[2] - 12] = True
pale = sub & (lum > 0.52) & (sat < 0.42)
prof = pale.sum(axis=1)
bands, start = [], None
for y in range(H):
    on = prof[y] >= 8
    if on and start is None: start = y
    if not on and start is not None:
        if y - start >= 10: bands.append([start, y - 1])
        start = None
rows_out = []
for y0, y1 in bands:
    m = pale[y0:y1 + 1]; xs = np.nonzero(m.any(axis=0))[0]
    rows_out.append({'y': [int(y0), int(y1)], 'x': [int(xs.min()), int(xs.max())], 'px': int(m.sum())})
record['cabinet'] = {'layerBox': kb, 'breakerRows': rows_out, 'how': 'pale pixels (luminance over 0.52, saturation under 0.42) inside the cabinet piece, away from its frame; rows of at least 10 lines with 8 or more pale pixels'}
record['lid'] = {'layerBox': box_of(a_lid)}
record['toolbox'] = {'layerBox': box_of(a_tool)}
record['hatch'] = {'layerBox': box_of(a_hatch)}
json.dump(record, open(out_json, 'w'), indent=1)

# ---- an overlay to look at
im = Image.open(src).convert('RGB'); d = ImageDraw.Draw(im)
d.line([tuple(p) for p in hl] + [tuple(hl[0])], fill=(255, 220, 0), width=2)
d.line([tuple(map(float, p)) for p in quad] + [tuple(map(float, quad[0]))], fill=(255, 60, 60), width=1)
c = record['unit']['lens']; d.ellipse([c['centre'][0] - c['radius'], c['centre'][1] - c['radius'], c['centre'][0] + c['radius'], c['centre'][1] + c['radius']], outline=(0, 255, 120))
hbx = record['unit']['handle']['box']; d.rectangle(hbx, outline=(0, 255, 255))
for r in rows_out: d.rectangle([r['x'][0], r['y'][0], r['x'][1], r['y'][1]], outline=(255, 0, 255))
im.save(out_png)
print(json.dumps({k: record[k] for k in ('opening', 'unit', 'cabinet', 'lid', 'toolbox', 'hatch')}, indent=None)[:3000])
