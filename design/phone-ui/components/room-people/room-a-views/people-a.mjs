// The two who stand in Vega's view of Room A (view A), as station.mjs draws and mounts a person, posed to camera
// report A (version 2) and fitted to the accepted painting (RA-A-4, AI-generated):
//   Echo, at the electrical cabinet, seen from behind and from Echo's left: the left hand goes over the cables and
//     the ends of the breaker rows, draws a wire out of the bundle, holds its connector up to look at it, and puts it
//     back (the plan's words for this place). The right hand is on the breaker rows, behind Echo's own back.
//   Mira, on the open deck, seen from the front: reading the maintenance checklist that hangs from her belt, held up
//     in both hands (its back is to us, as her tablet's is in Room B); she glances round, and puts it away: it hangs
//     at her hip again and her arms are by her sides. Her approved face, its eyes down while she reads.
// A standing person is drawn flat, as Room B's standing people are: a hand is on a painted thing when the drawing puts
// it there, so each hand's place is worked back from the painting (paintedFlat).
// A pose or prop comes only from the place or the character, never from a role. No head is new: Echo's is the crew's
// own back view.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

import {ink} from '../room-b-people/lib.mjs';
import {drawTurned, headPlace, add3, sub3, mul3, dot3, unit3, cross3, UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {head as headDrawing} from '../room-b-people/lib.mjs';
import {legTo, armTo, between, STAND} from '../room-b-visit/stand.mjs';
import {miraLegs} from '../room-b-views/people-d.mjs';
import {cameraOf} from './camera.mjs';
import {finishAt} from '../room-b-views/finish.mjs';
import {VISITS} from './cameras-a.mjs';

const {INK} = ink;
const rad = d => (d * Math.PI) / 180;
const f1 = n => n.toFixed(1);
/** The rig's public tones for things held or in a place (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', shadow: '#34415A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});
/** The painting's own camera (sheet RA-A: 1024 x 1536, focal 610.2 px, level, the horizon at y 714). */
const PAINTING = Object.freeze({f: 610.2, cx: 512, hy: 714});
const CAMERA = cameraOf('A');

/** A person of view A as camera report A has them, and how the view's camera sees them. */
function seenA(id) {
  const p = VISITS.views.A.people[id], s = CAMERA.seen(p.spot), f = finishAt(s.depth);
  return {spot: p.spot, faces: p.faces, angle: CAMERA.seenAngle(p.spot, p.faces), distance: CAMERA.distanceOf(p.spot), off: CAMERA.offOf(p.spot), depthM: s.depth, lamps: p.lamps, edge: f.edge, weight: f.weight, report: p};
}
/**
 * Where a painted point is for a person drawn flat at a spot: {x, y} in the person's own picture (drawing units from
 * the feet's point: x to the picture's right, y up), and at(Z) or atX(X): the place of the body's frame that the
 * drawing puts there, for a hand held Z units ahead (or X units to the person's right).
 */
function paintedFlat(seen, [px, py]) {
  const s = CAMERA.seen(seen.spot), k = (s.depth * U) / PAINTING.f, feet = [PAINTING.cx + (PAINTING.f * s.across) / s.depth, PAINTING.hy + (PAINTING.f * CAMERA.eye) / s.depth];
  const x = (px - feet[0]) * k, y = (feet[1] - py) * k, c = Math.cos(rad(seen.angle)), sn = Math.sin(rad(seen.angle));
  return {x, y, at: Z => [(Z * sn - x) / c, y, Z], atX: X => [X, y, (x + X * c) / sn]};
}

// ---------- Echo (c9): spot (1.275, 0.028), facing 80, seen at -134.5: from behind, from Echo's left ----------

const ECHO_SEEN = seenA('c9');
/**
 * What the painting gives Echo's hands (RA-A-4, painting pixels). The breaker rows are at about y 722, 776 and 831,
 * seven breakers a row from x 432 to 512; the cables run down the cabinet's left side at about x 392 to 418. Echo's
 * own head and back cover the rows from about x 456 on, so the work that shows is at their left ends and the cables.
 * wire: where the wire Echo draws out leaves the bundle. It is this page's own choice of a painted place until the
 * Rooms builder's wire point is published.
 */
export const ECHO_FIT = Object.freeze({
  picture: 'RA-A-4',
  cables: Object.freeze({wrist: [410, 782], on: 'the cable run at the cabinet\'s left side, between the upper and middle rows'}),
  out: Object.freeze({wrist: [432, 792], on: 'the wire half drawn out, before the middle row\'s left end'}),
  up: Object.freeze({wrist: [441, 749], on: 'the connector held up at the left of Echo\'s head, before the upper row\'s left end'}),
  right: Object.freeze({wrist: [470, 836], on: 'the lower row, behind Echo\'s own back'}),
  // The Rooms builder's point (marks-A.json, the page "Room A view A data", version 1795097288-a85a): in the room (1.7, 1.303, 0.3).
  wire: Object.freeze({from: [408, 774], on: 'the middle breaker row\'s left feed cable, where it leaves its clamp', by: 'the Rooms builder\'s marks-A.json'}),
});

const ECHO_BODY = (() => {
  // Square to the cabinet, the feet a little apart, the left a little ahead; the shoulders come forward to the panel.
  const hipR = [10.5, 107, 1.5], hipL = [-10.5, 107, 1.5], aR = [12, 18.5, -4], aL = [-12.5, 18.5, 6];
  const right = legTo(hipR, aR, 1), left = legTo(hipL, aL, -1);
  return {pelvis: [0, 109, 1.5], hipR, hipL, kR: right.mid, aR: right.end, kL: left.mid, aL: left.end, neck: [0, 167.4, 9.5], twist: 0, sR: [25, 159.3, 9], sL: [-25, 159.3, 9]};
})();
/** The left arm to a painted place: the wrist X units to Echo's right of the middle line, the elbow out and down. */
function leftArm(place, X, hand) {
  const arm = armTo(ECHO_BODY.sL, paintedFlat(ECHO_SEEN, place).atX(X), -1, [-0.85, -0.45, -0.3]);
  return {eL: arm.mid, wL: arm.end, handL: hand};
}
const ECHO_ARMS = Object.freeze({
  cables: leftArm(ECHO_FIT.cables.wrist, -36, {type: 'flat'}),
  out: leftArm(ECHO_FIT.out.wrist, -30, {type: 'fist'}),
  up: leftArm(ECHO_FIT.up.wrist, -27, {type: 'fist'}),
});
const ECHO_POSE = (() => {
  const right = armTo(ECHO_BODY.sR, paintedFlat(ECHO_SEEN, ECHO_FIT.right.wrist).atX(14), 1, [0.8, -0.5, -0.3]);
  return {
    ...ECHO_BODY, ...ECHO_ARMS.cables, eR: right.mid, wR: right.end, handR: {type: 'flat'},
    head: {kind: 'traced', view: 'back', tilt: 3},
    // From behind: the far arm and the wire are before Echo, so under everything; the near arm over the back.
    order: ['wireOut', 'wireUp', 'armF', 'legF', 'neck', 'torso', 'legN', 'belt', 'armN', 'armOut', 'armUp', 'head'],
  };
})();

/** The left arm as another moment has it (the wire half out, or its connector held up): drawn in the same place and light. */
const armAs = name => (cv, c, sk) => {
  // Only a mounted person has more than one moment: a drawing that is not live shows the first alone.
  if (!sk.live) return;
  drawTurned(cv, c, {...sk.pose, ...ECHO_ARMS[name], order: ['armN']}, sk.cam, {scene: sk.scene, live: false, only: ['armN']});
};
/**
 * The wire, from where it leaves the bundle to the hand that holds it, and its connector past the knuckles. to: the
 * moment's wrist. It hangs a little: a wire has its own weight. Plain steel tones; nothing is written on it.
 */
const wireTo = name => (cv, c, sk) => {
  if (!sk.live) return;
  const from = paintedFlat(ECHO_SEEN, ECHO_FIT.wire.from), a = [62 - from.x, 233 - from.y];
  const w = sk.cam.p2(ECHO_ARMS[name].wL), e = sk.cam.p2(ECHO_ARMS[name].eL), l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, along = [(w[0] - e[0]) / l, (w[1] - e[1]) / l];
  const b = [w[0] + along[0] * 7, w[1] + along[1] * 7], span = Math.hypot(b[0] - a[0], b[1] - a[1]), sag = 2 + span * 0.16;
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag];
  const path = `M${f1(a[0])} ${f1(a[1])}Q${f1(m[0])} ${f1(m[1])} ${f1(b[0])} ${f1(b[1])}`;
  cv.raw(`<path d="${path}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${STEEL.light}" stroke-width="1.3" stroke-linecap="round"/>`);
  // The connector: a short plug in the fist, its end showing past the knuckles.
  const tip = [w[0] + along[0] * 13.5, w[1] + along[1] * 13.5], angle = (Math.atan2(along[1], along[0]) * 180) / Math.PI;
  cv.raw(`<g transform="translate(${f1(tip[0])} ${f1(tip[1])}) rotate(${f1(angle)})"><rect x="-4.6" y="-2.6" width="9.2" height="5.2" rx="1" fill="${STEEL.pale}" stroke="${INK}" stroke-width="1.1"/><rect x="2.2" y="-1.5" width="2.4" height="3" fill="${STEEL.deep}"/><path d="M-3 -2.6V2.6" stroke="${STEEL.mid}" stroke-width="0.7"/></g>`);
};

