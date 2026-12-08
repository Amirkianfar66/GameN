// mothership:dev-only
//
// Writes the room scene's view data for the painted rooms (design/phone-ui/components/room-scene/room-views-room-b.mjs,
// and with `--room room-a` room-views-room-a.mjs) from the room views' own files (design/room-views/, PR #335) and the
// release candidate's manifest (0.8.0: design/room-views/release/room-views-1.1.0/manifest.json, Rooms A and B). Everything is in the plate's pixels: a phone only scales and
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
const [, , ROOT, RELEASE, ...rest] = process.argv;
const flag = rest.includes('--check') ? '--check' : undefined;
// Room B by default, as 0.7.0 reads it; `--room room-a` writes Room A's module from a release that has it (1.1.0).
const ROOM = rest.includes('--room') ? rest[rest.indexOf('--room') + 1] : 'room-b';
if (!ROOT || !RELEASE || !['room-a', 'room-b'].includes(ROOM)) { console.error('usage: node design/tools/room-views-data.mjs <room-views folder> <release folder> [--check] [--room room-a]'); process.exit(2); }
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const r2 = n => Math.round(n * 100) / 100;
const pt = ([x, y]) => [r2(x), r2(y)];
const PLACE_OF_VIEW = { A: 'B1', B: 'B2', C: 'B3', D: 'B4', E: 'B5' };

const manifest = json(join(RELEASE, 'manifest.json'));
if (ROOM === 'room-a') process.exit(roomA());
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
// candidate's manifest (${manifest.release}): do not edit by hand.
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

/**
 * Room A's five painted views (design/phone-ui/components/room-scene/room-views-room-a.mjs), from Room A's files in the
 * room views (#335) and a release that has them (room-views-1.1.0). As Room B's, in the plate's pixels: the places from
 * each view's scene at 390 x 844; the order from its occlusion file (version 2's where there is one), far to near, people
 * by their place (A1 to A5) and each front part by its picture, with version 2's columns for each place (`fronts`); its round window's glass (views B and D) from the window file's outline; its wall
 * screens (views B, C and D) as kept-clear boxes, drawn dark until their diagrams. View A's files carry no letter.
 * Returns the process's exit code.
 */
