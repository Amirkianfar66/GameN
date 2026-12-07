// The camera a Food Task person is seen through: room people's rig (room-people/room-b-people/turn.mjs) draws a person
// as a level camera at 1.6 m sees them, and the Food Task's cameras are not level. The Winch player's cab looks down
// at the bay (about 36 degrees), and the Panel player at the console looks up at the cab (about 28 degrees). This is
// the rig's own view (turn.mjs makeView) with the camera's pitch added: a pinhole at the camera's true angle round the
// person and above or below them, so the same three-dimensional poses, suits and approved heads are drawn as that
// camera sees them. The approved head is drawn as it is, on the neck (the Lead's ruling of 7 December 2026: no new
// face, no redraw and no mirror).
//
// The body's frame is turn.mjs's: X to the person's right, Y up from the floor, Z the way the hips face, in drawing
// units (239.7 units are 1.72 m). The picture's frame is the rig's: the floor at y 233 and a place's anchor at x 62
// for the feet's floor point, so a person drawn here sits in a slot exactly where the rig's own drawings do.

import {FRAME} from './rig.mjs';

const rad = d => (d * Math.PI) / 180;
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A view of a person through a camera at yawDeg round them (0 their front, 90 their right side, 180 their back) and
 * pitchDeg above them (positive: the camera above, looking down; negative: below, looking up), distance units from
 * the pivot (a point of the body: where the camera looks). distance Infinity draws without perspective.
 *
 * The same interface as turn.mjs makeView, so turn.mjs skeleton and drawTurned draw through it unchanged:
 *   degrees, c, s: the yaw and its cosine and sine;
 *   cam: the unit direction from the person toward the camera, in the body's frame (what faces the camera);
 *   p2(P): a body point's place in the picture (the feet's floor point always at the anchor);
 *   depth(P): how far a body point is toward the camera; distance; at: the camera's place; eye: its height.
 * Also pitch, the camera's pitch in degrees, and toCamera(P): the vector from a body point to the camera.
 */
export function pitchedView(yawDeg, pitchDeg, {distance = Infinity, pivot = [0, 120, 0]} = {}) {
  const c = Math.cos(rad(yawDeg)), s = Math.sin(rad(yawDeg)), cp = Math.cos(rad(pitchDeg)), sp = Math.sin(rad(pitchDeg));
  const toCam = [s * cp, sp, c * cp], right = [c, 0, -s], up = [-s * sp, cp, -c * sp];
  const near = Number.isFinite(distance);
  const raw = P => {
    const d = [P[0] - pivot[0], P[1] - pivot[1], P[2] - pivot[2]];
    // A point nearer the camera than a fifth of the distance is held there: nothing of a person comes that close.
    const k = near ? distance / Math.max(distance - dot3(d, toCam), distance * 0.2) : 1;
    return [dot3(d, right) * k, dot3(d, up) * k];
  };
  const [ax, floor] = FRAME.anchor, origin = raw([0, 0, 0]);
  const p2 = P => { const r = raw(P); return [ax + (r[0] - origin[0]), floor - (r[1] - origin[1])]; };
  const at = near ? [pivot[0] + toCam[0] * distance, pivot[1] + toCam[1] * distance, pivot[2] + toCam[2] * distance] : [toCam[0] * 1e6, toCam[1] * 1e6, toCam[2] * 1e6];
  return {
    degrees: yawDeg, pitch: pitchDeg, c, s, cam: toCam, p2, distance, at, eye: at[1],
    depth: P => dot3(P, toCam),
    toCamera: P => [at[0] - P[0], at[1] - P[1], at[2] - P[2]],
  };
}