/**
 * Echo's work, on the crew's own twelve drawings a second: the hand goes over the cables in short strokes; it draws a
 * wire out (two drawings on the way), holds the connector up and looks at it, turning it a little; then it puts the
 * wire back. One arm is shown at a time: the others are drawn and kept out of sight.
 */
const HIDDEN = 'scale(0)';
function echoWork({T, r, parts, drift, sk, f3, stepped, ease}) {
  const cycle = 10400, u = T % cycle, side = sk.near === 'L' ? 'N' : 'F', s = sk[`s${side}`];
  // 0 to 4300: over the cables. 4300 to 4633: the wire coming out. 4633 to 7600: held up. 7600 to 7933: going back.
  const moment = r === 0 || u < 4300 || u >= 7933 ? 'cables' : u < 4633 || u >= 7600 ? 'out' : 'up';
  const stroke = moment === 'cables' ? stepped(r * 5.5 * Math.sin((Math.PI * 2 * u) / 1700) * (1 - ease((u - 3700) / 500) + ease((u - 8300) / 500)), 0.25) : 0;
  const turn = moment === 'up' ? stepped(r * 6 * Math.sin((Math.PI * 2 * (u - 4633)) / 1300), 0.25) : 0;
  const w = sk.cam.p2(ECHO_ARMS.up.wL);
  parts[`arm${side}`] = moment === 'cables' ? `rotate(${f3(stroke)} ${f3(s[0])} ${f3(s[1])})` : HIDDEN;
  parts.armOut = moment === 'out' ? '' : HIDDEN;
  parts.wireOut = moment === 'out' ? '' : HIDDEN;
  parts.armUp = moment === 'up' ? `rotate(${f3(turn * 0.35)} ${f3(s[0])} ${f3(s[1])})` : HIDDEN;
  parts.wireUp = moment === 'up' ? '' : HIDDEN;
  // The head follows the hand a little, and bows to the connector while it is held up.
  const look = ease((u - 4633) / 400) * (1 - ease((u - 7500) / 300));
  drift.tilt += r * (0.5 * stroke - 3.2 * look);
  drift.dy += r * 0.8 * look;
  void w;
}

