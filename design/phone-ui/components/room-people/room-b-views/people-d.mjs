// The three people of Atlas's view of Room B (view D), posed to its camera report (version 2, on the Rooms builder's
// sheet 1795006672-1dbd): Mira at her tablet console, Lyra typing at her console, Vega at her bench with the test tube.
// SKETCHES: Mira is in a view for the first time, and nothing here is drawn in full until the owner has seen the
// sketch. Lyra and Vega keep their accepted poses (PV6-A's), turned to this camera.
//
// A pose is held in three dimensions (turn.mjs): X to the person's right, Y up from the floor, Z the way the hips
// face, in drawing units (239.7 units are 1.72 m). A pose or prop comes only from the place or the character, never
// from a role.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {ink} from '../room-b-people/lib.mjs';
import {UNITS_PER_METRE as U, add3, sub3, mul3, dot3, unit3, cross3, block} from '../room-b-people/turn.mjs';
import {PEOPLE, SCREEN} from '../room-b-people/poses.mjs';
import {STAND, legTo, armTo} from '../room-b-visit/stand.mjs';
import {cameraOf} from './camera.mjs';

const {INK} = ink;
const m = metres => metres * U;
const rad = d => (d * Math.PI) / 180;
/** The rig's public tones for things held (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});

/** Camera report D, version 2: each person's spot (room metres: x east, z north), the way they face, and their lamps. */
export const REPORT_D = Object.freeze({
  c8: Object.freeze({place: 'A', spot: [-0.738, 1.18], faces: 126.41, seen: 84.4, depthM: 1.69,
    lamps: [{name: 'lamp N1', azimuthDeg: -72.2, elevationDeg: 45.9, share: 0.16}, {name: 'lamp W1', azimuthDeg: -177.8, elevationDeg: 29.9, share: 0.08}, {name: 'the ring', azimuthDeg: 94.5, elevationDeg: 67.2, share: 0.6}],
    stage: {'390x844': {feet: [78.3, 565.2], tall: 283, box: [25.6, 291.1, 134.1, 575.4], head: [86.6, 337.5], headR: 35.4}, '430x932': {feet: [86.4, 633.7], tall: 312, box: [28.2, 331.5, 147.9, 645], head: [95.5, 382.6], headR: 39}}}),
  c3: Object.freeze({place: 'C', spot: [1.28, 0.02], faces: 90, seen: 172, depthM: 2.63,
    lamps: [{name: 'lamp E1', azimuthDeg: -18.8, elevationDeg: 35.5, share: 0.1}, {name: 'lamp E2', azimuthDeg: 92.7, elevationDeg: 34.7, share: 0.1}, {name: 'the ring', azimuthDeg: -144.5, elevationDeg: 69.5, share: 0.6}],
    stage: {'390x844': {feet: [345.6, 471.6], tall: 182}, '430x932': {feet: [381, 530.5], tall: 201}}}),
  c1: Object.freeze({place: 'E', spot: [0.74, 1.33], faces: 241.1, seen: -6.6, depthM: 2.97,
    lamps: [{name: 'lamp N2', azimuthDeg: -31.2, elevationDeg: 51.3, share: 0.18}, {name: 'lamp E1', azimuthDeg: 51.5, elevationDeg: 33.9, share: 0.09}, {name: 'the ring', azimuthDeg: 155.4, elevationDeg: 64.5, share: 0.56}],
    stage: {'390x844': {feet: [199.4, 452], tall: 161}, '430x932': {feet: [219.9, 508.9], tall: 178}}}),
});

const CAMERA = cameraOf('D');
/** A room point in a person's own frame: [X to their right, Z ahead], drawing units. */
export function inFrameOf({spot, faces}, [x, z]) {
  const f = [Math.sin(rad(faces)), Math.cos(rad(faces))], r = [f[1], -f[0]], d = [x - spot[0], z - spot[1]];
  return [(d[0] * r[0] + d[1] * r[1]) * U, (d[0] * f[0] + d[1] * f[1]) * U];
}
/** How the camera of view D sees a person of the report: the angle round them, its distance (drawing units) and how far off its line they stand. */
export const seenInD = id => { const p = REPORT_D[id]; return {angle: CAMERA.seenAngle(p.spot, p.faces), distance: CAMERA.distanceOf(p.spot), off: CAMERA.offOf(p.spot)}; };

