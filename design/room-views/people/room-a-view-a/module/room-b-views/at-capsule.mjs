// A visitor at the food capsule, in a view that shows it: the drawings between arriving at the listed eating spot and
// walking away from it, one every twelfth of a second.
//
// The beats and their lengths are ship-life's, approved on 11 November (design/ship-life/eating.mjs, #230):
//   stocked: the hand to the hatch's handle, the hatch up, a portion taken, to the chest, bites (two, or one after a
//     long walk), the wrapper put back on the tray, the hatch shut, the hand down;
//   brief: the portion taken and the hatch shut at once, one bite, and away (the wrapper goes in a pocket);
//   empty: the hatch up, a look in, a small shake of the head, a breath out, the hatch shut.
// The poses are the groundwork's (room-b-visit/visit.mjs), held in three dimensions, so they are drawn for the angle
// this view's camera sees the visitor at. What differs here: the visitor faces the capsule and is seen from the
// front or the side, so the head is the crew's approved face throughout (its eyes down while the hands work), or,
// for Juno seen from the side, Juno's accepted side face, bowed the same way; and the hand goes to where the view's
// picture paints the hatch, not to where the sheet's projection has it (the Lead, 18 November).
// The visitor turns on the spot to the capsule on arriving and away from it on leaving, in steps of at most 50
// degrees a drawing, and stands on the walk's own last point all the while: nobody jumps into the eating pose.
// A pose or prop comes only from the place (the capsule's handle, its tray) or the character, never from a role.
// Room B, all five views: nothing here is in the repository.

import {crew} from '../room-b-people/lib.mjs';
import {UNITS_PER_METRE as U, EYE} from '../room-b-people/turn.mjs';
import {mix} from '../room-b-people/lit.mjs';
import {VIEW} from '../room-b-people/draw.mjs';
import {STAND, between} from '../room-b-visit/stand.mjs';
import {viewed, carriedBy} from '../room-b-visit/walk.mjs';
import {visitPoses, BEATS as AT, EASE} from '../room-b-visit/visit.mjs';
import {cameraOf, bearing, around} from './camera.mjs';
import {DRAWING_MS, FACE_UNTIL, dressed, kindFor, seenAs} from './walker.mjs';
import {hatchPlaces} from './capsule-parts.mjs';
import {TONES} from '../room-a-views/tones-a.mjs';

const {CREW} = crew;
/** Arriving at the capsule (ms): ship-life's own beat. The visitor turns to it. */
export const ARRIVE_MS = 300;
/** A turn on the spot goes by at most this much a drawing. */
export const TURN_STEP = 50;

// ---------- What the hand holds ----------

