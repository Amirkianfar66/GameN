// Room A view A: writes the room's data for the composed view in the shape Room B's rooms have (scene, occlusion,
// geometry), from the accepted painting's own measures (tools/measure-painting.py), the lift records, camera report A
// and sheet RA-A's manifest. These are DERIVED files, made by the Motion builder to work with until the Rooms builder
// publishes the room's own: every one says so, and is named so.
// Usage: node make-room-a.mjs <in folder> <painting measures json> <out folder (page/rooms/A)>
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {cameraOf, PHONES} from '../module/room-b-views/camera.mjs';

const [inDir, measuresFile, outDir] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r4 = n => Math.round(n * 10000) / 10000;
const report = json(join(inDir, 'sheet/camera-report-A.json')), manifest = json(join(inDir, 'sheet/room-a-ra-a.json')), measures = json(measuresFile);
const lift2 = json(join(inDir, 'records-page/records/RA-A-3-lift.json')), lift3 = json(join(inDir, 'records-page/records/RA-A-4-lift3.json'));
const cam = cameraOf('A'), BY = 'the Motion builder, 19 November: derived from RA-A-4 (AI-generated), its lifted layers, camera report A version 2 and sheet RA-A version 4, to work with until the Rooms builder publishes the room\'s own data';
const NUM = {A: 1, B: 2, C: 3, D: 4, E: 5};

// ---- the painted food unit: its paper-white hatch and its glass, painting pixels
const paper = measures.unit.paper.box;   // [x0, y0, x1, y1] of the pale pixels
const hatch = [[paper[0] - 0.5, paper[1] - 0.5], [paper[2] - 0.5, paper[1] - 0.5], [paper[2] - 0.5, paper[3]], [paper[0] - 0.5, paper[3]]];
const glass = {centre: measures.unit.lens.centre, radius: measures.unit.lens.radius, ring: r1(measures.unit.lens.radius + 2.9)};
// (The hatch's rim is not derived here: the Rooms builder sends it from the stage model, 19 November.)

const phones = {};
for (const phone of PHONES) {
  const slice = manifest.camera.phones.slices[phone], k = slice.scale, [x0, y0, x1, y1] = slice.paintingRect, st = cam.stage(phone);
  const on = ([x, y]) => [r2((x - x0) / k), r2((y - y0) / k)];
  const people = Object.entries(report.people).map(([place, p]) => {
    const at = cam.feetOn(phone, p.spot);
    return {id: `A${NUM[place]}`, place, name: p.name, num: NUM[place], crew: p.crew, Z: r4(at.depth), feet: [r2(at.feet[0]), r2(at.feet[1])], u: r4(at.unit), seen: p.seenDeg, reportBox: p[`box${st.width}x${st.height}`]};
  }).sort((a, b) => b.Z - a.Z);
  const W = st.width, away = report.outOfView;
  phones[phone] = {
    W, H: Number(phone.split('x')[1]), TOP: 99, BOT: 92, SH: st.height, k, slice: {x0, y0, x1, y1},
    plate: {left: r2(-x0 / k), top: r2(-y0 / k), width: r2(1024 / k), height: r2(1536 / k)}, f: st.f, hy: st.hy,
    people, capsule: {hatch: hatch.map(on), glass: {centre: on(glass.centre), radius: r2(glass.radius / k)}},
    byPct: {100: {chip: {x0: W - 158, y0: 42, x1: W - 6, y1: 68, name: away.name, num: NUM[away.place]}}},
  };
}
const pictures = {};
for (const file of ['RA-A-4.png', 'RA-A-3-E-hatch-lid.png', 'RA-A-3-E-toolbox.png', 'RA-A-3-C-electrical-cabinet.png', 'RA-A-3-E-floor-hatch.png', 'RA-A-4-wall-food-capsule.png']) pictures[file] = {sha256: sha(join(outDir, file)), aiGenerated: true};
const scene = {
  view: 'A', room: 'room-a', derived: true, by: BY, plate: 'RA-A-4.png', pictures,
  names: Object.fromEntries([...Object.entries(report.people).map(([place, p]) => [`A${NUM[place]}`, p.name]), [`A${NUM[report.outOfView.place]}`, report.outOfView.name], ['A1', report.viewer]]),
  camera: {at: report.camera.at, yawDeg: report.camera.yawCompass, report: report.version, painting: {size: manifest.camera.painting, focalPx: manifest.camera.focalPx, horizonY: manifest.camera.horizonY}},
  capsule: {piece: 'food capsule', painting: {glass, hatch, handle: measures.unit.handle.box, layerBox: measures.unit.layerBox}},
  cabinet: {layerBox: measures.cabinet.layerBox, breakerRows: [{y: 722, x: [432, 512]}, {y: 776, x: [432, 512]}, {y: 831, x: [432, 512]}], pitchPx: 13.3, palePixelBands: measures.cabinet.breakerRows, pendingFix: {what: 'the cabinet\'s right side gets a drawn frame (the Lead, 19 November)', x: [505, 555]}},
  phones,
};
writeFileSync(join(outDir, 'scene.derived.json'), JSON.stringify(scene, null, 1));

