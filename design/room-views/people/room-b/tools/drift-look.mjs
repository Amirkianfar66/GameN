// One walk's drawings in numbers: where each is drawn against where the listed path has it (px on the 390 stage, and
// metres in the room), to see what the foot-hold does.
// Usage: node drift-look.mjs <view> <crew id> [way]
import {cameraOf} from '../module/room-b-views/camera.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';

const [view, id, way = 'there'] = process.argv.slice(2);
const plan = planWalk(view, id, way), f = cameraOf(view).stage('390x844').f, st = cameraOf(view).stage('390x844');
console.log(`${view} ${plan.name} ${way}: ${plan.drawings.length} drawings, tied at ${plan.tied}`);
plan.drawings.forEach((d, k) => {
  const dx = (d.at.nx - d.true.nx) * f, dy = (d.at.ny - d.true.ny) * f;
  const room = Math.hypot(d.drawnPoint[0] - d.point[0], d.drawnPoint[1] - d.point[1]);
  console.log(`${String(k).padStart(2)} ${String(d.drawing).padEnd(5)} m ${d.m.toFixed(2)} seen ${d.seen.toFixed(0).padStart(4)} depth ${d.depth.toFixed(2)} x ${(st.cx + f * d.at.nx).toFixed(0).padStart(5)} y ${(st.hy + f * d.at.ny).toFixed(0).padStart(5)} ${d.inFrame ? 'in ' : 'out'} off ${dx.toFixed(1).padStart(6)} ${dy.toFixed(1).padStart(6)} px, room ${room.toFixed(2)} m, drawn depth ${d.drawnDepth.toFixed(2)}`);
});
