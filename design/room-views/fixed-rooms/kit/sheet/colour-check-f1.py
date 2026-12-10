#!/usr/bin/env python3
"""The fixed rooms' colour check, version 1, for sheets FC, FH, FJ and FP (the Command Room, the Hospital, the Jail and the Private
Room). It is Room A's colour check (colour-check-ra1.py, sheet RA-A) with each room's own colour family and gates, and it measures
whether a picture's walls and floor are in that room's family (tokens 0.5.0; the Private Room's navy is a proposal), lit by its own
pale light.

Usage: python3 colour-check-f1.py <FC|FH|FJ|FP> PICTURE.png REGIONS.png [--json OUT.json]

Colours are compared in OKLab / OKLCH (lightness L 0-1, chroma C, hue h in degrees). The map is the sheet's region map: back wall red,
left wall green, right wall blue, floor yellow, openings magenta (the windows and the screens on the walls), lamps amber (255, 200,
0); everything else black. Each area is eroded before measuring (16 px for walls and floor, 6 px for the openings, none for the
lamps), so the picture may drift from the guide by that much. An area with no pixels in the map is absent, left out of the gates that
name it and listed under "absent". The floor and at least one wall must be in the map.

Each room's gates, from its five family colours:
- the base: the family's hues with 15 degrees either side; at least 60% of the walls and floor in it (chroma 0.035 or more, lightness
  0.15 or more), and at least 45% of each wall and the floor on its own;
- other rooms' colours: at most 3% of the walls and floor in the other families' hue bands (FOREIGN below);
- not grey: at most 15% of the walls and floor under chroma 0.035;
- the median lightness of the walls and floor between the family's deep plus 0.02 and its mid plus 0.12;
- accents: at most 0.2% of the picture bright and saturated (lightness 0.55+, chroma 0.08+) outside the base, the lamps' cream and
  paper (hue 70-105) and, where the room has a food capsule, its orange (hue 50-68);
- the openings flat black, where the view holds them: 95% of them under lightness 0.12.
The lamps' cream is measured and reported, not gated.
"""
import json, sys
import numpy as np
from PIL import Image, ImageFilter