// ---- the order far to near, and the painted layers
const pieces = {...lift2.pieces, ...lift3.pieces}, depth = Object.fromEntries([...manifest.pieces.step2, ...manifest.pieces.step3].map(p => [p.name, p.depthM]));
const band = (name, station) => ({file: pieces[name].file, stations: [station], px: pieces[name].px, x: pieces[name].x, y: pieces[name].y});
const slots = phones[PHONES[0]].people;
const occlusion = {
  view: 'A', derived: true, by: BY,
  layers: 'the records page\'s lifted layers (RA-A-3-lift.json, RA-A-4-lift3.json), by the Lead\'s recipe of 18 November',
  // far to near: the wall's pieces, the two who stand by the walls, the lid, Lyra, the toolbox
  order: ['RA-A-3-C-electrical-cabinet', 'RA-A-4-wall-food-capsule', ...slots.filter(s => s.Z > 2.5).map(s => s.id), 'RA-A-3-E-hatch-lid', ...slots.filter(s => s.Z <= 2.5).map(s => s.id), 'RA-A-3-E-toolbox'],
  bands: [band('C electrical cabinet', 'C electrical cabinet'), band('E hatch lid', 'E hatch lid'), band('E toolbox', 'E toolbox')],
  capsuleBands: [band('wall food capsule', 'wall food capsule')],
  parts: [{station: 'E hatch lid', file: pieces['E hatch lid'].file, x: pieces['E hatch lid'].x, y: pieces['E hatch lid'].y}, {station: 'E toolbox', file: pieces['E toolbox'].file, x: pieces['E toolbox'].x, y: pieces['E toolbox'].y}],
  depthHits: {'E hatch lid': {depthM: [2.06, 2.43], sheet: depth['hatch lid']}, 'E toolbox': {depthM: [1.05, 1.42], sheet: depth.toolbox}, 'C electrical cabinet': {sheet: depth['electrical cabinet']}, 'wall food capsule': {sheet: depth['food capsule'], of: 'food capsule'}},
  people: slots.map(s => ({id: s.id, name: s.name, Z: s.Z})),
};
writeFileSync(join(outDir, 'occlusion.derived.json'), JSON.stringify(occlusion, null, 1));

// ---- the furniture as solids is NOT derived here: the Rooms builder sends geo-A.json from the stage model (their
// message of 19 November, 13:22 UTC). Until then this file names no solid, so nothing is hidden behind furniture by
// a guess of mine: a walker behind the lid is not yet right, and no visit is shown until the room's own file is in.
const geo = {
  view: 'A', derived: true, by: BY, note: 'no solids: the room\'s own geometry file comes from the Rooms builder',
  camera: {C: report.camera.at, yawDeg: report.camera.yawCompass, f: manifest.camera.focalPx, cx: 512, hy: manifest.camera.horizonY, size: manifest.camera.painting, lens: 'rect'},
  stations: {},
  people: slots.map(s => ({id: s.id, place: s.place, name: s.name, x: report.people[s.place].spot[0], z: report.people[s.place].spot[1], Z: s.Z, seat: null})),
};
writeFileSync(join(outDir, 'geo-A.derived.json'), JSON.stringify(geo, null, 1));
for (const phone of PHONES) console.log(phone, phones[phone].people.map(p => `${p.name} feet ${p.feet.join(', ')} unit ${p.u} depth ${p.Z}`).join(' | '), '| hatch', JSON.stringify(phones[phone].capsule.hatch));
console.log('order:', occlusion.order.join(' > '));
