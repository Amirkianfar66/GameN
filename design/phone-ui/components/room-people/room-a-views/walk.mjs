// offAxis, the view of a person who stands off the camera's own line: lines 21 and 97 to 117 of #403's
// room-b/module/room-b-visit/walk.mjs, as they are. The walk itself is the second version's, and is not ported.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

const rad = d => (d * Math.PI) / 180;

/**
 * A view of a person who stands off the camera's own line of sight. turn.mjs's view measures nearer and farther along
 * the line from the camera to the person, which is the camera's line only for a person in the middle of the picture.
 * How low a point of the deck shows depends on how far it is along the camera's own line; for a person off to one
 * side that is a line turned from theirs by the angle they stand off it. This gives the view that measure, and
 * leaves the rest as it was: where things are across the picture, what is seen and what is hidden.
 * With it a walk drawn for the middle of its stretch has its planted foot still there, not only nearly.
 * off: degrees off the camera's line (to the picture's right is positive). The view is changed and returned.
 */
export function offAxis(view, off = 0) {
  if (!off || !Number.isFinite(view.distance)) return view;
  const b = rad(off), along = view.distance * Math.cos(b), sa = Math.sin(rad(view.degrees) - b), ca = Math.cos(rad(view.degrees) - b);
  // Where the person's own middle line and the camera's eye level are in the picture: nothing moves there.
  const [ax, level] = view.p2([0, view.eye, 0]), eye = view.eye;
  view.off = off;
  view.p2 = P => {
    const q = along / (along - Math.min(P[0] * sa + P[2] * ca, along * 0.8));
    return [ax + (P[0] * view.c - P[2] * view.s) * q, level + (eye - P[1]) * q];
  };
  return view;
}
