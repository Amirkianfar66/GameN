// Room A, views B to E: gives each view its camera to the Rooms builder's full figures, as view A has had since
// 19 November. The camera reports round a camera's place to 1 cm and its yaw to 0.1 degrees; each view's geo file
// (design/room-views/room-a/view-<v>/data/geo-<V>.json) has the same camera unrounded, and the room's slots are
// worked out from that one. Everything else in the people's data stays as tools/make-data-a.mjs wrote it from the
// camera reports: this tool reads that module, changes the cameras of the views named, and writes it back.
// It also checks that each person's spot in the data is the spot the view's geo file gives them.
// Usage: node tools/make-data-views.mjs <page folder> <views, e.g. BCDE>
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [page, views] = process.argv.slice(2);
const file = resolve(page, 'people/room-a-views/visits-a.mjs');
const text = readFileSync(file, 'utf8'), start = text.indexOf('export const VISITS');
const {VISITS} = await import(pathToFileURL(file).href);
const data = JSON.parse(JSON.stringify(VISITS));
const deg = r => (r * 180) / Math.PI;
const notes = [], problems = [];
for (const view of views) {
  const geo = JSON.parse(readFileSync(join(page, 'rooms', view, `src/data/geo-${view}.json`), 'utf8'));
  const C = geo.camera.C, yawDeg = Number(deg(geo.camera.yaw).toFixed(6));
  for (const [phone, cam] of Object.entries(data.views[view].camera)) {
    if (Math.abs(cam.C[0] - C[0]) > 0.006 || Math.abs(cam.C[2] - C[2]) > 0.006 || Math.abs(cam.C[1] - C[1]) > 1e-9 || Math.abs(((cam.yawDeg - yawDeg + 540) % 360) - 180) > 0.06) problems.push(`${view} ${phone}: the geo file's camera is not the report's, rounded`);
    cam.C = C.slice();
    cam.yawDeg = yawDeg;
  }
  for (const person of geo.people ?? []) {
    const mine = Object.values(data.views[view].people).find(p => p.name === person.name);
    if (!mine) { problems.push(`${view}: ${person.name} is in the geo file and not in the data`); continue; }
    if (Math.abs(mine.spot[0] - person.x) > 1e-9 || Math.abs(mine.spot[1] - person.z) > 1e-9) problems.push(`${view}: ${person.name} is at (${mine.spot}) in the data and (${person.x}, ${person.z}) in the geo file`);
    if (Math.abs(mine.depthM - person.Z) > 0.006) problems.push(`${view}: ${person.name} is ${mine.depthM} m deep in the data and ${person.Z} m in the geo file`);
  }
  if (Object.keys(data.views[view].people).length !== (geo.people ?? []).length) problems.push(`${view}: the data has ${Object.keys(data.views[view].people).length} people and the geo file ${(geo.people ?? []).length}`);
  notes.push(`${view}: C (${C.join(', ')}), yaw ${yawDeg}`);
}
if (problems.length) { console.log(`PROBLEMS:\n - ${problems.join('\n - ')}`); process.exit(1); }
const head = text.slice(0, start).replace(/\/\/ ROOM A, VIEWS [^\n]*\n(\/\/ [^\n]*\n)*/g, '');
const added = `// ROOM A, VIEWS ${views.split('').join(', ')} (29 November): each of these views' cameras is the Rooms builder's own too, from the view's geo file\n// (design/room-views/room-a/view-<v>/data/geo-<V>.json), by tools/make-data-views.mjs: ${notes.join('; ')}.\n`;
writeFileSync(file, `${head}${added}export const VISITS = Object.freeze(${JSON.stringify(data)});\n`);
console.log(`cameras of ${views.split('').join(', ')} set to the geo files' figures; every person's spot and depth agree with the geo files\n ${notes.join('\n ')}`);
