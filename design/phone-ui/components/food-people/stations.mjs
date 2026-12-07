// The two places of the Food Task's default layout, and what a person does at each, held in three dimensions as room
// people's poses are (room-people/room-b-people/turn.mjs): X to the person's right, Y up from the floor, Z the way the
// hips face, in drawing units (239.7 units are 1.72 m). Any of the nine takes either place: one skeleton serves all
// nine, and a character's build changes how thick the figure is drawn, not where its joints are (room-b-visit/stand.mjs).
//
//   panel: the Panel player stands beside the console in the bay, clear of it, the console at the right hand and a
//     little ahead (the Food page's default layout: world.mjs). For Release and for Lock the near (right) hand reaches
//     to the console's top: the same reach for both, as the other phone sees it (the outcome shows the rest).
//   winch: the Winch player sits in the cab with a lever under each hand. Hold pushes the levers; letting go brings
//     them back.
//
// Each place has the poses its moments need (pose names below), all from the same standing or seated skeleton. A pose
// comes only from the place and from what the player does there, never from a role. The standing body is the same in
// every pose of the panel (only the arms change), so it is one picture; the seated body leans with Hold and the brace.
//
// The Food Task's people are drawn larger than the room (the page's Larger size, which the owner approved): the
// console and the levers are placed here at the height they have against a person of that size, so the hands meet
// them. Where they stand comes from the Food builder's page (CONSOLE and LEVERS are to be checked against it).

import {STAND, BONES, reach3, UNITS_PER_METRE as U} from './rig.mjs';
import {consoleReach} from './world.mjs';

const m = metres => metres * U;
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The Larger size the owner approved: how many times true size each place's person is drawn on the Food page. */
export const LARGER = Object.freeze({panel: 1.7, winch: 1.6});

/**
 * Where the Panel player's near hand meets the console's top, from the Food page's default layout (world.mjs), in the
 * player's own frame at true size. The wrist sits a little above and behind the fingers on the top.
 */
export const CONSOLE = Object.freeze({
  touch: Object.freeze(consoleReach(U)),
  wrist: Object.freeze(add3(consoleReach(U), [0, 6, -4])),
});

/** The Winch player's seat and levers in the cab: the seat 0.5 m up, a lever grip under each hand at the lap, ahead of the hips. */
export const LEVERS = Object.freeze({
  seat: 70,
  right: Object.freeze([16, 84, 33]), left: Object.freeze([-16, 84, 33]),
  /** How far Hold pushes a lever's grip: forward and down. */
  push: Object.freeze([0, -6, 7]),
});

/** The arm from a shoulder to a wrist, the elbow bent out and back as the rig's own reaches bend it. */
const armTo = (shoulder, wrist, side, bend = null) => reach3(shoulder, wrist, BONES.upper, BONES.fore, bend ?? [0.55 * side, -0.25, -1]);

// ---------- The Panel player, standing ----------

/**
 * Standing beside the console. lean: the upper body toward the console (to the right); bow: forward and a little
 * down, as a reach to the low console needs; shrug: the shoulders up (the flinch and the brace). right and left:
 * {wrist, hand, bend} for an arm that does not hang.
 */
function standing({right = null, left = null, lean = 0, bow = 0, shrug = 0} = {}) {
  const p = structuredClone(STAND);
  for (const j of ['neck', 'sR', 'sL', 'eR', 'eL', 'wR', 'wL']) p[j] = add3(p[j], [lean, -0.25 * bow, bow]);
  for (const j of ['sR', 'sL', 'eR', 'eL', 'wR', 'wL']) p[j] = add3(p[j], [0, shrug, 0]);
  if (right) {
    const a = armTo(p.sR, right.wrist, 1, right.bend ?? [0.7, 0.1, -0.7]);
    Object.assign(p, {eR: a.mid, wR: a.end, handR: right.hand});
  }
  if (left) {
    const a = armTo(p.sL, left.wrist, -1, left.bend ?? [-0.7, 0.1, -0.7]);
    Object.assign(p, {eL: a.mid, wL: a.end, handL: left.hand});
  }
  return p;
}

/** The shoulders' rise in the flinch and the brace (drawing units). */
export const SHRUG = 4;

const PANEL_POSES = {
  /** At rest: clear of the console, the arms hanging. */
  rest: () => standing(),
  /** The reach for Release or Lock: the near hand flat on the console's top, the body bowing a little toward it. */
  reach: () => standing({lean: 2, bow: 8, right: {wrist: CONSOLE.wrist, hand: {type: 'flat'}, bend: [0.8, 0.2, -0.4]}}),
  /** The shoulders up, the arms hanging (the flinch). */
  shrug: () => standing({shrug: SHRUG}),
  /**
   * The brace (the Lead's rulings of 7 December 2026): the near forearm across the face from the nose to the mouth,
   * its elbow below it before the chest; the far hand up beside the head; the shoulders up. The head goes down and
   * away, eyes shut (motion.mjs).
   */
  brace: () => standing({
    shrug: SHRUG,
    // Seen from 40 degrees above, a forearm before the face shows lower than it is: it is raised and brought in to
    // the face, so in the cab's picture it covers from the nose to the mouth and the shut eyes still show (the Lead's
    // change of 7 December 2026, 20:58 UTC).
    right: {wrist: [-6, 201, 10], hand: {type: 'open'}, bend: [1, -0.4, 0.5]},
    left: {wrist: [-25, 197, 11], hand: {type: 'open'}, bend: [-0.3, -1, 0.6]},
  }),
};

