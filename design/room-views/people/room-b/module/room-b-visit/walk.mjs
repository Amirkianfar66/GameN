// A walk for the lit people: a cycle of two steps held in three dimensions, so it can be seen from the angles the
// crew's approved heads allow: three-quarter front (the approved face) and three-quarter back (the crew's own back
// of the head). It is made once: the trunk, the neck, the belt and the head are drawn once and only rise and fall,
// and each arm and leg is drawn once for each drawing of the cycle. Walking then shows one drawing after another,
// about twelve a second, and draws nothing again.
//
// The same skeleton serves all nine; the crew's own builds make a figure slim or heavy.
// Groundwork for the eating visit: nothing here is in the repository.

import {crew} from '../room-b-people/lib.mjs';
import {makeView, skeleton, drawTurned, headPlace} from '../room-b-people/turn.mjs';
import {TURNED_HEADS} from '../room-b-people/heads.mjs';
import {litCanvas} from '../room-b-people/lit.mjs';
import {lightingOf} from '../room-b-views/lighting.mjs';
import {STAND, UPPER, legTo, shifted, carried} from './stand.mjs';

const {CREW, BUILDS} = crew;
/** A pose as this person's build carries it (stand.mjs carried). */
export const carriedBy = (c, pose, opts) => carried(pose, BUILDS[c.build] ?? BUILDS.regular, opts);
const TAU = Math.PI * 2;
const rad = d => (d * Math.PI) / 180;

/**
 * The walk. drawings: how many make the cycle of two steps (three to a step). stepMs: how long a step takes, so
 * that drawings follow at twelve a second. stride: how far a foot goes ahead of and behind the hips (a step is twice
 * that: 48 units, about 0.34 m, so the walk is about 1.4 m a second). lift: how high a foot is carried. low, high:
 * the hips' height as a foot lands and as the other passes. swing: the arms, degrees each way. lean: forward.
 */
export const WALK = Object.freeze({drawings: 6, stepMs: 250, stride: 24, lift: 13, low: 105.1, high: 108, swing: 21, lean: 2.6});

/** The hips' height at a phase of the cycle: lowest just after a foot lands, highest as the other passes. */
const hipsAt = (p, W) => (W.low + W.high) / 2 - ((W.high - W.low) / 2) * Math.cos(2 * TAU * (p - 0.03));

/** A foot at a phase of its own cycle (0: it lands ahead): how far ahead of the hips, how high, and its toe's pitch (up is positive). */
function footAt(q, W) {
  const u = ((q % 1) + 1) % 1;
  if (u < 0.5) {
    const s = u / 0.5;
    // On the deck, going back under the body: the toe comes down from the heel's landing, and the heel leaves at the end.
    return {z: W.stride * (1 - 2 * s), up: s > 0.82 ? 2.4 * ((s - 0.82) / 0.18) : 0, pitch: s < 0.2 ? 13 * (1 - s / 0.2) : s > 0.75 ? -16 * ((s - 0.75) / 0.25) : 0};
  }
  const s = (u - 0.5) / 0.5;
  return {z: -W.stride + 2 * W.stride * s, up: 2.4 * (1 - s) + W.lift * Math.sin(Math.PI * s), pitch: -26 * (1 - s) ** 1.5 + 15 * s * s};
}

/**
 * The walking pose at a phase (0..1: the right foot lands at 0, the left at a half), in three dimensions, with no
 * view yet. Returns the pose and, for the deck's shadow, each foot's lift.
 */
