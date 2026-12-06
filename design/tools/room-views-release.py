# mothership:dev-only
#
# The painted rooms' web copies: the release candidate room-views-1.0.0 (Room B first), and its pixel check.
#
# The masters are the room views' pictures (design/room-views/, PR #335): each view's plate, the bands its occlusion
# order draws, and its masks. Every one is AI-generated (cut from the image tool's pictures). A phone shows only part of
# a plate: on every stage the game supports, the painted framing shows the same 854.6 plate pixels across (x 84.7-939.3),
# centred on plate row 767.35. A 20:9 phone (412 x 915, stage 412 x 781) is taller for its width than the plate is: it
# shows the plate's full height and more, so the copies are cut to the full height, CUT below, and each view has two
# extension bands that continue the plate above and below (the Lead, 30 November 2026: "show the plate's full height, and
# fill what's left above and below with extension bands from the plate's edge, darkened, as 0.3.0 did").
#
# How each kind is written (the Lead's budget, 30 November 2026):
#   the plate          WebP, quality 92 (lossy, opaque);
#   a band or a mask   WebP lossless, cut to where it has pixels inside CUT;
#   an extension band  WebP, quality 92: drawn by code from the plate's edge, a smooth fall into the room's shadow;
#   a mask's extension WebP lossless: where a window's glass meets the plate's edge, the sky goes on past it.
# Where a window's glass meets the edge (every view's skylight meets the top), the sky continues into the band: the mask's
# extension lets the sky be drawn there, and the band over those columns is only the fall into shadow, a veil over the
# sky, so the sky darkens as the walls do rather than stopping at a black strip.
# The check, against the master over the same part:
#   a band or a mask   exact, every channel and alpha;
#   the plate          SSIM on luma (11 px windows) mean >= 0.985 and 1st percentile >= 0.95;
#   an extension band  the same, against the band drawn again from its plate and masks (its alpha exact, its colour
#                      judged as it shows, over the ink);
#   a mask's extension exact, against the one drawn again from its mask;
#   each view          700 KB of pictures or fewer.
# Each copy is pinned beside its master's sha256. The copies carry no metadata, so they do not carry the content
# credentials the masters' plates keep (design/room-views/README.md); the manifest marks every copy aiGenerated and names
# its master.
#
#   python3 -I design/tools/room-views-release.py make  <room-views folder> <out folder>
#   python3 -I design/tools/room-views-release.py check <room-views folder> <out folder>
# `make` writes the copies and manifest.json, then checks them; `check` checks a candidate as it is. Python 3, NumPy and
# Pillow (with WebP). Generates nothing else and calls no service.
import hashlib, io, json, os, sys
import numpy as np
from PIL import Image

RELEASE = 'room-views-1.0.0'
CUT = (84, 0, 940, 1536)                       # x0, y0, x1, y1 in plate pixels: every supported stage's part of the plate
REACH = 200                                    # how far each extension band reaches past the plate, plate pixels
INK = (0x15, 0x19, 0x23)                       # the board's ink, which the bands fall into (0.3.0's extension)
PLATE_SIZE = (1024, 1536)
BUDGET = 700_000                               # bytes of pictures in a view
PLATE_Q = 92
LIMITS = {'ssimMean': 0.985, 'ssimP1': 0.95}
VIEWS = {'room-b': 'ABCDE'}
# The wall screen's black face (views B and C) is kept with the people's files: design/room-views/people/room-b/rooms/.
SCREEN_MASKS = {('room-b', 'B'): 'people/room-b/rooms/B/mask-screen.derived.png', ('room-b', 'C'): 'people/room-b/rooms/C/mask-screen.derived.png'}

sha = lambda b: hashlib.sha256(b).hexdigest()


def luma(a):
    return (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]).astype(np.float64)


def box(a, r):
    c = np.cumsum(np.cumsum(np.pad(a, ((1, 0), (1, 0))), 0), 1); n = 2 * r + 1
    return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / (n * n)


def ssim(a, b, r=5):
    c1, c2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    ma, mb = box(a, r), box(b, r); va = box(a * a, r) - ma ** 2; vb = box(b * b, r) - mb ** 2; cov = box(a * b, r) - ma * mb
    s = ((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma ** 2 + mb ** 2 + c1) * (va + vb + c2))
    return float(s.mean()), float(np.percentile(s, 1))


