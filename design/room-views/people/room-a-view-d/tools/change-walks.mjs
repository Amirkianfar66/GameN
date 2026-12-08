// Room A, views B to E: applies the recorded changes to the provisional walks (tools/walk-changes.json) to the
// people's data (module/room-a-views/visits-a.mjs). A change moves one point of a walk, or adds a walk for the person
// who is out of view (they have no station in the view: they start and end out of the frame). A change names one view,
// or several: a path that is one path in the room is changed alike in every view that shows it. The walk's length, its
// first way and the light bars along it are worked out again as tools/make-data-a.mjs works them out: a sample every
// 0.25 m, 27 equal points a bar, from the chest 1.2 m up, in the view's picture frame.
// It can be run again: a change that is already in the data is left as it is. The data's head says what was changed.
// Usage: node tools/change-walks.mjs <page folder> <changes json>
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [page, changesFile] = process.argv.slice(2);
const file = resolve(page, 'people/room-a-views/visits-a.mjs');
const text = readFileSync(file, 'utf8'), start = text.indexOf('export const VISITS');
const {VISITS} = await import(pathToFileURL(file).href);
const data = JSON.parse(JSON.stringify(VISITS));
const {changes} = JSON.parse(readFileSync(changesFile, 'utf8'));
const rad = d => (d * Math.PI) / 180, deg = r => (r * 180) / Math.PI;
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
const bearing = (from, to) => deg(Math.atan2(to[0] - from[0], to[1] - from[1]));
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
const CHEST = 1.2, bars = data.lights;

/** The two light bars on someone at a deck point, in a view's picture frame: tools/make-data-a.mjs's own sum. The yaw is the camera report's, to 0.1 degrees. */
function barsAt(yaw, point) {
  const fwd = [Math.sin(rad(yaw)), Math.cos(rad(yaw))], right = [Math.cos(rad(yaw)), -Math.sin(rad(yaw))];
  const rows = bars.zM.map((z, i) => {
    let sum = 0;
    const mean = [0, 0, 0], half = bars.halfLengthM;
    for (let k = 0; k <= 26; k += 1) {
      const x = -half + (2 * half * k) / 26, d = [x - point[0], bars.heightM - CHEST, z - point[1]], len = Math.hypot(...d), w = 1 / (len * len);
      sum += w;
      mean[0] += (w * (d[0] * fwd[0] + d[2] * fwd[1])) / len;
      mean[1] += (w * (d[0] * right[0] + d[2] * right[1])) / len;
      mean[2] += (w * d[1]) / len;
    }
    const n = Math.hypot(...mean);
    return {name: i === 0 ? 'north bar' : 'south bar', sum, azimuthDeg: r1(deg(Math.atan2(mean[1], mean[0]))), elevationDeg: r1(deg(Math.asin(mean[2] / n)))};
  });
  const all = rows.reduce((s, row) => s + row.sum, 0);
  return rows.map(row => ({name: row.name, azimuthDeg: row.azimuthDeg, elevationDeg: row.elevationDeg, share: r2(row.sum / all)}));
}
/** A walk from its points, as tools/make-data-a.mjs writes one. */
function walkOf(view, who, points) {
  const yaw = r1(Object.values(data.views[view].camera)[0].yawDeg), legs = [];
  let length = 0;
  for (let i = 1; i < points.length; i += 1) { const a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); legs.push({a, b, from: length, len}); length += len; }
  const pointAt = m => { const leg = legs.find(l => m <= l.from + l.len + 1e-9) ?? legs[legs.length - 1], t = Math.min(1, Math.max(0, (m - leg.from) / leg.len)); return [leg.a[0] + (leg.b[0] - leg.a[0]) * t, leg.a[1] + (leg.b[1] - leg.a[1]) * t]; };
  const lamps = [];
  for (let m = 0; m < length + 0.25 - 1e-9; m += 0.25) { const atM = Math.min(m, length), point = pointAt(atM); lamps.push({atM: r2(atM), at: point.map(r3), lamps: barsAt(yaw, point)}); }
  return {who, provisional: true, points, lengthM: r2(length), firstWay: r1(bearing(points[0], points[1])), lamps};
}
// The sum is the first tool's: every walk the data has, worked out again here from its points, must come out as it is.
const off = [];
for (const [view, V] of Object.entries(data.views)) for (const [id, w] of Object.entries(V.walks)) if (!w.changed && JSON.stringify(walkOf(view, w.who, w.points)) !== JSON.stringify(w)) off.push(`${view} ${w.who}`);
if (off.length) { console.log(`PROBLEM: these walks do not come out as the data has them, so this tool's sum is not the first tool's: ${off.join(', ')}`); process.exit(1); }

const said = [], problems = [];
for (const c of changes.flatMap(q => (q.views ?? [q.view]).map(view => ({...q, view})))) {
  const V = data.views[c.view];
  if (!V) { problems.push(`no view ${c.view}`); continue; }
  if (c.move) {
    const w = V.walks[c.id];
    if (!w || w.who !== c.who) { problems.push(`${c.view}: no walk for ${c.who}`); continue; }
    const now = w.points[c.move.point];
    if (!same(now, c.move.to) && !same(now, c.move.from)) { problems.push(`${c.view} ${c.who}: point ${c.move.point} is (${now}), neither (${c.move.from}) nor (${c.move.to})`); continue; }
    const points = w.points.map((p, i) => (i === c.move.point ? c.move.to.slice() : p.slice()));
    V.walks[c.id] = {...walkOf(c.view, c.who, points), changed: {point: c.move.point, from: c.move.from, to: c.move.to, by: c.by}};
    said.push(`view ${c.view}, ${c.who}: point ${c.move.point} moved from (${c.move.from.join(', ')}) to (${c.move.to.join(', ')}), ${V.walks[c.id].lengthM} m (${c.by})`);
  } else if (c.add) {
    if (V.outOfView !== c.id || V.outOfViewName !== c.who) { problems.push(`${c.view}: ${c.who} is not the person out of view`); continue; }
    if (!same(c.add.points[c.add.points.length - 1], V.eatAt)) { problems.push(`${c.view} ${c.who}: the added walk does not end at the view's standing place (${V.eatAt})`); continue; }
    V.walks[c.id] = {...walkOf(c.view, c.who, c.add.points.map(p => p.slice())), changed: {added: true, by: c.by}};
    said.push(`view ${c.view}, ${c.who} (out of view): a walk added from (${c.add.points[0].join(', ')}), ${V.walks[c.id].lengthM} m (${c.by})`);
  } else problems.push(`a change with neither move nor add: ${JSON.stringify(c).slice(0, 80)}`);
}
if (problems.length) { console.log(`PROBLEMS:\n - ${problems.join('\n - ')}`); process.exit(1); }
const head = text.slice(0, start).replace(/\/\/ WALKS CHANGED[^\n]*\n(\/\/   [^\n]*\n)*/g, '');
const added = `// WALKS CHANGED by rulings (tools/change-walks.mjs, from tools/walk-changes.json): they stay provisional.\n${said.map(s => `//   ${s}\n`).join('')}`;
writeFileSync(file, `${head}${added}export const VISITS = Object.freeze(${JSON.stringify(data)});\n`);
console.log(said.join('\n'));
