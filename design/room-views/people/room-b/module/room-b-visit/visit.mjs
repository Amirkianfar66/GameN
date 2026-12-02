// The visit's beats at a capsule, for the lit people: the approved visit (design/ship-life/eating.mjs, #230) held in
// three dimensions. The beats and their lengths are the approved ones (BEATS); what is new is how a pose is held, so
// it can be seen from the views the crew's approved heads allow.
//
//   stocked: the hand to the hatch's handle, the hatch up, a portion taken, the turn to the room, two bites, the
//     turn back, the wrapper put on the tray, the hatch shut.
//   empty: the hatch up, a look in, a small shake of the head, a breath out, the hatch shut.
//
// The visitor stands beside the capsule, their back to us, and reaches it with the arm on its side, so the body
// never hides the hatch. Turned to the room they show the approved face. No new head angle: the turn goes from the
// back, through three-quarter back, to three-quarter front, and each is a view the crew already has a head for.
// A pose comes only from the place (the capsule's handle, its tray) or the character, never from a role.
// Groundwork for the eating visit: nothing here is in the repository.

import {STAND, UPPER, armTo, shifted, between} from './stand.mjs';

/** How long each beat takes, in ms: the approved visit's own (eating.mjs BEATS). */
export const BEATS = Object.freeze({
  grip: 280, open: 320, reachIn: 220, take: 240, toChest: 200, turn: 320,
  bite: 240, chew: 400, put: 280, closeGrip: 240, close: 320, down: 220,
  peek: 300, look: 520, shake: 190, breathe: 260, sigh: 340,
});
export const KINDS = Object.freeze(['stocked', 'empty']);

// The token curves the approved rig eases with (design tokens' motionEasing).
function bezier(x1, y1, x2, y2) {
  const at = (p1, p2, s) => 3 * p1 * s * (1 - s) ** 2 + 3 * p2 * s * s * (1 - s) + s ** 3;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, s = x;
    for (let i = 0; i < 24; i += 1) { s = (lo + hi) / 2; if (at(x1, x2, s) < x) lo = s; else hi = s; }
    return at(y1, y2, s);
  };
}
export const EASE = Object.freeze({standard: bezier(0.2, 0, 0, 1), settle: bezier(0.16, 0.84, 0.3, 1), linear: x => x});

/** The views of a visit: the back at the capsule, three-quarter back on the way round, the approved face to the room. */
export const VIEWS = Object.freeze({back: 180, turning: 140, front: 40});

/**
 * The poses of a visit, in the body's frame. reach: where the capsule's parts are for the visitor as they stand with
 * their back to us: {handleShut, handleOpen, tray, out}, each [right, up, ahead] of the feet's point, in drawing
 * units (right: toward the visitor's right, which is the picture's right from behind).
 * The visitor reaches with the right arm: the capsule is on that side.
 */
