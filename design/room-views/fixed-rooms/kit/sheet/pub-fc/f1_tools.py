# The tool for the fixed rooms' sheets (FC, FH, FJ, FP: the Command Room, the Hospital, the Jail and the Private Room), version 1.3.
# Version 1.3 (sheet FJ version 1.3, the Lead, 28 November 2026): step 3's lift may take its own outline and split map too, traced
# on the kept step-3 picture it lifts (the manifest's files placeLift3 and splitLift3, the splitLift3 greys, and expected.lift3, as
# expected.lift), which lift3 then requires pixel for pixel unless --stand-in; step 3's mask stays the one its edit used.
# Version 1.2 (sheet FH version 1.1, the Lead, 28 November 2026): the lift may take its own outline and split map, traced on the
# kept picture it lifts (the manifest's files placeLift and splitLift, the splitLift greys, and expected.lift: the outline's share
# and alpha hash and the kept picture's pixels, which the lift then requires unless --stand-in); step 2's PLACE mask stays the one
# its edit used. Version 1.1 (sheet FJ version 1.1, the Lead, 28 November 2026): step 3 may pin its start picture. Where the manifest's
# expected.s3.startPixels is set, s3, keep3 and lift3 check that the kept step-2 picture they start from is that picture, pixel for
# pixel (its raw RGB's sha256), except with --stand-in, which the dry run uses and which the output then reports. Otherwise version 1:
# Room A's sheet tool (ra1_tools.py), its steps unchanged, for one shared view a room. Step 1 is a first pass over the empty-room
# guide, with no mask and no second picture. Step 2 is one masked PLACE edit of that picture inside the furniture's outlines grown 6
# px, its input showing the step-2 guide there. Step 3, where the room has a food capsule (FC and FJ), is one masked edit of the kept
# step-2 picture inside the capsule's outline grown 2 px, its input showing the guide there. A mask is RGBA: the input's RGB, alpha 0 =
# repaint, 255 = keep. To keep an edit, it is composited over its start picture inside its mask, the mask blurred by a 2 px Gaussian
# (Pillow's GaussianBlur(2)), as Rooms A and B's keeps are. The lift (lift5.py, the Lead's recipe) takes the pieces off a kept picture
# as layers, split by the split map: each piece's outline grown, the nearer piece owning an overlap. The colours command runs the
# fixed rooms' colour check (colour-check-f1.py) with the room's gates and the step's region map. PNGs are written with Pillow's
# defaults; raw hashes (sha256 of the RGB or alpha bytes) do not depend on the PNG encoder. Driven by the sheet's files: its manifest
# (the one sheet-*.json in this folder: files, prompts, expected hashes), the img/ files, lift5.py and colour-check-f1.py, each checked
# against its sha256 before use. Calls no service; generates nothing.
# Usage, from the sheet's folder (NumPy and Pillow), with the room's code X (FC, FH, FJ or FP):
#   python3 -I f1_tools.py check                                     the files and the expected hashes
#   python3 -I f1_tools.py s1 X <prefix>                             <prefix>-S1-prompt.txt; prints the input guide and hashes
#   python3 -I f1_tools.py s2 X <step-1 picture.png> <prefix>        <prefix>-S2-input.png, -S2-mask.png, -S2-prompt.txt
#   python3 -I f1_tools.py keep X <step-1 picture.png> <raw.png> <out.png>       step 2's edit kept inside the PLACE mask
#   python3 -I f1_tools.py lift X <step-1 picture.png> <kept.png> <prefix>       one RGBA layer per piece, and <prefix>-lift.json
#     (with the sheet's own lift outline and split map where it has them, on its pinned kept picture; lift takes --stand-in)
#   python3 -I f1_tools.py s3 X <step-2 kept.png> <prefix>           FC and FJ: <prefix>-S3-input.png, -S3-mask.png, -S3-prompt.txt
#     (s3, keep3 and lift3 take --stand-in: a picture other than the pinned start, for a dry run only)
#   python3 -I f1_tools.py keep3 X <step-2 kept.png> <raw.png> <out.png>         FC and FJ: step 3's edit kept inside its mask
#   python3 -I f1_tools.py lift3 X <step-2 kept.png> <step-3 kept.png> <prefix>  FC and FJ: the capsule's own layer, <prefix>-lift3.json
#     (with the sheet's own step-3 lift outline and split map where it has them, on its pinned kept picture; lift3 takes --stand-in)
#   python3 -I f1_tools.py colours X <step 1, 2 or 3> <picture.png> <prefix>    the colour check with the step's map: <prefix>-colours.json
import glob, hashlib, importlib.util, json, os, sys, zlib
import numpy as np
from PIL import Image, ImageFilter, __version__ as PILLOW
D = os.path.dirname(os.path.abspath(__file__)); W, H = 1024, 1536
sha = lambda b: hashlib.sha256(b).hexdigest()
fsha = lambda p: sha(open(p, 'rb').read())
def fail(msg): sys.exit('STOP: ' + msg)
def manifest():
    found = sorted(glob.glob(os.path.join(D, 'sheet-*.json')))
    if len(found) != 1: fail(f'this folder holds {len(found)} sheet manifests, not one')
    return found[0]