// ---------- Mira (c8): spot (-0.74, 1.18), facing 126, seen at 84.4: side-on, from her right ----------

/**
 * Her tablet console, blocked in for a sketch (the room paints the real one): waist-high, its slanted top rising to
 * the north wall, its long side along that wall, its centre at (-0.55, 1.61). The size is the stand-in's.
 */
const CONSOLE_A = Object.freeze({centre: [-0.55, 1.61], long: 0.62, deep: 0.42, low: 0.83, high: 0.97});
function consoleA(cv, c, sk) {
  const {centre: [cx, cz], long, deep, low, high} = CONSOLE_A, who = REPORT_D.c8;
  const corners = [[cx - long / 2, cz - deep / 2], [cx + long / 2, cz - deep / 2], [cx + long / 2, cz + deep / 2], [cx - long / 2, cz + deep / 2]].map(p => inFrameOf(who, p));
  block(cv, sk.scene, corners, 0, [m(low), m(low), m(high), m(high)]);
}

/**
 * The tablet in her hands: a thin slab, drawn as the camera sees it. pose.tablet: {at, up, normal, wide, tall}: its
 * middle, the way its long side runs from its foot to its head, and the way its glass looks (the part of it square
 * to up is used). The glass is the screens' blue-green, its own light; nothing is written on it.
 */
export function tablet(cv, c, sk) {
  const t = sk.pose.tablet, p2 = sk.scene.p2;
  const up = unit3(t.up), n0 = sub3(t.normal, mul3(up, dot3(t.normal, up))), n = unit3(n0), side = cross3(n, up);
  const at = (a, b, k = 0) => add3(add3(add3(t.at, side, (a * t.wide) / 2), up, (b * t.tall) / 2), n, k);
  const quad = k => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(a, b, k));
  const thick = 1.5, eye = sk.scene.at ?? add3(t.at, [sk.scene.s, 0.3, sk.scene.c], 400);
  const glassSeen = dot3(n, sub3(eye, t.at)) > 0;
  const path = pts => `M${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
  // The edge turned to us, then the face turned to us: its back, or its glass.
  const edges = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
  const mid = p2(t.at);
  for (const [a, b] of edges) {
    const q = [at(a[0], a[1], -thick), at(b[0], b[1], -thick), at(b[0], b[1], 0), at(a[0], a[1], 0)], centre = mul3(add3(add3(q[0], q[1]), add3(q[2], q[3])), 0.25);
    const out = sub3(centre, add3(t.at, n, -thick / 2));
    if (dot3(out, sub3(eye, centre)) > 0) cv.raw(`<path d="${path(q.map(p2))}" fill="${STEEL.mid}" stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"/>`);
  }
  if (glassSeen) {
    const rim = quad(0).map(p2), glass = [[-0.86, -0.88], [0.86, -0.88], [0.86, 0.88], [-0.86, 0.88]].map(([a, b]) => p2(at(a, b, 0)));
    cv.raw(`<path d="${path(rim)}" fill="${STEEL.deep}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`);
    cv.flat(glass, SCREEN, {tension: 0.08});
  } else {
    cv.form(quad(-thick).map(p2), STEEL.deep, {weight: 1.3, depth: 1.2, tension: 0.12, rim: false, grain: false, seed: 91, step: 0.9, wobble: 0.08});
  }
  return mid;
}

/** Her stance at the console: the weight on her right leg, the left foot a little ahead. */
export function miraLegs() {
  const hipR = [10.5, 107, 0], hipL = [-10.5, 107, 0], aR = [11.5, 18.5, -6], aL = [-12, 18.5, 13];
  const right = legTo(hipR, aR, 1), left = legTo(hipL, aL, -1);
  return {pelvis: [0, 109, 0], hipR, hipL, kR: right.mid, aR: right.end, kL: left.mid, aL: left.end};
}

/**
 * The tablet held before her, and both arms to it: her far hand (the left) under its far edge, her near hand at its
 * glass. at: its middle. roll: how far its glass is turned toward her right, degrees. incline: how steeply it is held.
 */