export function visitPoses(reach) {
  const side = 1, S = 'R';
  // The arm to a point: the wrist stops short of it, so the hand closes on it.
  const armAt = (pose, point, hand, {bend = [0.5, -1, -0.3], short = 7.5} = {}) => {
    const s = pose[`s${S}`];
    let arm = armTo(s, point, side, bend);
    const dir = [point[0] - arm.mid[0], point[1] - arm.mid[1], point[2] - arm.mid[2]], l = Math.hypot(...dir) || 1;
    arm = armTo(s, [point[0] - (dir[0] / l) * short, point[1] - (dir[1] / l) * short, point[2] - (dir[2] / l) * short], side, bend);
    // reach: this hand is at something (the handle, the tray, the mouth), so a build's carry leaves the wrist there.
    return {...pose, [`e${S}`]: arm.mid, [`w${S}`]: arm.end, [`hand${S}`]: hand, reach: [S]};
  };
  const backHead = (tilt = 0, dx = 0, dy = 0) => ({kind: 'traced', view: 'back', tilt, from: [dx, -28 + dy]});
  const frontHead = (tilt = 3, dx = 0, dy = 0) => ({kind: 'traced', view: 'front', tilt, from: [-3 - 0.5 * tilt + dx, -28 + 0.19 * tilt + dy]});
  // At the capsule, back to us, the arms down.
  const at = {...STAND, head: backHead()};
  // The head turned a little to the capsule's side, from behind.
  const looking = {...at, head: backHead(4, -1.5)};
  const grip = armAt(looking, reach.handleShut, {type: 'fist'});
  const open = armAt(looking, reach.handleOpen, {type: 'fist'});
  const reachIn = armAt(looking, reach.tray, {type: 'open'}, {short: 5});
  const take = armAt(looking, reach.out, {type: 'fist'});
  // The hand brought to the chest: from behind the body hides it, and the portion with it.
  const chestAt = [7, 139, 21];
  const chest = armAt(at, chestAt, {type: 'fist'}, {bend: [0.9, -0.5, -0.2], short: 0});
  // Turned to the room: the portion held at the chest in the same hand, then to the mouth.
  const hold = {...armAt({...STAND, head: frontHead()}, chestAt, {type: 'fist'}, {bend: [0.9, -0.5, -0.2], short: 0})};
  // The bite: the fist under the chin with the elbow down by her side, so the end of the portion is at her mouth.
  const bite = armAt({...STAND, head: frontHead(-3, 0.6, 1.2)}, [6, 165, 16], {type: 'fist'}, {bend: [0.8, -1, 0], short: 0});
  const chew = {...hold, head: frontHead(3, 0, 1.4)};
  // The empty capsule: the hand lets go (the hatch stays up on its catch), a lean to look in, then the small reaction.
  const lean = shifted({...at}, ['neck', 'sR', 'sL', 'eR', 'eL', 'wR', 'wL'], [3.2, -1.2, 2.5]);
  const peek = {...lean, head: backHead(11, -5, 2)};
  // A shake of the head seen from behind: the head's mass goes a little to one side and the other, with hardly a tilt.
  const shake = dir => ({...peek, head: backHead(11 + dir * 3.5, -5 + dir * 2.4, 2)});
  const breathe = {...shifted(peek, ['sR', 'sL'], [0, 2.5, 0]), neck: [peek.neck[0], peek.neck[1] + 1.5, peek.neck[2]], head: backHead(11, -5, 2)};
  const sighed = shifted(shifted(peek, ['sR', 'sL'], [0, -2.5, 0]), ['eR', 'eL'], [0, -1.5, 0]);
  const sigh = {...sighed, neck: [peek.neck[0], peek.neck[1] - 1.5, peek.neck[2]], head: backHead(11, -5, 3)};
  return {at, grip, open, reachIn, take, chest, hold, bite, chew, peek, shake, breathe, sigh, closeGrip: open, close: grip};
}

/**
 * A visit's timeline. kind: 'stocked' or 'empty'. Returns {kind, end, keys, hatch, tray, held}:
 *   keys: [{at, pose, view, ease, label}] in time order; view is 'back' or 'front';
 *   hatch: [{at, open}] how far the hatch is up at key times (it follows the hand between them);
 *   tray: [{at, portion, wrapper}] what lies on the tray from a time on;
 *   held: [{at, what}] what the hand holds from a time on: 'portion', 'wrapper' or null.
 */
