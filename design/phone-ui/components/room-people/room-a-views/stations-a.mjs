// Room A groundwork: the two people whose poses the room's plan names as its risks, drawn by code as Room B's people
// are, for a neutral stage (no room picture yet):
//   Lyra, crouched at the open floor hatch: the board's approved gesture for this place (crouchHatch: "crouched at
//     the open floor hatch, a hand on the deck, a wrench in the other"), held in three dimensions and drawn closer in,
//     so it is within about 0.75 m across from the side and from the front (the Lead's ruling of 19 November).
//   Vega, seated at the workstation, seen from behind (the board's consoleBack), on a chair that is drawn here: the
//     room paints no chair. The chair rolls back as Vega gets up, and stays where it was left while Vega is away.
// Each is posed to the camera reports of the room's plan (reports version 2): the spot, the facing and the lights are
// the reports'; the angle, the distance and how far off the camera's line each is are worked out from them here.
// Both are drawn deep (station.mjs who.deep): what is nearer is larger and lower, as a walker is drawn.
// A pose or prop comes only from the place or the character, never from a role.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

import {ink, figure} from '../room-b-people/lib.mjs';
import {add3, sub3, mul3, unit3, UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {reach3, BONES} from '../room-b-visit/stand.mjs';
import {cameraOf} from './camera.mjs';
import {finishAt} from '../room-b-views/finish.mjs';
import {stationView} from './station.mjs';
import {placeInFrame} from './at-capsule.mjs';
import {VISITS} from './cameras-a.mjs';

const {INK} = ink;
const TAU = Math.PI * 2;
const rad = d => (d * Math.PI) / 180, deg2 = v => (Math.atan2(v[1], v[0]) * 180) / Math.PI;
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const f1 = n => n.toFixed(1), f2 = n => n.toFixed(2);
/** The rig's public tones for things held or in a place (figure.mjs): nothing on them is a character's. */
const STEEL = Object.freeze({deep: '#222B3A', shadow: '#34415A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});

/** A person of a view as its camera report has them, and how the view's camera sees them. */
export function seenIn(view, id) {
  const cam = cameraOf(view), p = VISITS.views[view].people[id];
  if (!p) return null;
  const f = finishAt(p.depthM);
  return {spot: p.spot, faces: p.faces, angle: cam.seenAngle(p.spot, p.faces), distance: cam.distanceOf(p.spot), off: cam.offOf(p.spot), depthM: cam.seen(p.spot).depth, lamps: p.lamps, edge: f.edge, weight: f.weight, report: p};
}

/**
 * The approved head on a neck that leans: where the head's middle is from the neck (lean: degrees forward of straight
 * up; 28.4 units, as the board's own crouch has it), and how far the face is bowed (bow, degrees), as this view shows
 * them. The approved drawing shows the left side of the face, so seen from the person's left it is turned the other
 * way round, as a walker's is.
 */
function leaningHead(who, pose, {view = 'down', lean = 0, bow = 0, reach = 28.4}) {
  const cam = stationView(who), n = cam.p2(pose.neck), flip = view !== 'back' && who.angle < 0;
  const h = cam.p2(add3(pose.neck, [0, reach * Math.cos(rad(lean)), reach * Math.sin(rad(lean))]));
  const from = sub2(h, n);
  return {kind: 'traced', view, tilt: -bow * Math.abs(Math.sin(rad(who.angle))), flip, from: [flip ? -from[0] : from[0], from[1]]};
}
/** The way a hand lies in the picture when it points along a direction of the body's frame. */
const handAngle = (who, wrist, dir) => { const cam = stationView(who); return deg2(sub2(cam.p2(add3(wrist, unit3(dir))), cam.p2(wrist))); };

// ---------- Lyra (c3) at the floor hatch ----------

/** The rig's wrench is this long from the hand to the end of its jaw (figure.mjs item 'wrench'), drawing units. */
const WRENCH = 27.4;
/** The wrench leaves the fist this far past the wrist, along the forearm. */
const HOLD = 4.4;

/**
 * Crouched at the hatch's north rim, which is about 25 units ahead of the spot. The right knee is on the deck, out to
 * the right, and Lyra sits back on that heel; the left foot is flat on the deck where Lyra stands when up, its knee
 * raised and out to the left. The body leans over the opening: the right hand holds the wrench down into it, and the
 * left forearm rests across the raised knee. The eyes are down, on the fitting.
 * (The board's own gesture has the far hand on the deck, an arm's length ahead: that is what makes it 1.2 m across.)
 */
function crouch({lean = 44, twist = 18, wrist = [7, 20, 46], wrenchDir = [-0.05, -0.93, 0.36], jaw = null} = {}) {
  const hipY = 48, back = -16;
  const pelvis = [0, hipY + 2, back], hipR = [10.5, hipY, back], hipL = [-10.5, hipY, back];
  // The knee's pad is on the deck, and the shin lies back and inward along it to the heel Lyra sits on.
  const kR = [16, 15, 15.5], aR = [4, 22, -21.4];
  const aL = [-11.5, 18.5, 0], legL = reach3(hipL, aL, BONES.thigh, BONES.shin, [-0.55, 1, 0.5]);
  const up = [0, Math.cos(rad(lean)), Math.sin(rad(lean))], neck = add3(pelvis, mul3(up, 58.5));
  // The shoulders: across the leaning chest, the right one turned a little toward the work.
  const chest = [0, -up[2], up[1]], a = rad(twist), across = [Math.cos(a), chest[1] * Math.sin(a), chest[2] * Math.sin(a)];
  const base = add3(neck, mul3(up, -8.2)), sR = add3(base, mul3(across, 25)), sL = add3(base, mul3(across, -25));
  const armR = reach3(sR, wrist, BONES.upper, BONES.fore, [0.9, 0.2, -0.45]);
  // The left forearm lies across the top of the raised knee, the hand loose in front of it.
  const kL = legL.mid, eL = [kL[0] - 5.5, kL[1] + 12.5, kL[2] - 3], armL = reach3(sL, eL, BONES.upper, 0.6, [-1, 0, -0.3]);
  const wL = add3(eL, mul3(unit3([0.62, -0.3, 0.72]), BONES.fore));
  return {
    pelvis, hipR, hipL, kR, aR, kL, aL, neck, twist,
    sR, sL, eR: armR.mid, wR: armR.end, eL, wL, elbowL: armL.end,
    /** The wrench in the right fist: the way it points, in the body's frame (down into the opening, a little ahead). */
    /** to: where the end of the jaw is held, in the body's frame, when the hand is fitted to a painting (or null). */
    wrench: {dir: wrenchDir, turn: 0, to: jaw},
  };
}

/** The painting's own camera (sheet RA-A: 1024 x 1536, focal 610.2 px, level, the horizon at y 714, the eye 1.6 m up). */
const PAINTING = Object.freeze({f: 610.2, cx: 512, hy: 714, eye: 1.6});
/**
 * A point a view's painting shows, taken as up metres over the deck, in the frame of a person drawn at a spot: where
 * a hand must be held for the drawing to put it on that painted point. (A person off the camera's line is drawn as
 * a camera turned to them sees them, not stretched as the flat picture stretches its edges, so this is the drawing's
 * own way back from the picture: at-capsule.mjs placeInFrame. For Lyra, 25 degrees off the line, the two differ by
 * a tenth across.)
 */
export function paintedFor(view, who, spot, [px, py], up = 0) {
  const cam = cameraOf(view), s = cam.seen(spot), depth = ((PAINTING.eye - up) * PAINTING.f) / (py - PAINTING.hy);
  return placeInFrame(stationView(who), {nx: s.across / s.depth, ny: cam.eye / s.depth, unit: 1 / (s.depth * U)}, [(px - PAINTING.cx) / PAINTING.f, (py - PAINTING.hy) / PAINTING.f], (s.depth - depth) * U);
}

/**
 * The wrench hand fitted to a view's accepted painting (the Lead, 19 November: "Lyra's wrench to RA-A-3's hatch
 * rim"). In view A the jaw meets the top bolt of the first collar on the big pipe inside the hatch, which RA-A-4
 * paints at (378, 1293) of the painting. The wrench comes straight to that point from the shoulder's side, and the
 * wrist is the wrench's length short of it. The body's pose is the one the groundwork showed: only the wrench hand
 * moves. A view with no painting yet keeps the groundwork's hand.
 */
const LYRA_FIT = Object.freeze({
  A: Object.freeze({
    jaw: Object.freeze({painting: [378, 1293], up: 0.06, on: 'the top bolt of the first collar on the big pipe', picture: 'RA-A-4'}),
    /**
     * Where the wrench lies while Lyra is away: on the band of the hatch's left rim as RA-A-4 paints it, along its
     * middle line between the middle rivet (298, 1285) and the lower one (330, 1362), clear of both.
     */
    down: Object.freeze({from: [302.6, 1296.1], to: [326.9, 1354.6], up: 0.03, on: 'the left rim\'s band, between its middle and lower rivets', picture: 'RA-A-4'}),
  }),
  /**
   * View D (RA-D-4c, 29 November). Just inside the hatch's north rim the painting has a bent pipe with two collars.
   * The jaw meets the top of its lower collar, at (547, 1100) of the painting, taken as high over the deck as view A's
   * collar is (0.06 m): from there the wrench is within the crouch's reach, as it is in view A.
   * While Lyra is away the wrench lies along the middle of the north rim's band, where the plan has it.
   */
  D: Object.freeze({
    jaw: Object.freeze({painting: [547, 1100], up: 0.06, on: 'the top of the lower collar on the bent pipe, inside the north rim', picture: 'RA-D-4c'}),
    down: Object.freeze({from: [533.6, 1069], to: [508.4, 1090], up: 0.01, on: 'the north rim\'s band, along its middle', picture: 'RA-D-4c'}),
  }),
  /**
   * View B (RA-B-3c), seen from the front across the opening: inside the hatch the painting has an elbow pipe at the
   * left with a collar on it. The jaw meets the elbow at that collar, at (793, 1150) of the painting. The pipe is
   * inside the opening, below the deck: taken 0.1 m below it (as high over the deck as view A's collar, 0.06 m, the
   * jaw stops at the rim). Held: Lyra does not go away in this view yet, so there is no place for the wrench on the rim.
   */
  B: Object.freeze({
    jaw: Object.freeze({painting: [793, 1150], up: -0.1, on: 'the elbow pipe at the hatch\'s left, at its collar', picture: 'RA-B-3c'}),
  }),
});
/** The wrist and the wrench's way for a jaw that ends at a point of Lyra's frame: straight from the shoulder's side. */
function wrenchTo(jaw) {
  const back = unit3(sub3(crouch().sR, jaw));
  return {wrist: add3(jaw, mul3(back, WRENCH + HOLD)), wrenchDir: mul3(back, -1), jaw};
}

/** The wrench in Lyra's right fist: the rig's own wrench, turned to where it points and as long as this view shows it. */
function wrench(cv, c, sk) {
  const p = sk.pose, side = sk.near === 'R' ? 'N' : 'F', w = sk[`w${side}`], e = sk[`e${side}`];
  const l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, at = [w[0] + ((w[0] - e[0]) / l) * HOLD, w[1] + ((w[1] - e[1]) / l) * HOLD];
  // Fitted to a painting, the jaw ends exactly where it is held; otherwise it points the pose's way from the wrist.
  // (As Lyra gets up the hand leaves the fitting: once the held point is more than a sixth of the wrench's own
  // length out of the hand's reach, the wrench is simply in the hand again, pointing the pose's way.)
  const free = sub2(sk.cam.p2(add3(p.wR, mul3(unit3(p.wrench.dir), WRENCH))), sk.cam.p2(p.wR)), held = p.wrench.to ? sub2(sk.cam.p2(p.wrench.to), at) : null;
  const v = held && Math.abs(Math.hypot(held[0], held[1]) / (Math.hypot(free[0], free[1]) || 1) - 1) < 1 / 6 ? held : free, shown = Math.hypot(v[0], v[1]) / WRENCH;
  cv.group(`translate(${f2(at[0])} ${f2(at[1])}) rotate(${f1(deg2(v) + (p.wrench.turn ?? 0))}) scale(${f2(Math.max(0.35, shown))} 1)`, () => figure.item(cv, 'wrench', [0, 0], 0));
}
/**
 * Where the wrench lies while Lyra is away: on the hatch's rim, in front of where Lyra crouches and along the rim (the
 * rim runs a little aslant of Lyra's shoulders, as Lyra faces the opening a little aslant).
 */
const WRENCH_DOWN = Object.freeze({at: [-10, 1.2, 22.6], dir: [0.9527, 0, 0.304]});
/** The wrench left on the deck: flat, so it is seen from above as the camera sees the deck. */
function wrenchDown(cv, c, sk) {
  // Where it lies: the pose's own place where the hand is fitted to a painting (its two ends), or the plan's rim.
  const p2 = sk.scene.p2, lie = sk.pose.wrenchDown ?? {at: WRENCH_DOWN.at, to: add3(WRENCH_DOWN.at, mul3(unit3(WRENCH_DOWN.dir), WRENCH))};
  const at = lie.at, dir = unit3(sub3(lie.to, lie.at)), a = p2(at), v = sub2(p2(lie.to), a);
  const side = sub2(p2(add3(at, [-dir[2], 0, dir[0]])), a), flat = Math.max(0.3, Math.min(1, Math.hypot(side[0], side[1])));
  const g = cv.uid('wd');
  cv.def(`<radialGradient id="${g}"><stop offset="0" stop-color="#170A26" stop-opacity="0.6"/><stop offset="0.6" stop-color="#170A26" stop-opacity="0.25"/><stop offset="1" stop-color="#170A26" stop-opacity="0"/></radialGradient>`);
  cv.raw(`<ellipse cx="${f1(a[0] + v[0] * 0.5)}" cy="${f1(a[1] + v[1] * 0.5 + 1.4)}" rx="${f1(Math.hypot(v[0], v[1]) * 0.62 + 3)}" ry="${f1(4.6 * flat + 1.5)}" fill="url(#${g})" transform="rotate(${f1(deg2(v))} ${f1(a[0] + v[0] * 0.5)} ${f1(a[1] + v[1] * 0.5 + 1.4)})"/>`);
  cv.group(`translate(${f2(a[0])} ${f2(a[1])}) rotate(${f1(deg2(v))}) scale(${f2(Math.hypot(v[0], v[1]) / WRENCH)} ${f2(flat)})`, () => figure.item(cv, 'wrench', [0, 0], 0));
}

/**
 * Small turns of the wrench, a close look at the fitting, a rest: the report's words for this place. The wrench hand
 * turns about its wrist and the arm gives a little with it; for the look the head goes down a little; for the rest
 * the hand eases and the head comes up. The arm on the knee does not move.
 */
function lyraWork({T, r, rise, parts, drift, sk, f3, stepped, ease}) {
  const cycle = 7400, u = T % cycle;
  const turning = ease(u / 260) * (1 - ease((u - 3300) / 260)), looking = ease((u - 3500) / 320) * (1 - ease((u - 5000) / 320)), resting = ease((u - 5200) / 360) * (1 - ease((u - 7000) / 360));
  // Each turn: the wrench goes round a little and comes back quicker, as a ratchet does.
  const beat = (u % 820) / 820, swing = beat < 0.62 ? ease(beat / 0.62) : 1 - ease((beat - 0.62) / 0.38);
  const side = sk.near === 'R' ? 'N' : 'F', other = side === 'N' ? 'F' : 'N', s = sk[`s${side}`], w = sk[`w${side}`];
  const give = stepped(r * (turning * (swing - 0.5) * 2.2 - resting * 2.4), 0.1), turn = stepped(r * (turning * (swing - 0.5) * 22 + resting * 7), 0.2);
  const held = sk.pose.wrench.to ? sk.cam.p2(sk.pose.wrench.to) : null;
  if (held) {
    // The jaw stays on the fitting it is on: the wrench turns about its jaw, and the arm follows the handle's end.
    const a = rad(turn), from = sub2(w, held), to = [held[0] + from[0] * Math.cos(a) - from[1] * Math.sin(a), held[1] + from[0] * Math.sin(a) + from[1] * Math.cos(a)];
    const swing = deg2(sub2(to, s)) - deg2(sub2(w, s));
    parts[`arm${side}`] = `rotate(${f3(swing)} ${f3(s[0])} ${f3(s[1])})`;
    parts.wrench = `rotate(${f3(turn)} ${f3(held[0])} ${f3(held[1])})`;
  } else {
    const arm = `rotate(${f3(give)} ${f3(s[0])} ${f3(s[1])})`;
    parts[`arm${side}`] = `translate(0 ${f3(-rise * 0.4)}) ${arm}`;
    parts.wrench = `translate(0 ${f3(-rise * 0.4)}) ${arm} rotate(${f3(turn)} ${f3(w[0])} ${f3(w[1])})`;
  }
  // The arm that rests on the knee stays where it is.
  parts[`arm${other}`] = 'translate(0 0)';
  drift.dy += r * (1.3 * looking - 0.9 * resting);
  drift.tilt += r * (-2.6 * looking + 2.2 * resting) * Math.sign(Math.sin(rad(sk.cam.degrees)) || 1) * -1 * (sk.headFlip ? -1 : 1);
}

/** The parts' order, far to near, as each view sees the crouch. */
const LYRA_ORDER = Object.freeze({
  // From Lyra's right side: the kneeling leg and the wrench arm are the near ones.
  A: Object.freeze(['armF', 'legF', 'neck', 'torso', 'belt', 'legN', 'head', 'wrench', 'armN']),
  // From the front, across the opening: the arms come toward the camera, in front of the legs.
  B: Object.freeze(['legF', 'neck', 'torso', 'belt', 'armN', 'legN', 'wrench', 'armF', 'head']),
  // Three-quarters from the front, from Lyra's right.
  D: Object.freeze(['armF', 'legF', 'neck', 'torso', 'belt', 'legN', 'wrench', 'armN', 'head']),
});

function lyraIn(view) {
  const seen = seenIn(view, 'c3');
  if (!seen) return null;
  const fit = LYRA_FIT[view] ?? null, who = {id: 'c3', angle: seen.angle, distance: seen.distance, off: seen.off, deep: true};
  const pose = crouch(fit ? wrenchTo(paintedFor(view, who, seen.spot, fit.jaw.painting, fit.jaw.up)) : {});
  if (fit?.down) pose.wrenchDown = {at: paintedFor(view, who, seen.spot, fit.down.from, fit.down.up), to: paintedFor(view, who, seen.spot, fit.down.to, fit.down.up)};
  const fromRight = seen.angle >= 0;
  Object.assign(pose, {
    // The kneeling foot: its toes are tucked on the deck behind, the heel up.
    footR: {angle: fromRight ? -84 : 84}, footL: {},
    handR: {type: 'fist'}, handL: {type: 'open', angle: handAngle(who, pose.wL, [0.45, -0.75, 0.5])},
    head: leaningHead(who, pose, {view: 'down', lean: 34, bow: 20}),
    order: LYRA_ORDER[view],
  });
  return Object.freeze({
    id: 'c3', name: 'Lyra', key: `lyra-hatch-${view.toLowerCase()}`, title: 'Crouched at the open hatch, a wrench in hand', view,
    ...who, edge: seen.edge, weight: seen.weight, spot: seen.spot, faces: seen.faces,
    pose: Object.freeze(pose), props: {wrench, wrenchDown},
    lamps: seen.lamps, glow: null, face: true, depthM: seen.depthM, breathMs: 4400,
    work: lyraWork,
    /** What Lyra leaves at the station while away: the wrench, on the deck by the rim. */
    away: Object.freeze({order: Object.freeze(['wrenchDown'])}),
    fit, report: seen.report,
  });
}

// ---------- Vega (c1) at the workstation ----------

/**
 * The chair, in the body's frame (drawing units): where its column stands when Vega sits at the desk, the seat, the
 * back pad and the foot. It is a plain task chair in the rig's public steel tones: nothing on it is Vega's.
 */
const CHAIR = Object.freeze({
  column: [0, -3], seat: {top: 58, thick: 9, halfWide: 23, back: -22, front: 23},
  pad: {halfWide: 21, low: 80, high: 113, at: -24, thick: 5.5}, foot: {reach: 36, spokes: 5, hub: 9.5},
});
/**
 * Where the chair is left while Vega is away: pushed to one side and turned, clear of the way Vega walks off and
 * where the view's camera keeps it in the picture. Vega walks off back and to the right. In the views that have Vega
 * at the station's east end (B and D) the way goes nearly straight back, and the chair is left to Vega's right: there
 * it is also further from the camera of the view that sees Vega nearest (D). In the view that has Vega at the
 * station's west end (C) the way goes more to the right, and the chair is left to Vega's left.
 * A view may place a person along their own station (the plan's rule); the chair goes with the person's place.
 */
const CHAIR_OUT = Object.freeze({B: Object.freeze({roll: [60, 4], swivel: 40}), C: Object.freeze({roll: [-60, -8], swivel: -40}), D: Object.freeze({roll: [60, 4], swivel: 40})});
/** The chair on the way there, as Vega gets up: after the first drawing of the rise, and after the second. */
const chairLeaving = out => [0.26, 0.7].map(k => Object.freeze({roll: [out.roll[0] * k, out.roll[1] * k], swivel: out.swivel * k}));

const hull = points => {
  const pts = points.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.slice().reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
};
/** A chair's point (in the chair's own frame: the column at the origin, the seat facing +Z) where the chair now is. */
function chairAt(state) {
  const {roll = [0, 0], swivel = 0} = state ?? {}, c = Math.cos(rad(swivel)), s = Math.sin(rad(swivel)), [cx, cz] = CHAIR.column;
  return {
    /** A point that turns with the seat. */
    seat: ([x, y, z]) => [cx + roll[0] + x * c + z * s, y, cz + roll[1] - x * s + z * c],
    /** A point of the foot, which rolls but does not turn. */
    foot: ([x, y, z]) => [cx + roll[0] + x, y, cz + roll[1] + z],
    turn: [s, c],
  };
}
/** A rounded slab's corners, round a rectangle from x0 to x1 and z0 to z1, at a height. */
const rounded = (x0, x1, z0, z1, y, r = 6) => {
  const out = [];
  for (const [cx, cz, from] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180], [x1 - r, z0 + r, 270]]) for (let i = 0; i <= 3; i += 1) { const a = rad(from + i * 30); out.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); }
  return out;
};