def module(name, f):
    spec = importlib.util.spec_from_file_location(name, os.path.join(D, f)); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
def kit():
    m = json.load(open(manifest()))
    if 'kit' not in m: fail(f'{os.path.basename(manifest())} has no kit')
    for k in ('lift', 'colourCheck'):
        if fsha(os.path.join(D, m['kit'][k]['file'])) != m['kit'][k]['sha256']: fail(f"{m['kit'][k]['file']} is not the sheet's")
    return m['kit']
L = None
def lift5():
    global L
    if L is None: K = kit(); L = module('lift5', K['lift']['file'])
    return L
def kitfile(e):
    p = os.path.join(D, e['published'])
    if not os.path.exists(p): fail(f"missing {e['published']}")
    if fsha(p) != e['sha256']: fail(f"{e['published']} is not the sheet's file (sha256 {fsha(p)[:12]}, want {e['sha256'][:12]})")
    return p
def view(K, X):
    if X not in K['views']: fail(f"view {X}: the kit is for {', '.join(K['views'])} only")
    return K['views'][X]
def rgb_of(p):
    im = Image.open(p)
    if im.size != (W, H): fail(f'{p} is {im.size[0]} x {im.size[1]}, not {W} x {H}')
    return np.array(im.convert('RGB'))
def mask_of(V, key, step):
    a = np.array(Image.open(kitfile(V['files'][key])).convert('L')) > 127   # True = repaint
    al = np.where(a, 0, 255).astype(np.uint8); e = V['expected'][step]
    if sha(al.tobytes()) != e['rawMaskAlpha']: fail(f"{step}'s mask alpha {sha(al.tobytes())[:12]}, want {e['rawMaskAlpha'][:12]}")
    return a, al
def prompt_of(V, step):
    if step not in V['prompts']: fail(f'this room has no {step}')
    t = V['prompts'][step]['text']
    if sha(t.encode('utf-8')) != V['prompts'][step]['sha256']: fail(f'{step} prompt hash')
    return t
def save(arr, p, mode=None): Image.fromarray(arr, mode).save(p); return fsha(p)
def write_prompt(t, p): open(p, 'w', encoding='utf-8', newline='').write(t)
def s1(X, prefix):
    K = kit(); V = view(K, X); g = kitfile(V['files']['empty']); t = prompt_of(V, 's1'); write_prompt(t, f'{prefix}-S1-prompt.txt')
    print(json.dumps({'view': X, 'step': 'S1 (the empty room, a first pass)', 'input': {'file': V['files']['empty']['published'], 'sha256': fsha(g), 'rawRGB': sha(rgb_of(g).tobytes())}, 'mask': 'none', 'secondPicture': 'none',
                      'prompt': {'file': f'{os.path.basename(prefix)}-S1-prompt.txt', 'sha256': sha(t.encode('utf-8')), 'chars': len(t)}, 'settings': {'size': f'{W}x{H}', 'n': 1},
                      'check': {'colour': f"f1_tools.py colours {X} 1 <picture> <prefix> (colour-check-f1.py with {V['files']['emptyRegions']['published']})", 'lines': f"against {V['files']['emptyAnnotated']['published']}"}}, indent=1))
