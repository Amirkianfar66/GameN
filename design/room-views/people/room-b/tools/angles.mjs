// How each walker is seen along each view's walks: at every drawing's place (a drawing every 16 units, twelve a
// second), the angle round the walker, the camera's depth, where the middle of the body and the head are on the 390
// stage, and whether the head is in the frame. Tells which head each stretch needs, and where a walker is side-on.
// Usage: node angles.mjs <record json> [view]
import {writeFileSync} from 'node:fs';
import {UNITS_PER_METRE as U} from '../module/room-b-people/turn.mjs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {cameraOf, walkOf, VIEW_NAMES} from '../module/room-b-views/camera.mjs';

const [record, only] = process.argv.slice(2);
const STEP = 16 / U, PHONE = '390x844', HEAD_Y = 1.6, HEAD_HALF = 0.11, BODY_HALF = 0.24;
const out = {}, summary = [];
const band = a => { const x = Math.abs(a); return x <= 65 ? 'three-quarter' : x < 118 ? 'side' : 'back'; };
for (const view of VIEW_NAMES) {
  if (only && view !== only) continue;
  const cam = cameraOf(view), st = cam.stage(PHONE);
  out[view] = {};
  console.log(`\n===== view ${view}: camera at ${cam.at.map(n => n.toFixed(2)).join(', ')}, looking ${cam.yawDeg}°; eating spot ${VISITS.views[view].eatAt.join(', ')}`);
  for (const id of Object.keys(VISITS.views[view].walks)) {
    const walk = walkOf(view, id), rows = {there: [], back: []};
    for (const way of ['there', 'back']) {
      const path = walk[way];
      for (let m = 0; m <= path.length + 1e-6; m += STEP) {
        const {point, way: faces} = path.at(m), seen = cam.seenAngle(point, faces), feet = cam.onStage(PHONE, point, 0), head = cam.onStage(PHONE, point, HEAD_Y);
        const depth = feet.depth, px = st.f / depth;
        const headIn = depth > 0.2 && head.x + HEAD_HALF * px > 0 && head.x - HEAD_HALF * px < st.width && head.y > -20 && head.y < st.height;
        const bodyIn = depth > 0.2 && feet.x + BODY_HALF * px > 0 && feet.x - BODY_HALF * px < st.width;
        rows[way].push({m: Math.round(m * 100) / 100, seen: Math.round(seen * 10) / 10, depth: Math.round(depth * 100) / 100, x: Math.round(feet.x), feetY: Math.round(feet.y), headIn, bodyIn, headPx: Math.round(0.23 * px), band: band(seen)});
      }
    }
    out[view][id] = rows;
    for (const way of ['there', 'back']) {
      const seenRows = rows[way].filter(r => r.headIn);
      if (!seenRows.length) { console.log(`  ${walk.who.padEnd(6)} ${way.padEnd(5)}: the head never in the frame`); continue; }
      const runs = [];
      for (const r of seenRows) { const last = runs[runs.length - 1]; if (last && last.band === r.band && r.m - last.to < STEP * 1.5) { last.to = r.m; last.rows.push(r); } else runs.push({band: r.band, from: r.m, to: r.m, rows: [r]}); }
      const text = runs.map(run => `${run.band} ${run.rows[0].seen}°→${run.rows[run.rows.length - 1].seen}° (${run.rows.length} drawings, ${run.from}–${run.to} m, depth ${Math.min(...run.rows.map(r => r.depth))}–${Math.max(...run.rows.map(r => r.depth))} m, head ${Math.max(...run.rows.map(r => r.headPx))} px)`).join(' | ');
      summary.push(...runs.map(run => ({view, id, who: walk.who, way, band: run.band, from: run.rows[0].seen, to: run.rows[run.rows.length - 1].seen, drawings: run.rows.length, depthMin: Math.min(...run.rows.map(r => r.depth)), depthMax: Math.max(...run.rows.map(r => r.depth)), headPx: Math.max(...run.rows.map(r => r.headPx))})));
      console.log(`  ${walk.who.padEnd(6)} ${way.padEnd(5)}: ${text}`);
    }
  }
}
writeFileSync(record, JSON.stringify({what: 'each walk of visits-A1 through each view\u2019s camera, a drawing every 16 units (twelve a second), on the 390 stage; a run is drawings running with the head in the frame and one kind of head (three-quarter up to 65 degrees round, side 65 to 118, back beyond)', runs: summary, rows: out}, null, 1));
