// The three people of Lyra's view of Room B (view C) at their stations, as station.mjs draws and mounts a person,
// posed to its camera report (version 2, on the Rooms builder's sheet 1795023667-cc8e):
//   Mira, from the front (5.6 degrees round, from her left): the pose of Juno's view, reading the tablet she holds up
//     in both hands at her console, her approved face with its eyes down. Lyra sees the tablet's back.
//   Juno, from the front (2.1 degrees round), behind the laptop cart: on the stool, both hands at the laptop's keys,
//     the approved face with its eyes down. Lyra sees the laptop's lid from its back.
//   Atlas, a front three-quarter from his right (36.4 degrees round), behind his bench: leaning on it with both
//     hands, as in Juno's and Vega's views, his approved face with its eyes down.
// The room paints the furniture. A pose or prop comes only from the place or the character, never from a role.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {ink} from '../room-b-people/lib.mjs';
import {PEOPLE, SCREEN} from '../room-b-people/poses.mjs';
import {UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {cameraOf} from './camera.mjs';
import {STATIONS_B, atlasAt, atlasWork} from './stations-b.mjs';
import {finishAt} from './finish.mjs';

const TAU = Math.PI * 2;
const {INK} = ink;
const rad = d => (d * Math.PI) / 180;
/** The rig's public tones for things held (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});

/** Camera report C, version 2: each person's spot (room metres: x east, z north), the way they face, and their lamps. */
export const REPORT_C = Object.freeze({
  c8: Object.freeze({place: 'A', spot: [-1.629296, 1.576], faces: 126.41, seen: -5.6, depthM: 3.309,
    lamps: [{name: 'lamp N1', azimuthDeg: 148.6, elevationDeg: 49.1, share: 0.21}, {name: 'lamp W1', azimuthDeg: -74.9, elevationDeg: 33.8, share: 0.12}, {name: 'lamp W2', azimuthDeg: -82.7, elevationDeg: 18.1, share: 0.04}, {name: 'the ring', azimuthDeg: -135.9, elevationDeg: 49.3, share: 0.54}]}),
  c7: Object.freeze({place: 'B', spot: [0, -1.08], faces: 70, seen: -2.1, depthM: 1.68,
    lamps: [{name: 'lamp S1', azimuthDeg: -99.7, elevationDeg: 43.6, share: 0.14}, {name: 'lamp S2', azimuthDeg: -146.9, elevationDeg: 27.8, share: 0.06}, {name: 'lamp E2', azimuthDeg: 177.7, elevationDeg: 23.4, share: 0.05}, {name: 'the ring', azimuthDeg: 90, elevationDeg: 73.4, share: 0.61}]}),
  c4: Object.freeze({place: 'D', spot: [-1.68, -0.396596], faces: 53.59, seen: 36.4, depthM: 3.36,
    lamps: [{name: 'lamp W2', azimuthDeg: -65.1, elevationDeg: 52, share: 0.19}, {name: 'lamp W1', azimuthDeg: 69.4, elevationDeg: 46.8, share: 0.16}, {name: 'lamp S1', azimuthDeg: -139.5, elevationDeg: 19.5, share: 0.03}, {name: 'the ring', azimuthDeg: 166.7, elevationDeg: 60.1, share: 0.53}]}),
});

const CAMERA = cameraOf('C');
const seen = id => { const p = REPORT_C[id]; return {angle: CAMERA.seenAngle(p.spot, p.faces), distance: CAMERA.distanceOf(p.spot), off: CAMERA.offOf(p.spot)}; };
const finish = id => { const f = finishAt(REPORT_C[id].depthM); return {edge: f.edge, weight: f.weight}; };

/**
 * Where a point of a person's own frame ([to their right, up, ahead], drawing units) is in their drawing as this
 * view's camera sees it: [to the picture's right, up] from their feet's point, drawing units. The figure itself is
 * drawn as from far off, at one size; a thing that stands well nearer the camera than the person is (the laptop
 * between Juno and Lyra) is put where the room's own camera has it, so it sits on the painted furniture.
 */
function inDrawing(who, [X, Y, Z]) {
  const f = [Math.sin(rad(who.faces)), Math.cos(rad(who.faces))], r = [f[1], -f[0]];
  const feet = CAMERA.seen(who.spot), p = CAMERA.seen([who.spot[0] + (r[0] * X + f[0] * Z) / U, who.spot[1] + (r[1] * X + f[1] * Z) / U]);
  return [(p.across / p.depth - feet.across / feet.depth) * feet.depth * U, (CAMERA.eye / feet.depth - (CAMERA.eye - Y / U) / p.depth) * feet.depth * U];
}

// ---------- Mira (c8): spot (-1.63, 1.58), facing 126, seen at -5.6: from the front, a little from her left ----------

/**
 * The pose of Juno's view, seen from the front: she stands behind her console and reads the tablet she holds up before
 * her chest in both hands. Its back shows. Seen from her left, her approved face is the drawing as approved.
 */
const MIRA_POSE = Object.freeze({...STATIONS_B.c8.pose, head: {kind: 'traced', view: 'down', tilt: 4, flip: true}});

// ---------- Juno (c7): spot (0, -1.08), facing 70, seen at -2.1: from the front, behind the laptop cart ----------

/**
 * The laptop on the painted cart's top, in Juno's own frame (drawing units): the top's height (the plan's 0.62 m),
 * the hinge's distance ahead, the lid's half width, how far its head leans away, how tall it is, and how far to
 * Juno's right it stands. The cart's edge on Juno's side is the plan's 0.25 m ahead (34.8 units), and the room paints
 * the top's glassware in front of that edge: so the laptop stands at the edge, behind the glass, and the room's
 * layer of the cart is drawn over its lower part.
 */
const LAPTOP_C = Object.freeze({top: 86.4, far: 38, half: 19, lean: 7, tall: 27, right: 0});
const path = pts => `M${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
/**
 * The laptop's lid from its back, as in Vega's view: plain steel, a little of the screen's light past its edge.
 * Nothing is written on it. It stands between Juno and Lyra, so it is put where the room's camera has it.
 */
function lidBack(cv, c, sk) {
  const {top: y, far, half, lean, tall, right} = LAPTOP_C, [ax, floor] = sk.cam.p2([0, 0, 0]);
  const at = P => { const [dx, up] = inDrawing(REPORT_C.c7, P); return [ax - dx, floor - up]; };
  const lid = (grow = 0, back = 0) => [[right - half - grow, y + 1.6 - grow, far + back], [right + half + grow, y + 1.6 - grow, far + back], [right + half + grow, y + tall + grow, far + lean + back], [right - half - grow, y + tall + grow, far + lean + back]].map(at);
  cv.raw(`<path d="${path(lid(1.2, -0.8))}" fill="${SCREEN}" opacity="0.55"/>`);
  cv.form(lid(0, 0.6), STEEL.mid, {weight: 1.3, depth: 1.3, tension: 0.1, rim: false, grain: false, seed: 88, step: 0.9, wobble: 0.08});
  const inner = [[right - half * 0.72, y + 1.6 + tall * 0.2, far + lean * 0.2 + 0.7], [right + half * 0.72, y + 1.6 + tall * 0.2, far + lean * 0.2 + 0.7], [right + half * 0.72, y + tall * 0.86, far + lean * 0.86 + 0.7], [right - half * 0.72, y + tall * 0.86, far + lean * 0.86 + 0.7]].map(at);
  cv.raw(`<path d="${path(inner)}" fill="none" stroke="${STEEL.light}" stroke-width="0.8" stroke-linejoin="round" opacity="0.7"/>`);
  cv.raw(`<path d="${path(lid(0, 0.6))}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`);
}