export function withTablet(pose, {at, roll, incline = 52, wide = 27, tall = 34}) {
  const i = rad(incline), r = rad(roll);
  const up = [0, Math.sin(i), Math.cos(i)], back = [0, Math.cos(i), -Math.sin(i)], normal = add3(mul3(back, Math.cos(r)), [1, 0, 0], Math.sin(r));
  const n = unit3(sub3(normal, mul3(up, dot3(normal, up)))), side = cross3(n, up);
  const on = (a, b, k = 0) => add3(add3(add3(at, side, (a * wide) / 2), up, (b * tall) / 2), n, k);
  // The far hand holds it from below, near its foot; the near hand's fingers are on the glass.
  const holdL = on(-0.2, -1.02, -2.5), tapR = on(0.42, 0.18, 2.5);
  const wL = add3(holdL, [-3, -2.5, -6.5]), wR = add3(tapR, [5, 3, -6.5]);
  const left = armTo(pose.sL, wL, -1, [-0.7, -0.6, -0.6]), right = armTo(pose.sR, wR, 1, [0.75, -0.55, -0.7]);
  return {...pose, eL: left.mid, wL: left.end, eR: right.mid, wR: right.end, handL: {type: 'flat'}, handR: {type: 'open'}, tablet: {at, up, normal, wide, tall}};
}

const MIRA_BASE = Object.freeze({key: 'mira', id: 'c8', name: 'Mira', props: {consoleA, tablet}});

/**
 * The approved face: she stands side-on to us with her tablet, her head and shoulders turned a little our way to it,
 * her eyes down on its glass (the crew's own looking-down drawing of her approved face). Her head is turned about 40
 * degrees from where her feet point, 16 of it in the shoulders.
 */
export const miraApproved = Object.freeze({
  ...MIRA_BASE, key: 'mira-approved', title: 'Reading her tablet, her approved face',
  pose: withTablet({
    ...miraLegs(),
    neck: [1.2, 168.4, 2.4], twist: -16,
    sR: [24.4, 160.2, -4.6], sL: [-23.6, 159.6, 8.8],
    head: {kind: 'traced', view: 'down', tilt: 7},
    order: ['consoleA', 'armF', 'legF', 'legN', 'neck', 'torso', 'head', 'tablet', 'armN'],
  }, {at: [9.5, 139.5, 31], roll: 30}),
});

/**
 * As the view falls: side-on, her eyes on the tablet held straight before her. Her face is side-on, which the crew
 * has no drawing for: this head is new, by code (heads-more.mjs).
 */
export const miraSide = Object.freeze({
  ...MIRA_BASE, key: 'mira-side', title: 'Reading her tablet, side-on',
  pose: withTablet({
    ...miraLegs(),
    neck: [0, 168.2, 4], skull: [0, 194.2, 11.5],
    sR: [25, 159.8, 3], sL: [-25, 159.8, 3],
    head: {kind: 'turned', yaw: 0, pitch: 16},
    order: ['consoleA', 'armF', 'legF', 'legN', 'neck', 'torso', 'tablet', 'armN', 'head'],
  }, {at: [1, 139, 33.5], roll: 9}),
});

// ---------- Lyra (c3): spot (1.28, 0.02), facing 90, seen at 172: from behind ----------

/** Her console, blocked in for a sketch: its working edge 0.25 m in front of her feet (PV6-A's). */
const CONSOLE_C = Object.freeze({near: m(0.25), far: m(0.65), half: m(0.275), low: m(0.83), high: m(0.95)});
const consoleC = (cv, c, sk) => block(cv, sk.scene, [[-CONSOLE_C.half, CONSOLE_C.near], [CONSOLE_C.half, CONSOLE_C.near], [CONSOLE_C.half, CONSOLE_C.far], [-CONSOLE_C.half, CONSOLE_C.far]], 0, [CONSOLE_C.low, CONSOLE_C.low, CONSOLE_C.high, CONSOLE_C.high]);