/** The chair's foot: five spokes on casters, the column, and the dark it leaves on the deck. */
function chairBase(cv, c, sk) {
  const p2 = sk.scene.p2, at = chairAt(sk.pose.chair), F = CHAIR.foot, mid = p2(at.foot([0, 0, 0]));
  const g = cv.uid('cb'), lift = sub2(p2(at.foot([0, 0, -20])), p2(at.foot([0, 0, 20])));
  const ry = Math.max(7, Math.abs(lift[1]) * 1.25);
  cv.def(`<radialGradient id="${g}"><stop offset="0" stop-color="#170A26" stop-opacity="0.78"/><stop offset="0.5" stop-color="#170A26" stop-opacity="0.5"/><stop offset="0.8" stop-color="#170A26" stop-opacity="0.18"/><stop offset="1" stop-color="#170A26" stop-opacity="0"/></radialGradient>`);
  cv.raw(`<ellipse cx="${f1(mid[0])}" cy="${f1(mid[1] + 1)}" rx="50" ry="${f1(ry)}" fill="url(#${g})"/>`);
  const tips = Array.from({length: F.spokes}, (_, i) => { const a = rad(90 + (360 / F.spokes) * i); return [F.reach * Math.cos(a), F.reach * Math.sin(a)]; })
    .sort((p, q) => sk.scene.depth(at.foot([p[0], 0, p[1]])) - sk.scene.depth(at.foot([q[0], 0, q[1]])));
  const column = () => {
    cv.limb([p2(at.foot([0, 49, 0])), p2(at.foot([0, F.hub, 0]))], [3.3, 3.3], STEEL.deep, {weight: 1.3, seed: 211, rim: false, grain: false});
    cv.limb([p2(at.foot([0, 49, 0])), p2(at.foot([0, 40, 0]))], [5.4, 4.6], STEEL.mid, {weight: 1.2, seed: 213, rim: false, grain: false});
  };
  let drawn = false;
  tips.forEach(([x, z], i) => {
    // The column stands at the middle: the spokes behind it are drawn before it, the ones in front after.
    if (!drawn && sk.scene.depth(at.foot([x, 0, z])) > sk.scene.depth(at.foot([0, 0, 0]))) { column(); drawn = true; }
    const hub = p2(at.foot([x * 0.08, F.hub, z * 0.08])), tip = p2(at.foot([x, 6.5, z])), wheel = p2(at.foot([x, 3.6, z]));
    cv.form(Array.from({length: 8}, (_, k) => [wheel[0] + 4.3 * Math.cos((k / 8) * TAU), wheel[1] + 3.5 * Math.sin((k / 8) * TAU)]), STEEL.deep, {weight: 1.1, depth: 0, rim: false, grain: false, seed: 221 + i, step: 1});
    cv.limb([hub, tip], [3.1, 2.1], STEEL.light, {weight: 1.3, seed: 231 + i, rim: false, grain: false});
  });
  if (!drawn) column();
}
/** The seat: a rounded slab. */
function chairSeat(cv, c, sk) {
  const p2 = sk.scene.p2, at = chairAt(sk.pose.chair), S = CHAIR.seat;
  const top = rounded(-S.halfWide, S.halfWide, S.back, S.front, S.top).map(at.seat), low = rounded(-S.halfWide + 1.5, S.halfWide - 1.5, S.back + 1.5, S.front - 1.5, S.top - S.thick).map(at.seat);
  cv.form(hull([...top, ...low].map(p2)), STEEL.deep, {weight: 1.6, depth: 0, tension: 0.2, rim: false, grain: false, seed: 241, step: 1.2, wobble: 0.15});
  cv.form(top.map(p2), STEEL.shadow, {weight: 1.2, depth: 1.6, tension: 0.2, rim: false, grain: false, seed: 243, step: 1.2, wobble: 0.15});
}
/** The back pad on its bar: its face is the side this view sees. */
function chairBack(cv, c, sk) {
  const p2 = sk.scene.p2, at = chairAt(sk.pose.chair), P = CHAIR.pad, S = CHAIR.seat;
  cv.limb([p2(at.seat([0, S.top - S.thick + 2, S.back + 3])), p2(at.seat([0, P.low + 10, P.at - 1.5]))], [2.8, 2.4], STEEL.mid, {weight: 1.3, seed: 251, rim: false, grain: false});
  const ring = z => [[-P.halfWide, P.low + 4, z], [-P.halfWide + 4, P.low, z], [P.halfWide - 4, P.low, z], [P.halfWide, P.low + 4, z], [P.halfWide, P.high - 5, z], [P.halfWide - 5, P.high, z], [-P.halfWide + 5, P.high, z], [-P.halfWide, P.high - 5, z]].map(at.seat);
  const near = ring(P.at - P.thick), far = ring(P.at);
  cv.form(hull([...near, ...far].map(p2)), STEEL.deep, {weight: 1.6, depth: 0, tension: 0.25, rim: false, grain: false, seed: 253, step: 1.2, wobble: 0.15});
  // The pad's back faces the way the seat's back does: [-sin, -cos] of its turn. The camera sees it, or the front.
  const facesUs = -at.turn[0] * sk.scene.cam[0] - at.turn[1] * sk.scene.cam[2] > 0, face = (facesUs ? near : far).map(p2);
  cv.form(face, STEEL.shadow, {weight: 1.2, depth: 2, tension: 0.25, rim: false, grain: false, seed: 255, step: 1.2, wobble: 0.15});
  const row = t => [0.2, 0.8].map(k => [face[1][0] + (face[2][0] - face[1][0]) * k + (face[6][0] - face[1][0]) * t * 0, face[1][1] + (face[2][1] - face[1][1]) * k + ((face[5][1] + face[6][1]) / 2 - face[1][1]) * t]);
  for (const t of [0.34, 0.66]) cv.line(row(t), {weight: 0.8, color: STEEL.mid, taper: 'none'});
}