const STEEL = Object.freeze({mid: '#55657E', light: '#8696AE'});
const PAPER = Object.freeze({plain: '#F4EBDD', shade: '#E3D6C2', deep: '#CBBBA2'});
// Paper in a hand keeps its own pale tone wherever the lamp is (the groundwork's, room-b-visit/visitor.mjs).
// (ROOM A COPY: the room's tones are Room A's.)
const ROOM = Object.freeze({ambient: TONES.ambient, shade: TONES.baseShade});
const paper = Object.freeze({top: mix(PAPER.plain, ROOM.ambient, 0.1), under: mix(PAPER.shade, ROOM.shade, 0.24), crumpled: mix(PAPER.deep, ROOM.ambient, 0.1), fold: mix(PAPER.deep, ROOM.shade, 0.45)});
/** Where a hand holds a thing (out of the fist, past the knuckles), and the forearm's angle, in the rig's frame. side: 'N' or 'F'. */
function handOf(sk, side, out = 10.5) {
  const w = sk[`w${side}`], e = sk[`e${side}`], l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, along = [(w[0] - e[0]) / l, (w[1] - e[1]) / l];
  return {at: [w[0] + along[0] * out, w[1] + along[1] * out], angle: (Math.atan2(along[1], along[0]) * 180) / Math.PI};
}
/** The portion as the capsule gives it (the approved prop): a short bar in a paper sleeve with a steel band, its end in the fist. */
const portionIn = side => (cv, c, sk) => {
  const {at, angle} = handOf(sk, side, 12.5);
  cv.group(`translate(${at[0].toFixed(2)} ${at[1].toFixed(2)}) rotate(${angle.toFixed(1)})`, () => {
    const bar = [[-8, -4], [8, -4], [8, 4], [-8, 4]];
    cv.flat(bar, paper.top, {tension: 0});
    cv.flat([[-8, 1.5], [8, 1.5], [8, 4], [-8, 4]], paper.under, {tension: 0});
    cv.flat([[1.2, -4], [3.6, -4], [3.6, 4], [1.2, 4]], STEEL.light, {tension: 0});
    cv.flat([[1.2, 1.5], [3.6, 1.5], [3.6, 4], [1.2, 4]], STEEL.mid, {tension: 0});
    cv.outline(bar, 1.5, 11);
  });
};
/** The empty wrapper, crumpled in the hand: some of it shows past the knuckles. */
const wrapperIn = side => (cv, c, sk) => {
  const {at, angle} = handOf(sk, side, 12.5);
  cv.group(`translate(${at[0].toFixed(2)} ${at[1].toFixed(2)}) rotate(${(angle + 70).toFixed(1)})`, () => {
    const ball = [[-5.4, -3.2], [-1.6, -5.6], [2.2, -4.4], [5.6, -2.2], [4.4, 2.6], [1, 5.4], [-2.6, 3.6], [-5.6, 2.2]];
    cv.flat(ball, paper.crumpled, {tension: 0});
    cv.flat([[-5.6, 2.2], [-2.6, 3.6], [1, 5.4], [4.4, 2.6], [1.2, 1.4], [-2.2, 0.6]], paper.fold, {tension: 0, opacity: 0.55});
    cv.line([[-3.2, -1.2], [-0.4, 1.2]], {weight: 0.7, color: '#8E7C66'});
    cv.line([[0.6, -3.4], [2.6, -0.4]], {weight: 0.7, color: '#8E7C66'});
    cv.outline(ball, 1.3, 13);
  });
};

// ---------- Where the painted hatch is for the visitor ----------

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

// ---------- The beats ----------

/**
 * A visit's timeline at the capsule, from the moment the visitor has turned to it (ms): ship-life's own beats.
 * P: the poses (visitPoses). kind: 'stocked', 'brief' or 'empty'. bites: one or two, for a stocked visit.
 * Returns {end, keys: [{at, pose, ease, label}], hatch: [{at, open}], tray: [{at, portion, wrapper}], held: [{at, what}]}.
 */
