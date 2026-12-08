// Room A view A: puts the Rooms builder's published room data into the page's room folder as it is (scene.json,
// occlusion.json, geo-A.json, marks-A.json: checked against the sha256 the page lists), and writes layers.json: an
// index of the image session's lifted layers (the records page's lift records), which the stage uses to hide a walker
// behind a painted piece along the piece's own painted edge, and to keep the lid and the toolbox over what lies on
// the deck. Every lifted layer is checked against the plate: it must be the plate's own pixels.
// The plate is the room's too: scene.json names its file and its sha256, and it is put at that same path.
// Usage: node take-room-a.mjs <in folder> <out folder (page/rooms/A)> [the folder under <in> the room's page was saved to]
import {readFileSync, writeFileSync, copyFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join, dirname} from 'node:path';

const [inDir, outDir, saved = 'solids-page-v4'] = process.argv.slice(2);
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const json = file => JSON.parse(readFileSync(file, 'utf8'));
/** The Rooms builder's page ("Room A view A data", version 1795099206-4d6d: its fourth) and its files as listed there. */
const PAGE = {name: 'Room A view A data', version: '1795099206-4d6d'};
const FILES = {
  'geo-A.json': '0599f6fba92fdc34c4244f126006c3c189ad5f8bfd4b2ff850a8df646c15bac3',
  'marks-A.json': 'd771118c3073246ea119a516827c1184f309eb43abd4c4682a0b639a24ad2c96',
  'occlusion.json': 'ff94382616845a7cc2ddbcb87a73dd2eb3fb545244813a29c30119c11073037d',
  'scene.json': '962b689f8f79a9550498f6f9a013ab39decbb8c94254c43819902547d93b3945',
};
for (const [file, want] of Object.entries(FILES)) {
  const from = join(inDir, saved, file), got = sha(from);
  if (got !== want) throw new Error(`${file}: ${got} is not the published ${want}`);
  copyFileSync(from, join(outDir, file));
}
const scene = json(join(outDir, 'scene.json')), geo = json(join(outDir, 'geo-A.json'));
// The plate, as scene.json names it (a file path from the room's page), or by its name where it gives no file.
const plate = scene.plate.file ?? `${scene.plate.name}.png`;
if (scene.plate.file) {
  if (sha(join(inDir, saved, plate)) !== scene.plate.sha256) throw new Error(`${plate} is not the plate scene.json names`);
  mkdirSync(dirname(join(outDir, plate)), {recursive: true});
  copyFileSync(join(inDir, saved, plate), join(outDir, plate));
}
if (sha(join(outDir, plate)) !== scene.plate.sha256) throw new Error(`${plate} is not the plate scene.json names`);
// The lifted layers, by the station they are of (the records page's lift records).
const lifts = {...json(join(inDir, 'records-page/records/RA-A-3-lift.json')).pieces, ...json(join(inDir, 'records-page/records/RA-A-4-lift3.json')).pieces};
const layers = {};
for (const station of Object.keys(geo.stations)) {
  const piece = lifts[station];
  if (!piece) throw new Error(`No lifted layer for ${station}`);
  if (sha(join(outDir, piece.file)) !== piece.sha256) throw new Error(`${piece.file} is not the lift record's`);
  layers[station] = {file: piece.file, sha256: piece.sha256, px: piece.px, x: piece.x, y: piece.y, aiGenerated: true};
}
// Each layer against the plate: where the layer is opaque, the same pixels.
const check = `import sys, json\nfrom PIL import Image, ImageChops\nplate=Image.open(sys.argv[1]).convert('RGB')\nout={}\nfor f in sys.argv[2:]:\n    im=Image.open(f).convert('RGBA'); a=im.getchannel('A'); solid=a.point(lambda v: 255 if v>=250 else 0); part=a.point(lambda v: 255 if 0<v<250 else 0)\n    d=ImageChops.difference(im.convert('RGB'), plate).convert('L'); d.putalpha(solid); bg=Image.new('L', im.size, 0); bg.paste(d.getchannel(0), mask=solid)\n    out[f.split('/')[-1]]={'opaquePx': sum(1 for v in solid.getdata() if v), 'partPx': sum(1 for v in part.getdata() if v), 'maxDiff': max(bg.getdata()), 'size': list(im.size)}\nprint(json.dumps(out))`;
writeFileSync(join(outDir, '..', '..', '..', 'out', 'tmp-layer-check.py'), check);
const against = JSON.parse(execFileSync('python3', ['-I', join(outDir, '..', '..', '..', 'out', 'tmp-layer-check.py'), join(outDir, plate), ...Object.values(layers).map(l => join(outDir, l.file))]).toString());
for (const layer of Object.values(layers)) {
  const r = against[layer.file];
  layer.againstPlate = r;
  // A layer lifted before the plate was changed is not the plate's own pixels any more: it may still be a mask (its
  // edge), but it is never drawn.
  layer.isThePlates = r.maxDiff === 0;
  if (r.maxDiff > 0) console.log(`NOTE ${layer.file}: differs from the plate by up to ${r.maxDiff} of 255 where it is opaque: not to be drawn`);
}
const index = {
  view: 'A', by: 'the Motion builder, 19 November: an index of the image session\'s lifted layers (the records page Room A Records, version 1795093698-745e: RA-A-3-lift.json and RA-A-4-lift3.json), by the station names of the Rooms builder\'s geo-A.json',
  room: {page: PAGE.name, version: PAGE.version, files: FILES},
  plate: {file: plate, name: scene.plate.name, sha256: scene.plate.sha256, aiGenerated: true, changedFromItsStart: scene.plate.changed ?? null, start: scene.plate.start ?? null, accepted: scene.plate.accepted ?? null},
  use: 'a layer is the plate\'s own pixels of one painted piece. The stage hides a walker behind a piece along the layer\'s painted edge, and draws the layers named in stands over what lies on the deck (shadows) and over anyone farther than the piece. Nothing here is an asset: test pages only.',
  // The pieces that stand on the deck and can have someone, or someone's shadow, behind them.
  stands: ['E hatch lid', 'E toolbox'],
  layers,
};
for (const station of index.stands) if (!layers[station].isThePlates) throw new Error(`${station} is drawn over the plate, and its layer is not the plate's own pixels`);
writeFileSync(join(outDir, 'layers.json'), JSON.stringify(index, null, 1));
console.log(JSON.stringify({taken: Object.keys(FILES), plate, layers: Object.fromEntries(Object.entries(layers).map(([k, v]) => [k, {file: v.file, opaquePx: v.againstPlate.opaquePx, partPx: v.againstPlate.partPx, maxDiff: v.againstPlate.maxDiff}]))}, null, 1));