def masked_input(V, picture, mask_key, guide_key, step):
    pic = rgb_of(picture); a, al = mask_of(V, mask_key, step); guide = rgb_of(kitfile(V['files'][guide_key])); inp = pic.copy(); inp[a] = guide[a]
    return pic, a, al, inp
def staged(X, V, picture, mask_key, guide_key, step, label, prefix, extra=None):
    pic, a, al, inp = masked_input(V, picture, mask_key, guide_key, step); S = step.upper()
    fi = save(inp, f'{prefix}-{S}-input.png'); fm = save(np.dstack([inp, al]), f'{prefix}-{S}-mask.png'); t = prompt_of(V, step); write_prompt(t, f'{prefix}-{S}-prompt.txt')
    print(json.dumps({'view': X, 'step': label, 'picture': {'file': os.path.basename(picture), 'sha256': fsha(picture), 'rawRGB': sha(pic.tobytes()), **(extra or {})},
                      'maskedShare': round(float(a.mean()), 4), 'rawInputRGB': sha(inp.tobytes()), 'rawMaskAlpha': sha(al.tobytes()),
                      'input': {'file': f'{os.path.basename(prefix)}-{S}-input.png', 'sha256': fi}, 'mask': {'file': f'{os.path.basename(prefix)}-{S}-mask.png', 'sha256': fm, 'convention': 'alpha 0 = repaint'}, 'secondPicture': 'none',
                      'prompt': {'file': f'{os.path.basename(prefix)}-{S}-prompt.txt', 'sha256': sha(t.encode('utf-8')), 'chars': len(t)}, 'settings': {'size': f'{W}x{H}', 'n': 1}}, indent=1))
def s2(X, picture, prefix): K = kit(); V = view(K, X); staged(X, V, picture, 'place', 'guideS2', 's2', 'S2 (PLACE, one masked edit: the furniture)', prefix)
STAND_IN = False
def start3(V, picture):   # version 1.1: step 3 starts from its pinned picture, pixel for pixel, unless a stand-in is declared
    e = V['expected'].get('s3', {}); want = e.get('startPixels')
    if not want: return {}
    px = sha(rgb_of(picture).tobytes()); name = e.get('startName', 'the pinned start')
    if px != want and not STAND_IN: fail(f"{os.path.basename(picture)} is not {name} (pixels {px[:12]}, want {want[:12]}): rebuild it with {e.get('startBuiltBy', 'its script')}")
    return {'pinnedStart': name, 'isThePinnedStart': px == want, **({'standIn': True} if STAND_IN else {})}
def s3(X, kept2, prefix):
    K = kit(); V = view(K, X)
    if 's3' not in V['expected']: fail(f'{X} has no step 3')
    staged(X, V, kept2, 'place3', 'guide', 's3', 'S3 (the food capsule alone, one masked edit)', prefix, start3(V, kept2))
def composite(start, raw, a):
    Lm = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
    return np.array(Image.composite(Image.fromarray(raw), Image.fromarray(start), Lm))
def keep_any(X, start, raw, outp, mask_key, step, label, how, extra=None):
    K = kit(); V = view(K, X)
    if step not in V['expected']: fail(f'{X} has no {step}')
    a, _ = mask_of(V, mask_key, step); s = rgb_of(start); o = composite(s, rgb_of(raw), a); f = save(o, outp)
    d = np.abs(o.astype(int) - s).max(axis=2); far = ~lift5().grow(a, 4)
    print(json.dumps({'view': X, 'step': label, 'start': {'file': os.path.basename(start), 'sha256': fsha(start), **(extra or {})}, 'raw': {'file': os.path.basename(raw), 'sha256': fsha(raw)},
                      'kept': {'file': os.path.basename(outp), 'sha256': f, 'rawRGBsha256': sha(o.tobytes())}, 'how': how,
                      'moreThan4pxOutsideMask': {'meanAbsDiff': round(float(d[far].mean()), 4), 'maxAbsDiff': int(d[far].max())}}, indent=1))
def keep(X, start, raw, outp): keep_any(X, start, raw, outp, 'place', 's2', 'S2 kept', 'the raw edit over the step-1 picture inside the PLACE mask, feathered by a 2 px Gaussian')
def keep3(X, start, raw, outp):
    K = kit(); V = view(K, X); keep_any(X, start, raw, outp, 'place3', 's3', 'S3 kept', "the raw edit over the kept step-2 picture inside step 3's mask, feathered by a 2 px Gaussian", start3(V, start))