ROOMS = {
    'FC': {'room': 'the Command Room', 'family': {'deep': '#40300A', 'shadow': '#7A5A0C', 'mid': '#C4950F', 'light': '#EFC62F', 'pale': '#F9E48C'}, 'capsule': True,
           'foreign': {'red': (10.0, 53.0), 'teal': (162.0, 210.0), 'blue and purple': (233.0, 355.0)}},
    'FH': {'room': 'the Hospital', 'family': {'deep': '#0E3A3A', 'shadow': '#155B58', 'mid': '#1F8A80', 'light': '#57BBA8', 'pale': '#A6DFD0'}, 'capsule': False,
           'foreign': {'red': (10.0, 53.0), 'tan and olive': (70.0, 115.0), 'blue and purple': (233.0, 355.0)}},
    'FJ': {'room': 'the Jail', 'family': {'deep': '#45100F', 'shadow': '#7E1B19', 'mid': '#BE2D26', 'light': '#E85C44', 'pale': '#F6A78F'}, 'capsule': True,
           'foreign': {'teal': (162.0, 210.0), 'blue and purple': (233.0, 355.0)}},
    'FP': {'room': 'the Private Room', 'family': {'deep': '#0D1733', 'shadow': '#1B2A57', 'mid': '#303F80', 'light': '#5763A9', 'pale': '#9C9CD9'}, 'capsule': False,
           'foreign': {'red': (10.0, 53.0), 'tan and olive': (70.0, 115.0), 'teal': (162.0, 210.0), "Room B's purple": (300.0, 355.0)}},
}
MAP = {'back': (255, 0, 0), 'left': (0, 255, 0), 'right': (0, 0, 255), 'deck': (255, 255, 0), 'window': (255, 0, 255), 'lamp': (255, 200, 0)}
ERODE = {'back': 16, 'left': 16, 'right': 16, 'deck': 16, 'window': 6, 'lamp': 0}
C_NEUTRAL, L_BLACK = 0.035, 0.15
LIGHT_BAND, CAPSULE_BAND = (70.0, 105.0), (50.0, 68.0)


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def oklch(rgb8):
    c = rgb8.astype(np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = 0.4122214708 * c[..., 0] + 0.5363325363 * c[..., 1] + 0.0514459929 * c[..., 2]
    m = 0.2119034982 * c[..., 0] + 0.6806995451 * c[..., 1] + 0.1073969566 * c[..., 2]
    s = 0.0883024619 * c[..., 0] + 0.2817188376 * c[..., 1] + 0.6299787005 * c[..., 2]
    l_, m_, s_ = np.cbrt(l), np.cbrt(m), np.cbrt(s)
    L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_
    a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_
    b = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    return L, np.hypot(a, b), np.degrees(np.arctan2(b, a)) % 360.0


def config(code):
    if code not in ROOMS:
        raise SystemExit('the sheet is FC, FH, FJ or FP')
    r = dict(ROOMS[code]); lch = {k: [float(v) for v in oklch(np.array(hex_rgb(h)))] for k, h in r['family'].items()}
    hues = [v[2] for v in lch.values()]
    r['lch'] = {k: [round(v[0], 3), round(v[1], 3), round(v[2], 1)] for k, v in lch.items()}
    r['hueBand'] = (round(min(hues) - 15.0, 1), round(max(hues) + 15.0, 1))
    r['lRange'] = (round(lch['deep'][0] + 0.02, 3), round(lch['mid'][0] + 0.12, 3))
    return r


def masks(regions_png, shape):
    m = np.array(Image.open(regions_png).convert('RGB'))
    if m.shape[:2] != shape:
        raise SystemExit(f'the map is {m.shape[1]}x{m.shape[0]}, the picture {shape[1]}x{shape[0]}')
    out, present = {}, {}
    for k, col in MAP.items():
        raw = Image.fromarray(((m == col).all(axis=2) * 255).astype(np.uint8))
        present[k] = bool(np.array(raw).any())
        out[k] = np.array(raw.filter(ImageFilter.MinFilter(2 * ERODE[k] + 1))) > 0 if ERODE[k] else np.array(raw) > 0
    out['_present'] = present
    return out


def in_band(h, band):
    a, b = band
    return (h >= a) & (h <= b) if a <= b else (h >= a) | (h <= b)


def area_stats(cfg, L, C, H, sel):
    n = int(sel.sum())
    if n == 0:
        return {'pixels': 0}
    l, c, h = L[sel], C[sel], H[sel]
    readable = l >= L_BLACK
    fam = readable & (c >= C_NEUTRAL) & in_band(h, cfg['hueBand'])
    foreign = {k: round(float((readable & (c >= C_NEUTRAL) & in_band(h, band) & ~in_band(h, cfg['hueBand']) & ((l < 0.80) if k == 'tan and olive' else True)).mean()), 4) for k, band in cfg['foreign'].items()}
    grey = readable & (c < C_NEUTRAL)
    hued = readable & (c >= C_NEUTRAL)
    return {'pixels': n, 'inBase': round(float(fam.mean()), 4), 'foreign': foreign, 'foreignTotal': round(sum(foreign.values()), 4), 'grey': round(float(grey.mean()), 4),
            'tooDark': round(float((~readable).mean()), 4), 'medianL': round(float(np.median(l)), 3), 'medianChroma': round(float(np.median(c)), 3),
            'medianHueOfReadable': round(float(np.median(h[hued])), 1) if hued.any() else None}


def check(code, picture, regions_png):
    cfg = config(code)
    rgb = np.array(Image.open(picture).convert('RGB'))
    L, C, H = oklch(rgb)
    mk = masks(regions_png, rgb.shape[:2])
    present = mk.pop('_present')
    absent = [name for name, keys in (('back wall', ('back',)), ('side walls', ('left', 'right')), ('floor', ('deck',)), ('openings', ('window',)), ('lamps', ('lamp',))) if not any(present[k] for k in keys)]
    if 'floor' in absent or ('back wall' in absent and 'side walls' in absent):
        raise SystemExit('the map has no floor or no wall: it is not a fixed room\'s map')
    res = {'sheet': code, 'room': cfg['room'], 'picture': picture, 'map': regions_png, 'method': 'OKLCH', 'family': cfg['family'], 'familyLCH': cfg['lch'], 'hueBand': cfg['hueBand'],
           'lRange': cfg['lRange'], 'foreignBands': cfg['foreign'], 'areas': {}}
    walls = (mk['back'] | mk['left'] | mk['right']) & ~mk['lamp']
    wd = walls | (mk['deck'] & ~mk['lamp'])
    for name, sel in [('walls and floor', wd), ('back wall', mk['back']), ('side walls', mk['left'] | mk['right']), ('floor', mk['deck'])]:
        res['areas'][name] = area_stats(cfg, L, C, H, sel)
    for name in ('window', 'lamp'):
        sel = mk[name]
        res['areas']['openings' if name == 'window' else 'lamps'] = {'pixels': int(sel.sum()), 'p95L': round(float(np.percentile(L[sel], 95)), 3) if sel.any() else None, 'medianL': round(float(np.median(L[sel])), 3) if sel.any() else None}
    bright = (L >= 0.55) & (C >= 0.08)
    allowed = in_band(H, cfg['hueBand']) | in_band(H, LIGHT_BAND) | (in_band(H, CAPSULE_BAND) if cfg['capsule'] else np.zeros_like(bright))
    stray = bright & ~allowed
    cream = in_band(H, LIGHT_BAND) & (C >= 0.04) & (L >= 0.85)
    res['light'] = {'cream': round(float(cream.mean()), 4)}
    res['accents'] = {'brightSaturated': round(float(bright.mean()), 4), 'strayShare': round(float(stray.mean()), 5), 'strayPixels': int(stray.sum())}
    a = res['areas']; w = a['walls and floor']
    res['result'] = {
        'walls and floor in the base': w['inBase'] >= 0.60,
        'each wall and the floor in the base': all(a[k].get('inBase', -1) >= 0.45 for k in ('back wall', 'side walls', 'floor') if k not in absent),
        "not other rooms' colours": w['foreignTotal'] <= 0.03,
        'not grey': w['grey'] <= 0.15,
        'median lightness': cfg['lRange'][0] <= w['medianL'] <= cfg['lRange'][1],
        'accents only the base, the lamps and the capsule': res['accents']['strayShare'] <= 0.002,
        'openings flat black': 'openings' in absent or (a['openings']['p95L'] is not None and a['openings']['p95L'] < 0.12),
    }
    if absent:
        res['absent'] = absent
    res['pass'] = all(res['result'].values())
    return res


if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    out = sys.argv[sys.argv.index('--json') + 1] if '--json' in sys.argv else None
    if out in args:
        args.remove(out)
    if len(args) != 3:
        raise SystemExit(__doc__)
    r = check(args[0], args[1], args[2])
    if out:
        with open(out, 'w') as f:
            json.dump(r, f, indent=1)
    print(json.dumps({'sheet': r['sheet'], 'picture': r['picture'], 'pass': r['pass'], 'result': r['result'], 'hueBand': r['hueBand'], 'lRange': r['lRange'], 'walls and floor': r['areas']['walls and floor'], **({'absent': r['absent']} if 'absent' in r else {})}, indent=1))