// ---------- Mira (c8): spot (0.35, -1.2), facing 342, seen at -8: from the front, a little from her left ----------

const MIRA_SEEN = seenA('c8');
const PAPER = Object.freeze({plain: '#F4EBDD', shade: '#E3D6C2'});
/**
 * The checklist: a small pad on a stiff back, a clip at its top, on a cord from a reel on the belt (the plan: "a
 * maintenance checklist from the belt"). at: its middle; up and normal: how it is held; wide, tall: its size
 * (drawing units: 0.15 m by 0.21 m). Held up to read, its back is to us: the sheets she has read are turned over its
 * top and hang down the back, which is what shows it is paper. Nothing is written on it: the room's papers are blank.
 */
const PAD = Object.freeze({wide: 21, tall: 29});
const padHeld = (() => {
  const at = [1, 141, 30.5], incline = rad(62), roll = rad(-8);
  const up = [0, Math.sin(incline), Math.cos(incline)], back = [0, Math.cos(incline), -Math.sin(incline)], normal = add3(mul3(back, Math.cos(roll)), [1, 0, 0], Math.sin(roll));
  return {at, up, normal};
})();
/** Where the reel and the hanging pad are from her pelvis: at the front of her left hip, and before her left thigh. */
const HIP = Object.freeze({from: Object.freeze([0, 109, 0]), reel: Object.freeze([-12.5, -0.8, 10]), pad: Object.freeze([-12.5, -18.5, 11.5])});
/** The reel on the belt: the cord runs from it to the pad's top corner. */
const REEL = Object.freeze(add3(HIP.from, HIP.reel));
/** Away: it hangs from the reel by its top, flat before her left thigh, its back to us still. */
const padBelt = Object.freeze({at: add3(HIP.from, HIP.pad), up: [0.02, 0.998, 0.05], normal: [-0.1, 0, -0.995]});
/** On the way: her left hand has it by its edge, half lowered. */
const padMid = Object.freeze({at: [-7.5, 117, 21], up: [0.03, 0.93, 0.36], normal: [-0.1, 0.36, -0.93]});
const padFrame = pad => {
  const up = unit3(pad.up), n = unit3(sub3(pad.normal, mul3(up, dot3(pad.normal, up)))), side = cross3(n, up);
  return {up, n, side, on: (a, b, k = 0) => add3(add3(add3(pad.at, side, (a * PAD.wide) / 2), up, (b * PAD.tall) / 2), n, k)};
};
/** The pad as it is held or hangs, and its cord to the reel. */
const padAs = (pad, {live = true} = {}) => (cv, c, sk) => {
  if (live && !sk.live) return;
  drawPad(cv, sk, pad, REEL);
};
function drawPad(cv, sk, pad, reelAt) {
  const p2 = sk.cam.p2, {on} = padFrame(pad);
  const pt = (a, b, k = 0) => p2(on(a, b, k));
  const quad = (a0, b0, a1, b1, k = 0) => [pt(a0, b0, k), pt(a1, b0, k), pt(a1, b1, k), pt(a0, b1, k)];
  const path = pts => `M${pts.map(q => `${f1(q[0])} ${f1(q[1])}`).join('L')}Z`;
  // The cord, from the reel to the pad's top corner on her left: slack when the pad is held up, short when it hangs.
  const top = pt(-0.86, 1.02), reel = p2(reelAt), run = Math.hypot(top[0] - reel[0], top[1] - reel[1]), slack = run > 12 ? run * 0.14 : 0;
  cv.raw(`<path d="M${f1(reel[0])} ${f1(reel[1])}Q${f1((reel[0] + top[0]) / 2 + slack)} ${f1((reel[1] + top[1]) / 2 + slack * 0.5)} ${f1(top[0])} ${f1(top[1])}" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`);
  // The stiff back; then the sheets she has read, turned over the top and hanging down the back (two: the one
  // beneath shows its foot); then the clip's spring at the top.
  cv.raw(`<path d="${path(quad(-1, -1, 1, 1))}" fill="${STEEL.mid}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`);
  cv.raw(`<path d="${path([pt(-0.9, 1.04, -0.5), pt(0.9, 1.04, -0.5), pt(0.93, -0.06, -1.3), pt(-0.87, 0.03, -1.3)])}" fill="${PAPER.shade}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`);
  cv.raw(`<path d="${path([pt(-0.9, 1.05, -0.7), pt(0.9, 1.05, -0.7), pt(0.9, 0.2, -1.7), pt(-0.93, 0.13, -1.7)])}" fill="${PAPER.plain}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`);
  cv.raw(`<path d="${path(quad(-0.3, 0.84, 0.3, 1.13, -1))}" fill="${STEEL.pale}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`);
}
/** The reel itself: a small steel button on the belt. */
function drawReel(cv, sk, reelAt) {
  const [x, y] = sk.cam.p2(reelAt);
  cv.raw(`<circle cx="${f1(x)}" cy="${f1(y)}" r="2.6" fill="${STEEL.light}" stroke="${INK}" stroke-width="1.1"/><circle cx="${f1(x)}" cy="${f1(y)}" r="0.8" fill="${INK}"/>`);
}
const reelOn = (cv, c, sk) => drawReel(cv, sk, REEL);
/**
 * The checklist as she has it on her wherever she goes: on its reel at her belt, hanging before her thigh, in any
 * pose and from any side (from her pelvis, so it goes with a step's rise and fall).
 */