def lift_any(X, start, kept, prefix, mask_key, split_key, step, out_name, extra=None, extra_key='start'):
    K = kit(); V = view(K, X)
    if step not in V['expected']: fail(f'{X} has no {step}')
    a, _ = mask_of(V, mask_key, step); s, k = rgb_of(start), rgb_of(kept)
    split = np.array(Image.open(kitfile(V['files'][split_key])).convert('L'))
    b, al = lift5().matte(s, k, a); out = {'view': X, 'step': 3 if step in ('s3', 'lift3') else 2, 'recipe': K['lift']['recipe'], **((({extra_key: extra} if extra_key else extra)) if extra else {}), **({'outline': V['files'][mask_key]['published'], 'split': V['files'][split_key]['published']} if mask_key in ('placeLift', 'placeLift3') else {}), 'pieces': {}, 'missing': []}
    for st, grey in V[split_key].items():
        own = split == grey; m = b & own; alpha = al * own
        if not m.any(): out['missing'].append(st); continue
        ys, xs = np.where(m); a8 = np.rint(alpha * 255).astype(np.uint8); f = f"{prefix}-{st.replace(' ', '-').replace(',', '')}.png"
        fh = save(np.dstack([k * (a8 > 0)[..., None], a8]), f, 'RGBA')
        out['pieces'][st] = {'file': os.path.basename(f), 'sha256': fh, 'px': int(m.sum()), 'x': [int(xs.min()), int(xs.max())], 'y': [int(ys.min()), int(ys.max())], 'shareOfItsOutline': round(float(m.sum() / own.sum()), 4)}
    out['rebuildMeanAbsDiff'] = round(float(np.abs(lift5().rebuild(s, k, al).astype(int) - k).mean()), 4)
    json.dump(out, open(f'{prefix}-{out_name}.json', 'w'), indent=1); print(json.dumps(out, indent=1))
    if out['missing']: sys.exit(1)
def kept_pin(V, picture, key='lift'):   # version 1.2: a lift with its own outline lifts the kept picture it was traced on, pixel for pixel
    e = V['expected'][key]; want = e.get('keptPixels')
    if not want: return {}
    px = sha(rgb_of(picture).tobytes()); name = e.get('keptName', 'the pinned kept picture')
    if px != want and not STAND_IN: fail(f"{os.path.basename(picture)} is not {name} (pixels {px[:12]}, want {want[:12]}): rebuild it with {e.get('keptBuiltBy', 'its script')}")
    return {'pinnedKept': name, 'isThePinnedKept': px == want, **({'standIn': True} if STAND_IN else {})}
def lift(X, start, kept, prefix):
    K = kit(); V = view(K, X)
    if 'placeLift' in V['files']: lift_any(X, start, kept, prefix, 'placeLift', 'splitLift', 'lift', 'lift', kept_pin(V, kept), 'kept')
    else: lift_any(X, start, kept, prefix, 'place', 'split', 's2', 'lift')
def lift3(X, kept2, kept3, prefix):
    K = kit(); V = view(K, X)
    if 'placeLift3' in V['files']: lift_any(X, kept2, kept3, prefix, 'placeLift3', 'splitLift3', 'lift3', 'lift3', {'start': start3(V, kept2) or None, 'kept': kept_pin(V, kept3, 'lift3')}, None)
    else: lift_any(X, kept2, kept3, prefix, 'place3', 'split3', 's3', 'lift3', start3(V, kept2) or None)
def colours(X, step, picture, prefix):
    K = kit(); V = view(K, X)
    if step not in ('1', '2', '3') or (step == '3' and 's3' not in V['expected']): fail('the step is 1, 2 or (FC and FJ only) 3')
    regions = kitfile(V['files']['emptyRegions' if step == '1' else 'regions'])
    rgb_of(picture); cc = module('ccf1', K['colourCheck']['file']); r = cc.check(X, picture, regions)
    json.dump(r, open(f'{prefix}-colours.json', 'w'), indent=1)
    print(json.dumps({'view': X, 'step': int(step), 'picture': {'file': os.path.basename(picture), 'sha256': fsha(picture)}, 'map': os.path.relpath(regions, D), 'pass': r['pass'], 'result': r['result'],
                      'wallsAndFloor': {k: r['areas']['walls and floor'].get(k) for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}, 'light': r['light'], 'accents': r['accents'], 'absent': r.get('absent', [])}, indent=1))
    if not r['pass']: sys.exit(1)
