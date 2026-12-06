// The three people of Vega's view of Room B (view E) at their stations, as station.mjs draws and mounts a person,
// posed to its camera report (version 2, on the Rooms builder's sheet 1795013666-8d7e):
//   Juno, from the left and a little from the front (62.6 degrees round): the accepted pose of Mira's view, on the
//     stool at the laptop cart, seen from further forward. Vega sees the laptop's lid from its back.
//   Atlas, from the front (6.8 degrees round), behind his bench: leaning on it with both hands, as in Juno's view,
//     his approved face with its eyes down.
//   Lyra, in profile from her left (97.5 degrees round), the nearest of the three: the accepted pose of Mira's view,
//     typing at her console, her eyes on it.
// The room paints the furniture. A pose or prop comes only from the place or the character, never from a role.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {ink} from '../room-b-people/lib.mjs';
import {PEOPLE, SCREEN, LAPTOP} from '../room-b-people/poses.mjs';
import {handAlone} from '../room-b-people/turn.mjs';
import {cameraOf} from './camera.mjs';
import {restOf, lyraWork} from './stations-d.mjs';
import {atlasAt, atlasWork} from './stations-b.mjs';
import {finishAt} from './finish.mjs';

const TAU = Math.PI * 2;
const {INK} = ink;
/** The rig's public tones for things held (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});

/** Camera report E, version 2: each person's spot (room metres: x east, z north), the way they face, and their lamps. */
export const REPORT_E = Object.freeze({
  c7: Object.freeze({place: 'B', spot: [0.6, -1.68], faces: 70, seen: -62.6, depthM: 3.334,
    lamps: [{name: 'lamp S1', azimuthDeg: 40.4, elevationDeg: 58.1, share: 0.2}, {name: 'lamp S2', azimuthDeg: -87.3, elevationDeg: 46.7, share: 0.15}, {name: 'lamp E2', azimuthDeg: -134.3, elevationDeg: 29.2, share: 0.07}, {name: 'the ring', azimuthDeg: 142.6, elevationDeg: 59, share: 0.49}]}),
  c3: Object.freeze({place: 'C', spot: [1.28, -0.15], faces: 90, seen: -97.5, depthM: 1.67,
    lamps: [{name: 'lamp E2', azimuthDeg: -56.4, elevationDeg: 38, share: 0.12}, {name: 'lamp E1', azimuthDeg: -167.1, elevationDeg: 32.5, share: 0.09}, {name: 'lamp S2', azimuthDeg: -19.9, elevationDeg: 25.1, share: 0.05}, {name: 'the ring', azimuthDeg: 79, elevationDeg: 69.3, share: 0.6}]}),
  c4: Object.freeze({place: 'D', spot: [-1.472, -0.678], faces: 53.59, seen: -6.8, depthM: 3.01,
    lamps: [{name: 'lamp W2', azimuthDeg: 38.9, elevationDeg: 55.5, share: 0.2}, {name: 'lamp W1', azimuthDeg: 136.9, elevationDeg: 36.8, share: 0.11}, {name: 'lamp S1', azimuthDeg: -69.4, elevationDeg: 22.3, share: 0.04}, {name: 'the ring', azimuthDeg: -132.6, elevationDeg: 62.4, share: 0.55}]}),
});

const CAMERA = cameraOf('E');
const seen = id => { const p = REPORT_E[id]; return {angle: CAMERA.seenAngle(p.spot, p.faces), distance: CAMERA.distanceOf(p.spot), off: CAMERA.offOf(p.spot)}; };
const finish = id => { const f = finishAt(REPORT_E[id].depthM); return {edge: f.edge, weight: f.weight}; };

// ---------- Juno (c7): spot (0.60, -1.68), facing 70, seen at -62.6: from the left, a little from the front ----------

