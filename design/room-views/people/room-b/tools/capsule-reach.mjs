// How far the painted hatch is from a visitor's shoulders at the listed eating spot of a view: the painted handle's
// place on the stage, taken back into the visitor's own frame. For working out the pose at the capsule.
// Usage: node capsule-reach.mjs <view> <scene.json>
import {readFileSync} from 'node:fs';
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {cameraOf, bearing, around} from '../module/room-b-views/camera.mjs';
import {UNITS_PER_METRE as U, EYE} from '../module/room-b-people/turn.mjs';
import {STAND} from '../module/room-b-visit/stand.mjs';
import {viewed} from '../module/room-b-visit/walk.mjs';
import {VIEW} from '../module/room-b-people/draw.mjs';

const [view, sceneFile] = process.argv.slice(2);
const scene = JSON.parse(readFileSync(sceneFile, 'utf8')), cam = cameraOf(view), spec = VISITS.views[view], eat = spec.eatAt;
const P = scene.phones['390x844'], st = cam.stage('390x844'), cap = P.capsule;
const norm = ([x, y]) => [(x - st.cx) / st.f, (y - st.hy) / st.f];
const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const [tl, tr, br, bl] = cap.hatch, top = mid(tl, tr), bottom = mid(bl, br), handle = mid(top, bottom, 0.88);
console.log('hatch on 390', JSON.stringify(cap.hatch), 'handle', handle.map(v => v.toFixed(1)));
// The other phone's hatch is the same on a stage of focal length 1.
const P2 = scene.phones['430x932'], st2 = cam.stage('430x932');
console.log('same on both phones (focal 1):', cap.hatch.map(norm).map(p => p.map(v => v.toFixed(4)).join(',')).join(' | '), 'vs', P2.capsule.hatch.map(([x, y]) => [(x - st2.cx) / st2.f, (y - st2.hy) / st2.f]).map(p => p.map(v => v.toFixed(4)).join(',')).join(' | '));
const s = cam.seen(eat), at = {nx: s.across / s.depth, ny: cam.eye / s.depth, unit: 1 / (s.depth * U)};
console.log('eat spot', eat, 'depth', s.depth.toFixed(3), 'feet on 390', (st.cx + st.f * at.nx).toFixed(1), (st.hy + st.f * at.ny).toFixed(1), 'px per unit', (st.f * at.unit).toFixed(4));
// The capsule's own geometry: where its hatch is in the room.
const unit = JSON.parse(readFileSync(new URL('../rooms/B-sheet/camera-report-B.json', import.meta.url), 'utf8')).capsule.units[0];
const front = [unit.front[0], unit.front[2]], depthOfFront = cam.seen(front).depth;
for (const [name, faces] of [['facing the hatch as built', bearing(eat, front)], ['facing 20 more to the left', bearing(eat, front) - 20]]) {
  const seen = cam.seenAngle(eat, faces), v = viewed({...STAND}, seen, {distance: cam.distanceOf(eat), off: cam.offOf(eat)}), view2 = v.view;
  // The handle's place in the rig's frame, and along the camera's line (toward the camera is positive): the built hatch's.
  const [hx, hy] = norm(handle), xr = VIEW.anchor[0] - (hx - at.nx) / at.unit, yr = VIEW.anchor[1] + (hy - at.ny) / at.unit;
  const w = (s.depth - depthOfFront) * U;
  const b = (view2.off ?? 0) * Math.PI / 180, a = seen * Math.PI / 180, sa = Math.sin(a - b), ca = Math.cos(a - b), along = view2.distance * Math.cos(b), q = along / (along - w);
  const Xs = (xr - VIEW.anchor[0]) / q, det = view2.c * ca + view2.s * sa;
  const T = [(Xs * ca + view2.s * w) / det, EYE - (yr - (VIEW.anchor[1] - EYE)) / q, (-Xs * sa + view2.c * w) / det];
  const back = view2.p2(T);
  const d = S => Math.hypot(T[0] - S[0], T[1] - S[1], T[2] - S[2]);
  console.log(`${name}: faces ${faces.toFixed(1)}, seen ${seen.toFixed(1)}; the painted handle in the visitor's frame [right, up, ahead] = ${T.map(v => v.toFixed(1))} (checks back to ${back.map(v => v.toFixed(1))} for ${xr.toFixed(1)}, ${yr.toFixed(1)}); from the right shoulder ${d(STAND.sR).toFixed(1)}, from the left ${d(STAND.sL).toFixed(1)} units; the built hatch front in the frame: ahead ${(Math.hypot(front[0] - eat[0], front[1] - eat[1]) * U).toFixed(1)} units, ${(unit.front[1] * U).toFixed(1)} up`);
}