def check():
    K = kit(); ok = True
    print(f'{os.path.basename(manifest())}: the kit for {", ".join(K["views"])}; Pillow {PILLOW}, zlib {zlib.ZLIB_RUNTIME_VERSION}; {K["lift"]["file"]} {K["lift"]["sha256"][:12]}; {K["colourCheck"]["file"]} {K["colourCheck"]["sha256"][:12]}')
    for f in K.get('more', []): kitfile(f)
    for X, V in K['views'].items():
        for e in V['files'].values(): kitfile(e)
        for step, key in (('s2', 'place'), ('s3', 'place3'), ('lift', 'placeLift'), ('lift3', 'placeLift3')):
            if step not in V['expected']: continue
            a, _ = mask_of(V, key, step)
            if round(float(a.mean()), 4) != V['expected'][step]['maskedShare']: ok = False; print(f'  {X}: {step} masked share {a.mean():.4f}')
        for step in V['prompts']: prompt_of(V, step)
        print(f"{X}: S1 input {V['files']['empty']['published']} {V['files']['empty']['sha256']}, prompt {V['prompts']['s1']['sha256']}")
        print(f"   S2 mask {V['files']['place']['published']}: share {V['expected']['s2']['maskedShare']}, rawMaskAlpha {V['expected']['s2']['rawMaskAlpha']}, prompt {V['prompts']['s2']['sha256']}")
        if 'lift' in V['expected']: print(f"   lift outline {V['files']['placeLift']['published']}: share {V['expected']['lift']['maskedShare']}, rawMaskAlpha {V['expected']['lift']['rawMaskAlpha']}, split {V['files']['splitLift']['published']}, on {V['expected']['lift'].get('keptName', 'the kept picture')} (pixels {V['expected']['lift'].get('keptPixels')})")
        if 's3' in V['expected']: print(f"   S3 mask {V['files']['place3']['published']}: share {V['expected']['s3']['maskedShare']}, rawMaskAlpha {V['expected']['s3']['rawMaskAlpha']}, prompt {V['prompts']['s3']['sha256']}" + (f", on {V['expected']['s3'].get('startName', 'the pinned start')} (pixels {V['expected']['s3']['startPixels']})" if V['expected']['s3'].get('startPixels') else ''))
        if 'lift3' in V['expected']: print(f"   step-3 lift outline {V['files']['placeLift3']['published']}: share {V['expected']['lift3']['maskedShare']}, rawMaskAlpha {V['expected']['lift3']['rawMaskAlpha']}, split {V['files']['splitLift3']['published']}, on {V['expected']['lift3'].get('keptName', 'the kept step-3 picture')} (pixels {V['expected']['lift3'].get('keptPixels')})")
    print('all files and expected hashes match' if ok else 'MISMATCH'); sys.exit(0 if ok else 1)
if __name__ == '__main__':
    a = sys.argv[1:]; STAND_IN = '--stand-in' in a; a = [x for x in a if x != '--stand-in']
    if a[:1] == ['check'] and len(a) == 1: check()
    elif a[:1] == ['s1'] and len(a) == 3: s1(a[1], a[2])
    elif a[:1] == ['s2'] and len(a) == 4: s2(a[1], a[2], a[3])
    elif a[:1] == ['keep'] and len(a) == 5: keep(a[1], a[2], a[3], a[4])
    elif a[:1] == ['lift'] and len(a) == 5: lift(a[1], a[2], a[3], a[4])
    elif a[:1] == ['s3'] and len(a) == 4: s3(a[1], a[2], a[3])
    elif a[:1] == ['keep3'] and len(a) == 5: keep3(a[1], a[2], a[3], a[4])
    elif a[:1] == ['lift3'] and len(a) == 5: lift3(a[1], a[2], a[3], a[4])
    elif a[:1] == ['colours'] and len(a) == 5: colours(a[1], a[2], a[3], a[4])
    else: sys.exit(open(__file__).read().split('import glob')[0])