/**
 * The accepted pose of Mira's view, seen from the front across the cart: on the stool, hunched to the laptop, both
 * hands at its keys behind the lid. The arms come down to where the camera has the keys (the cart is nearer to Lyra
 * than Juno is, so its top lies lower in the picture). The head is the approved face, its eyes down on the screen.
 */
const JUNO_POSE = Object.freeze({
  ...PEOPLE.c7.pose,
  eR: [28, 85, 12], wR: [12, 80, 22], handR: {type: 'flat'},
  eL: [-28, 85, 12], wL: [-12, 80, 22], handL: {type: 'flat'},
  head: {kind: 'traced', view: 'down', tilt: 10, from: [-4, -17]},
  order: ['legF', 'legN', 'neck', 'torso', 'belt', 'armF', 'armN', 'lid', 'head'],
});

/** Typing for a few seconds, then a stop to read: the accepted module's own rhythm for Juno, both arms at the keys. */
function junoWork({T, r, up, parts, drift, sk, f3, stepped, working, ease}) {
  const cycle = 6600, u = T % cycle, typing = ease(u / 300) * (1 - ease((u - 4200) / 300)), reading = 1 - typing;
  const near = working(T, 29, [-1.5, -0.4, 0.8, 1.6], 300), far = working(T, 31, [-1.4, 0.2, 1.5], 260);
  parts.armN = `${up} rotate(${f3(stepped(r * typing * 0.7 * near.at, 0.1))} ${f3(sk.sN[0])} ${f3(sk.sN[1])})`;
  parts.armF = `${up} rotate(${f3(stepped(-r * typing * 0.7 * far.at, 0.1))} ${f3(sk.sF[0])} ${f3(sk.sF[1])})`;
  drift.tilt += r * (0.5 * typing * Math.sin((TAU * T) / 900) - 2.2 * reading);
}

