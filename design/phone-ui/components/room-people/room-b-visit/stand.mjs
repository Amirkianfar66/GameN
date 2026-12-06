// The crew's standing pose in three dimensions, and the two-bone reach (a leg to an ankle, an arm to a wrist).
// One skeleton serves all nine: a character's build changes how thick the figure is drawn (the crew's own BUILDS),
// not where its joints are, exactly as the game's rig has it.
//
// The body's frame is turn.mjs's: X to the person's right, Y up from the floor, Z the way the hips face, in drawing
// units (239.7 units are 1.72 m).
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {add3, sub3, mul3, dot3, unit3} from '../room-b-people/turn.mjs';

/** Bone lengths, as the accepted poses of Room B have them. */
export const BONES = Object.freeze({thigh: 49, shin: 39.5, upper: 30.5, fore: 29});

/** Standing square, the arms down by the sides. */
export const STAND = Object.freeze({
  pelvis: [0, 109, 0], hipR: [10.5, 107, 0], hipL: [-10.5, 107, 0],
  kR: [11, 58, 1.5], aR: [11.5, 18.5, 0], kL: [-11, 58, 1.5], aL: [-11.5, 18.5, 0],
  neck: [0, 168, 2],
  sR: [25, 159.8, 2], sL: [-25, 159.8, 2],
  eR: [28, 130, 0], wR: [27, 101.5, 4], eL: [-28, 130, 0], wL: [-27, 101.5, 4],
  handR: Object.freeze({type: 'open'}), handL: Object.freeze({type: 'open'}),
});

/** The joints of the upper body: what a bob, a lean or a breath moves together. */
export const UPPER = Object.freeze(['pelvis', 'hipR', 'hipL', 'neck', 'sR', 'sL', 'eR', 'eL', 'wR', 'wL']);

/**
 * A two-bone reach: from a root joint to a target with bones l1 and l2, the middle joint bent toward bend (a
 * direction; the part of it across the reach is used). A target out of reach is brought in along the line.
 * Returns {mid, end}.
 */
export function reach3(root, target, l1, l2, bend) {
  const v = sub3(target, root), dist = Math.hypot(v[0], v[1], v[2]) || 1;
  const d = Math.max(Math.abs(l1 - l2) + 0.5, Math.min(dist, l1 + l2 - 0.4));
  const u = mul3(v, 1 / dist);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const across = sub3(bend, mul3(u, dot3(bend, u)));
  const n = Math.hypot(across[0], across[1], across[2]) > 1e-6 ? unit3(across) : [0, 0, 1];
  return {mid: add3(add3(root, u, a), n, h), end: add3(root, u, d)};
}

/** A leg from its hip to an ankle: the knee bends forward, a little outward. side: 1 the right leg, -1 the left. */
export const legTo = (hip, ankle, side) => reach3(hip, ankle, BONES.thigh, BONES.shin, [0.12 * side, 0.1, 1]);

/** An arm from its shoulder to a wrist: the elbow bends back and outward unless bend says otherwise. */
export const armTo = (shoulder, wrist, side, bend = null) => reach3(shoulder, wrist, BONES.upper, BONES.fore, bend ?? [0.55 * side, -0.25, -1]);

/** A pose with some of its joints moved by a vector. */
export function shifted(pose, joints, by) {
  const out = {...pose};
  for (const joint of joints) if (pose[joint]) out[joint] = add3(pose[joint], by);
  return out;
}

/** Between two poses, joint by joint (t: 0 the first, 1 the second). What cannot be blended switches at the middle. */
export function between(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = {...(t < 0.5 ? a : b)};
  for (const [key, value] of Object.entries(a)) {
    const other = b[key];
    if (Array.isArray(value) && Array.isArray(other) && value.length === 3 && typeof value[0] === 'number') out[key] = [value[0] + (other[0] - value[0]) * t, value[1] + (other[1] - value[1]) * t, value[2] + (other[2] - value[2]) * t];
  }
  if (a.head && b.head) {
    const from = t < 0.5 ? a.head : b.head, mix = key => (a.head[key] ?? 0) + ((b.head[key] ?? 0) - (a.head[key] ?? 0)) * t;
    out.head = {...from, tilt: mix('tilt'), ...(a.head.from && b.head.from ? {from: [a.head.from[0] + (b.head.from[0] - a.head.from[0]) * t, a.head.from[1] + (b.head.from[1] - a.head.from[1]) * t]} : {})};
  }
  return out;
}

/**
 * A pose as a build carries it. A trunk wider than the regular one pushes the arms out, and a slimmer one lets them
 * hang closer: the elbow and the wrist move out (or in) so the arm hangs as clear of the body as a regular build's
 * arm does. So a build shows in the figure's outline, and not only in how thick its limbs are drawn. Without it a
 * heavy trunk widens under arms that hang where a regular figure's do, and is hidden by them.
 *
 * The elbow hangs beside the trunk between the waist and the ribs, and the wrist beside the thigh: each moves by how
 * much wider that part and the arm itself are than a regular build's (the crew's BUILDS and the rig's own radii).
 * The shoulders, the spine and the legs do not move: one skeleton still serves all nine, and a regular build is
 * carried exactly as the pose has it. keep: the sides ('R', 'L') whose hand is at something, and so stays there.
 */
export const CARRY = Object.freeze({
  regular: Object.freeze({torso: 0.98, arm: 0.94, leg: 0.95}),
  // Half the trunk's width beside the elbow, the arm's radius at the elbow and at the wrist, the thigh's radius: drawing units.
  trunk: 18.2, elbow: 6.8, wrist: 5.4, thigh: 12.4,
  // How much of that the arm moves by. At 0.6 a heavy and a slim figure, standing, are as much wider and narrower
  // than a regular one as the released crew's are (measured row by row on both drawings); at 1 a heavy one is wider.
  share: 0.6,
});
export function carried(pose, build, {keep = []} = {}) {
  const R = CARRY.regular, b = build ?? R;
  const arm = (b.arm ?? R.arm) - R.arm;
  const atElbow = CARRY.share * (CARRY.trunk * ((b.torso ?? R.torso) - R.torso) + CARRY.elbow * arm);
  const atWrist = CARRY.share * (CARRY.thigh * ((b.leg ?? R.leg) - R.leg) + CARRY.wrist * arm);
  if (Math.abs(atElbow) < 1e-9 && Math.abs(atWrist) < 1e-9) return pose;
  const out = {...pose};
  for (const [side, sign] of [['R', 1], ['L', -1]]) {
    const e = pose[`e${side}`], w = pose[`w${side}`];
    if (e) out[`e${side}`] = [e[0] + sign * atElbow, e[1], e[2]];
    if (w && !keep.includes(side)) out[`w${side}`] = [w[0] + sign * atWrist, w[1], w[2]];
  }
  return out;
}
