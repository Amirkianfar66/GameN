// A view's camera: where a point of the room is on a phone's stage, and how a person standing anywhere on the deck is
// seen from it (the angle round them, how far the camera stands, how far off its own line they are). The numbers are
// the Rooms builder's (visits-data.mjs): every view has the same straight-lined lens, 70 degrees across, the middle
// 5 degrees down by a lens shift, so walls stay upright and a person is drawn as a level camera at 1.6 m sees them.
// Room B, all five views: nothing here is in the repository.
//
// ROOM A GROUNDWORK COPY. Three things differ from Room B's file: the data is Room A's (room-a-views/visits-a.mjs,
// written from its camera reports), there are three stages (the owner's 402 x 551 joins 390 x 653 and 430 x 741),
// and Room B's one smoothed corner is not carried over.

import {UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {VISITS} from '../room-a-views/visits-a.mjs';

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

/**
 * A walk's path as the drawing needs it: the deck points joined into one line, with its length.
 * at(m): the deck point m metres along, and the way the walker faces there (0 north, 90 east); the way changes at a
 * corner over a short stretch (turn, m), so a walker does not snap round it.
 */
export function pathOf(points, {turn = 0.24, mergeUnder = 0} = {}) {
  // A leg shorter than mergeUnder is a corner cut small. The walker's feet follow every point of it, but the way they
  // face turns through it as through one corner: taken from the same path with that leg's two ends drawn together.
  const facing = mergeUnder > 0 ? pathOf(merged(points, mergeUnder), {turn}) : null;
  const legs = [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1], b = points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-6) continue;
    legs.push({a, b, from: total, length, way: bearing(a, b)});
    total += length;
  }
  const at = m => {
    const d = Math.max(0, Math.min(total, m));
    let i = legs.findIndex(leg => d <= leg.from + leg.length);
    if (i < 0) i = legs.length - 1;
    const leg = legs[i], t = (d - leg.from) / leg.length, point = [leg.a[0] + (leg.b[0] - leg.a[0]) * t, leg.a[1] + (leg.b[1] - leg.a[1]) * t];
    // Near a corner the way turns from the leg before to the leg after, half the turn on each side of it.
    let way = leg.way;
    const before = legs[i - 1], after = legs[i + 1], half = turn / 2;
    if (after && leg.from + leg.length - d < half) way = leg.way + around(after.way - leg.way) * (0.5 * (1 - (leg.from + leg.length - d) / half));
    else if (before && d - leg.from < half) way = leg.way - around(leg.way - before.way) * (0.5 * (1 - (d - leg.from) / half));
    if (facing) way = facing.at((d / total) * facing.length).way;
    return {point, way: around(way), leg: i};
  };
  return {points, legs, length: total, at};
}

/** Points with every two that are closer than `under` drawn together into their middle. */
function merged(points, under) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const a = out[out.length - 1], b = points[i];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < under && i < points.length - 1 && out.length > 1) out[out.length - 1] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    else out.push(b);
  }
  return out;
}

/**
 * The walks whose listed path has a corner cut by a very short leg, where the walker would turn one way and then
 * the other within two drawings (the Lead, 18 November: smooth Atlas's corner in view E). The length under which a
 * leg is taken as part of its corner, m. The accepted views' walks are as they were.
 */
const SMOOTHED = Object.freeze({});

/** A walk of a view, by the walker's id: the sheet's path there, and the same path back. */
export function walkOf(view, id) {
  const walk = VISITS.views[view]?.walks[id];
  if (!walk) return null;
  const mergeUnder = SMOOTHED[view]?.[id] ?? 0;
  const there = pathOf(walk.points, {mergeUnder}), back = pathOf(walk.points.slice().reverse(), {mergeUnder});
  return {...walk, id, there, back};
}

/** The lamps on a walker m metres along a walk (the sheet gives them every 0.25 m): the nearest entry's. */
export function lampsAt(walk, m) {
  let best = walk.lamps[0];
  for (const entry of walk.lamps) if (Math.abs(entry.atM - m) < Math.abs(best.atM - m)) best = entry;
  return best.lamps;
}
