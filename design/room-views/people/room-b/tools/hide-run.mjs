// What hides a walker, drawing by drawing, by the drawn feet and by the listed point: for seeing whether a
// disagreement is a change that comes a drawing early or late, or a flicker.
// Usage: node hide-run.mjs <view> <geo json> <occlusion json> <crew id> <way> <from> <to>
import {readFileSync} from 'node:fs';
import {cameraOf} from '../module/room-b-views/camera.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
import {furnitureOf} from '../module/room-b-views/furniture.mjs';
const [view, geoFile, occlusionFile, id, way, fromArg, toArg] = process.argv.slice(2);
const occlusion = JSON.parse(readFileSync(occlusionFile, 'utf8'));
const painted = [...new Set([...(occlusion.bands ?? []), ...(occlusion.capsuleBands ?? [])].flatMap(b => b.stations ?? []))];
const cam = cameraOf(view), furn = furnitureOf(JSON.parse(readFileSync(geoFile, 'utf8')), cam, {painted}), st = cam.stage('390x844');
const r2 = n => Math.round(n * 100) / 100;
const hides = (at, unit, depth) => {
  const box = [at.nx - 40 * unit, at.ny - 243 * unit, at.nx + 40 * unit, at.ny + 3 * unit];
  return furn.nearer(depth).map(({outline, label}) => {
    const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
    const w = Math.min(box[2], Math.max(...xs)) - Math.max(box[0], Math.min(...xs)), h = Math.min(box[3], Math.max(...ys)) - Math.max(box[1], Math.min(...ys));
    return {label, w: r2(w * st.f), h: r2(h * st.f)};
  }).filter(s => s.w > 2 && s.h > 2);
};
const plan = planWalk(view, id, way);
plan.drawings.forEach((d, k) => {
  if (k + 1 < Number(fromArg) || k + 1 > Number(toArg)) return;
  const drawn = hides(d.at, d.at.unit, d.drawnDepth), listed = hides(d.true, d.true.unit, d.depth);
  console.log(way, String(k + 1).padStart(3), 'm', r2(d.m), d.inFrame ? 'in ' : 'out', 'depth drawn', r2(d.drawnDepth), 'listed', r2(d.depth), '| drawn:', drawn.map(s => `${s.label} ${s.w}x${s.h}`).join(', ') || '-', '| listed:', listed.map(s => `${s.label} ${s.w}x${s.h}`).join(', ') || '-');
});
