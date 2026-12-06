// mothership:dev-only
//
// Writes the room scene's view data for the painted rooms (design/phone-ui/components/room-scene/room-views-room-b.mjs)
// from the room views' own files (design/room-views/, PR #335) and the release candidate's manifest
// (design/room-views/release/room-views-1.0.0/manifest.json). Everything is in the plate's pixels: a phone only scales and
// moves the plate (every supported stage shows the same 854.6 pixels across and centres on the same row), so one set
// of numbers serves every phone. The people's places are read from each view's scene.json at 390 x 844 and turned into
// plate pixels; the two reference phones agree to 0.3 px.
//   node design/tools/room-views-data.mjs <room-views folder> <release folder>          write the module
//   node design/tools/room-views-data.mjs <room-views folder> <release folder> --check  fail if it is not current
// Generates no picture and calls no service.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const OUT = join(REPO, 'design/phone-ui/components/room-scene/room-views-room-b.mjs');
const [, , ROOT, RELEASE, flag] = process.argv;
if (!ROOT || !RELEASE) { console.error('usage: node design/tools/room-views-data.mjs <room-views folder> <release folder> [--check]'); process.exit(2); }
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const r2 = n => Math.round(n * 100) / 100;
const pt = ([x, y]) => [r2(x), r2(y)];
const PLACE_OF_VIEW = { A: 'B1', B: 'B2', C: 'B3', D: 'B4', E: 'B5' };

const manifest = json(join(RELEASE, 'manifest.json'));
const views = {};
for (const V of 'ABCDE') {
  const dir = join(ROOT, 'room-b', `view-${V.toLowerCase()}`, 'data');
  const scene = json(join(dir, 'scene.json')), occlusion = json(join(dir, 'occlusion.json')), openings = json(join(dir, 'guide-openings.json'));
  const P = scene.phones['390x844'], k = P.k;
  const toPlate = ([x, y]) => [(x - P.plate.left) * k, (y - P.plate.top) * k];
  // The camera, as every phone of this view shows it: the plate's pixels across a stage, and the row at its middle.
  const across = r2(P.k * P.W), middle = r2((P.slice.y0 + P.slice.y1) / 2);
  // The pictures, in drawing order: the plate, then the bands as the order draws them, then the masks.
  const files = manifest.rooms['room-b'][V].files;
  const pictures = files.filter(f => !f.empty).map(f => {
    const id = f.name.replace(/\.png$/, '');
    return { id, kind: f.kind, property: `--rv-room-b-${V.toLowerCase()}-${id}`, file: f.copy, box: f.box, bytes: f.bytes, sha256: f.sha256 };
  });
  // The people's places in this view, by the game's place ids: everyone but the viewer, whose eyes the view is.
  let measured = null;
  try { measured = (await import(pathToFileURL(join(ROOT, 'people/room-b/module/room-b-views', `measured-${V.toLowerCase()}.mjs`)).href))[`MEASURED_${V}`]; } catch { measured = null; }
  const places = {};
  for (const p of P.people) {
    const feet = toPlate(p.feet), unit = p.u * k;
    const boxAt = b => (b ? [r2(feet[0] + b[0] * unit), r2(feet[1] + b[1] * unit), r2(feet[0] + b[2] * unit), r2(feet[1] + b[3] * unit)] : null);
    const m = measured?.[p.crew] ?? null;
    places[p.id] = {
      crew: p.crew, pose: p.pose, feet: pt(feet), head: pt(toPlate(p.head)), headR: r2(p.headR * k), unit: Math.round(unit * 10000) / 10000,
      press: pt(toPlate(p.press)), side: r2(p.side * k),
      ...(m ? { figure: boxAt(m.figure), headBox: boxAt(m.head), face: boxAt(m.face) } : {}),
    };
  }
  // The openings: each window's glass (the voyage's shape, which runs past the plate's edges) and its mask's picture.
  const glass = {};
  for (const [name, o] of Object.entries(openings)) glass[name] = { glass: o.glass.map(pt), mask: `mask-${name}` };
  // The wall screen's black face (views B and C), and the food capsule's painted hatch: art the tags keep clear of.
  let screen = null;
  try { const s = json(join(ROOT, 'people/room-b/rooms', V, 'screen-face.derived.json')); screen = { face: s.face.map(pt), box: s.box, mask: 'mask-screen' }; } catch { screen = null; }
  const capsule = scene.capsule?.painting ? { hatch: scene.capsule.painting.hatch.map(pt), hatchBox: scene.capsule.painting.hatchBox, lens: pt(scene.capsule.painting.lens) } : null;
  const keepClear = [...(screen ? [screen.box] : []), ...(capsule ? [capsule.hatchBox] : []),
    ...Object.values(glass).filter((g, i) => Object.keys(glass)[i] === 'window').map(g => {
      const xs = g.glass.map(q => q[0]), ys = g.glass.map(q => q[1]);
      return [Math.floor(Math.max(0, Math.min(...xs))), Math.floor(Math.max(0, Math.min(...ys))), Math.ceil(Math.min(1024, Math.max(...xs))), Math.ceil(Math.min(1536, Math.max(...ys)))];
    })];
  views[V] = { from: PLACE_OF_VIEW[V], camera: { across, middle }, pictures, order: occlusion.order, places, glass, screen, capsule, keepClear };
}

const body = `// Written by design/tools/room-views-data.mjs from the room views' files (design/room-views/, PR #335) and the release
// candidate's manifest (room-views-1.0.0): do not edit by hand.
//
// Room B's five painted views, for the room scene's painted path (0.7.0). Every number is in the plate's pixels
// (1024 x 1536): a phone shows the same \`camera.across\` pixels across, centred on the row \`camera.middle\`, so it only
// scales and moves the plate. Each picture is reached through the CSS property its art bundle defines, as the room
// scene's other pictures are; \`box\` is where the web copy lies on the plate. Every picture is AI-generated: cut from
// the image tool's room pictures. The people are drawn by code and are not here; \`places\` says where each stands in
// this view (everyone but the viewer, whose eyes the view is), with the boxes measured from the accepted drawing where
// they were measured (views B to E), and \`order\` how the room's bands and the people are drawn, far to near.

export const ROOM_VIEWS_RELEASE = ${JSON.stringify(manifest.release)};
export const ROOM_VIEWS_ROOM_B = Object.freeze(${JSON.stringify({ room: 'room-b', release: manifest.release, plateSize: manifest.plateSize, cut: manifest.cut, views }, null, 1)});
`;
if (flag === '--check') {
  const now = readFileSync(OUT, 'utf8');
  if (now !== body) { console.error(`${OUT} is not current: run the tool again`); process.exit(1); }
  console.log('current');
} else {
  writeFileSync(OUT, body);
  console.log(`wrote ${OUT}: ${Buffer.byteLength(body)} bytes`);
}
