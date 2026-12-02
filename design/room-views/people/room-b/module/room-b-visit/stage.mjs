// The deck as Mira's camera sees it, so a person can be put anywhere on it and not only in a slot: the camera of
// camera report v4 (the room page's scene.json gives the feet and the scale for the three slots only).
// The numbers are the report's; they are the room's, and a real walk will take them from the staging.
// Groundwork for the eating visit: nothing here is in the repository.

import {UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {COUNTER} from './capsule.mjs';

/** Camera report v4: where the camera is in the room (metres), its height, where it looks (0 north, 90 east), and each stage's focal length and horizon (px). */
export const CAMERA = Object.freeze({
  at: Object.freeze([-1.04, 1.68]), eye: 1.6, yawDeg: 126.41,
  phones: Object.freeze({'390x844': Object.freeze({width: 390, focal: 278.5, horizon: 302.1}), '430x932': Object.freeze({width: 430, focal: 307.1, horizon: 343.6})}),
});

/**
 * The stand-in light for a person away from a station: Vega's station lamps, as camera report v4 gives them
 * (azimuth 0 behind the person, +90 the picture's right, 180 toward the camera). A real walk takes the lamps of each
 * place along its path from the staging.
 */
export const STAND_IN_LIGHT = Object.freeze({
  lamps: Object.freeze([
    Object.freeze({name: 'lamp N2', azimuthDeg: -104, elevationDeg: 51.3, share: 0.18}),
    Object.freeze({name: 'lamp E1', azimuthDeg: -21.3, elevationDeg: 33.9, share: 0.09}),
    Object.freeze({name: 'the ring', azimuthDeg: 82.6, elevationDeg: 64.5, share: 0.59}),
  ]),
  edge: Object.freeze({band: 2.5, inside: 1.3}),
});

const rad = d => (d * Math.PI) / 180, deg = r => (r * 180) / Math.PI;
const sight = [Math.sin(rad(CAMERA.yawDeg)), Math.cos(rad(CAMERA.yawDeg))], right = [sight[1], -sight[0]];
const around = d => ((d + 540) % 360) - 180;

/** A room point as the camera has it: how far to the right of its line of sight and how far along it (metres). */
export function seenFrom([x, y]) {
  const d = [x - CAMERA.at[0], y - CAMERA.at[1]];
  return {across: d[0] * right[0] + d[1] * right[1], depth: d[0] * sight[0] + d[1] * sight[1]};
}
/** The room point that is so far across and along the camera's sight. */
export const roomAt = ({across, depth}) => [CAMERA.at[0] + sight[0] * depth + right[0] * across, CAMERA.at[1] + sight[1] * depth + right[1] * across];

/** Where a deck point is on a phone's stage: the feet's point (px), the scale (px for a drawing unit) and the depth (m). */
export function onStage(phone, point) {
  const P = CAMERA.phones[phone], {across, depth} = seenFrom(point);
  return {feet: [P.width / 2 + (P.focal * across) / depth, P.horizon + (P.focal * CAMERA.eye) / depth], unit: P.focal / (depth * U), depth};
}

/** How far the camera is from a deck point, in drawing units: the distance a person standing there is drawn for. */
export const distanceOf = point => { const {across, depth} = seenFrom(point); return Math.hypot(across, depth) * U; };

/** How far off the camera's own line of sight a deck point is, in degrees: to the picture's right is positive. */
export const offOf = point => { const {across, depth} = seenFrom(point); return deg(Math.atan2(across, depth)); };

/** The way from a room point to the camera (0 north, 90 east). */
const toCamera = ([x, y]) => deg(Math.atan2(CAMERA.at[0] - x, CAMERA.at[1] - y));
/** The angle a person standing at a point and facing a way (0 north, 90 east) is seen at, as turn.mjs has views: 0 their front, 90 their right side, 180 their back. */
export const seenAngle = (point, facesDeg) => around(toCamera(point) - facesDeg);
/** The way a person at a point must face to be seen at an angle. */
export const facingFor = (point, seen) => around(toCamera(point) - seen);
/** A room point moved a distance (m) along a way (0 north, 90 east). */
export const moved = ([x, y], facesDeg, metres) => [x + Math.sin(rad(facesDeg)) * metres, y + Math.cos(rad(facesDeg)) * metres];

/**
 * The stand-in's scene: a counter with the unit at its front edge, and the visitor's spot beside the unit, before
 * the counter. across, depth: where the counter's middle is from the camera (m). turn: the angle the unit is seen at
 * (a little from its left, so the side away from the visitor shows). beside: how far to the unit's right the
 * visitor stands (m), which is to our left as we face it. before: how far the visitor stands before the counter (m).
 *
 * Returns {standIn, visitor, turn, distance, reachOf}: the two room points, the unit's view and distance (drawing
 * units), and reachOf(places): the capsule's places (capsule.mjs, in the picture from the stand-in's anchor) as the
 * visitor has them with their back to us: [right, up, ahead] of their feet, in drawing units.
 */
export function standInScene({across = 0.5, depth = 2.32, turn = -14, beside = 0.44, before = 0.3} = {}) {
  const standIn = roomAt({across, depth}), faces = around(toCamera(standIn) - turn);
  const visitor = moved(moved(standIn, faces + 90, beside), faces, COUNTER.d / 2 + before);
  const s = seenFrom(standIn), v = seenFrom(visitor);
  // On a stage of focal length 1: where each stands, and each one's scale. Their ratio is the same on every phone.
  const at = p => ({x: p.across / p.depth, y: CAMERA.eye / p.depth, unit: 1 / (p.depth * U)});
  const S = at(s), V = at(v);
  const reachOf = places => {
    const out = {};
    for (const name of ['handleShut', 'handleOpen', 'tray', 'out']) {
      const [x, y] = places[name], rightOf = (S.x + S.unit * x - V.x) / V.unit, up = -(S.y + S.unit * y - V.y) / V.unit;
      out[name] = [rightOf, up, before * U + 4];
    }
    return out;
  };
  return {standIn, visitor, turn, distance: distanceOf(standIn), reachOf, faces: around(faces + 180)};
}

/**
 * A straight walk seen three-quarter on, there and back: toward the camera and to one side, then away along the same
 * line. mid: where its middle is from the camera ({across, depth}, m). length: m. coming: the view of the walker as
 * they come (-40: toward us and to the picture's left; 40: to its right).
 *
 * Returns {far, near, faces, coming, going, at, seen}: the two room points; the way the walker faces coming
 * (0 north, 90 east); the two views to draw (coming, and going away: the same line seen from behind); at(share): the
 * room point so far along from far (0) to near (1); seen(point, way): the true angle at a point of the path for way
 * 'coming' or 'going', which drifts from the drawn view as the walker moves across the camera's sight.
 */
export function walkPath({mid = {across: 0.35, depth: 2.08}, length = 1.84, coming = -40} = {}) {
  const m = roomAt(mid), faces = around(toCamera(m) - coming);
  const far = moved(m, faces, -length / 2), near = moved(m, faces, length / 2);
  return {
    far, near, faces, length, coming, going: around(coming + 180),
    // The distance a walk along this path is drawn for: the camera's from the path's middle (drawing units).
    distance: distanceOf(m), off: offOf(m),
    at: share => [far[0] + (near[0] - far[0]) * share, far[1] + (near[1] - far[1]) * share],
    seen: (point, way) => seenAngle(point, way === 'coming' ? faces : around(faces + 180)),
  };
}
