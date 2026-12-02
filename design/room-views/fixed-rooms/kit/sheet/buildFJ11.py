# Sheet FJ version 1.1 from version 1's published folder (pub-fj): the new files beside version 1's, and the manifest patched.
import hashlib, json, os, shutil, sys, importlib.util
D = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(D, 'pub-fj'); RB = os.path.join(D, '_rb-fj')
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
v1 = json.load(open(os.path.join(RB, 'sheet-fj.json')))
assert sha(os.path.join(RB, 'sheet-fj.json')) == '2a3053c0c171932670aaa6dede70215a6887780069b9e8e2c4b37f9d620bd93b'
for f in json.load(open(os.path.join(PUB, '_files.json'))):
    if f != 'f1_tools.py' and os.path.exists(os.path.join(RB, f)) and sha(os.path.join(RB, f)) != sha(os.path.join(PUB, f)) and f != 'sheet-fj.json': sys.exit(f'STOP: {f} differs from version 1')
os.makedirs(os.path.join(PUB, 'img', 'check'), exist_ok=True)
NEW = {'img/fj-regions-fitted.png': 'fj-regions-fitted.png', 'img/fj-openings-fitted.png': 'fj-openings-fitted.png',
       'openings-fj-fitted.json': 'openings-fj-fitted.json', 'composite-FJ2c.json': 'composite-FJ2c.json', 'painted-FJ.json': 'painted-FJ.json',
       'compositeFJ2c.py': 'compositeFJ2c.py', 'fitFJ.py': 'fitFJ.py', 'mapFJ.py': 'mapFJ.py', 'zoomsFJ2c.py': 'fj2c/zoomsFJ2c.py', 'hatchFJ.py': 'fj2c/hatchFJ.py',
       'img/check/zoom-fj2c-bench-end.png': 'fj2c/out/zoom-fj2c-bench-end.png', 'img/check/zoom-fj2c-bench-foot.png': 'fj2c/out/zoom-fj2c-bench-foot.png',
       'img/check/zoom-fj2c-basin.png': 'fj2c/out/zoom-fj2c-basin.png', 'img/check/view-fj2c-402.png': 'fj2c/out/view-fj2c-402.png', 'img/check/hatch-fj2c.png': 'fj2c/out/hatch-fj2c.png',
       'f1_tools.py': 'f1_tools.py'}
for to, frm in NEW.items(): shutil.copyfile(os.path.join(D, frm), os.path.join(PUB, to))
H = lambda f: {'published': f, 'sha256': sha(os.path.join(PUB, f))}
M = json.loads(json.dumps(v1)); V = M['kit']['views']['FJ']; C = json.load(open(os.path.join(PUB, 'composite-FJ2c.json'))); OF = json.load(open(os.path.join(PUB, 'openings-fj-fitted.json')))
M['version'] = '1.1'
V['files']['regionsV1'] = V['files']['regions']; V['files']['regions'] = H('img/fj-regions-fitted.png'); V['files']['openingsFitted'] = H('img/fj-openings-fitted.png')
V['expected']['s3'].update({'startName': 'FJ-2c', 'startPixels': C['output']['pixelsSha256'], 'startFileSha256': C['output']['sha256'],
    'startBuiltBy': 'compositeFJ2c.py <records folder>, from FJ-1, FJ-2 and FJ-2-raw as the records page holds them'})
M['kit']['tool'] = {'file': 'f1_tools.py', 'sha256': sha(os.path.join(PUB, 'f1_tools.py')), 'version': '1.1'}
M['kit']['more'] += [H(f) for f in ('openings-fj-fitted.json', 'composite-FJ2c.json', 'painted-FJ.json', 'compositeFJ2c.py', 'fitFJ.py', 'mapFJ.py', 'zoomsFJ2c.py', 'hatchFJ.py',
    'img/check/zoom-fj2c-bench-end.png', 'img/check/zoom-fj2c-bench-foot.png', 'img/check/zoom-fj2c-basin.png', 'img/check/view-fj2c-402.png', 'img/check/hatch-fj2c.png')]
S = {s['step']: s for s in M['steps']}
S[1]['done'] = 'FJ-1 (2a28fd4e…), accepted by the Lead'
S[2]['done'] = 'FJ-2 (kept d7146651…, raw eee5ced3…), kept by the Lead for completion in code: FJ-2c'
S[2]['check'] = S[2]['check'] + '; from version 1.1 the colours use img/fj-regions-fitted.png'
S[3]['inputs'] = ["FJ-2c, pinned (pixels " + C['output']['pixelsSha256'] + "): rebuild it with compositeFJ2c.py; the tool's s3, keep3 and lift3 check it", "img/fj-guide.png inside step 3's mask (f1_tools.py s3)"]
S[3]['status'] = "held for the Lead's call: its mask is 3 px from FJ-1's painted door frame and 8 px from the keypad's painted frame (the 15 px rule)"
M['departures'][0]['decided'] = "The Lead's call, 28 November: accepted as a spacing fix."
M['departures'].append({'what': "The basin is painted on the back wall left of the pipe, from the floor to about 1.06 m up (x 1.97 to 2.70 m), with a wall plate, a tap and two brackets, not on the right wall beside the pipe at 0.78 m.",
    'why': "Step 2's raw painted it there, bigger and lower than its area; FJ-2c takes it whole from the raw.", 'decided': "The Lead's call, 28 November: accepted. It is decoration, and it clears the kept-clear items."})