/**
 * Seated at the desk, whose near edge is about 45 units ahead of the spot and whose top is about 103 units up (the
 * plan's desk; the hands are to be fitted to the painted desk when the room's picture exists). Vega sits over the
 * spot, the knees at the desk's edge, the feet flat on the deck a little back from the knees, both hands at the
 * keyboard at the desk's edge. We see Vega's back, so the head is the crew's own back view.
 * (sit: how far ahead of the spot Vega sits. Further ahead the hands are better on the desk, and in the view that
 * sees Vega nearest, from behind and to the left, the hands and knees pass the picture's left edge.)
 */
function seated() {
  const sit = 0, hipY = 70;
  const pelvis = [0, hipY + 2, sit], hipR = [10.5, hipY, sit], hipL = [-10.5, hipY, sit];
  // The feet are drawn back under the knees, on their toes, and the knees are close together.
  const aR = [9.5, 21, sit + 19], aL = [-9.5, 21, sit + 21];
  const legR = reach3(hipR, aR, BONES.thigh, BONES.shin, [0.02, 1, 0.5]), legL = reach3(hipL, aL, BONES.thigh, BONES.shin, [-0.02, 1, 0.5]);
  const neck = [0, hipY + 59.6, sit + 6.5], sR = [25, neck[1] - 8.2, neck[2] - 0.6], sL = [-25, neck[1] - 8.2, neck[2] - 0.6];
  // The wrists are at the desk's edge and the fingers on the keys beyond it.
  const armR = reach3(sR, [11.5, 106.5, sit + 41], BONES.upper, BONES.fore, [0.75, -0.6, -0.5]), armL = reach3(sL, [-11.5, 106.5, sit + 42], BONES.upper, BONES.fore, [-0.75, -0.6, -0.5]);
  return {
    pelvis, hipR, hipL, kR: legR.mid, aR: legR.end, kL: legL.mid, aL: legL.end, neck,
    sR, sL, eR: armR.mid, wR: armR.end, eL: armL.mid, wL: armL.end,
    chair: {roll: [0, 0], swivel: 0},
  };
}