const path = pts => `M${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
/**
 * The laptop's deck on the painted cart's top, as the accepted module draws it (poses.mjs laptop), without its lid:
 * from this side the lid is seen from its back, and is drawn on its own after Juno's hands.
 */
function laptopDeck(cv, c, sk) {
  const p2 = sk.scene.p2, {top: y, near, far, half} = LAPTOP, side = Math.sign(sk.scene.s || 1) * half;
  const deck = [[-half, y + 1.6, near], [half, y + 1.6, near], [half, y + 1.6, far], [-half, y + 1.6, far]].map(p2);
  const edge = [[side, y, near], [side, y + 1.6, near], [side, y + 1.6, far], [side, y, far]].map(p2);
  const front = [[-half, y, near], [half, y, near], [half, y + 1.6, near], [-half, y + 1.6, near]].map(p2);
  cv.form(deck, STEEL.mid, {weight: 1.2, depth: 1.2, tension: 0.12, rim: false, grain: false, seed: 85, step: 0.9, wobble: 0.1});
  cv.form(edge, STEEL.deep, {weight: 1, depth: 0, tension: 0.12, rim: false, grain: false, seed: 86, step: 0.9, wobble: 0.08});
  cv.form(front, STEEL.deep, {weight: 1, depth: 0, tension: 0.12, rim: false, grain: false, seed: 87, step: 0.9, wobble: 0.08});
  for (const k of [0.34, 0.62]) {
    const a = [deck[0][0] + (deck[1][0] - deck[0][0]) * k, deck[0][1] + (deck[1][1] - deck[0][1]) * k], b = [deck[3][0] + (deck[2][0] - deck[3][0]) * k, deck[3][1] + (deck[2][1] - deck[3][1]) * k];
    cv.line([[a[0] + (b[0] - a[0]) * 0.12, a[1] + (b[1] - a[1]) * 0.12], [a[0] + (b[0] - a[0]) * 0.8, a[1] + (b[1] - a[1]) * 0.8]], {weight: 0.7, color: STEEL.light, taper: 'none'});
  }
}
/**
 * The laptop's lid from its back: plain steel, a little of the screen's light past the edge that is turned to her.
 * Nothing is written on it.
 */
function laptopLid(cv, c, sk) {
  const p2 = sk.scene.p2, {top: y, far, half, lean, tall} = LAPTOP;
  const lid = (grow = 0, back = 0) => [[-half - grow, y + 1.6 - grow, far + back], [half + grow, y + 1.6 - grow, far + back], [half + grow, y + tall + grow, far + lean + back], [-half - grow, y + tall + grow, far + lean + back]].map(p2);
  cv.raw(`<path d="${path(lid(1.2, -0.8))}" fill="${SCREEN}" opacity="0.55"/>`);
  cv.form(lid(0, 0.6), STEEL.mid, {weight: 1.3, depth: 1.3, tension: 0.1, rim: false, grain: false, seed: 88, step: 0.9, wobble: 0.08});
  const inner = [[-half * 0.72, y + 1.6 + tall * 0.2, far + lean * 0.2 + 0.7], [half * 0.72, y + 1.6 + tall * 0.2, far + lean * 0.2 + 0.7], [half * 0.72, y + tall * 0.86, far + lean * 0.86 + 0.7], [-half * 0.72, y + tall * 0.86, far + lean * 0.86 + 0.7]].map(p2);
  cv.raw(`<path d="${path(inner)}" fill="none" stroke="${STEEL.light}" stroke-width="0.8" stroke-linejoin="round" opacity="0.7"/>`);
  cv.raw(`<path d="${path(lid(0, 0.6))}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`);
}
const handFar = (cv, c, sk) => handAlone(cv, c, sk, 'F');

/**
 * The accepted pose of Mira's view, seen from further forward: on the stool, hunched to the laptop, both hands at its
 * keys. The head is the accepted one of that pose (Juno's side face, bowed to the screen).
 */
const JUNO_POSE = Object.freeze({
  ...PEOPLE.c7.pose,
  order: ['legF', 'armF', 'neck', 'torso', 'legN', 'belt', 'laptop', 'handFar', 'armN', 'lid', 'head'],
});

/** Typing for a few seconds, then a stop to read: the accepted module's own motion for Juno. */
function junoWork({T, r, up, parts, drift, sk, f3, stepped, working, ease}) {
  const cycle = 6600, u = T % cycle, typing = ease(u / 300) * (1 - ease((u - 4200) / 300)), reading = 1 - typing;
  const near = working(T, 29, [-1.5, -0.4, 0.8, 1.6], 300), far = working(T, 31, [-1.4, 0.2, 1.5], 260), s = sk.sN;
  parts.armN = `${up} rotate(${f3(stepped(r * typing * 0.7 * near.at, 0.1))} ${f3(s[0])} ${f3(s[1])})`;
  parts.handN = `translate(0 ${f3(stepped(r * typing * near.tap * 0.7, 0.1))})`;
  parts.handFar = `${up} translate(${f3(stepped(r * typing * far.at, 0.1))} ${f3(stepped(r * typing * far.tap * 0.7, 0.1))})`;
  drift.tilt += r * (0.5 * typing * Math.sin((TAU * T) / 900) - 2.2 * reading);
}