M['openings']['fitted'] = {'file': 'openings-fj-fitted.json', 'map': 'img/fj-openings-fitted.png'}
M['cost']['spentSoFar'] = 'about $0.12 (FJ-1 and FJ-2, from the image records)'
# colours FJ 2 on FJ-2c with the fitted map
spec = importlib.util.spec_from_file_location('cc', os.path.join(PUB, 'colour-check-f1.py')); cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)
c2 = os.path.join(D, 'fj2c', 'out', 'fj-2c.png'); r = cc.check('FJ', c2, os.path.join(PUB, 'img/fj-regions-fitted.png')); r1 = cc.check('FJ', c2, os.path.join(PUB, 'img/fj-regions.png'))
O = {o['name']: o for o in OF['openings']}
M['v11'] = {
 'what': "Version 1.1 records the Lead's calls on version 1 and its first two pictures, and adds FJ-2c (step 2's picture completed in code), pinned as step 3's start; the openings fitted to FJ-1's painted spots; and the colour check's map for steps 2 and 3 with the openings and the furniture where they are painted. Step 3 is held for the Lead's call.",
 'calls': [{'at': '18:54 UTC', 'call': "Sheet FJ accepted at version 1795891914-b555 (manifest 2a3053c0…). The keypad and hatch move accepted as a spacing fix. The image builder has the go for FJ-1 only."},
           {'at': '18:58 UTC', 'call': "FJ-1 accepted (2a28fd4e…). Its keypad's painted black misses the map by a few px: fit the openings to FJ-1's painted spots in code. FJ-2 has the go."},
           {'at': '19:02 UTC', 'call': "FJ-2 kept for completion in code (FJ-2c): the bench completed at its end cap and foot, the basin taken whole at the raw's place, which the Lead accepts. Sheet FJ version 1.1 with FJ-2c as step 3's pinned start."}],
 'fj2c': {k: C[k] for k in ('output', 'changedAgainstFJ2', 'basinClearance', 'shadow', 'inputs')},
 'openings': [{'name': n, 'kind': O[n]['kind'], 'gated': O[n]['gated'], 'fittedBox': O[n].get('box'), 'values': O[n].get('gate', {}).get('eroded6') or O[n].get('wholeBox') or O[n].get('inEllipse'), **({'paintedUnit': O[n]['paintedUnit']['box']} if 'paintedUnit' in O[n] else {}), **({'ellipse': O[n]['ellipse']} if 'ellipse' in O[n] else {})} for n in ('keypad', 'inspection slit', 'door signal', 'caged lamp')],
 'colours2': {'picture': 'FJ-2c', 'map': 'img/fj-regions-fitted.png', 'pass': r['pass'], 'result': r['result'], 'openings': r['areas']['openings'], 'wallsAndFloor': {k: r['areas']['walls and floor'][k] for k in ('inBase', 'grey', 'foreignTotal', 'medianL', 'medianHueOfReadable')}, 'strayShare': r['accents']['strayShare'],
              'onVersion1Map': {'pass': r1['pass'], 'openings': r1['areas']['openings']}},
 'held': {'step': 3, 'what': "Step 3's mask (the ration hatch grown 2 px, x 632-657, y 737-785) is 3 px from the door frame's outer ink, which FJ-1 paints at x 628 (the plan had it at 616), and 8 px from the keypad's painted frame (x 666-712). The 15 px rule asks 15. The gap between the two painted features is 37 px; a mask 15 px clear of both would be 7 px wide, a hatch of about 3 px.",
   'options': [{'option': 'A', 'what': "Keep the hatch where version 1 has it, accepting 3 px and 8 px. It is crowded: on the phone the hatch would nearly touch the door frame."},
               {'option': 'B', 'what': "Move the hatch right of the keypad, above the basin, at its planned size (0.19 x 0.40 m): x 2.21-2.40 m, 1.22-1.62 m up (in the picture x 761-783, y 712-757). Its mask clears the wall seam (x 722) and the corner (x 823) by 37 px, the patch above by 49 px, the keypad's frame by 46 px and the basin's plate by 15.7 px. It moves 1.13 m right and 0.24 m up from the plan.", 'recommended': True},
               {'option': 'C', 'what': "Put a food slot in the door leaf below the stripes instead (about 0.5-0.65 m up). It would move with the door, and the food capsule would sit in a moving part."}],
   'figure': 'img/check/hatch-fj2c.png', 'next': "On the Lead's call, version 1.2 carries step 3's mask, guide, split and prompt for it, and (for B) the plan's six Jail views checked again with the hatch there."},
 'images': {'zooms': ['img/check/zoom-fj2c-bench-end.png', 'img/check/zoom-fj2c-bench-foot.png', 'img/check/zoom-fj2c-basin.png'], 'view402': 'img/check/view-fj2c-402.png', 'hatch': 'img/check/hatch-fj2c.png',
            'label': 'AI-generated: code composites and crops of AI-generated pictures, for checking only, not assets'}}
json.dump(M, open(os.path.join(PUB, 'sheet-fj.json'), 'w'), indent=1)
print('manifest', sha(os.path.join(PUB, 'sheet-fj.json')), '| tool', M['kit']['tool']['sha256'][:12], '| regions', V['files']['regions']['sha256'][:12], '| colours2', r['pass'], r['areas']['openings'], '| more', len(M['kit']['more']))