/**
 * Types, pauses to read a monitor, reaches to a control, types again: the report's words for this place. From behind
 * the typing shows in the arms; for the reach the right arm goes out to a control at the desk's right, and the chair
 * rolls that way a little with Vega: its foot, its seat and its back move together, and the feet stay on the deck.
 */
function vegaWork({T, r, rise, up, parts, drift, sk, f3, stepped, working, ease}) {
  const cycle = 9200, u = T % cycle;
  const typing = ease(u / 280) * (1 - ease((u - 3900) / 280)) + ease((u - 7900) / 280) * (1 - ease((u - 8950) / 250));
  const reading = ease((u - 4100) / 340) * (1 - ease((u - 5750) / 340)), reaching = ease((u - 5950) / 420) * (1 - ease((u - 7500) / 420));
  // Which arm is the right one in this view, and which way the picture's x goes for Vega's right.
  const right = sk.near === 'R' ? 'N' : 'F', left = right === 'N' ? 'F' : 'N', rightward = Math.sign(sk.sN[0] - sk.sF[0]) * (right === 'N' ? 1 : -1) || 1;
  const a = working(T, 41, [-1.3, -0.3, 0.7, 1.4], 280), b = working(T, 43, [-1.2, 0.3, 1.3], 250);
  const roll = stepped(r * reaching * 3.2 * rightward, 0.1), sway = `translate(${f3(roll)} 0)`;
  const sR = sk[`s${right}`], sL = sk[`s${left}`];
  parts[`arm${right}`] = `${sway} ${up} rotate(${f3(stepped(r * (typing * 0.8 * a.at + reaching * 7.5 * rightward), 0.1))} ${f3(sR[0])} ${f3(sR[1])})`;
  parts[`arm${left}`] = `${sway} ${up} rotate(${f3(stepped(r * typing * 0.8 * b.at, 0.1))} ${f3(sL[0])} ${f3(sL[1])})`;
  parts[`hand${right}`] = `translate(0 ${f3(stepped(r * typing * a.tap * 0.7, 0.1))})`;
  parts[`hand${left}`] = `translate(0 ${f3(stepped(r * typing * b.tap * 0.7, 0.1))})`;
  const [px, py] = sk.pelvis, breath = parts.torso;
  parts.torso = `${sway} ${breath}`;
  parts.neck = `${sway} ${up}`;
  parts.belt = sway;
  for (const part of ['chairBase', 'chairSeat', 'chairBack']) parts[part] = sway;
  // The legs give at the hip as the chair rolls: the feet stay where they are.
  for (const side of ['N', 'F']) { const an = sk[`a${side}`]; parts[`leg${side}`] = `rotate(${f3(stepped((roll / Math.max(20, an[1] - py)) * -57.3 * 0.9, 0.05))} ${f3(an[0])} ${f3(an[1])})`; }
  drift.dx += roll;
  drift.dy -= r * 0.8 * reading;
  drift.tilt += r * (1.8 * reading * Math.sin((TAU * T) / 2600) + 2.4 * reaching * rightward);
  void px;
}