// ---------- The Winch player, seated ----------

/** Seated as room people's seated figures sit (room-a-views/stations-a.mjs), a hand on each lever's grip. */
function seated({pushed = 0, brace = false, lean = 0} = {}) {
  const hipY = LEVERS.seat, pelvis = [0, hipY + 2, 0], hipR = [10.5, hipY, 0], hipL = [-10.5, hipY, 0];
  const aR = [9.5, 21, 19], aL = [-9.5, 21, 21];
  const legR = reach3(hipR, aR, BONES.thigh, BONES.shin, [0.02, 1, 0.5]), legL = reach3(hipL, aL, BONES.thigh, BONES.shin, [-0.02, 1, 0.5]);
  // Leaning back in the seat (lean > 0) or forward over the levers (lean < 0).
  const neck = [0, hipY + 59.6, 6.5 - lean], sR = [25, neck[1] - 8.2, neck[2] - 0.6], sL = [-25, neck[1] - 8.2, neck[2] - 0.6];
  const grip = side => lerp3(side, add3(side, LEVERS.push), pushed);
  let armR, armL, handR = {type: 'fist'}, handL = {type: 'fist'};
  if (brace) {
    // Both forearms up before the face, the elbows down, the hands open.
    // Seen from below, a hand before the face shows higher than it is: the wrists sit at the chin, so the forearms cover the face.
    armR = armTo(sR, [12, neck[1] + 11, neck[2] + 24], 1, [0.3, -1, 0.4]);
    armL = armTo(sL, [-12, neck[1] + 11, neck[2] + 24], -1, [-0.3, -1, 0.4]);
    handR = {type: 'open'}; handL = {type: 'open'};
  } else {
    armR = armTo(sR, grip(LEVERS.right), 1, [0.75, -0.6, -0.5]);
    armL = armTo(sL, grip(LEVERS.left), -1, [-0.75, -0.6, -0.5]);
  }
  return {
    pelvis, hipR, hipL, kR: legR.mid, aR: legR.end, kL: legL.mid, aL: legL.end, neck, sR, sL,
    eR: armR.mid, wR: armR.end, eL: armL.mid, wL: armL.end, handR, handL,
  };
}

const WINCH_POSES = {
  /** At rest: a hand on each grip. */
  rest: () => seated(),
  /** Hold: the grips pushed forward and down. */
  hold: () => seated({pushed: 1, lean: -2}),
  /** The brace (the Lead's ruling of 7 December 2026): both forearms up, the elbows down, pressed back into the seat. */
  brace: () => seated({brace: true, lean: 8}),
};

/**
 * The places: where each is lit (light.mjs), the frame of its person's own anchor (feet on the floor, or the seat),
 * the Larger size, and each pose of the place by name.
 */
export const STATIONS = Object.freeze({
  panel: Object.freeze({place: 'bay', larger: LARGER.panel, anchor: 'feet', poses: Object.freeze(PANEL_POSES), presses: Object.freeze(['release', 'lock'])}),
  winch: Object.freeze({place: 'cab', larger: LARGER.winch, anchor: 'seat', poses: Object.freeze(WINCH_POSES), presses: Object.freeze(['hold'])}),
});

/** Halfway between two poses: every joint at its midpoint, the hands as the second pose has them (an in-between). */
function between(from, to, k = 0.5) {
  const out = structuredClone(to);
  for (const [j, v] of Object.entries(to)) {
    const w = from[j];
    if (Array.isArray(v) && Array.isArray(w) && v.length === 3) out[j] = v.map((x, i) => w[i] + (x - w[i]) * k);
  }
  return out;
}

/**
 * A place's pose by name: a fresh copy, so a caller may change it. A name ending in '-in' is the in-between on the
 * way from rest to that pose ('reach-in', 'hold-in', 'brace-in'), drawn so a press or a brace moves in two steps.
 */
export function poseOf(station, name) {
  const s = STATIONS[station];
  if (!s) throw new Error(`Not a place of the Food Task: ${station}`);
  const base = name.endsWith('-in') ? name.slice(0, -3) : name, make = s.poses[base];
  if (!make || base === 'rest' && name !== 'rest') throw new Error(`Not a pose of ${station}: ${name}`);
  return base === name ? make() : between(s.poses.rest(), make());
}
