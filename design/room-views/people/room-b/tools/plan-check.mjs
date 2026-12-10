// The plans of every walk of every view, in numbers: how many drawings, the advance a drawing, how far the foot-hold
// moves the walker off the true path at most, and what is left of a planted foot's movement a drawing once the hold
// is spread to meet both ends (px on the 390 stage). Also draws one drawing of each to see that it draws, and how
// much markup a drawing is.
// Usage: node plan-check.mjs <record json> [view]
import {writeFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {VIEW_NAMES, cameraOf} from '../module/room-b-views/camera.mjs';
import {planWalk, drawWalkDrawing} from '../module/room-b-views/walker.mjs';

const [record, only] = process.argv.slice(2);
const rows = [];
for (const view of VIEW_NAMES) {
  if (only && view !== only) continue;
  const f = cameraOf(view).stage('390x844').f;
  for (const id of Object.keys(VISITS.views[view].walks)) {
    for (const way of ['there', 'back']) {
      const plan = planWalk(view, id, way);
      const off = plan.drawings.filter(d => d.inFrame).map(d => Math.hypot((d.at.nx - d.true.nx) * f, (d.at.ny - d.true.ny) * f));
      if (!off.length) off.push(0);
      const mid = Math.floor(plan.drawings.length / 2), drawn = drawWalkDrawing(plan, mid, {art: {ref: 'art'}});
      const row = {view, id, who: plan.name, way, tied: plan.tied, drawings: plan.drawings.length, advance: Math.round(plan.advance * 100) / 100, offPathPx: Math.round(Math.max(...off) * 10) / 10,
        slidePx: [Math.round(plan.slide.nx * f * 100) / 100, Math.round(plan.slide.ny * f * 100) / 100], figureKB: Math.round((drawn.figure.defs.length + drawn.figure.body.length) / 1024), shadowKB: Math.round((drawn.shadow.defs.length + drawn.shadow.body.length) / 1024)};
      rows.push(row);
      console.log(`${view} ${row.who.padEnd(6)} ${way.padEnd(5)} ${String(row.drawings).padStart(2)} drawings, tied at ${row.tied.padEnd(27)}, advance ${row.advance}, off the path in the frame at most ${row.offPathPx} px, slide a drawing ${row.slidePx.join(' / ')} px, a drawing ${row.figureKB} + ${row.shadowKB} KB`);
    }
  }
}
writeFileSync(record, JSON.stringify({what: 'every walk as planned; px on the 390 stage', rows}, null, 1));
const worst = rows.reduce((m, r) => Math.max(m, ...r.slidePx), 0);
console.log(`worst slide a drawing: ${worst} px`);
