// The people of Room A's views B to E who stand at their work, as station.mjs draws and mounts a person, posed to
// each view's camera report (version 2) and fitted to that view's accepted painting (AI-generated):
//   Echo, at the electrical cabinet: the same work as in view A (people-a.mjs). The left hand goes over the cables,
//     draws a wire out of the bundle, holds its connector up to look at it, and puts it back; the right hand is on a
//     breaker row. View D sees Echo from straight behind: the left hand's work is behind Echo's own head, and what
//     shows of it is the arm.
// A standing person is drawn flat, as Room B's standing people are: a hand is on a painted thing when the drawing puts
// it there, so each hand's place is worked back from the painting (paintedFlat).
// A pose or prop comes only from the place or the character, never from a role. No head is new: Echo's is the crew's
// own back view.
// Room A, views B to E: development files.

import {ink} from '../room-b-people/lib.mjs';
import {drawTurned, UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {legTo, armTo} from '../room-b-visit/stand.mjs';
import {cameraOf} from '../room-b-views/camera.mjs';
import {seenIn} from './stations-a.mjs';

const {INK} = ink;
const rad = d => (d * Math.PI) / 180;
const f1 = n => n.toFixed(1);
/** The rig's public tones for things held or in a place (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', shadow: '#34415A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});
/** Every view's painting has the same camera but for its place (1024 x 1536, focal 610.2 px, level, the horizon at y 714). */
const PAINTING = Object.freeze({f: 610.2, cx: 512, hy: 714});

/**
 * Where a painted point is for a person drawn flat at a spot of a view: {x, y} in the person's own picture (drawing
 * units from the feet's point: x to the picture's right, y up), and at(Z) or atX(X): the place of the body's frame
 * that the drawing puts there, for a hand held Z units ahead (or X units to the person's right). Seen from nearly
 * straight behind or in front, a hand's place is given by how far ahead it is held (at); from a side, by how far to
 * the person's right (atX).
 */
export function paintedFlat(view, seen, [px, py]) {
  const cam = cameraOf(view), s = cam.seen(seen.spot), k = (s.depth * U) / PAINTING.f, feet = [PAINTING.cx + (PAINTING.f * s.across) / s.depth, PAINTING.hy + (PAINTING.f * cam.eye) / s.depth];
  const x = (px - feet[0]) * k, y = (feet[1] - py) * k, c = Math.cos(rad(seen.angle)), sn = Math.sin(rad(seen.angle));
  return {x, y, feet, at: Z => [(Z * sn - x) / c, y, Z], atX: X => [X, y, (x + X * c) / sn]};
}

// ---------- Echo (c9) at the electrical cabinet ----------

/**
 * What each view's painting gives Echo's hands (painting pixels), and how far ahead of Echo each is held (drawing
 * units: the cabinet's face is 59 units ahead of the spot, and a flat hand is 8 units long).
 * View D (RA-D-4c): two breaker rows of eight, at about y 750 and y 825, x 823 to 962; the cables run down the
 * cabinet's left side at x 795 to 818, held by two clamps at about y 767 and y 828. Echo stands before the cabinet's
 * left half and is seen from straight behind: the head and back cover x 780 to 882.
 * wire: where the wire Echo draws out leaves the bundle: the left run under its upper clamp. The Rooms builder's wire
 * point for view A, (1.7, 1.303, 0.3) in the room, is at (794, 772) of this painting: the same run at the same clamp.
 */
export const ECHO_FITS = Object.freeze({
  D: Object.freeze({
    picture: 'RA-D-4c',
    cables: Object.freeze({wrist: [805, 794], ahead: 47, on: 'the cable run at the cabinet\'s left side, between its two clamps'}),
    out: Object.freeze({wrist: [812, 800], ahead: 38, on: 'the wire half drawn out, before the left run'}),
    up: Object.freeze({wrist: [800, 756], ahead: 30, on: 'the connector held up before Echo\'s face, at the left'}),
    right: Object.freeze({wrist: [906, 838], ahead: 49, on: 'the lower breaker row, its fifth breaker from the left'}),
    wire: Object.freeze({from: [805, 776], on: 'the left cable run, where it leaves its upper clamp', by: 'this painting; the Rooms builder\'s wire point for view A is 11 px to its left'}),
  }),
});

/** Square to the cabinet, the feet a little apart, the left a little ahead; the shoulders come forward to the panel (people-a.mjs). */
const ECHO_BODY = (() => {
  const hipR = [10.5, 107, 1.5], hipL = [-10.5, 107, 1.5], aR = [12, 18.5, -4], aL = [-12.5, 18.5, 6];
  const right = legTo(hipR, aR, 1), left = legTo(hipL, aL, -1);
  return {pelvis: [0, 109, 1.5], hipR, hipL, kR: right.mid, aR: right.end, kL: left.mid, aL: left.end, neck: [0, 167.4, 9.5], twist: 0, sR: [25, 159.3, 9], sL: [-25, 159.3, 9]};
})();
/**
 * The parts' order, far to near.
 * D, from straight behind: both arms reach away from us, so they are under the back; the head is over everything.
 */
const ECHO_ORDER = Object.freeze({
  D: Object.freeze(['wireOut', 'wireUp', 'armF', 'armN', 'armOut', 'armUp', 'legF', 'legN', 'neck', 'torso', 'belt', 'head']),
});
const HIDDEN = 'scale(0)';

function echoIn(view) {
  const seen = seenIn(view, 'c9'), fit = ECHO_FITS[view];
  if (!seen || !fit) return null;
  const place = name => paintedFlat(view, seen, fit[name].wrist).at(fit[name].ahead);
  const leftArm = (name, hand) => { const arm = armTo(ECHO_BODY.sL, place(name), -1, [-0.85, -0.45, -0.3]); return {eL: arm.mid, wL: arm.end, handL: hand}; };
  const arms = Object.freeze({cables: leftArm('cables', {type: 'flat'}), out: leftArm('out', {type: 'fist'}), up: leftArm('up', {type: 'fist'})});
  const right = armTo(ECHO_BODY.sR, place('right'), 1, [0.8, -0.5, -0.3]);
  const pose = Object.freeze({
    ...ECHO_BODY, ...arms.cables, eR: right.mid, wR: right.end, handR: {type: 'flat'},
    head: {kind: 'traced', view: 'back', tilt: 3},
    order: ECHO_ORDER[view],
  });
  // The left arm as another moment has it: drawn in the same place and light. Only a mounted person has more than one moment.
  const armAs = name => (cv, c, sk) => {
    if (!sk.live) return;
    drawTurned(cv, c, {...sk.pose, ...arms[name], order: ['armN']}, sk.cam, {scene: sk.scene, live: false, only: ['armN']});
  };
  // The wire, from where it leaves the bundle to the hand that holds it, and its connector past the knuckles.
  const wireTo = name => (cv, c, sk) => {
    if (!sk.live) return;
    const from = paintedFlat(view, seen, fit.wire.from), a = [62 - from.x, 233 - from.y];
    const w = sk.cam.p2(arms[name].wL), e = sk.cam.p2(arms[name].eL), l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, along = [(w[0] - e[0]) / l, (w[1] - e[1]) / l];
    const b = [w[0] + along[0] * 7, w[1] + along[1] * 7], span = Math.hypot(b[0] - a[0], b[1] - a[1]), sag = 2 + span * 0.16;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag];
    const path = `M${f1(a[0])} ${f1(a[1])}Q${f1(m[0])} ${f1(m[1])} ${f1(b[0])} ${f1(b[1])}`;
    cv.raw(`<path d="${path}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${STEEL.light}" stroke-width="1.3" stroke-linecap="round"/>`);
    const tip = [w[0] + along[0] * 13.5, w[1] + along[1] * 13.5], angle = (Math.atan2(along[1], along[0]) * 180) / Math.PI;
    cv.raw(`<g transform="translate(${f1(tip[0])} ${f1(tip[1])}) rotate(${f1(angle)})"><rect x="-4.6" y="-2.6" width="9.2" height="5.2" rx="1" fill="${STEEL.pale}" stroke="${INK}" stroke-width="1.1"/><rect x="2.2" y="-1.5" width="2.4" height="3" fill="${STEEL.deep}"/><path d="M-3 -2.6V2.6" stroke="${STEEL.mid}" stroke-width="0.7"/></g>`);
  };
  // Echo's work, on the crew's own twelve drawings a second, as in view A: one arm is shown at a time.
  function echoWork({T, r, parts, drift, sk, f3, stepped, ease}) {
    const cycle = 10400, u = T % cycle, side = sk.near === 'L' ? 'N' : 'F', s = sk[`s${side}`];
    const moment = r === 0 || u < 4300 || u >= 7933 ? 'cables' : u < 4633 || u >= 7600 ? 'out' : 'up';
    const stroke = moment === 'cables' ? stepped(r * 5.5 * Math.sin((Math.PI * 2 * u) / 1700) * (1 - ease((u - 3700) / 500) + ease((u - 8300) / 500)), 0.25) : 0;
    const turn = moment === 'up' ? stepped(r * 6 * Math.sin((Math.PI * 2 * (u - 4633)) / 1300), 0.25) : 0;
    parts[`arm${side}`] = moment === 'cables' ? `rotate(${f3(stroke)} ${f3(s[0])} ${f3(s[1])})` : HIDDEN;
    parts.armOut = moment === 'out' ? '' : HIDDEN;
    parts.wireOut = moment === 'out' ? '' : HIDDEN;
    parts.armUp = moment === 'up' ? `rotate(${f3(turn * 0.35)} ${f3(s[0])} ${f3(s[1])})` : HIDDEN;
    parts.wireUp = moment === 'up' ? '' : HIDDEN;
    const look = ease((u - 4633) / 400) * (1 - ease((u - 7500) / 300));
    drift.tilt += r * (0.5 * stroke - 3.2 * look);
    drift.dy += r * 0.8 * look;
  }
  return Object.freeze({
    id: 'c9', name: 'Echo', key: `echo-cabinet-${view.toLowerCase()}`, title: 'At the electrical cabinet, a hand on the cables', view,
    angle: seen.angle, distance: seen.distance, off: seen.off, edge: seen.edge, weight: seen.weight, spot: seen.spot, faces: seen.faces,
    pose, props: {armOut: armAs('out'), armUp: armAs('up'), wireOut: wireTo('out'), wireUp: wireTo('up')},
    lamps: seen.lamps, glow: null, face: false, depthM: seen.depthM, breathMs: 4600,
    work: echoWork, fit, arms, report: seen.report,
    /** The other moments' arm and wire are the station's own: no drawing of getting up or settling has them. */
    stays: Object.freeze(['armOut', 'armUp', 'wireOut', 'wireUp']),
  });
}

/** The standing people of views B to E at their stations, by view and by the crew's ids: only those built so far. */
export const STATIONS_VIEWS = Object.freeze(Object.fromEntries(['B', 'C', 'D', 'E'].map(view => [view, Object.freeze(Object.fromEntries([['c9', echoIn(view)]].filter(([, station]) => station)))])));
