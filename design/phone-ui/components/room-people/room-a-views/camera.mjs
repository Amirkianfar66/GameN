// A view's camera: where a point of the room is on a phone's stage, and how a person standing anywhere on the deck is
// seen from it (the angle round them, how far the camera stands, how far off its own line they are). The numbers are
// the Rooms builder's (visits-data.mjs): every view has the same straight-lined lens, 70 degrees across, the middle
// 5 degrees down by a lens shift, so walls stay upright and a person is drawn as a level camera at 1.6 m sees them.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.
//
// ROOM A GROUNDWORK COPY. Three things differ from Room B's file: the data is Room A's (room-a-views/visits-a.mjs,
// written from its camera reports), there are three stages (the owner's 402 x 551 joins 390 x 653 and 430 x 741),
// and Room B's one smoothed corner is not carried over.

import {UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {VISITS} from './cameras-a.mjs';

const rad = d => (d * Math.PI) / 180, deg = r => (r * 180) / Math.PI;
/** An angle brought into -180..180. */
export const around = d => ((((d + 180) % 360) + 360) % 360) - 180;
/** The way from one deck point to another (0 north, 90 east). */
export const bearing = (from, to) => deg(Math.atan2(to[0] - from[0], to[1] - from[1]));
/** A deck point moved a distance (m) along a way (0 north, 90 east). */
export const moved = ([x, z], wayDeg, metres) => [x + Math.sin(rad(wayDeg)) * metres, z + Math.cos(rad(wayDeg)) * metres];

export const PHONES = Object.freeze(['390x844', '402x742', '430x932']);
export const VIEW_NAMES = Object.freeze(['A', 'B', 'C', 'D', 'E']);

/**
 * The camera of a view ('A' to 'E'). Returns:
 *   at: the camera's deck point [x, z]; eye: its height (m); yawDeg: where it looks;
 *   seen(point): {across, depth}: how far a deck point is to the right of the camera's line and along it (m);
 *   onStage(phone, point, up): {x, y, depth}: a point up metres over a deck point, on that phone's stage (px);
 *   feetOn(phone, point): {feet, unit, depth}: the feet's point and the scale (stage px for a drawing unit);
 *   distanceOf(point): the camera's distance from a person there, in drawing units (what they are drawn for);
 *   offOf(point): how far off the camera's own line they stand, in degrees (to the picture's right is positive);
 *   seenAngle(point, faces): the angle a person there, facing that way, is seen at (0 front, 90 their right, 180 back);
 *   stage(phone): {width, height, f, cx, hy}.
 */
export function cameraOf(view) {
  const spec = VISITS.views[view];
  if (!spec) throw new Error(`Not a view of Room A: ${view}`);
  const first = spec.camera[PHONES[0]], at = [first.C[0], first.C[2]], eye = first.C[1], yawDeg = first.yawDeg;
  const fwd = [Math.sin(rad(yawDeg)), Math.cos(rad(yawDeg))], right = [fwd[1], -fwd[0]];
  const seen = ([x, z]) => { const d = [x - at[0], z - at[1]]; return {across: d[0] * right[0] + d[1] * right[1], depth: d[0] * fwd[0] + d[1] * fwd[1]}; };
  const stage = phone => { const p = spec.camera[phone]; return {width: p.stage[0], height: p.stage[1], f: p.f, cx: p.cx, hy: p.hy}; };
  const onStage = (phone, point, up = 0) => {
    const p = spec.camera[phone], {across, depth} = seen(point);
    return {x: p.cx + (p.f * across) / depth, y: p.hy - (p.f * (up - eye)) / depth, depth};
  };
  return {
    view, at, eye, yawDeg, seen, stage, onStage,
    feetOn(phone, point) { const s = onStage(phone, point, 0); return {feet: [s.x, s.y], unit: spec.camera[phone].f / (s.depth * U), depth: s.depth}; },
    distanceOf(point) { const {across, depth} = seen(point); return Math.hypot(across, depth) * U; },
    offOf(point) { const {across, depth} = seen(point); return deg(Math.atan2(across, depth)); },
    seenAngle(point, facesDeg) { return around(bearing(point, at) - facesDeg); },
    /** The room point that is so far across and along the camera's line. */
    roomAt({across, depth}) { return [at[0] + fwd[0] * depth + right[0] * across, at[1] + fwd[1] * depth + right[1] * across]; },
  };
}
