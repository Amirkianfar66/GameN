// placeInFrame, a place of the stage taken back into a person's own frame: lines 77 to 88 of #403's
// room-a-view-a/module/room-b-views/at-capsule.mjs, as they are, with the two names they read. The visit at the
// food unit itself is the second version's, and is not ported.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

import {EYE} from '../room-b-people/turn.mjs';
import {VIEW} from '../room-b-people/draw.mjs';

/**
 * A place of the stage taken back into a visitor's own frame. view2: the visitor's view (viewed().view). at: where
 * the visitor stands on a stage of focal length 1 ({nx, ny, unit}). place: [nx, ny] on that stage. toward: how far
 * the place is toward the camera from the visitor's own point, along the camera's line (drawing units).
 * Returns [right, up, ahead] in drawing units.
 */
export function placeInFrame(view2, at, [nx, ny], toward) {
  const xr = VIEW.anchor[0] - (nx - at.nx) / at.unit, yr = VIEW.anchor[1] + (ny - at.ny) / at.unit;
  const b = ((view2.off ?? 0) * Math.PI) / 180, a = (view2.degrees * Math.PI) / 180, sa = Math.sin(a - b), ca = Math.cos(a - b);
  const along = view2.distance * Math.cos(b), q = along / (along - toward), across = (xr - VIEW.anchor[0]) / q, det = view2.c * ca + view2.s * sa;
  return [(across * ca + view2.s * toward) / det, EYE - (yr - (VIEW.anchor[1] - EYE)) / q, (-across * sa + view2.c * toward) / det];
}