export function walkPose3(phase, look = WALK) {
  const W = {...WALK, ...look}, p = ((phase % 1) + 1) % 1;
  const rise = hipsAt(p, W) - STAND.pelvis[1];
  // The upper body rises and falls with the hips and leans a little into the walk.
  let pose = shifted({...STAND}, UPPER, [0, rise, 0]);
  pose.neck = [pose.neck[0], pose.neck[1], pose.neck[2] + W.lean];
  for (const s of ['sR', 'sL']) pose[s] = [pose[s][0], pose[s][1], pose[s][2] + W.lean * 0.9];
  const feet = {};
  for (const [side, sign, q] of [['R', 1, p], ['L', -1, p + 0.5]]) {
    const f = footAt(q, W), ankle = [STAND[`a${side}`][0], STAND[`a${side}`][1] + f.up, f.z];
    const leg = legTo(pose[`hip${side}`], ankle, sign);
    pose[`k${side}`] = leg.mid;
    pose[`a${side}`] = leg.end;
    pose[`foot${side}`] = {pitch: f.pitch};
    feet[side] = {up: f.up, z: f.z};
    // The arm swings against its own leg: back as the foot lands ahead. The elbow bends more on the way forward.
    const a = rad(-W.swing * Math.cos(TAU * q)), bend = rad(16 + 20 * Math.max(0, Math.sin(a) / Math.sin(rad(W.swing)))), s = pose[`s${side}`];
    const e = [s[0] + sign * 2.2, s[1] - Math.cos(a) * 30.4, s[2] + Math.sin(a) * 30.4];
    pose[`e${side}`] = e;
    pose[`w${side}`] = [e[0] - sign * 1.2, e[1] - Math.cos(a + bend) * 29, e[2] + Math.sin(a + bend) * 29];
    pose[`hand${side}`] = {type: 'open'};
  }
  return {pose, feet, rise};
}

/**
 * Where a viewed pose's feet are over the deck, near foot first: the deck point under each ankle in the rig's frame
 * ({x, y}: y from the floor line, down the picture, so a nearer foot is lower), and how high each is carried (up).
 */
export function feetOf(v, up = [0, 0]) {
  const far = v.near === 'R' ? 'L' : 'R', floor = v.view.p2([0, 0, 0])[1];
  return [v.near, far].map((side, i) => {
    const ankle = v.pose[`a${side}`], [x, y] = v.view.p2([ankle[0], 0, ankle[2]]);
    return {x, y: y - floor, up: up[i]};
  });
}

/** The crew's head on a walker: the approved face from the front, the crew's own back of the head from behind. */
const headFor = angle => ({kind: 'traced', view: Math.abs(angle) > 90 ? 'back' : 'front', tilt: Math.abs(angle) > 90 ? 0 : 3});

/** The order a walker's parts are drawn in, far to near, from the front and from behind. */
const ORDER = Object.freeze({
  front: Object.freeze(['armF', 'legF', 'legN', 'neck', 'torso', 'belt', 'head', 'armN']),
  back: Object.freeze(['armF', 'legF', 'neck', 'torso', 'legN', 'belt', 'armN', 'head']),
});
const LIMBS = Object.freeze(['armF', 'armN', 'legF', 'legN']);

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

/**
 * A pose as a view draws it: the head for that view, the parts' order, and the boots' pitch as that view shows it.
 * distance: how far the camera stands from the person (drawing units), as the people at their stations are drawn:
 * what is nearer is drawn larger and lower, as the camera at 1.6 m sees it. Without one, nothing is nearer or
 * farther, and both feet stand on one line. off: how far the person stands off the camera's own line of sight, in
 * degrees (to the picture's right is positive): see offAxis.
 */
export function viewed(pose, angle, {distance = Infinity, off = 0} = {}) {
  const view = offAxis(makeView(angle, {distance}), off), near = view.s >= 0 ? 'R' : 'L';
  const out = {...pose, head: pose.head ?? headFor(angle), order: pose.order ?? ORDER[Math.abs(angle) > 90 ? 'back' : 'front']};
  for (const side of ['R', 'L']) {
    const pitch = pose[`foot${side}`]?.pitch;
    // The boot is a side drawing with its toe to the picture's left or right: a raised toe turns it one way or the other.
    if (pitch !== undefined) out[`foot${side}`] = {...pose[`foot${side}`], angle: pitch * (view.s >= 0 ? 1 : -1) * 0.85};
  }
  return {pose: out, view, near};
}