const padCarried = (cv, c, sk) => {
  const from = sk.pose.pelvis ?? HIP.from, reelAt = add3(from, HIP.reel);
  drawReel(cv, sk, reelAt);
  drawPad(cv, sk, {...padBelt, at: add3(from, HIP.pad)}, reelAt);
};

const MIRA_BODY = Object.freeze({...miraLegs(), neck: [0.4, 168.4, 3.2], twist: -5, sR: [24.8, 160, 2], sL: [-24.8, 159.8, 4]});
/** Both arms for a moment: holding the pad up, or down by her sides (the crew's own standing arms), or between. */
const MIRA_ARMS = (() => {
  // Each hand grips a side edge below its middle. The hand is drawn 4.4 units past the wrist along the forearm,
  // so the wrist stops that far short of the grip.
  const held = (shoulder, grip, side) => {
    const bend = [0.4 * side, -0.85, -0.35], first = armTo(shoulder, grip, side, bend);
    return armTo(shoulder, add3(grip, unit3(sub3(grip, first.mid)), -4.4), side, bend);
  };
  const up = padFrame(padHeld).on, half = padFrame(padMid).on;
  const right = held(MIRA_BODY.sR, up(1.16, -0.62, -0.6), 1), left = held(MIRA_BODY.sL, up(-1.16, -0.72, -0.6), -1);
  const read = {eR: right.mid, wR: right.end, eL: left.mid, wL: left.end, handR: {type: 'fist'}, handL: {type: 'fist'}};
  const down = {eR: STAND.eR, wR: STAND.wR, eL: STAND.eL, wL: STAND.wL, handR: {type: 'open'}, handL: {type: 'open'}};
  // On the way: the right hand has let go and is half lowered; the left has the pad by its edge.
  const free = between(read, down, 0.6), lowered = held(MIRA_BODY.sL, half(-1.16, -0.2, -0.6), -1);
  return Object.freeze({read, down, mid: {eR: free.eR, wR: free.wR, eL: lowered.mid, wL: lowered.end, handR: {type: 'open'}, handL: {type: 'fist'}}});
})();
const MIRA_POSE = Object.freeze({
  ...MIRA_BODY, ...MIRA_ARMS.read,
  // The approved drawing shows the left side of the face: seen from her left, it is the drawing as approved, turned round.
  head: {kind: 'traced', view: 'down', tilt: 4, flip: MIRA_SEEN.angle < 0},
  order: ['legF', 'legN', 'neck', 'torso', 'belt', 'reel', 'padBelt', 'head', 'headUp', 'headRound', 'padMid', 'pad', 'armF', 'armN', 'armsMid', 'armsDown'],
});
/** The pad in her hands: where they hold it to read, and with them as they lower it (a drawing of getting up). */
const READ_HANDS = mul3(add3(MIRA_ARMS.read.wR, MIRA_ARMS.read.wL), 0.5);
const padInHands = (cv, c, sk) => {
  const hands = sk.pose.wR && sk.pose.wL ? mul3(add3(sk.pose.wR, sk.pose.wL), 0.5) : READ_HANDS;
  drawPad(cv, sk, {...padHeld, at: add3(padHeld.at, sub3(hands, READ_HANDS))}, sk.pose.pelvis ? add3(sk.pose.pelvis, HIP.reel) : REEL);
};
/** Her arms as another moment has them, both together. */
const miraArms = name => (cv, c, sk) => {
  if (!sk.live) return;
  drawTurned(cv, c, {...sk.pose, ...MIRA_ARMS[name], order: ['armF', 'armN']}, sk.cam, {scene: sk.scene, live: false, only: ['armF', 'armN']});
};
/**
 * Her approved face with its eyes up, for a glance and while the checklist is away. It is drawn as the figure's own
 * head is: in the head's group, at the head's place, so it takes the room's light as the approved face does and
 * drifts with it. round: the same drawing turned the other way, for the glance's other side (the group is mirrored
 * about her neck before the light is worked out, so the lamp's edge stays on the lamp's side).
 */