/** The parts' order, far to near, as each view sees Vega seated. */
const VEGA_ORDER = Object.freeze({
  // Straight from behind: the seat hides the knees, and the back pad is over the lower back.
  B: Object.freeze(['legF', 'legN', 'chairBase', 'chairSeat', 'armF', 'armN', 'neck', 'torso', 'belt', 'chairBack', 'head']),
  // From behind and to Vega's right: the right thigh lies on the seat, the right arm is on the camera's side.
  C: Object.freeze(['legF', 'chairBase', 'chairSeat', 'armF', 'legN', 'neck', 'torso', 'belt', 'armN', 'chairBack', 'head']),
  // From behind and to Vega's left: the same, the other way round.
  D: Object.freeze(['legF', 'chairBase', 'chairSeat', 'armF', 'legN', 'neck', 'torso', 'belt', 'armN', 'chairBack', 'head']),
});
const CHAIR_PARTS = Object.freeze(['chairBase', 'chairSeat', 'chairBack']);

function vegaIn(view) {
  const seen = seenIn(view, 'c1');
  if (!seen) return null;
  const who = {id: 'c1', angle: seen.angle, distance: seen.distance, off: seen.off, deep: true}, pose = seated();
  Object.assign(pose, {
    handR: {type: 'flat', angle: handAngle(who, pose.wR, [-0.1, -0.12, 1])}, handL: {type: 'flat', angle: handAngle(who, pose.wL, [0.1, -0.12, 1])},
    // The heels are a little up. A boot seen from the side tips its toe down; seen from straight behind it does not turn.
    ...(Math.abs(Math.sin(rad(seen.angle))) >= 0.4 ? {footR: {angle: seen.angle >= 0 ? -11 : 11}, footL: {angle: seen.angle >= 0 ? -11 : 11}} : {}),
    head: {kind: 'traced', view: 'back', tilt: 1},
    order: VEGA_ORDER[view],
  });
  return Object.freeze({
    id: 'c1', name: 'Vega', key: `vega-desk-${view.toLowerCase()}`, title: 'Seated at the workstation, seen from behind', view,
    ...who, edge: seen.edge, weight: seen.weight, spot: seen.spot, faces: seen.faces,
    pose: Object.freeze(pose), props: {chairBase, chairSeat, chairBack},
    lamps: seen.lamps, glow: null, face: false, depthM: seen.depthM, breathMs: 4100, seated: true,
    work: vegaWork,
    /** The chair is not in the drawings of the rise: the page draws it, rolling back as Vega gets up. */
    stays: CHAIR_PARTS,
    /** What Vega leaves at the station while away: the chair, rolled back and turned. */
    away: Object.freeze({order: CHAIR_PARTS, set: Object.freeze({chair: CHAIR_OUT[view]}), leaving: chairLeaving(CHAIR_OUT[view]).map(chair => Object.freeze({chair}))}),
    report: seen.report,
  });
}

/** The two at their stations, by view and by the crew's ids: only the views that show them. */
export const STATIONS_A = Object.freeze(Object.fromEntries(['A', 'B', 'C', 'D', 'E'].map(view => [view, Object.freeze(Object.fromEntries([['c3', lyraIn(view)], ['c1', vegaIn(view)]].filter(([, station]) => station)))])));
/** The views each of the two is seen in. */
export const SEEN_IN = Object.freeze({c3: Object.freeze(['A', 'B', 'D']), c1: Object.freeze(['B', 'C', 'D'])});
export {CHAIR, CHAIR_OUT, WRENCH_DOWN, WRENCH, INK};
