// The three people of Juno's view of Room B (view B) at their stations, as station.mjs draws and mounts a person,
// posed to its camera report (version 2, on the Rooms builder's sheet 1795009181-bcdd):
//   Mira, a front three-quarter from her right: reading the tablet she holds up in both hands at her console, her
//     approved face with its eyes down. Juno sees the tablet's back.
//   Atlas, in profile from his right: leaning on his bench with both hands, looking down at it (the released
//     "leanBench", turned side-on), his head turned our way so the approved face with its eyes down is the one shown.
//     No new head angle: it is how Mira stands in Atlas's own view.
//   Vega, a front three-quarter from her left: the accepted pose of Mira's view, the tube before her eyes and her
//     other hand on her bench, seen from her other side. Her bench stands between her and Juno.
// The room paints the furniture. A pose or prop comes only from the place or the character, never from a role.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {ink} from '../room-b-people/lib.mjs';
import {PEOPLE, SCREEN} from '../room-b-people/poses.mjs';
import {handAlone, add3, sub3, mul3, dot3, unit3, cross3} from '../room-b-people/turn.mjs';
import {legTo, armTo} from '../room-b-visit/stand.mjs';
import {cameraOf} from './camera.mjs';
import {tubeIn, miraLegs} from './people-d.mjs';
import {restOf, vegaWork} from './stations-d.mjs';
import {finishAt} from './finish.mjs';

const TAU = Math.PI * 2;

/** Camera report B, version 2: each person's spot (room metres: x east, z north), the way they face, and their lamps. */
export const REPORT_B = Object.freeze({
  c8: Object.freeze({place: 'A', spot: [-1.038296, 1.68], faces: 126.41, seen: 36.4, depthM: 3.517,
    lamps: [{name: 'lamp N1', azimuthDeg: 25.5, elevationDeg: 71.6, share: 0.28}, {name: 'lamp W1', azimuthDeg: -127.6, elevationDeg: 27.7, share: 0.07}, {name: 'the ring', azimuthDeg: 166, elevationDeg: 55, share: 0.51}]}),
  c4: Object.freeze({place: 'D', spot: [-1.68, -0.046596], faces: 53.59, seen: 80.6, depthM: 2.067,
    lamps: [{name: 'lamp W1', azimuthDeg: -17.5, elevationDeg: 60.3, share: 0.22}, {name: 'lamp W2', azimuthDeg: -145.9, elevationDeg: 40.5, share: 0.12}, {name: 'the ring', azimuthDeg: 106.2, elevationDeg: 61.1, share: 0.53}]}),
  c1: Object.freeze({place: 'E', spot: [0.458, 1.525], faces: 241.1, seen: -53, depthM: 2.913,
    lamps: [{name: 'lamp N2', azimuthDeg: 69, elevationDeg: 50.7, share: 0.18}, {name: 'lamp N1', azimuthDeg: -55.7, elevationDeg: 29.2, share: 0.07}, {name: 'the ring', azimuthDeg: -145.6, elevationDeg: 63, share: 0.57}]}),
});

const CAMERA = cameraOf('B');
const seen = id => { const p = REPORT_B[id]; return {angle: CAMERA.seenAngle(p.spot, p.faces), distance: CAMERA.distanceOf(p.spot), off: CAMERA.offOf(p.spot)}; };
const finish = id => { const f = finishAt(REPORT_B[id].depthM); return {edge: f.edge, weight: f.weight}; };

// ---------- Mira (c8): spot (-1.04, 1.68), facing 126, seen at 36.4: a front three-quarter, from her right ----------

const {INK} = ink;
const rad = d => (d * Math.PI) / 180;
/** The rig's public tones for things held (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});

/**
 * The tablet she holds, seen from its back: a thin steel slab with a raised rim, and a little of its glass's light
 * round the edge that is turned to her. pose.tablet: {at, up, normal, wide, tall} as in Atlas's view (people-d.mjs),
 * where its glass is the side that shows. Nothing is written on it.
 */