// ---------- Atlas (c4): spot (-1.47, -0.68), facing 54, seen at -6.8: from the front, behind his bench ----------

/**
 * The painted top of his bench in this view's picture, from his feet (drawing units). Its back edge, on his side, is
 * painted 0.715 m up (the Rooms builder's bench-E.json reads 0.71 to 0.72 m across his place), lower than the plan's
 * 0.84 m; it is the plan's 0.27 m in front of him.
 */
const BENCH_E = Object.freeze({top: 99.6, edge: 37.6});
/**
 * Leaning on his bench with both hands, as in Juno's view, seen from the front across the bench: he leans a little
 * further for the lower top. His left hand lies on the top between the microscope and the rack of tubes, and is drawn
 * again over the bench with its arm. His right hand lies behind the microscope, which the room paints over it.
 */
const ATLAS_POSE_E = Object.freeze({
  ...atlasAt(BENCH_E, {lean: [22, 0], sink: 12, wrists: {L: [-33, 91, 48], R: [24, 91, 46]}}), twist: -4, handR: {type: 'flat'}, handL: {type: 'flat', angle: 20},
  head: {kind: 'traced', view: 'down', tilt: 5},
  order: ['legF', 'legN', 'neck', 'torso', 'belt', 'restFar', 'armF', 'restNear', 'armN', 'head'],
});

// ---------- Lyra (c3): spot (1.28, -0.15), facing 90, seen at -97.5: in profile, from her left ----------

/**
 * The accepted pose of Mira's view, seen from her left side: standing square to her console, both hands on its
 * glass, her eyes on it. The head is the pose's own, turned with her: at this angle it is her side view.
 */
const LYRA_POSE = Object.freeze({
  ...PEOPLE.c3.pose,
  order: ['armF', 'legF', 'legN', 'neck', 'torso', 'belt', 'head', 'armN'],
});
/** The same pose with the approved face, its eyes down, the head turned our way from the console (for comparison). */
export const LYRA_POSE_FACE = Object.freeze({...LYRA_POSE, head: {kind: 'traced', view: 'down', tilt: 6}});

/** The three at their stations, by the crew's ids. */
export const STATIONS_E = Object.freeze({
  c7: Object.freeze({
    id: 'c7', name: 'Juno', key: 'juno-laptop-e', title: 'At the laptop, on the stool', ...seen('c7'), ...finish('c7'),
    pose: JUNO_POSE, props: {laptop: laptopDeck, lid: laptopLid, handFar},
    /** The cart's nearer part is drawn over Juno: the laptop and Juno's hands are drawn again over it. */
    front: ['laptop', 'handFar', 'armN', 'lid'],
    lamps: REPORT_E.c7.lamps, glow: PEOPLE.c7.glow, face: true, depthM: REPORT_E.c7.depthM, breathMs: 4700,
    /** The painted stool's foot on the deck, from Juno's feet's point as this view's picture has it (drawing units). */
    seat: {right: 9.8, down: 10, rx: 30, ry: 7},
    work: junoWork,
  }),
  c4: Object.freeze({
    id: 'c4', name: 'Atlas', key: 'atlas-bench-e', title: 'Leaning on his bench', ...seen('c4'), ...finish('c4'),
    pose: ATLAS_POSE_E, props: {restNear: restOf('N'), restFar: restOf('F')},
    /** His bench stands between him and Vega: his left arm and its hand are drawn again over its top. */
    front: ['restNear', 'armN'],
    lamps: REPORT_E.c4.lamps, glow: null, face: true, depthM: REPORT_E.c4.depthM, breathMs: 4700,
    work: atlasWork,
  }),
  c3: Object.freeze({
    id: 'c3', name: 'Lyra', key: 'lyra-side-e', title: 'Typing, eyes on the console', ...seen('c3'), ...finish('c3'),
    pose: LYRA_POSE, props: {},
    /** The near corner of her console is nearer than she is: her near arm is drawn again over it. */
    front: ['armN'],
    lamps: REPORT_E.c3.lamps, glow: PEOPLE.c3.glow, face: true, depthM: REPORT_E.c3.depthM, breathMs: 3900,
    work: lyraWork,
  }),
});
/** Far to near from Vega's place: the order the room draws them in. */
export const STATIONS_E_ORDER = Object.freeze(['c7', 'c4', 'c3']);