export function visitTimeline(poses, kind = 'stocked') {
  if (!KINDS.includes(kind)) throw new Error(`A visit here is ${KINDS.join(' or ')}, not ${kind}`);
  const P = poses, keys = [], hatch = [], tray = [], held = [];
  let t = 0;
  const key = (ms, pose, view = 'back', ease = 'standard', label = null) => { t += ms; keys.push({at: t, pose, view, ease, ...(label ? {label} : {})}); };
  const lid = open => hatch.push({at: t, open});
  const hold = what => held.push({at: t, what});
  keys.push({at: 0, pose: P.at, view: 'back', ease: 'standard', label: 'At the capsule'});
  hatch.push({at: 0, open: 0});
  tray.push({at: 0, portion: kind === 'stocked', wrapper: false});
  held.push({at: 0, what: null});
  // Open the hatch: the hand to its handle, then up with it.
  key(BEATS.grip, P.grip);
  lid(0);
  key(BEATS.open, P.open, 'back', 'standard', 'The hatch up');
  lid(1);
  if (kind === 'empty') {
    key(BEATS.peek, P.peek);
    key(BEATS.look, P.peek, 'back', 'linear', 'Empty: a look in');
    key(BEATS.shake, P.shake(-1));
    key(BEATS.shake, P.shake(1), 'back', 'standard', 'A small shake of the head');
    key(BEATS.shake, P.peek);
    key(BEATS.breathe, P.breathe);
    key(BEATS.sigh, P.sigh, 'back', 'settle', 'A breath out');
    key(BEATS.closeGrip, P.closeGrip);
    lid(1);
    key(BEATS.close, P.close, 'back', 'standard', 'The hatch shut');
    lid(0);
    key(BEATS.down, P.at);
  } else {
    key(BEATS.reachIn, P.reachIn);
    tray.push({at: t, portion: false, wrapper: false});
    hold('portion');
    key(BEATS.take, P.take, 'back', 'standard', 'A portion taken');
    key(BEATS.toChest, P.chest);
    // From behind the hand at the chest is hidden, and the portion with it, until she has turned.
    hold(null);
    key(BEATS.turn, P.hold, 'front', 'standard', 'Turned to the room');
    held.push({at: t - BEATS.turn / 2, what: 'portion'});
    for (let i = 0; i < 2; i += 1) {
      key(BEATS.bite, P.bite, 'front', 'standard', i === 0 ? 'A bite' : 'Another bite');
      key(BEATS.chew * 0.45, P.chew, 'front');
      key(BEATS.chew * 0.55, P.hold, 'front', 'linear');
    }
    // The last of it: the wrapper in the hand, the turn back (hidden from its middle), the wrapper put on the tray.
    hold('wrapper');
    key(BEATS.turn, P.chest, 'back');
    held.push({at: t - BEATS.turn / 2, what: null});
    key(BEATS.put, P.reachIn, 'back', 'standard', 'The wrapper back on the tray');
    held.push({at: t - BEATS.put * 0.6, what: 'wrapper'});
    held.push({at: t, what: null});
    tray.push({at: t, portion: false, wrapper: true});
    key(BEATS.closeGrip, P.closeGrip);
    lid(1);
    key(BEATS.close, P.close, 'back', 'standard', 'The hatch shut');
    lid(0);
    key(BEATS.down, P.at);
  }
  held.sort((a, b) => a.at - b.at);
  return {kind, end: t, keys, hatch, tray, held};
}

const lastAt = (list, t) => { let v = list[0]; for (const item of list) { if (item.at > t) break; v = item; } return v; };

/**
 * A visit at a time (ms): {pose, angle, open, portion, wrapper, held}. angle: the view to draw (VIEWS). Between a
 * key seen from behind and one seen from the front the pose blends and the view steps: back, three-quarter back,
 * front (and the same way round on the way back).
 */
export function visitAt(visit, t) {
  const keys = visit.keys;
  let pose, angle;
  const i = keys.findIndex(k => k.at >= t);
  if (i <= 0) {
    const k = i === 0 ? keys[0] : keys[keys.length - 1];
    pose = k.pose;
    angle = VIEWS[k.view];
  } else {
    const a = keys[i - 1], b = keys[i], u = EASE[b.ease ?? 'standard']((t - a.at) / Math.max(1, b.at - a.at));
    pose = between(a.pose, b.pose, u);
    if (a.view === b.view) angle = VIEWS[b.view];
    else {
      // The turn: a third of it still as it was, a third three-quarter back, then as it will be.
      const toFront = b.view === 'front', v = toFront ? u : 1 - u;
      angle = v < 0.34 ? VIEWS.back : v < 0.67 ? VIEWS.turning : VIEWS.front;
      // The head goes with the view: the back of the head until the face shows.
      const head = angle === VIEWS.front ? (toFront ? b.pose.head : a.pose.head) : (toFront ? a.pose.head : b.pose.head);
      pose = {...pose, head};
    }
  }
  let open = visit.hatch[0].open;
  for (let j = 1; j < visit.hatch.length; j += 1) {
    const a = visit.hatch[j - 1], b = visit.hatch[j];
    if (t >= b.at) { open = b.open; continue; }
    if (t > a.at && a.open !== b.open) open = a.open + (b.open - a.open) * EASE.standard((t - a.at) / Math.max(1, b.at - a.at));
    break;
  }
  const lying = lastAt(visit.tray, t);
  return {pose, angle, open, portion: lying.portion, wrapper: lying.wrapper, held: lastAt(visit.held, t).what};
}

/** The visit's labelled beats, for a storyboard: [{at, label}]. */
export const storyboard = visit => visit.keys.filter(k => k.label).map(k => ({at: k.at, label: k.label}));

export {UPPER};