const miraHeadUp = round => (cv, c, sk) => {
  if (!sk.live) return;
  if (round) cv.raw(`<g transform="translate(${(2 * sk.neck[0]).toFixed(2)} 0) scale(-1 1)">`);
  cv.raw(`<g data-crew-head="" transform="${headPlace(sk)}">`);
  headDrawing.crewHead(cv, c, 'front', {}, {live: true});
  cv.raw('</g>');
  if (round) cv.raw('</g>');
};

/**
 * Mira's work, on the crew's own twelve drawings a second: she reads, her head following the lines; she glances
 * round, eyes up, toward the others and then the other way; reads on; then puts the checklist away, where it hangs
 * from its reel before her hip, stands a moment with her arms by her sides, looking about, and takes it up again.
 */
function miraWork({T, r, parts, drift, sk, f3, stepped}) {
  const cycle = 11200, u = T % cycle, still = r === 0;
  // 0 to 4200 reading; to 5600 a glance round; to 7700 reading; to 7950 on the way down; to 10300 away; to 10550 on the way up; then reading.
  const arms = still || u < 7700 || u >= 10550 ? 'read' : u < 7950 || u >= 10300 ? 'mid' : 'down';
  // Her eyes: down on the list; up toward the others; or up the other way (the glance's second half, and a look in the middle of the wait).
  const eyes = still ? 'down' : u >= 4200 && u < 4900 ? 'up' : u >= 4900 && u < 5600 ? 'round' : arms === 'read' ? 'down' : u >= 8700 && u < 9500 ? 'round' : 'up';
  parts.armF = arms === 'read' ? (parts.armF ?? '') : HIDDEN;
  parts.armN = arms === 'read' ? (parts.armN ?? '') : HIDDEN;
  parts.pad = arms === 'read' ? '' : HIDDEN;
  parts.armsMid = arms === 'mid' ? '' : HIDDEN;
  parts.padMid = arms === 'mid' ? '' : HIDDEN;
  parts.armsDown = arms === 'down' ? '' : HIDDEN;
  // Let go, the pad swings a little on its cord and comes to rest.
  const since = u - 7950, swing = arms === 'down' ? 7 * Math.exp(-since / 420) * Math.cos((Math.PI * 2 * since) / 560) : 0, [rx, ry] = sk.cam.p2(REEL);
  parts.padBelt = arms === 'down' ? `rotate(${f3(stepped(r * swing, 0.5))} ${f3(rx)} ${f3(ry)})` : HIDDEN;
  parts.head = eyes === 'down' ? '' : HIDDEN;
  parts.headUp = eyes === 'up' ? '' : HIDDEN;
  parts.headRound = eyes === 'round' ? '' : HIDDEN;
  // Reading: the head follows the lines a little.
  if (eyes === 'down') drift.tilt += r * 0.9 * Math.sin((Math.PI * 2 * T) / 5300);
}

