// Where a walker's head changes kind along each walk of each view: the runs of drawings by the head they have, with
// the angle they are seen at. A run of one or two drawings between two runs of another head is a flip.
// Usage: node head-bands.mjs [record json]
import {writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
import {ROOM_B_CREW} from '../module/room-b-views/views.mjs';

const kindOf = d => d.head ?? (d.pose.head.kind === 'turned' ? 'turned' : d.pose.head.view === 'back' ? 'back' : 'face');
const out = {band: [100, 118], rows: [], flips: 0, inBand: {}};
for (const view of Object.keys(VISITS.views)) {
  for (const id of Object.keys(VISITS.views[view].walks)) {
    for (const way of ['there', 'back']) {
      const plan = planWalk(view, id, way), runs = [];
      plan.drawings.forEach((d, k) => {
        const kind = kindOf(d), last = runs[runs.length - 1];
        if (last && last.kind === kind) { last.to = k; last.angles.push(Math.round(d.seen)); last.shown += d.inFrame ? 1 : 0; }
        else runs.push({kind, from: k, to: k, angles: [Math.round(d.seen)], shown: d.inFrame ? 1 : 0});
        const a = Math.abs(d.seen);
        if (a > 100 && a <= 118 && d.inFrame) { const key = ROOM_B_CREW[id].name; out.inBand[key] ??= {}; out.inBand[key][view] = (out.inBand[key][view] ?? 0) + 1; }
      });
      const flips = runs.filter((r, i) => i > 0 && i < runs.length - 1 && r.to - r.from < 2 && runs[i - 1].kind === runs[i + 1].kind);
      out.flips += flips.length;
      out.rows.push({view, id, who: ROOM_B_CREW[id].name, way, runs: runs.map(r => ({kind: r.kind, from: r.from, to: r.to, shown: r.shown, first: r.angles[0], last: r.angles[r.angles.length - 1]})), flips: flips.length});
      if (process.argv[3] === 'all' || runs.length > 1) console.log(`${view} ${ROOM_B_CREW[id].name.padEnd(5)} ${way.padEnd(5)} ${runs.map(r => `${r.kind} ${r.from}-${r.to} (${r.angles[0]}° to ${r.angles[r.angles.length - 1]}°, ${r.shown} shown)`).join(' | ')}${flips.length ? '  FLIP' : ''}`);
    }
  }
}
console.log(`in the band 100° to 118° and in the frame: ${JSON.stringify(out.inBand)}; flips: ${out.flips}`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
