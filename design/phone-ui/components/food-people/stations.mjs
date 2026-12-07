// The two places of the Food Task's default layout, and what a person does at each, held in three dimensions as room
// people's poses are (room-people/room-b-people/turn.mjs): X to the person's right, Y up from the floor, Z the way the
// hips face, in drawing units (239.7 units are 1.72 m). Any of the nine takes either place: one skeleton serves all
// nine, and a character's build changes how thick the figure is drawn, not where its joints are (room-b-visit/stand.mjs).
//
//   panel: the Panel player stands beside the console in the bay, the console at the right hand. The near hand
//     rests on the console's top and taps it for Release and for Lock.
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

const m = metres => metres * U;
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The Larger size the owner approved: how many times true size each place's person is drawn on the Food page. */
export const LARGER = Object.freeze({panel: 1.7, winch: 1.6});

/**
 * The console beside the Panel player, against a person drawn LARGER.panel times true size: its top 1.1 m up, so
 * 1.1 / 1.7 of a person's metres, at the right hand and a little ahead. The two buttons the hand taps on it.
 */
export const CONSOLE = Object.freeze({
  top: m(1.1 / LARGER.panel),
  release: Object.freeze([29, m(1.1 / LARGER.panel) + 4, 9]),
  lock: Object.freeze([31, m(1.1 / LARGER.panel) + 4, 15]),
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

/** Standing beside the console: the weight a little toward it, the near (right) hand on its top, the other hanging. */
function standing({right = null, left = null, lean = 0} = {}) {
  const p = structuredClone(STAND);
  // The weight toward the console: the upper body leans a little to the right.
  for (const j of ['neck', 'sR', 'sL', 'eR', 'eL', 'wR', 'wL']) p[j] = add3(p[j], [lean, 0, 0]);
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

const PANEL_POSES = {
  /** At rest: the right hand on the console's top beside the buttons, the left hanging. */
  rest: () => standing({lean: 2.5, right: {wrist: add3(CONSOLE.release, [-1, 10, -4]), hand: {type: 'flat'}}}),
  /** A tap on Release: the fingers come down on the button. */
  release: () => standing({lean: 2.5, right: {wrist: add3(CONSOLE.release, [0, 6.5, -2]), hand: {type: 'flat'}}}),
  /** A tap on Lock, the button nearer the front. */
  lock: () => standing({lean: 2.5, right: {wrist: add3(CONSOLE.lock, [0, 6.5, -2]), hand: {type: 'flat'}}}),
  /** The brace: both forearms come up before the face, the elbows down and the hands open, shielding. */
  brace: () => standing({
    lean: 2.5,
    right: {wrist: [-2, 190, 24], hand: {type: 'open'}, bend: [0.5, -1, 0.2]},
    left: {wrist: [2, 186, 22], hand: {type: 'open'}, bend: [-0.5, -1, 0.2]},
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
    armR = armTo(sR, [-2, neck[1] + 26, neck[2] + 23], 1, [0.5, -1, 0.2]);
    armL = armTo(sL, [2, neck[1] + 22, neck[2] + 21], -1, [-0.5, -1, 0.2]);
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
  /** The brace as the crate or the hook comes into the cab: back in the seat, the forearms up. */
  brace: () => seated({brace: true, lean: 5}),
};

/**
 * The places: where each is lit (light.mjs), the frame of its person's own anchor (feet on the floor, or the seat),
 * the Larger size, and each pose of the place by name.
 */
export const STATIONS = Object.freeze({
  panel: Object.freeze({place: 'bay', larger: LARGER.panel, anchor: 'feet', poses: Object.freeze(PANEL_POSES), presses: Object.freeze(['release', 'lock'])}),
  winch: Object.freeze({place: 'cab', larger: LARGER.winch, anchor: 'seat', poses: Object.freeze(WINCH_POSES), presses: Object.freeze(['hold'])}),
});

/** A place's pose by name: a fresh copy, so a caller may change it. */
export function poseOf(station, name) {
  const s = STATIONS[station];
  if (!s) throw new Error(`Not a place of the Food Task: ${station}`);
  const make = s.poses[name];
  if (!make) throw new Error(`Not a pose of ${station}: ${name}`);
  return make();
}