def pictures(root, room, view):
    """The view's masters: (name, kind, path), in drawing order: the plate, the bands, the masks."""
    folder = os.path.join(root, room, f'view-{view.lower()}')
    plate = json.load(open(os.path.join(folder, 'data', 'picture.json')))['plate']['file']
    order = json.load(open(os.path.join(folder, 'data', 'occlusion.json')))['order']
    bands = [e for e in order if not e.startswith('B')]   # the order's pictures; people are B1-B5 and their fronts
    out = [(plate, 'plate', os.path.join(folder, plate))]
    out += [(f'{b}.png', 'band', os.path.join(folder, 'bands', f'{b}.png')) for b in bands]
    out += [(m, 'mask', os.path.join(folder, 'masks', m)) for m in sorted(os.listdir(os.path.join(folder, 'masks')))]
    if (room, view) in SCREEN_MASKS:
        out.append(('mask-screen.png', 'mask', os.path.join(root, SCREEN_MASKS[(room, view)])))
    return out


EDGE_ROWS = 8                                  # a window meets the edge where its mask covers half of the outermost rows


def edge_glass(masks, edge):
    """Where the views' windows meet the plate's top or bottom edge: a column flag over the plate's width (the masks are
    the view's window masks, alpha 0-255; the wall screen's face is not a window)."""
    glass = np.zeros(PLATE_SIZE[0], bool)
    for m in masks:
        a = np.asarray(m.convert('RGBA'))[..., 3].astype(np.float64) / 255
        rows = a[:EDGE_ROWS] if edge == 'top' else a[-EDGE_ROWS:]
        glass |= rows.mean(axis=0) >= 0.5
    return glass