function tabletBack(cv, c, sk) {
  const t = sk.pose.tablet, p2 = sk.scene.p2;
  const up = unit3(t.up), n = unit3(sub3(t.normal, mul3(up, dot3(t.normal, up)))), side = cross3(n, up);
  const at = (a, b, k = 0) => add3(add3(add3(t.at, side, (a * t.wide) / 2), up, (b * t.tall) / 2), n, k);
  const quad = (inset, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p2(at(a * inset, b * inset, k)));
  const path = pts => `M${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
  // The glass's light past the slab's edge, then the slab, its rim, and the plate in its middle.
  cv.raw(`<path d="${path(quad(1.08, 0.6))}" fill="${SCREEN}" opacity="0.5"/>`);
  cv.form(quad(1, -1.5), STEEL.mid, {weight: 1.4, depth: 1.4, tension: 0.12, rim: false, grain: false, seed: 93, step: 0.9, wobble: 0.08});
  cv.raw(`<path d="${path(quad(0.8, -1.6))}" fill="none" stroke="${STEEL.light}" stroke-width="0.9" stroke-linejoin="round" opacity="0.8"/>`);
  cv.raw(`<path d="${path([[-0.3, 0.42], [0.3, 0.42], [0.3, 0.62], [-0.3, 0.62]].map(([a, b]) => p2(at(a, b, -1.6))))}" fill="${STEEL.deep}" stroke="${INK}" stroke-width="0.5" stroke-linejoin="round" opacity="0.85"/>`);
}

/**
 * She stands at the corner of her console and reads the tablet she holds up before her chest in both hands, her head
 * bowed to its glass. The glass is turned to her: from Juno's place its back shows, with her fingers on its edges.
 */
const MIRA_POSE = (() => {
  const base = {...miraLegs(), neck: [0.4, 168.4, 3.2], twist: -5, sR: [24.8, 160, 2], sL: [-24.8, 159.8, 4]};
  const at = [1.5, 137.5, 31], incline = rad(68), roll = rad(-10), wide = 27, tall = 34;
  const up = [0, Math.sin(incline), Math.cos(incline)], back = [0, Math.cos(incline), -Math.sin(incline)], normal = add3(mul3(back, Math.cos(roll)), [1, 0, 0], Math.sin(roll));
  const n = unit3(sub3(normal, mul3(up, dot3(normal, up)))), side = cross3(n, up);
  const on = (a, b, k = 0) => add3(add3(add3(at, side, (a * wide) / 2), up, (b * tall) / 2), n, k);
  // A hand on each side of it, the fingers round its back: the wrists come to it from outside and below.
  const wR = add3(on(1.02, -0.3, -1), [6.5, -4.5, -4]), wL = add3(on(-1.02, -0.45, -1), [-6.5, -4.5, -4]);
  const right = armTo(base.sR, wR, 1, [0.8, -0.5, -0.5]), left = armTo(base.sL, wL, -1, [-0.8, -0.5, -0.5]);
  return {
    ...base, eR: right.mid, wR: right.end, eL: left.mid, wL: left.end, handR: {type: 'fist'}, handL: {type: 'fist'},
    tablet: {at, up, normal, wide, tall},
    head: {kind: 'traced', view: 'down', tilt: 4},
    order: ['legF', 'legN', 'neck', 'torso', 'head', 'tablet', 'armF', 'armN'],
  };
})();

/** Mira reads: her head follows the lines a little, and the tablet shifts in her hands now and then. */
function miraWorkB({T, r, parts, drift, f3, stepped, working}) {
  const w = working(T, 37, [-1, 0, 0.6, 1], 2300), shift = stepped(r * w.at * 0.5, 0.1);
  parts.tablet = `translate(${f3(shift * 0.4)} ${f3(-shift)})`;
  parts.handN = `translate(${f3(shift * 0.4)} ${f3(-shift)})`;
  parts.handF = `translate(${f3(shift * 0.4)} ${f3(-shift)})`;
  drift.tilt += r * (0.7 * Math.sin((TAU * T) / 6100) + 0.5 * w.at);
}

// ---------- Atlas (c4): spot (-1.68, -0.05), facing 54, seen at 80.6: in profile, from his right ----------

/** The top of his bench, and its edge on his side, from his feet (drawing units): the geometry's 0.84 m and 0.27 m. */
const BENCH_D = Object.freeze({top: 117.1, edge: 37.6});

/**
 * Leaning on his bench: his feet a little apart and back from it, his weight on both hands, which lie flat on its top
 * just past the edge, the elbows out. His head is bowed to what is on the bench at his right, so it is turned our
 * way: the crew's approved face, its eyes down.
 */
/**
 * The pose at a bench whose top and near edge are given from his feet (drawing units). lean: how far his shoulders
 * and neck come down and forward for a lower top ([down, forward]); sink: how far his hips come down with them, his
 * knees bending; wrists: where each wrist lies, if not the pose's own places ({R, L}).
 */
export function atlasAt(bench, {lean = [0, 0], sink = 0, wrists = {}} = {}) {
  const hipR = [11.5, 105.4 - sink, -8], hipL = [-11.5, 105.4 - sink, -8], aR = [12.5, 18.5, -11], aL = [-12.5, 18.5, 0];
  const right = legTo(hipR, aR, 1), left = legTo(hipL, aL, -1);
  const sR = [25, 151.6 - lean[0], 15.5 + lean[1]], sL = [-25, 151 - lean[0], 14.5 + lean[1]];
  const onBench = bench.top + 3.4, wR = wrists.R ?? [22, onBench, bench.edge + 7.5], wL = wrists.L ?? [-23, onBench, bench.edge + 9];
  const armR = armTo(sR, wR, 1, [0.9, 0.15, -0.5]), armL = armTo(sL, wL, -1, [-0.9, 0.15, -0.5]);
  return {
    pelvis: [0, 107.4 - sink, -8], hipR, hipL, kR: right.mid, aR: right.end, kL: left.mid, aL: left.end,
    neck: [0.8, 159.8 - lean[0], 14.5 + lean[1]], twist: -14,
    sR, sL, eR: armR.mid, wR: armR.end, eL: armL.mid, wL: armL.end,
    // The far hand is drawn on its own (handFar), so the room can have it again over the bench without the arm.
    handR: {type: 'flat'}, handL: {type: 'none'},
    head: {kind: 'traced', view: 'down', tilt: 9},
    order: ['armF', 'legF', 'legN', 'neck', 'torso', 'belt', 'head', 'restFar', 'handFar', 'restNear', 'armN'],
  };
}
export const ATLAS_POSE = atlasAt(BENCH_D);
const handFar = (cv, c, sk) => handAlone(cv, c, sk, 'F');

/** He shifts his weight from one hand to the other, slowly; now and then the near hand's fingers drum once. */
export function atlasWork({T, r, rise, up, parts, drift, sk, f3, stepped, unit2, working}) {
  const sway = stepped(r * 0.9 * Math.sin((TAU * T) / 7300), 0.1);
  const [px, py] = sk.pelvis;
  parts.torso = `${parts.torso} rotate(${f3(sway * 0.35)} ${f3(px)} ${f3(py)})`;
  // Both hands stay on the bench while the breath lifts the arms.
  const w = working(T, 53, [0, 0, 0, 1], 2900), tap = stepped(r * w.tap * w.at * 1.1, 0.1), along = unit2(sk.eN, sk.wN);
  parts.handN = `translate(${f3(-tap * along[1] * 0.3)} ${f3(rise - tap)})`;
  parts.armN = up;
  parts.armF = up;
  drift.tilt += r * (0.9 * Math.sin((TAU * T) / 5600) + 0.4 * sway);
  drift.dx += r * 0.5 * sway;
}

// ---------- Vega (c1): spot (0.46, 1.52), facing 241, seen at -53: a front three-quarter, from her left ----------

/**
 * The accepted pose of Mira's view, seen from her other side: the tube held up before her eyes in her right hand,
 * which is now the far one, and her left hand, now the near one, on the corner of her bench. The bench is nearer to
 * Juno than she is, so that arm is drawn again over it. The painted bench's top is the geometry's, 0.84 m.
 */
const VEGA_POSE = (() => {
  const base = PEOPLE.c1.pose, sL = base.sL;
  const left = armTo(sL, [-30.5, 120.4, 15.5], -1, [-0.85, -0.2, -0.5]);
  return {
    ...base, eL: left.mid, wL: left.end, handL: {type: 'flat'}, handR: {type: 'fist', angle: -98}, tube: 2,
    head: {kind: 'traced', view: 'front', tilt: 5, flip: true, from: [-4, -28]},
    order: ['armF', 'tubeFar', 'legF', 'legN', 'neck', 'torso', 'head', 'restNear', 'armN'],
  };
})();

/** The three at their stations, by the crew's ids. */
export const STATIONS_B = Object.freeze({
  c8: Object.freeze({
    id: 'c8', name: 'Mira', key: 'mira-tablet-b', title: 'Reading her tablet', ...seen('c8'), ...finish('c8'),
    pose: MIRA_POSE, props: {tablet: tabletBack},
    lamps: REPORT_B.c8.lamps, face: true, depthM: REPORT_B.c8.depthM, breathMs: 4500,
    /** The tablet's glass: a little of its light on her face and hands, which are right at it. */
    glow: {at3: MIRA_POSE.tablet.at, reach: 70, colour: SCREEN, width: 2.4, amount: 0.9, skin: true, mix: 0.3, near: 34, tint: 0.3},
    work: miraWorkB,
  }),
  c4: Object.freeze({
    id: 'c4', name: 'Atlas', key: 'atlas-bench', title: 'Leaning on his bench', ...seen('c4'), ...finish('c4'),
    pose: ATLAS_POSE, props: {handFar, restNear: restOf('N'), restFar: restOf('F')},
    /** The near end of his bench is nearer to Juno than he is: his hands are drawn again over it. */
    front: ['restFar', 'handFar', 'restNear', 'armN'],
    lamps: REPORT_B.c4.lamps, glow: null, face: true, depthM: REPORT_B.c4.depthM, breathMs: 4700,
    work: atlasWork,
  }),
  c1: Object.freeze({
    id: 'c1', name: 'Vega', key: 'vega-tube-b', title: 'The test tube held up to the lamp', ...seen('c1'), ...finish('c1'),
    pose: VEGA_POSE, props: {tubeFar: tubeIn('F'), restNear: restOf('N')},
    front: ['restNear', 'armN'],
    lamps: REPORT_B.c1.lamps, glow: null, face: true, depthM: REPORT_B.c1.depthM, breathMs: 4300,
    work: vegaWork,
  }),
});
/** Far to near from Juno's place: the order the room draws them in. */
export const STATIONS_B_ORDER = Object.freeze(['c8', 'c1', 'c4']);
