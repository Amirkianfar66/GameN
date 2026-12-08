// Each view's walks as a record for the page: the listed length, the time the sheet's pace gives it, the drawings
// made of it and their time, how many of them show each way, and the bites a stocked visit has after it.
// Usage: node walk-times.mjs <view>[,<view>...] <record json>
import {writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
import {LONG_WALK_M} from '../module/room-b-views/visit-plan.mjs';
import {ROOM_B_CREW} from '../module/room-b-views/views.mjs';

const [viewsArg, record] = process.argv.slice(2);
const r2 = n => Math.round(n * 100) / 100, out = {paceMps: VISITS.walkPaceMps, longWalkM: LONG_WALK_M, views: {}};
for (const view of viewsArg.split(',')) {
  const v = VISITS.views[view];
  out.views[view] = {eatAt: v.eatAt, eatNote: v.eatNote, walks: Object.entries(v.walks).sort((a, b) => ROOM_B_CREW[a[0]].num - ROOM_B_CREW[b[0]].num).map(([id, walk]) => {
    const there = planWalk(view, id, 'there'), back = planWalk(view, id, 'back');
    const row = {id, who: ROOM_B_CREW[id].name, lengthM: walk.lengthM, sheetSeconds: r2(walk.lengthM / VISITS.walkPaceMps), drawings: there.drawings.length, seconds: r2(there.drawings.length / 12), shownThere: there.drawings.filter(d => d.inFrame).length, shownBack: back.drawings.filter(d => d.inFrame).length, bites: walk.lengthM > LONG_WALK_M ? 1 : 2, leaves: walk.sheet['390x844'].leaves};
    console.log(`${view} ${row.who.padEnd(5)} ${row.lengthM} m; the sheet's pace ${row.sheetSeconds} s; drawn ${row.drawings} drawings, ${row.seconds} s; in the frame ${row.shownThere} there, ${row.shownBack} back; bites ${row.bites}; leaves ${JSON.stringify(row.leaves)}`);
    return row;
  })};
}
if (record) writeFileSync(record, JSON.stringify(out, null, 1));