export function capsuleTimeline(P, kind, {bites = 2} = {}) {
  const keys = [], hatch = [], tray = [], held = [];
  let t = 0;
  const key = (ms, pose, ease = 'standard', label = null) => { t += ms; keys.push({at: t, pose, ease, ...(label ? {label} : {})}); };
  const lid = open => hatch.push({at: t, open});
  const hold = what => held.push({at: t, what});
  keys.push({at: 0, pose: P.at, ease: 'standard', label: 'At the capsule'});
  hatch.push({at: 0, open: 0});
  tray.push({at: 0, portion: kind !== 'empty', wrapper: false});
  held.push({at: 0, what: null});
  key(AT.grip, P.grip);
  lid(0);
  key(AT.open, P.open, 'standard', 'The hatch up');
  lid(1);
  if (kind === 'empty') {
    key(AT.peek, P.peek);
    key(AT.look, P.peek, 'linear', 'Empty: a look in');
    key(AT.shake, P.shake(-1));
    key(AT.shake, P.shake(1), 'standard', 'A small shake of the head');
    key(AT.shake, P.peek);
    key(AT.breathe, P.breathe);
    key(AT.sigh, P.sigh, 'settle', 'A breath out');
    key(AT.closeGrip, P.closeGrip);
    lid(1);
    key(AT.close, P.close, 'standard', 'The hatch shut');
    lid(0);
    key(AT.down, P.at);
  } else if (kind === 'brief') {
    key(AT.reachIn, P.reachIn);
    tray.push({at: t, portion: false, wrapper: false});
    hold('portion');
    key(AT.take, P.take, 'standard', 'A portion taken');
    key(AT.closeGrip, P.closeGrip);
    lid(1);
    key(AT.close, P.close, 'standard', 'The hatch shut at once');
    lid(0);
    key(AT.toChest, P.chest);
    key(AT.turn, P.hold);
    key(AT.bite, P.bite, 'standard', 'One bite');
    key(AT.chew * 0.35, P.chew);
    // The wrapper goes in a pocket: the hand has nothing as the visitor walks off.
    hold(null);
  } else {
    key(AT.reachIn, P.reachIn);
    tray.push({at: t, portion: false, wrapper: false});
    hold('portion');
    key(AT.take, P.take, 'standard', 'A portion taken');
    key(AT.toChest, P.chest);
    key(AT.turn, P.hold);
    for (let i = 0; i < bites; i += 1) {
      key(AT.bite, P.bite, 'standard', i === 0 ? 'A bite' : 'Another bite');
      key(AT.chew * 0.45, P.chew);
      key(AT.chew * 0.55, P.hold, 'linear');
    }
    hold('wrapper');
    key(AT.turn, P.chest);
    key(AT.put, P.reachIn, 'standard', 'The wrapper back on the tray');
    hold(null);
    tray.push({at: t, portion: false, wrapper: true});
    key(AT.closeGrip, P.closeGrip);
    lid(1);
    key(AT.close, P.close, 'standard', 'The hatch shut');
    lid(0);
    key(AT.down, P.at);
  }
  return {kind, end: t, keys, hatch, tray, held};
}

const lastAt = (list, t) => { let v = list[0]; for (const item of list) { if (item.at > t) break; v = item; } return v; };
/** The timeline at a time (ms): {pose, open, portion, wrapper, held, label}. */
function timelineAt(line, t) {
  const keys = line.keys, i = keys.findIndex(k => k.at >= t);
  let pose, label = null;
  if (i <= 0) pose = (i === 0 ? keys[0] : keys[keys.length - 1]).pose;
  else { const a = keys[i - 1], b = keys[i]; pose = between(a.pose, b.pose, EASE[b.ease ?? 'standard']((t - a.at) / Math.max(1, b.at - a.at))); }
  for (const k of keys) { if (k.at > t + 1) break; if (k.label) label = k.label; }
  let open = line.hatch[0].open;
  for (let j = 1; j < line.hatch.length; j += 1) {
    const a = line.hatch[j - 1], b = line.hatch[j];
    if (t >= b.at) { open = b.open; continue; }
    if (t > a.at && a.open !== b.open) open = a.open + (b.open - a.open) * EASE.standard((t - a.at) / Math.max(1, b.at - a.at));
    break;
  }
  const lying = lastAt(line.tray, t);
  return {pose, open, portion: lying.portion, wrapper: lying.wrapper, held: lastAt(line.held, t).what, label};
}

// ---------- The drawings ----------

const round = v => (Array.isArray(v) ? v.map(n => Math.round(n * 20) / 20).join(',') : JSON.stringify(v ?? null));
const JOINTS = ['pelvis', 'hipR', 'hipL', 'kR', 'kL', 'aR', 'aL', 'neck', 'sR', 'sL', 'eR', 'eL', 'wR', 'wL'];

/**
 * The frames of a visit at the capsule. view: 'A' to 'E'. id: the visitor. plans: the walker's {there, back}.
 * kind: 'stocked', 'brief' or 'empty'. stay: how many drawings the visitor is at the capsule (ship-life's time).
 * capsule: {front: [x, z] (the hatch's middle on the deck plan, room metres), hatch: the painted hatch's corners on
 * a stage of focal length 1}. bites: for a stocked visit.
 * Returns [{entry, capsule: {open, portion, wrapper}, label}], one for each drawing: entries are a walk plan's kind
 * (walker.mjs), the same entry wherever the pose is the same.
 */