function roomA() {
  const OUT_A = join(REPO, 'design/phone-ui/components/room-scene/room-views-room-a.mjs');
  const PLACE_OF_VIEW_A = { A: 'A1', B: 'A2', C: 'A3', D: 'A4', E: 'A5' };
  const box = xs => [Math.floor(Math.max(0, Math.min(...xs.map(q => q[0])))), Math.floor(Math.max(0, Math.min(...xs.map(q => q[1])))),
    Math.ceil(Math.min(1024, Math.max(...xs.map(q => q[0])))), Math.ceil(Math.min(1536, Math.max(...xs.map(q => q[1]))))];
  const tryJson = path => { try { return json(path); } catch { return null; } };
  const viewsA = {};
  for (const V of 'ABCDE') {
    const dir = join(ROOT, 'room-a', `view-${V.toLowerCase()}`, 'data'), sfx = V === 'A' ? '' : `-${V}`;
    const v2 = tryJson(join(dir, `occlusion${sfx}-v2.json`)), scene = json(join(dir, `scene${sfx}.json`)), occlusion = v2 ?? json(join(dir, `occlusion${sfx}.json`));
    const P = scene.phones['390x844'], k = P.k;
    const toPlate = ([x, y]) => [(x - P.plate.left) * k, (y - P.plate.top) * k];
    const across = r2(P.k * P.W), middle = r2((P.slice.y0 + P.slice.y1) / 2);
    const pictures = manifest.rooms['room-a'][V].files.filter(f => !f.empty).map(f => {
      const id = f.name.replace(/\.png$/, '');
      return { id, kind: f.kind === 'mask-drawn' ? 'mask' : f.kind, property: `--rv-room-a-${V.toLowerCase()}-${id}`, file: f.copy, box: f.box, bytes: f.bytes, sha256: f.sha256 };
    });
    // The order: the plate is first and is not an entry; each person by their place, each front part by its picture.
    const placeOf = Object.fromEntries(Object.entries(scene.names).map(([place, name]) => [name, place]));
    const order = occlusion.order.slice(1).map(entry => {
      const front = /\((front-[^)]+)\.png\)/.exec(entry)?.[1];
      const id = front ?? placeOf[entry];
      if (!id || (front && !pictures.some(p => p.id === front))) throw new Error(`room-a ${V}: "${entry}" is neither a place nor a front part in the release`);
      return id;
    });
    const places = {};
    for (const p of P.people) {
      const feet = toPlate(p.feet), unit = p.u * k;
      places[p.id] = { crew: p.crew, pose: p.pose, feet: pt(feet), head: pt(toPlate(p.head)), headR: r2(p.headR * k), unit: Math.round(unit * 10000) / 10000,
        press: pt(toPlate(p.press)), side: r2(p.side * k) };
    }
    const glass = {}, window = tryJson(join(dir, `window-${V}.json`));
    if (window) {
      // The outline the release draws the mask from: the window file's, with any recorded departure's rays in place
      // (view D's bottom, the Lead, 6 December 2026).
      const drawn = window.opening.outline.map(q => [...q]);
      const mf = manifest.rooms['room-a'][V].files.find(f => f.name === 'mask-window.png');
      for (const [angle, x, y] of mf?.departure?.moved ?? []) drawn[Math.round(angle * 2)] = [x, y];
      // 0.8.0: the sky as the owner's page of 28 November drew it: Room A's own window layer, its glass circle stretched
      // along the opening's fitted ellipse onto that ellipse, grown to cover every point of the drawn outline, 1% over.
      const e = window.ellipse, th = (e.rotationDeg * Math.PI) / 180, [cx, cy] = e.centre, [ea, eb] = e.semiAxes;
      const rho = Math.max(...drawn.map(([x, y]) => {
        const u = (x - cx) * Math.cos(th) + (y - cy) * Math.sin(th), v = -(x - cx) * Math.sin(th) + (y - cy) * Math.cos(th);
        return Math.hypot(u / ea, v / eb);
      }));
      glass.window = { glass: window.opening.outline.filter((_, i) => i % 8 === 0).map(pt), mask: 'mask-window',
        ellipse: { centre: e.centre, semiAxes: e.semiAxes, rotationDeg: e.rotationDeg }, grow: +(rho * 1.01).toFixed(4) };
    }
    const screensFile = tryJson(join(dir, `screens-${V}.json`));
    const screens = (screensFile?.screens ?? []).map(s => ({ name: s.name, corners: s.corners.map(pt), box: box(s.corners) }));
    const keepClear = [...screens.map(s => s.box), ...Object.values(glass).map(g => box(g.glass))];
    // 0.8.0: version 2's front parts are cut to the columns anyone at each place can draw in: the people module's reach,
    // widened by the brace and 16 px. The scene's test checks the module's reach stays inside them.
    const fronts = v2 ? { version: 2, reach: { version: v2.reach.module.version, moduleSha256: v2.reach.module.sha256 },
      columns: Object.fromEntries(Object.entries(v2.places).map(([place, q]) => [place, q.columns])),
      bracePx: Object.values(v2.places)[0].bracePx, padPx: Object.values(v2.places)[0].padPx } : null;
    viewsA[V] = { from: PLACE_OF_VIEW_A[V], camera: { across, middle }, pictures, order, places, glass, screens, capsule: null, keepClear, fronts };
  }
  const body = `// Written by design/tools/room-views-data.mjs --room room-a from the room views' files (design/room-views/, PR #335) and
// the release candidate's manifest (${manifest.release}): do not edit by hand.
//
// Room A's five painted views, for the room scene's painted path. Every number is in the plate's pixels (1024 x 1536):
// a phone shows the same \`camera.across\` pixels across, centred on the row \`camera.middle\`, so it only scales and
// moves the plate. Each picture is reached through the CSS property its art bundle defines; \`box\` is where the web copy
// lies on the plate. Every picture is AI-generated: cut from the image tool's room pictures. The people are drawn by
// code and are not here; \`places\` says where each stands in this view (everyone but the viewer, whose eyes the view is,
// and whoever stands out of it), and \`order\` how the people and the front parts are drawn, far to near: a front part
// is the piece of furniture nearer than the person just before it. \`fronts\` gives the columns each place's parts are
// cut to (version 2: the people module's reach, widened by the brace and 16 px), and the module they came from. A viewer with no place in the room sees view A: the
// owner's rule (6 December 2026, about 17:33 UTC, recorded on #280).

export const ROOM_VIEWS_ROOM_A = Object.freeze(${JSON.stringify({ room: 'room-a', release: manifest.release, plateSize: manifest.plateSize, cut: manifest.cut, setView: 'A', views: viewsA }, null, 1)});
`;
  if (flag === '--check') {
    let now = null; try { now = readFileSync(OUT_A, 'utf8'); } catch { now = null; }
    if (now !== body) { console.error(`${OUT_A} is not current: run the tool again`); return 1; }
    console.log('current'); return 0;
  }
  writeFileSync(OUT_A, body);
  console.log(`wrote ${OUT_A}: ${Buffer.byteLength(body)} bytes`);
  return 0;
}