/** PV6-A's accepted pose, typing, seen from straight behind: only the order of the parts is this view's. */
export const lyraBehind = Object.freeze({
  key: 'lyra-behind', id: 'c3', name: 'Lyra', title: 'Typing, eyes on the console',
  pose: {...PEOPLE.c3.pose, order: ['consoleC', 'armF', 'armN', 'legF', 'legN', 'neck', 'torso', 'belt', 'head']},
  props: {consoleC},
});

// ---------- Vega (c1): spot (0.74, 1.33), facing 241, seen at -6.6: from the front, a little from her left ----------

/** Her bench, blocked in for a sketch, as camera report v4 places it from her spot (poses of the first sketches). */
const BENCH_E = Object.freeze({centre: [m(-0.5598), m(-0.2278)], turn: 19.9, half: m(0.5), deep: m(0.23), top: m(0.84)});
function benchE(cv, c, sk) {
  const t = rad(BENCH_E.turn), cs = Math.cos(t), sn = Math.sin(t);
  const corners = [[-BENCH_E.deep, -BENCH_E.half], [BENCH_E.deep, -BENCH_E.half], [BENCH_E.deep, BENCH_E.half], [-BENCH_E.deep, BENCH_E.half]].map(([x, z]) => [x * cs + z * sn + BENCH_E.centre[0], -x * sn + z * cs + BENCH_E.centre[1]]);
  block(cv, sk.scene, corners, 0, BENCH_E.top);
}

/**
 * The test tube in the fist of a named side ('N' or 'F'): the accepted module's tube (poses.mjs), which is written
 * for the near arm alone. In this view the hand that holds it is on the far side.
 */
export function tubeIn(side) {
  return (cv, c, sk) => {
    const w = sk[`w${side}`], e = sk[`e${side}`], l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1;
    const at = [w[0] + ((w[0] - e[0]) / l) * 4.4, w[1] + ((w[1] - e[1]) / l) * 4.4];
    cv.group(`translate(${at[0].toFixed(2)} ${at[1].toFixed(2)}) rotate(${sk.pose.tube ?? 0})`, () => {
      cv.form([[-2.3, -21], [2.3, -21], [2.3, 5.6], [0, 7.6], [-2.3, 5.6]], STEEL.pale, {weight: 1.3, depth: 0.8, tension: 0.3, rim: false, grain: false, seed: 301, step: 0.8});
      cv.flat([[-1.5, -11], [1.5, -11], [1.5, 5], [0, 6.4], [-1.5, 5]], '#E3D6C2', {tension: 0.3});
      cv.line([[-3, -21], [3, -21]], {weight: 1.5, taper: 'none'});
    });
  };
}

/**
 * PV6-A's accepted pose with one change for this camera. Atlas sees her from the front, and her approved face is a
 * three-quarter one: so the tube is held up to her right, toward lamp N1 on the north wall, where that face looks
 * (in Mira's view it is straight ahead of her). Her other hand stays on the bench's edge, where the report puts it;
 * the bench is nearer to Atlas than she is, so that arm is drawn over it.
 */
export const vegaFront = Object.freeze({
  key: 'vega-front', id: 'c1', name: 'Vega', title: 'The test tube held up to the lamp',
  pose: (() => {
    const base = PEOPLE.c1.pose, sR = [23.6, 161.4, 2.6], sL = [-24.4, 158.6, 1.2];
    const right = armTo(sR, [30, 178, 42], 1, [0.35, -1, -0.2]);
    return {
      ...base, twist: -6, neck: [-1, 168.6, 2.5], sR, sL, eR: right.mid, wR: right.end, handR: {type: 'fist', angle: -96}, tube: 4,
      head: {kind: 'traced', view: 'front', tilt: 4, flip: true, from: [-5, -28]},
      order: ['legF', 'legN', 'neck', 'torso', 'head', 'armF', 'tubeFar', 'benchE', 'armN'],
    };
  })(),
  props: {tubeFar: tubeIn('F'), benchE},
  /** What the room draws again over her bench: the arm whose hand is on it. */
  front: ['armN'],
});

/** The sketches of view D, far to near. */
export const SKETCHES_D = Object.freeze({miraApproved, miraSide, lyraBehind, vegaFront});
export {STAND};