/** The standing people of view A at their stations, by the crew's ids. */
export const STATIONS_A_VIEW = Object.freeze({
  c8: Object.freeze({
    id: 'c8', name: 'Mira', key: 'mira-checklist-a', title: 'Reading the maintenance checklist from her belt', view: 'A',
    angle: MIRA_SEEN.angle, distance: MIRA_SEEN.distance, off: MIRA_SEEN.off, edge: MIRA_SEEN.edge, weight: MIRA_SEEN.weight, spot: MIRA_SEEN.spot, faces: MIRA_SEEN.faces,
    pose: MIRA_POSE, props: {pad: padInHands, padMid: padAs(padMid), padBelt: padAs(padBelt), reel: reelOn, armsMid: miraArms('mid'), armsDown: miraArms('down'), headUp: miraHeadUp(false), headRound: miraHeadUp(true)},
    lamps: MIRA_SEEN.lamps, glow: null, face: true, depthM: MIRA_SEEN.depthM, breathMs: 4500,
    work: miraWork, report: MIRA_SEEN.report,
    /** What she keeps on her through a visit: the checklist on its reel. at: where it is from her middle line. */
    carried: Object.freeze({props: Object.freeze({padCarried}), at: HIP.pad}),
    /** The other moments' arms, head and pad are the station's own: no drawing of getting up or settling has them. */
    stays: Object.freeze(['reel', 'padMid', 'padBelt', 'armsMid', 'armsDown', 'headUp', 'headRound']),
  }),
  c9: Object.freeze({
    id: 'c9', name: 'Echo', key: 'echo-cabinet-a', title: 'At the electrical cabinet, a hand on the cables', view: 'A',
    angle: ECHO_SEEN.angle, distance: ECHO_SEEN.distance, off: ECHO_SEEN.off, edge: ECHO_SEEN.edge, weight: ECHO_SEEN.weight, spot: ECHO_SEEN.spot, faces: ECHO_SEEN.faces,
    pose: Object.freeze(ECHO_POSE), props: {armOut: armAs('out'), armUp: armAs('up'), wireOut: wireTo('out'), wireUp: wireTo('up')},
    lamps: ECHO_SEEN.lamps, glow: null, face: false, depthM: ECHO_SEEN.depthM, breathMs: 4600,
    work: echoWork, fit: ECHO_FIT, report: ECHO_SEEN.report,
    /** The other moments' arm and wire are the station's own: no drawing of getting up or settling has them. */
    stays: Object.freeze(['armOut', 'armUp', 'wireOut', 'wireUp']),
  }),
});
export {paintedFlat, ECHO_ARMS};
