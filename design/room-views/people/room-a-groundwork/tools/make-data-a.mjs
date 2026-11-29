// Room A groundwork: writes the people module's data for Room A (module/room-a-views/visits-a.mjs) from the Rooms
// builder's camera reports (plan page, reports version 2), in the shape Room B's visits data has, so the same camera,
// walker and station code reads it.
//   - Each view's camera on three stages: 390 x 653, 402 x 551 (the owner's phone, 402 x 742) and 430 x 741.
//   - Each person in a view as the report has them: spot, facing, the angle they are seen at, depth, the two light bars.
//   - Walks to the capsule's standing place along PROVISIONAL paths (no visits sheet exists for Room A yet): the
//     report's way-in points, joined by straight lines. The light bars along a walk are worked out here as the reports
//     work them out for a station (27 equal points a bar, from the chest 1.2 m up), and checked against the reports.
// Usage: node make-data-a.mjs <folder with camera-report-A..E.json> <out .mjs> <record .json>
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const [dir, out, record] = process.argv.slice(2);
const VIEWS = ['A', 'B', 'C', 'D', 'E'];
const PHONES = ['390x844', '402x742', '430x932'];
const rad = d => (d * Math.PI) / 180, deg = r => (r * 180) / Math.PI;
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
const around = d => ((((d + 180) % 360) + 360) % 360) - 180;
const bearing = (from, to) => deg(Math.atan2(to[0] - from[0], to[1] - from[1]));
const CHEST = 1.2;

const texts = Object.fromEntries(VIEWS.map(v => [v, readFileSync(join(dir, `camera-report-${v}.json`), 'utf8')]));
const reports = Object.fromEntries(VIEWS.map(v => [v, JSON.parse(texts[v])]));
const sha = createHash('sha256').update(VIEWS.map(v => texts[v]).join('\n')).digest('hex');