// ---------- Atlas (c4): spot (-1.68, -0.40), facing 54, seen at 36.4: a front three-quarter, from his right ----------

/**
 * The painted top of his bench in this view's picture, from his feet (drawing units). Its back edge, on his side, is
 * painted 101.6 units up across his place (the Rooms builder's bench-C.json: y 374.3 on the 390 stage), lower than
 * the plan's 0.84 m; it is the plan's 0.27 m in front of him.
 */
const BENCH_C = Object.freeze({top: 98.2, edge: 37.6});
/**
 * Leaning on his bench with both hands, as in Juno's and Vega's views, seen across the bench: his hands lie on its
 * top behind the microscope and the rack of tubes, which the room paints over them.
 */
const ATLAS_POSE = Object.freeze({
  ...atlasAt(BENCH_C, {lean: [11, 0], sink: 6}), handR: {type: 'flat'}, handL: {type: 'flat'},
  head: {kind: 'traced', view: 'down', tilt: 7},
  order: ['legF', 'legN', 'neck', 'torso', 'belt', 'armF', 'armN', 'head'],
});

/** The three at their stations, by the crew's ids. */
export const STATIONS_C = Object.freeze({
  c8: Object.freeze({
    id: 'c8', name: 'Mira', key: 'mira-tablet-c', title: 'Reading her tablet', ...seen('c8'), ...finish('c8'),
    pose: MIRA_POSE, props: STATIONS_B.c8.props,
    lamps: REPORT_C.c8.lamps, face: true, depthM: REPORT_C.c8.depthM, breathMs: 4500,
    /** The tablet's glass: a little of its light on her face and hands, which are right at it. */
    glow: STATIONS_B.c8.glow,
    work: STATIONS_B.c8.work,
  }),
  c7: Object.freeze({
    id: 'c7', name: 'Juno', key: 'juno-laptop-c', title: 'At the laptop, on the stool', ...seen('c7'), ...finish('c7'),
    pose: JUNO_POSE, props: {lid: lidBack},
    lamps: REPORT_C.c7.lamps, face: true, depthM: REPORT_C.c7.depthM, breathMs: 4700,
    /** The laptop's screen, behind its lid: its light on Juno's face and hands, which are right at it. */
    glow: {...PEOPLE.c7.glow, at3: [0, 106, 58]},
    work: junoWork,
  }),
  c4: Object.freeze({
    id: 'c4', name: 'Atlas', key: 'atlas-bench-c', title: 'Leaning on his bench', ...seen('c4'), ...finish('c4'),
    pose: ATLAS_POSE, props: {},
    lamps: REPORT_C.c4.lamps, glow: null, face: true, depthM: REPORT_C.c4.depthM, breathMs: 4700,
    work: atlasWork,
  }),
});
/** Far to near from Lyra's place: the order the room draws them in. */
export const STATIONS_C_ORDER = Object.freeze(['c4', 'c8', 'c7']);
