// A view that shows the capsule: what a visitor does at it, checked from the plan itself, for every visitor and kind.
//   - the visitor stands on the walk's own last point all the while (no jump into the eating pose);
//   - the turns on the spot, to the capsule and away from it: the most a drawing turns by;
//   - the hand is where the picture paints the hatch: how far the hand's grip is from the painted handle when it
//     takes it, from the handle's place with the hatch up, and from the tray when it reaches in (px on 390 x 844);
//   - the hatch, the portion and the wrapper, in the order ship-life has them; and how long the visitor is there.
// Usage: node capsule-check.mjs <view> <scene json> <record json>
import {readFileSync, writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {cameraOf, around} from '../module/room-b-views/camera.mjs';
import {planWalk, DRAWING_MS} from '../module/room-b-views/walker.mjs';
import {planVisit, atCapsuleMs, LONG_WALK_M} from '../module/room-b-views/visit-plan.mjs';
import {hatchPlaces} from '../module/room-b-views/capsule-parts.mjs';
import {ROOM_B_CREW, ROOM_VIEWS} from '../module/room-b-views/views.mjs';
import {VIEW} from '../module/room-b-people/draw.mjs';

const [view, sceneFile, record] = process.argv.slice(2);
const scene = JSON.parse(readFileSync(sceneFile, 'utf8')), cam = cameraOf(view), st = cam.stage('390x844'), spec = ROOM_VIEWS[view];
const hatch = scene.phones['390x844'].capsule.hatch.map(([x, y]) => [(x - st.cx) / st.f, (y - st.hy) / st.f]), capsule = {front: spec.capsule.front, hatch}, places = hatchPlaces(hatch);
const r2 = n => Math.round(n * 100) / 100, out = {view, what: 'a visitor at the capsule, from the plan', rows: []};
// Where the working hand's grip is on the stage (focal 1): past the wrist, along the forearm.
const gripOf = e => {
  const p = e.v.pose, w = p.wR, el = p.eR, l = Math.hypot(w[0] - el[0], w[1] - el[1], w[2] - el[2]) || 1, g = [w[0] + ((w[0] - el[0]) / l) * 7.5, w[1] + ((w[1] - el[1]) / l) * 7.5, w[2] + ((w[2] - el[2]) / l) * 7.5];
  const [xr, yr] = e.v.view.p2(g);
  return [e.at.nx - e.at.unit * (xr - VIEW.anchor[0]), e.at.ny + e.at.unit * (yr - VIEW.anchor[1])];
};
const px = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * st.f;
for (const id of Object.keys(VISITS.views[view].walks).sort((a, b) => ROOM_B_CREW[a].num - ROOM_B_CREW[b].num)) {
  const walker = {view, id, plans: {there: planWalk(view, id, 'there'), back: planWalk(view, id, 'back')}}, station = spec.stations?.[id] ?? null;
  for (const kind of ['stocked', 'brief', 'empty']) {
    const visit = planVisit(walker, station, kind, capsule), at = visit.frames.filter(f => f.part === 'at'), first = visit.frames.findIndex(f => f.part === 'at');
    const join = walker.plans.there.drawings[walker.plans.there.drawings.length - 1], leave = walker.plans.back.drawings[0];
    // The feet: every drawing at the capsule stands where the walk ended.
    const moved = Math.max(...at.map(f => Math.hypot(f.entry.at.nx - join.at.nx, f.entry.at.ny - join.at.ny) * st.f));
    // The turns: from the walk's last drawing through the stay to the walk back's first.
    const faces = [join.faces, ...at.map(f => f.entry.faces), leave.faces], steps = faces.slice(1).map((f, i) => Math.abs(around(f - faces[i])));
    const turnIn = Math.abs(around(at[Math.min(at.length - 1, 5)].entry.faces - join.faces)), turnOut = Math.abs(around(leave.faces - at[Math.min(at.length - 1, 5)].entry.faces));
    // The hand at the painted places, at the end of the beats that put it there.
    const lastOf = label => { let k = -1; at.forEach((f, i) => { if (f.label === label) k = i; }); return k; };
    const opened = at.findIndex(f => f.capsule.open > 0.999), shutAgain = at.findIndex((f, i) => i > opened && f.capsule.open < 0.001);
    const grip = at.findIndex(f => f.capsule.open > 0.001) - 1;
    const handAt = {handle: grip >= 0 ? r2(px(gripOf(at[grip].entry), places.handleShut)) : null, handleUp: opened >= 0 ? r2(px(gripOf(at[opened].entry), places.handleOpen)) : null};
    const took = at.findIndex(f => !f.capsule.portion && f.capsule.open > 0.999);
    if (kind !== 'empty' && took >= 0) handAt.tray = r2(px(gripOf(at[took].entry), places.tray));
    const labels = [...new Set(at.map(f => f.label).filter(Boolean))];
    const row = {id, who: ROOM_B_CREW[id].name, kind, bites: kind === 'stocked' ? (walker.plans.there.length > LONG_WALK_M ? 1 : 2) : kind === 'brief' ? 1 : 0, drawings: at.length, distinct: new Set(at.map(f => f.entry)).size, seconds: r2((at.length * DRAWING_MS) / 1000), shipLifeMs: Math.round(atCapsuleMs(kind, {longWalk: walker.plans.there.length > LONG_WALK_M})),
      seen: Math.round(at[Math.min(at.length - 1, 5)].entry.seen), feetMovedPx: r2(moved), turnIn: Math.round(turnIn), turnOut: Math.round(turnOut), mostTurnADrawing: Math.round(Math.max(...steps)), handAt, hatchUpAt: opened, hatchShutAt: shutAgain, labels, visitDrawings: visit.frames.length, firstAt: first};
    out.rows.push(row);
    console.log(`${row.who.padEnd(5)} ${kind.padEnd(7)} ${String(row.drawings).padStart(2)} drawings (${row.distinct} different), ${row.seconds} s for ship-life's ${row.shipLifeMs} ms; seen ${row.seen}°; feet moved ${row.feetMovedPx} px; turns in ${row.turnIn}°, out ${row.turnOut}°, at most ${row.mostTurnADrawing}° a drawing; hand off the handle ${handAt.handle} px, off the raised handle ${handAt.handleUp} px${handAt.tray !== undefined ? `, off the tray ${handAt.tray} px` : ''}; hatch up at ${opened}, shut at ${shutAgain}; ${labels.join(' / ')}`);
  }
}
if (record) writeFileSync(record, JSON.stringify(out, null, 1));
