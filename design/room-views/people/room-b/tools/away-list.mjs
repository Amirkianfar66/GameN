// The drawings where a walker is going away at a slant: seen more than 100 and up to 118 degrees round (the approved
// face has given way to the back view, and the body is still nearly side-on), with the head in the frame on the 390
// stage. From the walks as planned (walker.mjs), for every view and walker.
// Usage: node away-list.mjs <record json>
import {writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {VIEW_NAMES, cameraOf} from '../module/room-b-views/camera.mjs';
import {planWalk, placeOn, FACE_UNTIL, headFor} from '../module/room-b-views/walker.mjs';

const [record] = process.argv.slice(2);
const PHONE = '390x844', rows = [];
for (const view of VIEW_NAMES) {
  const st = cameraOf(view).stage(PHONE);
  for (const id of Object.keys(VISITS.views[view].walks)) {
    for (const way of ['there', 'back']) {
      const plan = planWalk(view, id, way);
      plan.drawings.forEach((d, k) => {
        if (d.drawing === 'stand') return;
        const a = Math.abs(d.seen);
        if (a <= FACE_UNTIL || a > 118) return;
        const at = placeOn(view, PHONE, d.at), headY = at.feet[1] - at.unit * 214, headHalf = at.unit * 16;
        const headIn = at.feet[0] + headHalf > 0 && at.feet[0] - headHalf < st.width && headY > -headHalf && headY < st.height;
        if (!headIn) return;
        rows.push({view, id, who: plan.name, way, k, seen: Math.round(d.seen * 10) / 10, depth: Math.round(d.depth * 100) / 100, tall: Math.round(at.unit * 239.7), headPx: Math.round(at.unit * 32), feet: at.feet.map(n => Math.round(n)), head: headFor(id, d.seen).head.kind === 'turned' ? 'her own (accepted)' : 'the back view'});
      });
    }
  }
}
writeFileSync(record, JSON.stringify({what: 'walking drawings seen more than 100 and up to 118 degrees round, the head in the frame of the 390 stage', rows}, null, 1));
const by = {};
for (const r of rows) (by[r.who] ??= []).push(r);
for (const [who, list] of Object.entries(by)) {
  console.log(`${who}: ${list.length} drawings`);
  const runs = {};
  for (const r of list) (runs[`${r.view} ${r.way}`] ??= []).push(r);
  for (const [key, run] of Object.entries(runs)) console.log(`   view ${key.padEnd(8)} k ${run.map(r => r.k).join(',').padEnd(22)} seen ${run.map(r => r.seen).join(', ')}; ${run[0].depth}–${run[run.length - 1].depth} m; figure ${Math.min(...run.map(r => r.tall))}–${Math.max(...run.map(r => r.tall))} px tall; head ${run[0].head}`);
}
for (const id of ['c8']) if (!rows.some(r => r.id === id)) console.log('Mira: none in any view');