export function planAtCapsule({view, id, plans, kind, stay, capsule, bites = 2}) {
  const c = CREW[id], cam = cameraOf(view), join = plans.there.drawings[plans.there.drawings.length - 1], leave = plans.back.drawings[0];
  // (ROOM A COPY: a view may say which way the visitor stands at the unit; Room B's visitor turns to face it.)
  const spot = join.point, faces = capsule.faces ?? bearing(spot, capsule.front), seen = cam.seenAngle(spot, faces);
  const base = {kind: 'capsule', drawing: 'stand', m: join.m, point: spot, distance: join.distance, off: join.off, depth: join.depth, across: join.across, eye: join.eye, lamps: join.lamps, true: join.true, at: join.at, inFrame: join.inFrame, drawnDepth: join.drawnDepth, drawnPoint: join.drawnPoint};
  // Where the painted hatch is for the visitor: its places on the stage, at the built hatch's distance along the camera's line.
  const stand = carriedBy(c, {...STAND}), v0 = viewed(stand, seen, {distance: join.distance, off: join.off});
  const toward = (join.depth - cam.seen(capsule.front).depth) * U, places = hatchPlaces(capsule.hatch);
  // The visitor stands side-on to a unit that is no nearer the camera than they are (Room A's plan), or faces a nearer one (Room B).
  const sideOn = capsule.faces != null && toward <= 2;
  const place3 = (place, more = 0) => placeInFrame(v0.view, join.at, place, toward + more);
  const reach = {handleShut: place3(places.handleShut), handleOpen: place3(places.handleOpen), tray: place3(places.tray, -3), out: place3(places.out, 4)};
  // The poses, with the heads this view shows: the approved face, its eyes down while the hands work.
  const flip = seen < 0, P0 = visitPoses(reach);
  const down = (tilt = 6, dx = 0, dy = 0) => ({kind: 'traced', view: 'down', tilt, flip, from: [-3 - 0.5 * tilt + dx, -28 + 0.19 * tilt + dy]});
  const front = (tilt = 3, dx = 0, dy = 0) => ({kind: 'traced', view: 'front', tilt, flip, from: [-3 - 0.5 * tilt + dx, -28 + 0.19 * tilt + dy]});
  const P = {
    at: {...P0.at, head: front()}, grip: {...P0.grip, head: down()}, open: {...P0.open, head: down(5)}, reachIn: {...P0.reachIn, head: down(8)}, take: {...P0.take, head: down(7)},
    chest: {...P0.chest, head: down(4)}, hold: {...P0.hold, head: front()}, bite: {...P0.bite, head: front(-3, 0.6, 1.2)}, chew: {...P0.chew, head: front(3, 0, 1.4)},
    peek: {...P0.peek, head: down(11, -1.5, 2)}, shake: dir => ({...P0.shake(dir), head: down(11 + dir * 2.5, -1.5 + dir * 2.2, 2)}),
    breathe: {...P0.breathe, head: down(11, -1.5, 2)}, sigh: {...P0.sigh, head: down(11, -1.5, 3)},
  };
  P.closeGrip = P.open;
  P.close = P.grip;
  const line = capsuleTimeline(P, kind, {bites});
  // The turns on the spot: to the capsule on arriving, and away from it once the hatch is shut.
  const turnIn = around(faces - join.faces), stepsIn = Math.ceil(Math.abs(turnIn) / TURN_STEP);
  const turnOut = around(leave.faces - faces), stepsOut = Math.max(0, Math.ceil(Math.abs(turnOut) / TURN_STEP) - 1);
  // The turn away may begin once the hatch is all but shut (the hand lets it drop the last of the way).
  let freeFrom = stay;
  for (let i = stay - 1; i >= 0; i -= 1) { const t = Math.max(0, (i + 1) * DRAWING_MS - ARRIVE_MS); if (t <= line.end && timelineAt(line, t).open > 0.12) break; freeFrom = i; }
  const leaveFrom = Math.max(freeFrom, stay - stepsOut);
  const made = new Map(), frames = [];
  for (let i = 0; i < stay; i += 1) {
    const t = Math.max(0, (i + 1) * DRAWING_MS - ARRIVE_MS), now = timelineAt(line, Math.min(t, line.end));
    let facing = faces, turning = false;
    if (i < stepsIn) { facing = join.faces + (turnIn * (i + 1)) / stepsIn; turning = i + 1 < stepsIn; }
    if (i >= leaveFrom && stepsOut > 0) { facing = faces + (turnOut * (i - leaveFrom + 1)) / (stay - leaveFrom + 1); turning = true; }
    const seenNow = cam.seenAngle(spot, around(facing));
    // The arm that works is the visitor's right: the far one when seen from the left, and it comes before the body.
    const side = seenNow >= 0 ? 'N' : 'F', hand = now.held ? [now.held] : [];
    let pose, props = {}, over = null;
    if (turning || Math.abs(seenNow) > FACE_UNTIL) {
      // Turning on the spot, the arms as the beat has them, the head as a walker's at that angle.
      pose = dressed(id, carriedBy(c, {...now.pose, head: undefined}, {keep: now.pose.reach ?? []}), seenNow);
      if (hand.length) { pose = {...pose, order: [...pose.order.filter(part => part !== `arm${side}`), ...hand, `arm${side}`]}; props = {portion: portionIn(side), wrapper: wrapperIn(side)}; }
    } else {
      // Facing the capsule, seen from the front. The arm that works reaches toward us, so it comes before the body
      // even when it is the far one; an arm that only hangs is behind the body when it is the far one.
      // (ROOM A COPY: where the unit is no nearer the camera than the visitor, who stands side-on to it, a far arm
      // that works reaches past the body's front and not toward us: it stays behind the body, as a far arm is, and
      // only what is past the body's front edge shows.)
      const order = side === 'N' ? ['armF', 'legF', 'legN', 'neck', 'torso', 'belt', 'head', ...hand, 'armN']
        : sideOn ? ['armF', ...hand, 'legF', 'legN', 'neck', 'torso', 'belt', 'head', 'armN']
          : ['legF', 'legN', 'neck', 'torso', 'belt', 'head', 'armN', ...hand, 'armF'];
      pose = {...carriedBy(c, now.pose, {keep: now.pose.reach ?? []}), order};
      // A visitor whose own head at this angle is not the approved face (Juno, seen from the side) keeps the head a
      // walker has there, and bows it as the beat's head is bowed: down to the hands at work, back for a bite.
      if (kindFor(id, seenNow) !== 'face') {
        const worn = dressed(id, pose, seenNow), beat = now.pose.head ?? {};
        const bow = beat.view === 'down' ? 8 + (beat.tilt ?? 0) : (beat.tilt ?? 3) - 3;
        pose = {...pose, head: worn.head.kind === 'turned' ? {...worn.head, pitch: bow} : worn.head, ...(worn.skull ? {skull: worn.skull} : {})};
      }
      props = {portion: portionIn(side), wrapper: wrapperIn(side)};
      // While the hand is at the capsule it is in front of it: the arm, and what it holds, are drawn again over the
      // painted capsule. (At the chest or by the side, the arm is where the rest of the figure is.)
      if (now.pose.wR[2] > 30 && !(sideOn && side === 'F')) over = [...hand, `arm${side}`];
    }
    const sign = `${Math.round(seenNow * 10)}|${JOINTS.map(j => round(pose[j])).join('|')}|${round(pose.head)}|${pose.handR?.type}|${pose.handL?.type}|${hand.join()}|${pose.order.join()}`;
    if (!made.has(sign)) made.set(sign, seenAs({...base, key: `at-${kind}-${made.size}`, faces: around(facing), seen: seenNow, pose, props, heads: {}, front: over, head: kindFor(id, seenNow)}));
    frames.push({entry: made.get(sign), capsule: {open: now.open, portion: now.portion, wrapper: now.wrapper}, label: now.label});
  }
  return frames;
}