/**
 * Draws a walker's cycle for one view. id: any of the nine ('c1' to 'c9'). angle: the view round the person, as
 * turn.mjs has it (40 or -40: three-quarter front, walking toward us to the picture's right or left once the layer
 * is mirrored as every person is; 140 or -140: three-quarter back, walking away). light: {lamps, edge} as a person
 * of Room B has them (the lamps as the camera report gives them).
 *
 * distance: how far the camera stands from the walker (drawing units): the middle distance of the stretch walked.
 * A walk toward the camera brings the body down the picture, and a planted foot stays where it is only if the
 * drawing has the foot ahead lower than the foot behind, as the camera sees them; so a walk is drawn for a distance.
 * off: how far off the camera's own line the middle of the stretch is, in degrees (offAxis).
 *
 * Returns {id, angle, distance, drawings, defs, still, limbs, order, rise, feet, head, sk}:
 *   still: the markup of the parts drawn once, by name (neck, torso, belt, head);
 *   limbs: for each drawing, the markup of armF, armN, legF, legN;
 *   rise: for each drawing, how far the still parts move up (drawing units);
 *   feet: for each drawing, where each foot is over the deck: [{x, y, up}, {x, y, up}]: the deck point under the
 *     ankle in the rig's frame (y from the floor line, down the picture), and how high the foot is carried;
 *   order: the parts' order, far to near.
 * One more drawing follows the cycle's, at index `drawings`: the same person standing, for the moments between walks.
 */
export function drawWalk(id, angle, {prefix = `walk-${id}`, light, look = WALK, distance = Infinity, off = 0} = {}) {
  const c = CREW[id];
  if (!c) throw new Error(`Not one of the nine: ${id}`);
  const W = {...WALK, ...look};
  const who = {id, lamps: light.lamps, edge: light.edge ?? {}, glow: null, weight: light.weight ?? 1};
  // The light is set once, on the figure as it stands in the walk, so a part's tones are the same in every drawing.
  const base = viewed(carriedBy(c, walkPose3(0.25, W).pose), angle, {distance, off}), sk0 = skeleton(base.pose, base.view);
  const lighting = lightingOf(who, sk0, base.view);
  const defs = [];
  const part = (pose, view, name, tag) => {
    const cv = litCanvas(`${prefix}-${tag}`, lighting);
    drawTurned(cv, c, pose, view, {heads: TURNED_HEADS, live: name === 'head', only: [name]});
    defs.push(cv.defs());
    return cv.layer('body');
  };
  // The still parts, at the height the hips have at a quarter of the cycle; a drawing moves them by its own rise.
  const mid = walkPose3(0.25, W), still = {};
  for (const name of base.pose.order) if (!LIMBS.includes(name)) still[name] = part(base.pose, base.view, name, name);
  const limbs = [], rise = [], feet = [];
  for (let k = 0; k <= W.drawings; k += 1) {
    // The cycle's drawings, then the person standing: the arms down, the feet together, as tall as they stand.
    const at = k < W.drawings ? walkPose3(k / W.drawings, W) : {pose: {...STAND}, feet: {R: {up: 0}, L: {up: 0}}, rise: 0};
    const v = viewed(carriedBy(c, at.pose), angle, {distance, off});
    limbs.push(Object.fromEntries(LIMBS.map(name => [name, part(v.pose, v.view, name, `${name}${k}`)])));
    rise.push(at.rise - mid.rise);
    feet.push(feetOf(v, [at.feet[v.near].up, at.feet[v.near === 'R' ? 'L' : 'R'].up]));
  }
  return {id, name: c.sign, angle, distance, off, drawings: W.drawings, defs: defs.join(''), still, limbs, order: base.pose.order, rise, feet, head: headPlace(sk0), sk: sk0, lighting};
}

/** A walker standing, as one drawing: for the moments between walks. Returns {defs, body, sk}. */
export function drawStanding(id, angle, {prefix = `stand-${id}`, light, pose = STAND, distance = Infinity, off = 0} = {}) {
  const c = CREW[id], who = {id, lamps: light.lamps, edge: light.edge ?? {}, glow: null, weight: light.weight ?? 1};
  const v = viewed(carriedBy(c, pose), angle, {distance, off}), sk0 = skeleton(v.pose, v.view), cv = litCanvas(prefix, lightingOf(who, sk0, v.view));
  const sk = drawTurned(cv, c, v.pose, v.view, {heads: TURNED_HEADS, live: true});
  return {defs: cv.defs(), body: cv.layer('body'), sk};
}
