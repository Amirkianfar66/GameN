// Which drawings' heads changed against a record made before (head-bands.mjs's), by what the pose asks for.
// Usage: node head-diff.mjs <before json>
import {readFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
import {ROOM_B_CREW} from '../module/room-b-views/views.mjs';
const before = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const kindOf = d => (d.pose.head.kind === 'turned' ? 'turned' : d.pose.head.view === 'back' ? 'back' : 'face');
let changed = 0;
for (const row of before.rows) {
  const plan = planWalk(row.view, row.id, row.way), was = [];
  for (const r of row.runs) for (let k = r.from; k <= r.to; k += 1) was[k] = r.kind;
  const diff = plan.drawings.map((d, k) => ({k, was: was[k], now: kindOf(d), seen: Math.round(d.seen), shown: d.inFrame})).filter(x => x.was !== x.now);
  if (diff.length) { changed += diff.length; console.log(`${row.view} ${ROOM_B_CREW[row.id].name.padEnd(5)} ${row.way.padEnd(5)} ${diff.map(x => `${x.k}: ${x.was} to ${x.now} at ${x.seen}°${x.shown ? '' : ' (not in the frame)'}`).join('; ')}`); }
}
console.log(`${changed} drawings changed`);