def extension(plate, edge, masks=()):
    """
    A band that continues the plate past its top or bottom edge (edge 'top' or 'bottom'), as 0.3.0's extension continued
    the approved pictures: each column starts in the plate's own colour along the edge (rows 8-24 in from it, smoothed
    over 9 columns), and falls into the room's shadow (the mean of the plate's darkest tenth), then to ink: 55 % of the way
    at 45 % of the band, 96 % at its end. Cut across as the plate is, REACH rows tall. Code, from an AI-generated plate.
    Where a window meets the edge (`masks`, the view's window masks), the sky goes on past it: there the band is only the
    fall, a veil of the shadow's colour whose alpha is the fall's share, over the sky; the walls' colours are taken from
    the wall alone, so no glass darkens a strut beside it.
    """
    a = np.asarray(plate.convert('RGB')).astype(np.float64)
    near = slice(8, 24) if edge == 'top' else slice(-24, -8)
    rows = a[near]
    glass = edge_glass(masks, edge)
    if glass.any():
        wall = np.ones(rows.shape[:2])
        for m in masks:
            wall *= 1 - np.asarray(m.convert('RGBA'))[..., 3].astype(np.float64)[near] / 255
        weight = wall.sum(axis=0)
        colour = (rows * wall[..., None]).sum(axis=0) / np.maximum(weight, 1e-9)[:, None]
    else:
        weight = np.ones(rows.shape[1]); colour = rows.mean(axis=0)  # one colour a column, along the edge
    k = 9; kern = np.ones(k)
    has = (weight > 1e-6).astype(np.float64)
    pad = lambda v: np.pad(v, (k // 2, k // 2), mode='edge')
    den = np.convolve(pad(has), kern, mode='valid')
    colour = np.stack([np.convolve(pad(colour[:, c] * has), kern, mode='valid') / np.maximum(den, 1e-9) for c in range(3)], axis=1)
    if (den < 1e-6).any():                                               # a run of glass wider than the window: the nearest wall
        idx = np.nonzero(den >= 1e-6)[0]
        for c in range(3):
            colour[:, c] = np.interp(np.arange(len(den)), idx, colour[idx, c])
    lum = a.mean(axis=2); deep = a[lum <= np.percentile(lum, 10)].mean(axis=0)
    t = (np.arange(REACH) + 0.5) / REACH                                 # 0 at the plate's edge, 1 at the band's far end
    shade = np.interp(t, [0, 0.45, 1], [0, 0.55, 0.96])
    toward = np.where(t[:, None] < 0.45, deep[None, :], (deep + (np.array(INK) - deep) * ((t[:, None] - 0.45) / 0.55)))
    band = colour[None, :, :] + (toward[:, None, :] - colour[None, :, :]) * shade[:, None, None]
    if glass.any():
        band[:, glass, :] = toward[:, None, :]
        alpha = np.where(glass[None, :], shade[:, None] * 255, 255.0)
        band = np.concatenate([band, alpha[..., None]], axis=2)
    if edge == 'top':
        band = band[::-1]                                                # row 0 is the far end, the last row meets the plate
    out = np.clip(np.round(band), 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA' if glass.any() else 'RGB').crop((CUT[0], 0, CUT[2], REACH))


def mask_extension(mask, edge):
    """A window mask's own continuation past the plate's edge: open over the columns where its glass meets the edge (as
    edge_glass decides them), REACH rows tall; None where it does not meet it. Cut to its open columns."""
    glass = edge_glass([mask], edge)
    glass[:CUT[0]] = False; glass[CUT[2]:] = False
    if not glass.any():
        return None, None
    xs = np.nonzero(glass)[0]; x0, x1 = int(xs.min()), int(xs.max()) + 1
    a = np.zeros((REACH, PLATE_SIZE[0], 2), np.uint8); a[..., 0] = 255; a[:, glass, 1] = 255
    box = [x0, -REACH, x1, 0] if edge == 'top' else [x0, PLATE_SIZE[1], x1, PLATE_SIZE[1] + REACH]
    return Image.fromarray(a, 'LA').convert('RGBA').crop((x0, 0, x1, REACH)), box


def window_masks(root, files):
    """The view's window masks (not the wall screen's face), from their pinned masters."""
    out = []
    for f in files:
        if f['kind'] == 'mask' and f['name'] != 'mask-screen.png':
            im = Image.open(os.path.join(root, f['master'])); im.load(); out.append(im)
    return out


def cut_box(kind, im):
    if kind == 'plate':
        return CUT
    a = np.asarray(im)
    alpha = a[..., 3] if a.ndim == 3 and a.shape[2] == 4 else (a if a.ndim == 2 else np.full(a.shape[:2], 255, np.uint8))
    ys, xs = np.nonzero(alpha[CUT[1]:CUT[3], CUT[0]:CUT[2]])
    if not xs.size:
        return None
    return (CUT[0] + int(xs.min()), CUT[1] + int(ys.min()), CUT[0] + int(xs.max()) + 1, CUT[1] + int(ys.max()) + 1)


def mode_of(kind, im):
    # The plate is opaque. A band, or a mask that has an alpha channel (the masks are luminance and alpha: the alpha is the
    # mask), keeps every channel as RGBA, which WebP can hold; a mask with no alpha is luminance alone.
    if kind == 'plate':
        return 'RGB'
    has_alpha = im.mode in ('LA', 'RGBA', 'PA') or 'transparency' in im.info
    if kind == 'mask' and not has_alpha:
        return 'L'
    return 'RGBA'


def judge(kind, master_cut, copy_bytes):
    back = Image.open(io.BytesIO(copy_bytes)); back.load()
    B = np.asarray(back.convert(master_cut.mode)); A = np.asarray(master_cut)
    if A.shape != B.shape:
        return {'ok': False, 'why': f'size {B.shape} is not {A.shape}'}
    if kind == 'plate':
        mean, p1 = ssim(luma(A), luma(B))
        mse = float(((A.astype(np.float64) - B) ** 2).mean())
        out = {'ssimMean': round(mean, 4), 'ssimP1': round(p1, 4), 'psnr': round(10 * np.log10(255 ** 2 / mse), 2) if mse else None}
        out['ok'] = mean >= LIMITS['ssimMean'] and p1 >= LIMITS['ssimP1']
        return out
    exact = bool((A == B).all())
    return {'exact': exact, 'ok': exact}


def judge_extend(again, copy_bytes):
    # An extension band: its alpha exact (WebP keeps alpha losslessly), its colour as it shows over the ink, by SSIM.
    back = Image.open(io.BytesIO(copy_bytes)); back.load()
    if again.mode == 'RGB':
        return judge('plate', again, copy_bytes)
    A = np.asarray(again).astype(np.float64); B = np.asarray(back.convert('RGBA')).astype(np.float64)
    if A.shape != B.shape:
        return {'ok': False, 'why': f'size {B.shape} is not {A.shape}'}
    alpha = bool((A[..., 3] == B[..., 3]).all())
    over = lambda X: X[..., :3] * (X[..., 3:] / 255) + np.array(INK) * (1 - X[..., 3:] / 255)
    mean, p1 = ssim(luma(over(A)), luma(over(B)))
    return {'alphaExact': alpha, 'ssimMean': round(mean, 4), 'ssimP1': round(p1, 4), 'ok': alpha and mean >= LIMITS['ssimMean'] and p1 >= LIMITS['ssimP1']}


def make(root, out):
    manifest = {'release': RELEASE, 'what': 'Web copies of the painted rooms\' pictures, cut to the part every supported stage shows. A candidate: Integration admits it to design/releases/ with the budget.',
                'aiGenerated': True, 'cut': list(CUT), 'plateSize': list(PLATE_SIZE), 'budgetBytesPerView': BUDGET,
                'encodings': {'plate': f'WebP, quality {PLATE_Q}, method 6', 'band': 'WebP lossless, method 6', 'mask': 'WebP lossless, method 6',
                              'extend': f'WebP, quality {PLATE_Q}, method 6 (alpha lossless)', 'mask-extend': 'WebP lossless, method 6'},
                'reach': REACH,
                'limits': {'plate': LIMITS, 'band': 'exact', 'mask': 'exact', 'extend': {**LIMITS, 'alpha': 'exact'}, 'mask-extend': 'exact'}, 'rooms': {}}
    for room, views in VIEWS.items():
        manifest['rooms'][room] = {}
        for view in views:
            files = []
            for name, kind, path in pictures(root, room, view):
                raw = open(path, 'rb').read(); im = Image.open(io.BytesIO(raw)); im.load()
                im = im.convert(mode_of(kind, im))
                if im.size != PLATE_SIZE:
                    sys.exit(f'STOP: {path} is {im.size}, not the plate\'s {PLATE_SIZE}')
                bx = cut_box(kind, im)
                if bx is None:
                    files.append({'name': name, 'kind': kind, 'master': os.path.relpath(path, root), 'masterSha256': sha(raw), 'empty': True}); continue
                piece = im.crop(bx); buf = io.BytesIO()
                if kind == 'plate':
                    piece.save(buf, 'WEBP', quality=PLATE_Q, method=6)
                else:
                    piece.save(buf, 'WEBP', lossless=True, method=6, exact=True)
                data = buf.getvalue(); copy = f'{room}/{view.lower()}/{os.path.splitext(name)[0]}.webp'
                os.makedirs(os.path.dirname(os.path.join(out, copy)), exist_ok=True)
                open(os.path.join(out, copy), 'wb').write(data)
                files.append({'name': name, 'kind': kind, 'master': os.path.relpath(path, root), 'masterSha256': sha(raw), 'box': list(bx),
                              'copy': copy, 'bytes': len(data), 'sha256': sha(data), 'aiGenerated': True})
            plate_path = next(path for name, kind, path in pictures(root, room, view) if kind == 'plate')
            plate_raw = open(plate_path, 'rb').read(); plate_im = Image.open(io.BytesIO(plate_raw)); plate_im.load()
            masks = window_masks(root, files)
            for edge in ('top', 'bottom'):
                band = extension(plate_im, edge, masks); buf = io.BytesIO(); band.save(buf, 'WEBP', quality=PLATE_Q, method=6, alpha_quality=100)
                data = buf.getvalue(); copy = f'{room}/{view.lower()}/extend-{edge}.webp'
                open(os.path.join(out, copy), 'wb').write(data)
                box = [CUT[0], -REACH, CUT[2], 0] if edge == 'top' else [CUT[0], PLATE_SIZE[1], CUT[2], PLATE_SIZE[1] + REACH]
                files.append({'name': f'extend-{edge}.png', 'kind': 'extend', 'from': os.path.relpath(plate_path, root), 'masterSha256': sha(plate_raw), 'box': box,
                              'copy': copy, 'bytes': len(data), 'sha256': sha(data), 'aiGenerated': True,
                              'how': 'code: the plate\'s edge colours falling into its shadow; over a window, the fall alone (room-views-release.py extension())'})
            # Each window mask that meets an edge goes on past it, so its sky does (after the bands, which do not need them).
            for f in [f for f in files if f['kind'] == 'mask' and f['name'] != 'mask-screen.png' and not f.get('empty')]:
                m_raw = open(os.path.join(root, f['master']), 'rb').read(); m_im = Image.open(io.BytesIO(m_raw)); m_im.load()
                for edge in ('top', 'bottom'):
                    piece, box = mask_extension(m_im, edge)
                    if piece is None:
                        continue
                    buf = io.BytesIO(); piece.save(buf, 'WEBP', lossless=True, method=6, exact=True)
                    data = buf.getvalue(); stem = os.path.splitext(f['name'])[0]; copy = f'{room}/{view.lower()}/{stem}-{edge}.webp'
                    open(os.path.join(out, copy), 'wb').write(data)
                    files.append({'name': f'{stem}-{edge}.png', 'kind': 'mask-extend', 'from': f['master'], 'masterSha256': sha(m_raw), 'box': box,
                                  'copy': copy, 'bytes': len(data), 'sha256': sha(data), 'aiGenerated': True,
                                  'how': 'code: the mask open over the columns where its glass meets the edge (room-views-release.py mask_extension())'})
            manifest['rooms'][room][view] = {'files': files, 'bytes': sum(f.get('bytes', 0) for f in files)}
    json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
    return check(root, out)


def check(root, out):
    manifest = json.load(open(os.path.join(out, 'manifest.json')))
    problems, report, total = [], {}, 0
    for room, views in manifest['rooms'].items():
        for view, entry in views.items():
            got = 0
            for f in entry['files']:
                path = os.path.join(root, f.get('master') or f['from']); raw = open(path, 'rb').read()
                if sha(raw) != f['masterSha256']:
                    problems.append(f'{room} {view} {f["name"]}: the master is not the one pinned'); continue
                if f.get('empty'):
                    continue
                data = open(os.path.join(out, f['copy']), 'rb').read()
                if sha(data) != f['sha256'] or len(data) != f['bytes']:
                    problems.append(f'{room} {view} {f["name"]}: the copy is not the one pinned'); continue
                im = Image.open(io.BytesIO(raw)); im.load()
                edge = 'top' if f['name'].endswith('top.png') else 'bottom'
                if f['kind'] == 'extend':
                    again = extension(im, edge, window_masks(root, entry['files']))
                    result = judge_extend(again, data)
                elif f['kind'] == 'mask-extend':
                    again, box = mask_extension(im, edge)
                    result = judge('mask', again, data) if again is not None and box == f['box'] else {'ok': False, 'why': 'the mask does not meet that edge there'}
                else:
                    im = im.convert(mode_of(f['kind'], im))
                    result = judge(f['kind'], im.crop(tuple(f['box'])), data)
                report[f'{room}/{view}/{f["name"]}'] = result
                if not result['ok']:
                    problems.append(f'{room} {view} {f["name"]}: {result}')
                got += len(data)
            if got != entry['bytes']:
                problems.append(f'{room} {view}: {got} bytes, not the {entry["bytes"]} recorded')
            if got > manifest['budgetBytesPerView']:
                problems.append(f'{room} {view}: {got} bytes, over the {manifest["budgetBytesPerView"]} budget')
            total += got
            print(f'{room} {view}: {len(entry["files"])} pictures, {got} bytes' + ('' if got <= manifest['budgetBytesPerView'] else '  OVER BUDGET'))
    json.dump({'release': manifest['release'], 'ok': not problems, 'problems': problems, 'totalBytes': total, 'files': report},
              open(os.path.join(out, 'check.json'), 'w'), indent=1)
    print(f'{"passed" if not problems else "FAILED"}: {len(report)} copies, {total} bytes in all' + ''.join(f'\n  {p}' for p in problems))
    return 0 if not problems else 1


if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[1] not in ('make', 'check'):
        sys.exit(__doc__ or 'usage: room-views-release.py make|check <room-views folder> <out folder>')
    action, root, out = sys.argv[1], os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
    os.makedirs(out, exist_ok=True)
    sys.exit(make(root, out) if action == 'make' else check(root, out))