/** The two light bars on someone at a deck point, in a view's picture frame: as the reports' own method has it. */
function barsAt(rep, point) {
  const yaw = rep.camera.yawCompass, fwd = [Math.sin(rad(yaw)), Math.cos(rad(yaw))], right = [Math.cos(rad(yaw)), -Math.sin(rad(yaw))];
  const rows = rep.lamps.zM.map((z, i) => {
    let sum = 0;
    const mean = [0, 0, 0], half = rep.lamps.halfLengthM;
    for (let k = 0; k <= 26; k += 1) {
      const x = -half + (2 * half * k) / 26, d = [x - point[0], rep.lamps.heightM - CHEST, z - point[1]], len = Math.hypot(...d), w = 1 / (len * len);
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

const checks = [];
const views = {};
for (const v of VIEWS) {
  const rep = reports[v], at = rep.camera.at;
  const camera = {};
  for (const phone of PHONES) {
    const [w, h] = rep.camera.stagePx[phone], f = w / 2 / Math.tan(rad(rep.camera.acrossDeg / 2));
    camera[phone] = {C: at, yawDeg: rep.camera.yawCompass, f: r2(f), cx: w / 2, hy: r2(h / 2 - f * Math.tan(rad(rep.camera.downDeg))), stage: [w, h]};
  }
  const people = {};
  for (const [place, p] of Object.entries(rep.people)) {
    const mine = barsAt(rep, p.spot), theirs = [p.lights.northBar, p.lights.southBar];
    mine.forEach((lamp, i) => checks.push({view: v, name: p.name, lamp: lamp.name, azimuth: [lamp.azimuthDeg, theirs[i].azimuthDeg], elevation: [lamp.elevationDeg, theirs[i].elevationDeg], share: [lamp.share, theirs[i].share],
      agree: Math.abs(around(lamp.azimuthDeg - theirs[i].azimuthDeg)) <= 0.15 && Math.abs(lamp.elevationDeg - theirs[i].elevationDeg) <= 0.15 && Math.abs(lamp.share - theirs[i].share) <= 0.011}));
    people[p.crew] = {
      name: p.name, place, num: 'ABCDE'.indexOf(place) + 1, work: p.work, does: p.does, spot: p.spot, station: p.station, faces: p.bodyFacesCompass, seen: p.seenDeg, depthM: p.depthM, head: p.head,
      lamps: [{name: 'north bar', ...p.lights.northBar}, {name: 'south bar', ...p.lights.southBar}],
      box: {'390x844': p.box390x653, '402x742': p.box402x551, '430x932': p.box430x741},
    };
  }
  // The provisional walks: from the spot, by the report's way-in points, to the view's standing place.
  const visit = rep.capsuleVisit, way = visit.wayIn, eat = visit.standAt, walks = {};
  const via = {
    Vega: [[-0.45, way.roundTheHatchSouthAtZ], way.intoTheStrip],
    Atlas: [[1.35, way.roundTheHatchSouthAtZ]],
    Mira: [way.westOfEcho, way.intoTheStrip],
    Echo: [way.intoTheStrip],
    Lyra: [way.lyraRoundTheHatchNorth],
  };
  for (const [id, p] of Object.entries(people)) {
    const near = Math.hypot(p.spot[0] - eat[0], p.spot[1] - eat[1]) < 0.6;
    const points = [p.spot, ...(near ? [] : via[p.name]), eat];
    let length = 0;
    const legs = [];
    for (let i = 1; i < points.length; i += 1) { const a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); legs.push({a, b, from: length, len}); length += len; }
    const pointAt = m => { const leg = legs.find(l => m <= l.from + l.len + 1e-9) ?? legs[legs.length - 1], t = Math.min(1, Math.max(0, (m - leg.from) / leg.len)); return [leg.a[0] + (leg.b[0] - leg.a[0]) * t, leg.a[1] + (leg.b[1] - leg.a[1]) * t]; };
    const lamps = [];
    for (let m = 0; m < length + 0.25 - 1e-9; m += 0.25) { const atM = Math.min(m, length), point = pointAt(atM); lamps.push({atM: r2(atM), at: point.map(r3), lamps: barsAt(rep, point)}); }
    walks[id] = {who: p.name, provisional: true, points, lengthM: r2(length), firstWay: r1(bearing(points[0], points[1])), lamps};
  }
  views[v] = {
    // A person's number on a tag is their place's: A is 1, E is 5 (as Room B's page has it). The viewer's place is the view's own.
    viewer: rep.viewerCrew, viewerName: rep.viewer, viewerNum: 'ABCDE'.indexOf(v) + 1, outOfView: rep.outOfView.crew, outOfViewName: rep.outOfView.name, outOfViewNum: 'ABCDE'.indexOf(rep.outOfView.place) + 1, camera, people,
    eatAt: eat, eatFaces: visit.faceCompass, walks,
  };
}
const data = {
  source: 'camera-report-A..E.json (plan page, reports version 2)', sha256: sha, room: 'room-a', layout: reports.A.layout, version: reports.A.version,
  lights: reports.A.lamps, phones: PHONES, provisionalWalks: true, views,
};
writeFileSync(out, `// Written by tools/make-data-a.mjs from the Rooms builder's Room A camera reports: do not edit by hand.
// Source: camera-report-A..E.json, reports version ${reports.A.version}, sha256 of the five texts joined ${sha}.
// Room metres: x east, z north, y up from the deck; a deck point is [x, z]. Angles: 0 north, 90 east.
// A light's azimuth: 0 straight into the picture, +90 the picture's right, 180 toward the camera.
// THE WALKS ARE PROVISIONAL: Room A has no visits sheet yet. They join the reports' way-in points with straight lines.
// Room A groundwork: nothing here is in the repository.
export const VISITS = Object.freeze(${JSON.stringify(data)});
`);
writeFileSync(record, JSON.stringify({what: 'Room A groundwork: the two light bars worked out here for each person at their station, against the reports\' own numbers', sha256: sha, allAgree: checks.every(c => c.agree), checks}, null, 1));
console.log(`views ${VIEWS.join(', ')}; people ${Object.values(views).map(v => Object.keys(v.people).length).join(', ')}; bars agree with the reports: ${checks.every(c => c.agree) ? 'all' : 'NO'} (${checks.length} lamps)`);
for (const c of checks.filter(c => !c.agree)) console.log(' DIFFERS', JSON.stringify(c));
for (const v of VIEWS) for (const [id, w] of Object.entries(views[v].walks)) if (['Lyra', 'Vega'].includes(w.who)) console.log(` ${v} ${w.who.padEnd(5)} ${w.lengthM} m, first way ${w.firstWay}, ${w.points.map(p => `(${p.join(', ')})`).join(' > ')}`);
for (const phone of PHONES) console.log(` ${phone}: ${JSON.stringify(views.A.camera[phone])}`);
