// A pose held in three dimensions, seen from any angle round the person, and drawn with the crew's own
// suit code (the game's crew-drawing: its ink, limbs, hands, boots and colours), so a person can be turned
// to a station and still be the same live drawing.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.
//
// The body's frame: X to the person's right, Y up from the floor, Z the way the hips face, in the rig's
// drawing units (239.7 units are 1.72 m, the standing figure's height in the room's layout).
// The picture's frame is the rig's: the floor at y 233, a place's anchor at x 62, a figure facing the
// picture's left. A view from the person's right side draws them facing left; the caller mirrors the
// drawing, which is how the game already draws a mirrored place.

import {ink, figure, crew, body, head as headDrawing} from './lib.mjs';

const {INK, add, sub, mul, lerp, unit, perp, limbOutline, spline, waver, shade} = ink;
const {ARM, LEG, hand, boot, item, CREW_PARTS, CREW_HEAD_SCALE, drawCrewFigure} = figure;
const {HEADS, crewHead} = headDrawing;
const {SUIT} = crew;
const {FRAME} = body;

export const UNITS_PER_METRE = 239.7 / 1.72;
/** The camera's height in the room: 1.6 m. */
export const EYE = 1.6 * UNITS_PER_METRE;

export const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const deg = v => (Math.atan2(v[1], v[0]) * 180) / Math.PI;
const fx = v => v.map(n => n.toFixed(2)).join(' ');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const rad = d => (d * Math.PI) / 180;

/**
 * A view of a person: the angle round them, from their front (0) toward their right side (90 is their
 * right profile, 180 their back), and how far the camera stands (units; Infinity for none), at eye level.
 * p2 gives a point of the body's frame in the picture; things nearer than the person are drawn larger and
 * lower, as the camera at 1.6 m sees them.
 */
export function makeView(degrees, {distance = Infinity, eye = EYE} = {}) {
  const c = Math.cos(rad(degrees)), s = Math.sin(rad(degrees));
  const [ax, floor] = FRAME.anchor;
  const depth = P => P[0] * s + P[2] * c;
  const p2 = P => {
    const q = Number.isFinite(distance) ? distance / (distance - Math.min(depth(P), distance * 0.8)) : 1;
    return [ax + (P[0] * c - P[2] * s) * q, floor - eye + (eye - P[1]) * q];
  };
  return {degrees, c, s, cam: [s, 0, c], at: [s * distance, eye, c * distance], p2, depth, distance, eye};
}

const JOINTS = ['s', 'e', 'w', 'hip', 'k', 'a'];

/** The rig's skeleton for a pose in a view: the same joints the game's figures are drawn from. */
export function skeleton(pose, cam, scene = cam) {
  const near = cam.s >= 0 ? 'R' : 'L', far = near === 'R' ? 'L' : 'R';
  const sk = {pose, cam, scene, near, far, pelvis: cam.p2(pose.pelvis), neck: cam.p2(pose.neck)};
  for (const j of JOINTS) { sk[`${j}N`] = cam.p2(pose[`${j}${near}`]); sk[`${j}F`] = cam.p2(pose[`${j}${far}`]); }
  for (const part of ['hand', 'foot']) { sk[`${part}N`] = pose[`${part}${near}`] ?? {}; sk[`${part}F`] = pose[`${part}${far}`] ?? {}; }
  const h = pose.head ?? {};
  if (h.kind === 'turned') {
    sk.headC = cam.p2(pose.skull);
    sk.head = sk.headC;
    sk.headTurn = cam.degrees - (h.yaw ?? 0);
    sk.headRot = -(h.pitch ?? 0) * Math.sin(rad(sk.headTurn)) + (h.roll ?? 0);
  } else {
    // The traced head (the approved three-quarter drawing): placed from the neck as the rig's own poses place it.
    const tilt = h.tilt ?? 0;
    sk.tilt = tilt;
    sk.view = h.view ?? 'front';
    // The approved drawing shows the left side of the face. Seen from the person's left it is drawn the other way
    // round in this frame, so that in the finished picture (which is mirrored) it is the drawing as approved.
    sk.headFlip = h.flip ?? (sk.view !== 'back' && cam.degrees < -30);
    const from = h.from ?? [-3 - 0.5 * tilt, -28 + 0.19 * tilt];
    sk.head = add(sk.neck, sk.headFlip ? [-from[0], from[1]] : from);
  }
  sk.order = pose.order ?? ['armF', 'legF', 'legN', 'neck', 'torso', 'armN', 'head'];
  if (pose.shadow !== false) sk.shadow = pose.shadow ?? [(sk.aN[0] + sk.aF[0]) / 2, 40];
  return sk;
}

// ---------- The torso: rings round the spine, so it has a side ----------

/** Rings from the hips to the collar: [how far up the spine (pelvis 0, neck 1), half width, half depth, forward shift]. */
const RINGS = [
  [-0.17, 11.5, 11.5, 0],
  [-0.04, 20.5, 16.4, -1],
  [0.13, 19.4, 15.4, 0],
  [0.34, 18, 14.2, 0.8],
  [0.64, 23.5, 17.6, 2.4],
  [0.86, 26, 15.2, 1],
  [0.985, 12.5, 10.6, 0.4],
];

function torsoModel(sk, build) {
  const {pose, cam} = sk;
  const P = pose.pelvis, axis = sub3(pose.neck, P), up = unit3(axis);
  const R0 = unit3(pose.across ?? [1, 0, 0]), F0 = unit3(cross3(R0, up));
  /** The ring's own right and forward at a height: the hips' below, turned by the pose's twist toward the shoulders. */
  const axes = t => {
    const a = rad((pose.twist ?? 0) * Math.max(0, Math.min(1, (t - 0.1) / 0.7)));
    return {R: add3(mul3(R0, Math.cos(a)), F0, Math.sin(a)), F: add3(mul3(F0, Math.cos(a)), R0, -Math.sin(a))};
  };
  const wide = build.torso, deep = 0.55 + build.torso * 0.45, belly = build.belly ?? 0;
  const ringAt = (t, grow = 0) => {
    let i = 0;
    while (i < RINGS.length - 2 && t > RINGS[i + 1][0]) i += 1;
    const [t0, a0, b0, f0] = RINGS[i], [t1, a1, b1, f1] = RINGS[i + 1];
    const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
    const bulge = belly * 9 * Math.max(0, 1 - Math.abs(t - 0.3) / 0.4);
    const {R, F} = axes(t);
    return {a: (a0 + (a1 - a0) * k) * wide + grow, b: (b0 + (b1 - b0) * k) * deep + bulge * 0.5 + grow, c: add3(add3(P, axis, t), F, f0 + (f1 - f0) * k + bulge * 0.5), R, F};
  };
  const point = (ring, d) => add3(add3(ring.c, ring.R, ring.a * Math.sin(rad(d))), ring.F, ring.b * Math.cos(rad(d)));
  /** How squarely the ring's surface at an angle round it faces the camera: 1 full on, 0 at the edge, below 0 hidden. */
  const facing = (ring, d) => dot3(unit3(add3(mul3(ring.R, Math.sin(rad(d)) / ring.a), ring.F, Math.cos(rad(d)) / ring.b)), cam.cam);
  /** The part of a ring the camera sees, as [from, to] round it, from the picture's left to its right. */
  const seen = ring => {
    const step = 2, n = 360 / step, vis = Array.from({length: n}, (_, i) => facing(ring, -180 + i * step) > 0);
    const start = vis.findIndex((v, i) => v && !vis[(i - 1 + n) % n]);
    if (start < 0) return [-90, 90];
    let count = 0;
    while (count < n && vis[(start + count) % n]) count += 1;
    return [-180 + start * step, -180 + (start + count - 1) * step];
  };
  /** The seen part of a band round a ring (a panel between two seams), or null. */
  const span = (ring, centre, half) => {
    const hits = [];
    for (let d = -half; d <= half + 1e-6; d += 2) if (facing(ring, centre + d) > 0) hits.push(centre + d);
    return hits.length ? [hits[0], hits[hits.length - 1]] : null;
  };
  return {P, axis, up, ringAt, point, facing, seen, span, p2: cam.p2};
}

function turnTorso(cv, c, sk, build) {
  const m = torsoModel(sk, build), {p2} = m;
  const tiers = RINGS.map(([t]) => m.ringAt(t)).map(ring => ({ring, arc: m.seen(ring)}));
  const left = tiers.map(({ring, arc}) => p2(m.point(ring, arc[0]))), right = tiers.map(({ring, arc}) => p2(m.point(ring, arc[1])));
  const outline = [...left.slice().reverse(), p2(add3(m.P, m.axis, -0.21)), ...right];
  const poly = waver(spline(outline, {tension: 0.9, step: 2}), 13, 0.3);
  const clip = cv.polyForm(poly, SUIT.dark, {weight: 0, depth: 6, seed: 13});
  // The canvas front and back: a panel between two seams, as much of it as this view shows.
  const panel = (centre, half) => {
    const a = [], b = [];
    tiers.forEach(({ring}, i) => {
      const sp = m.span(ring, centre, half - (i < 2 ? 6 : 0));
      if (!sp) return;
      a.push(p2(m.point(ring, sp[0])));
      b.push(p2(m.point(ring, sp[1])));
    });
    if (a.length < 3) return null;
    const width = Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
    return width < 3 ? null : [...a.slice().reverse(), ...b];
  };
  const down2 = unit(sub(p2(m.P), p2(add3(m.P, m.axis, 1))));
  for (const [centre, half, seed] of [[0, 54, 17], [180, 52, 19]]) {
    const pts = panel(centre, half);
    if (pts) cv.form(pts, SUIT.light, {weight: 1.3, depth: 4.4, tension: 0.85, seed, clip, rim: false});
  }
  // Seams where they show: the zip down the front (or the back's seam), and the yoke across the chest.
  for (const [centre, weight] of [[0, 1.1], [180, 1]]) {
    const ts = [0.94, 0.8, 0.6, 0.4, 0.2];
    if (ts.every(t => m.facing(m.ringAt(t), centre) > 0.26)) cv.line(ts.map(t => p2(m.point(m.ringAt(t), centre))), {weight, taper: 'none'});
    const yoke = m.ringAt(0.74), sp = m.span(yoke, centre, 50);
    if (sp && sp[1] - sp[0] > 16) cv.line([sp[0], (sp[0] + sp[1]) / 2, sp[1]].map(d => p2(m.point(yoke, d))), {weight: 0.9, taper: 'none'});
  }
  cv.outline(poly, 2.8, 13);
  // The collar, standing, in the character's accent.
  const mid = ring => { const [a, b] = m.seen(ring); return p2(m.point(ring, (a + b) / 2)); };
  const edge = (ring, i) => p2(m.point(ring, m.seen(ring)[i]));
  const top = m.ringAt(1), low = {...m.ringAt(0.95), a: 13.6 * build.torso, b: 10.6}, high = {...top, a: 9.6 * build.neck, b: 8.8 * build.neck, c: add3(add3(m.P, m.axis, 1.075), top.F, 0.8)};
  cv.form([edge(low, 0), edge(high, 0), mid(high), edge(high, 1), edge(low, 1), add(mid(low), down2, 1.6)], c.accent, {weight: 1.5, depth: 1.6, rim: false, seed: 21, tension: 0.8});
  if (!sk.order.includes('belt')) turnBelt(cv, c, sk, build);
}

/** The belt, sagging a little, and its buckle in the accent where the front shows. */
function turnBelt(cv, c, sk, build) {
  const m = torsoModel(sk, build), {p2} = m;
  const mid = ring => { const [a, b] = m.seen(ring); return p2(m.point(ring, (a + b) / 2)); };
  const edge = (ring, i) => p2(m.point(ring, m.seen(ring)[i]));
  const down2 = unit(sub(p2(m.P), p2(add3(m.P, m.axis, 1))));
  const b0 = m.ringAt(0.2, 0.9), b1 = m.ringAt(0.07, 0.9);
  cv.form([edge(b0, 0), add(mid(b0), down2, 1), edge(b0, 1), edge(b1, 1), add(mid(b1), down2, 1.6), edge(b1, 0)], SUIT.belt, {weight: 1.7, depth: 2, tension: 0.45, seed: 23, rim: false});
  const bk = m.ringAt(0.125, 1), front = m.facing(bk, 0);
  if (front > 0.2) {
    const at = p2(m.point(bk, 0)), across = sub(edge(bk, 1), edge(bk, 0));
    cv.group(`translate(${fx(at)}) rotate(${deg(across).toFixed(1)}) scale(${Math.max(0.4, front).toFixed(2)} 1)`, () => {
      cv.form([[-4.6, -4.2], [4.6, -4.2], [4.6, 4.2], [-4.6, 4.2]], c.accent, {weight: 1.3, depth: 1.4, tension: 0.2, rim: false, seed: 25});
      cv.raw(`<rect x="-2.1" y="-1.9" width="4.2" height="3.8" fill="none" stroke="${INK}" stroke-width="0.8"/>`);
    });
  }
}

// ---------- Limbs: the crew's own, with the charcoal panel on the limb's outer side wherever that turns ----------

function stripe(cv, sk, joints, radii, clip, seed, outward, {reach = 0.74, width = 0.62} = {}) {
  const n = joints.length;
  const dirs = joints.map((p, i) => unit3(sub3(joints[Math.min(i + 1, n - 1)], joints[Math.max(i - 1, 0)])));
  const out = dirs.map(d => unit3(sub3(outward, mul3(d, dot3(outward, d)))));
  const seen = out.map(o => dot3(o, sk.cam.cam));
  if (Math.max(...seen) < 0.08) return;
  const shifted = joints.map((p, i) => sk.cam.p2(add3(p, out[i], radii[i] * reach)));
  const r = radii.map((x, i) => x * width * Math.max(0.28, Math.min(1, seen[i] + 0.1)));
  cv.polyForm(waver(limbOutline(shifted, r), seed, 0.25), SUIT.dark, {weight: 1.1, depth: 2, rim: false, seed, clip});
}

function turnArm(cv, c, sk, side, build) {
  const which = side === 'N' ? sk.near : sk.far;
  const s = sk[`s${side}`], e = sk[`e${side}`], w = sk[`w${side}`];
  const joints = ['s', 'e', 'w'].map(j => sk.pose[`${j}${which}`]);
  const spec = sk[`hand${side}`] ?? {};
  const radii = ARM.map(r => r * build.arm);
  const poly = waver(limbOutline([s, e, w], radii), side === 'N' ? 33 : 35, 0.3);
  const clip = cv.polyForm(poly, SUIT.light, {weight: 0, depth: radii[0] * 0.62, seed: 33});
  stripe(cv, sk, joints, radii, clip, side === 'N' ? 34 : 36, [which === 'R' ? 1 : -1, 0, 0]);
  cv.outline(poly, 2.4, 33);
  // The cuff, broad, in the accent.
  const along = unit(sub(w, e)), across = perp(along);
  const cuff = lerp(e, w, 0.8), cr = radii[2] + 1.4;
  cv.form([add(add(cuff, across, cr), along, -3), add(add(cuff, across, cr), along, 3), add(add(cuff, across, -cr), along, 3), add(add(cuff, across, -cr), along, -3)], c.accent, {weight: 1.4, depth: 1.4, rim: false, tension: 0.3, seed: 39});
  // The shoulder pad: a cap over the shoulder, as wide as this view shows it.
  const arm = unit(sub(e, s));
  let flat = perp(arm);
  const cs = Math.abs(sk.cam.c), sn = Math.abs(sk.cam.s);
  const outSign = cs > 0.5 && s[0] < sk.neck[0] ? -1 : 1;
  if (flat[0] * outSign < 0) flat = mul(flat, -1);
  const lie = unit(add(mul([outSign, 0.1 * cs], 0.55), mul(flat, 0.45)));
  let up = perp(lie);
  if (up[1] > 0) up = mul(up, -1);
  const half = Math.hypot((radii[0] + 2.6) * cs, (radii[0] + 0.4) * sn), thick = 4.6 - 0.5 * sn;
  const pad = add(add(s, up, 1.6 + 1.4 * sn), lie, 1.2 * cs);
  cv.form([add(add(pad, lie, -half), up, thick), add(add(pad, lie, half + 1), up, thick - 0.6), add(add(pad, lie, half + 1.8), up, -thick), add(add(pad, lie, -half), up, -thick + 1)], c.accent, {weight: 1.6, depth: 2.2, tension: 0.5, seed: 41});
  if (spec.type === 'none') return;
  const angle = spec.angle ?? deg(along);
  const at = add(w, along, 4.4);
  if (sk.live) cv.raw(`<g data-rb-part="hand${side}">`);
  if (spec.item) item(cv, spec.item, add(at, spec.itemAt ?? [0, 0]), spec.itemAngle ?? 0);
  hand(cv, c, at, angle, {size: (spec.size ?? 1.2) * (0.9 + build.arm * 0.1), type: spec.type ?? 'open'});
  if (sk.live) cv.raw('</g>');
}

function turnLeg(cv, c, sk, side, build) {
  const which = side === 'N' ? sk.near : sk.far;
  const hip = sk[`hip${side}`], k = sk[`k${side}`], a = sk[`a${side}`];
  const joints = ['hip', 'k', 'a'].map(j => sk.pose[`${j}${which}`]);
  const foot = sk[`foot${side}`] ?? {};
  const radii = LEG.map(r => r * build.leg);
  // Two legs side by side: the one away from the lamp stands in the other's shade and takes no edge of light (a lit canvas knows its lamp).
  const toLamp = cv.light?.edge?.dir, otherHip = sk[`hip${side === 'N' ? 'F' : 'N'}`];
  const shaded = Boolean(toLamp) && (hip[0] - otherHip[0]) * toLamp[0] + (hip[1] - otherHip[1]) * toLamp[1] < -3;
  if (shaded) cv.shaded(true);
  const poly = waver(limbOutline([hip, k, a], radii), side === 'N' ? 55 : 57, 0.3);
  const clip = cv.polyForm(poly, SUIT.light, {weight: 0, depth: radii[0] * 0.5, seed: 55});
  const outward = [which === 'R' ? 1 : -1, 0, 0];
  stripe(cv, sk, joints, radii, clip, side === 'N' ? 56 : 58, outward, {width: 0.66});
  // The cargo pocket on the thigh's outer side, where that side is turned to us.
  const turned = dot3(outward, sk.cam.cam);
  const thigh = unit(sub(k, hip));
  if (turned > 0.3) {
    const pc = sk.cam.p2(add3(lerp3(joints[0], joints[1], 0.52), outward, radii[0] * 0.5));
    const acrossT = perp(thigh), halfW = radii[0] * 0.52 * Math.max(0.5, turned);
    cv.form([add(add(pc, acrossT, halfW), thigh, -7.2), add(add(pc, acrossT, halfW), thigh, 7.4), add(add(pc, acrossT, -halfW), thigh, 7.4), add(add(pc, acrossT, -halfW), thigh, -7.2)], shade(SUIT.light, 0.08), {weight: 1.2, depth: 1.8, tension: 0.35, rim: false, seed: 61, clip});
    cv.line([add(add(pc, acrossT, halfW), thigh, -2.8), add(add(pc, acrossT, -halfW), thigh, -2.8)], {weight: 0.8, taper: 'none'});
  }
  cv.outline(poly, 2.6, 55);
  // The knee pad, on the front of the knee.
  const shin = unit(sub(a, k)), bend = unit(add(thigh, shin)), kAcross = perp(bend);
  const bone = unit3(sub3(joints[2], joints[0]));
  const fwd3 = unit3(sub3([0, 0, 1], mul3(bone, bone[2])));
  const fwd2 = sub(sk.cam.p2(add3(joints[1], fwd3, 1)), k);
  const kp = add(add(k, bend, 1.4), fwd2, radii[1] * 0.5);
  const kr = radii[1] * 0.8 * (0.6 + 0.4 * Math.abs(sk.cam.c));
  cv.form([add(add(kp, kAcross, kr), bend, -6.4), add(add(kp, kAcross, kr), bend, 6.4), add(add(kp, kAcross, -kr), bend, 6.4), add(add(kp, kAcross, -kr), bend, -6.4)], SUIT.pad, {weight: 1.5, depth: 2.4, tension: 0.55, seed: 63});
  if (foot.type !== 'none') {
    const view = foot.view ?? (Math.abs(sk.cam.s) < 0.4 ? 'back' : 'side');
    const squeeze = view === 'side' ? Math.max(0.62, Math.abs(sk.cam.s)) : 1;
    const dir = foot.dir ?? (sk.cam.s >= 0 ? -1 : 1);
    cv.group(`translate(${fx(a)}) scale(${squeeze.toFixed(3)} 1) translate(${fx(mul(a, -1))})`, () => boot(cv, c, a, dir, foot.angle ?? 0, {view}));
  }
  if (shaded) cv.shaded(false);
}

function turnNeck(cv, c, sk, build) {
  const a = rad(sk.headRot), s = CREW_HEAD_SCALE, turn = Math.sin(rad(sk.headTurn));
  const local = [2.4 * turn, 12.6];
  const top = [sk.headC[0] + s * (local[0] * Math.cos(a) - local[1] * Math.sin(a)), sk.headC[1] + s * (local[0] * Math.sin(a) + local[1] * Math.cos(a))];
  const base = add(sk.neck, unit(sub(sk.pelvis, sk.neck)), 1);
  cv.limb([top, base], [6 * build.neck, 7.2 * build.neck], c.skin, {weight: 2, seed: 65, rim: false});
}

/** The neck under the approved drawing turned the other way round: the game's own neck (figure.mjs), mirrored with the head. */
function flippedNeck(cv, c, sk, build) {
  const toward = unit(sub(sk.neck, sk.head)), base = add(sk.neck, toward, -1);
  const [x, y, r] = HEADS[c.id].neck, a = rad(sk.tilt ?? 0), s = CREW_HEAD_SCALE, ly = y - r;
  const top = [sk.head[0] - s * (x * Math.cos(a) - ly * Math.sin(a)), sk.head[1] + s * (x * Math.sin(a) + ly * Math.cos(a))];
  cv.limb([top, base], [r * s, 6.4 * build.neck], c.skin, {weight: 2, seed: 65, rim: false});
}

/**
 * Where a head goes, with the idle's small drift ({dx, dy, tilt}, none by default): the approved drawing as the
 * crew's own figures place it, the same drawing turned the other way round, or a head drawn turned (heads.mjs).
 */
export function headPlace(sk, drift = null) {
  const d = drift ?? {dx: 0, dy: 0, tilt: 0}, S = CREW_HEAD_SCALE;
  if (sk.headC) {
    const flip = sk.headTurn < -30;
    return `translate(${(sk.headC[0] + d.dx).toFixed(2)} ${(sk.headC[1] + d.dy).toFixed(2)}) rotate(${(sk.headRot + d.tilt).toFixed(2)}) scale(${flip ? -S : S} ${S})`;
  }
  const at = `translate(${(sk.head[0] + d.dx).toFixed(2)} ${(sk.head[1] + d.dy).toFixed(2)})`, tilt = ((sk.tilt ?? 0) + d.tilt).toFixed(2);
  return sk.headFlip ? `${at} scale(-1 1) rotate(${tilt}) scale(${S})` : `${at} rotate(${tilt}) scale(${S})`;
}

/** The approved drawing turned the other way round, at the head's place and tilt. */
function flippedHead(cv, c, sk, motion, opts) {
  cv.raw(`<g${opts.live ? ' data-crew-head=""' : ''} transform="${headPlace(sk, motion.drift)}">`);
  crewHead(cv, c, sk.view ?? 'front', motion, {art: opts.art, live: opts.live});
  cv.raw('</g>');
}

// ---------- Things at a station, blocked in: plain boxes and discs, not art ----------

const BLOCK = Object.freeze({top: '#DDD9E2', front: '#C8C3D0', side: '#B7B1C1', line: '#6B6478'});
const pathOf = pts => `M${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;

/** A box on a footprint ([X, Z] corners in order), from y0 up to y1 (one height, or one for each corner: a slanted top). */
export function block(cv, cam, footprint, y0, y1, tones = BLOCK) {
  const tops = footprint.map((p, i) => [p[0], Array.isArray(y1) ? y1[i] : y1, p[1]]);
  const feet = footprint.map(p => [p[0], y0, p[1]]);
  const cx = footprint.reduce((s, p) => s + p[0], 0) / footprint.length, cz = footprint.reduce((s, p) => s + p[1], 0) / footprint.length;
  const faces = [];
  footprint.forEach((p, i) => {
    const j = (i + 1) % footprint.length, q = footprint[j];
    let n = [q[1] - p[1], 0, -(q[0] - p[0])];
    const mid = [(p[0] + q[0]) / 2, (y0 + tops[i][1]) / 2, (p[1] + q[1]) / 2];
    if (n[0] * (mid[0] - cx) + n[2] * (mid[2] - cz) < 0) n = mul3(n, -1);
    const toCam = Number.isFinite(cam.distance) ? sub3(cam.at, mid) : cam.cam;
    if (dot3(n, toCam) <= 0) return;
    faces.push({pts: [feet[i], feet[j], tops[j], tops[i]], tone: dot3(unit3(n), cam.cam) > 0.6 ? tones.front : tones.side});
  });
  const meanTop = tops.reduce((s, p) => s + p[1], 0) / tops.length;
  if (cam.eye > meanTop) faces.push({pts: tops, tone: tones.top});
  for (const f of faces) cv.raw(`<path d="${pathOf(f.pts.map(cam.p2))}" fill="${f.tone}" stroke="${tones.line}" stroke-width="1" stroke-linejoin="round"/>`);
}

/** A disc standing on its flat (a stool's seat, its foot): centre [X, Z], radius, from y0 to y1. */
export function disc(cv, cam, [X, Z], radius, y0, y1, tones = BLOCK) {
  const ring = y => Array.from({length: 40}, (_, i) => cam.p2([X + radius * Math.cos((i / 40) * 2 * Math.PI), y, Z + radius * Math.sin((i / 40) * 2 * Math.PI)]));
  const low = ring(y0), high = ring(y1);
  const ends = pts => [pts.reduce((a, p) => (p[0] < a[0] ? p : a)), pts.reduce((a, p) => (p[0] > a[0] ? p : a))];
  const [l0, r0] = ends(low), [l1, r1] = ends(high);
  cv.raw(`<path d="${pathOf(low)}" fill="${tones.side}" stroke="${tones.line}" stroke-width="1"/>`
    + `<path d="${pathOf([l0, r0, r1, l1])}" fill="${tones.side}"/>`
    + `<path d="M${fx(l0)}L${fx(l1)}M${fx(r0)}L${fx(r1)}" fill="none" stroke="${tones.line}" stroke-width="1"/>`
    + `<path d="${pathOf(high)}" fill="${tones.top}" stroke="${tones.line}" stroke-width="1"/>`);
}

/** A footprint turned about the feet (degrees, toward the person's left for a positive turn) and moved. */
export const placed = (footprint, turn = 0, [dx, dz] = [0, 0]) => footprint.map(([x, z]) => {
  const c = Math.cos(rad(turn)), s = Math.sin(rad(turn));
  return [x * c + z * s + dx, -x * s + z * c + dz];
});

// ---------- The figure ----------

/**
 * Draws a pose in a view on an ink canvas. The figure is drawn flat, as the game's figures are (cam, no distance);
 * scene is the same view with the camera's distance, for the things at the station. heads: the turned heads by character id (heads.mjs); a pose
 * whose head is 'traced' uses the approved drawing. props: parts named in the pose's order, drawn in turn.
 * live: each part is drawn in a group of its own (data-rb-part, a hand inside its arm's) and the head carries the
 * crew's own hook (data-crew-head), so a frame can move them by attributes alone. only: draw just these parts.
 * Returns the skeleton, for marks and measures.
 */
export function drawTurned(cv, c, pose, cam, {heads = {}, props = {}, scene = cam, art = null, live = false, only = null, motion = {}} = {}) {
  const sk = skeleton(pose, cam, scene);
  sk.live = live;
  if (only) sk.order = sk.order.filter(name => only.includes(name));
  const turned = pose.head?.kind === 'turned';
  const parts = {
    torso: turnTorso,
    belt: turnBelt,
    armN: (cv2, c2, sk2, b) => turnArm(cv2, c2, sk2, 'N', b),
    armF: (cv2, c2, sk2, b) => turnArm(cv2, c2, sk2, 'F', b),
    legN: (cv2, c2, sk2, b) => turnLeg(cv2, c2, sk2, 'N', b),
    legF: (cv2, c2, sk2, b) => turnLeg(cv2, c2, sk2, 'F', b),
    neck: turned ? turnNeck : (cv2, c2, sk2, b) => (sk2.headFlip ? flippedNeck(cv2, c2, sk2, b) : CREW_PARTS.neck(cv2, c2, sk2, b)),
    head: turned
      ? (cv2, c2, sk2) => {
        const draw = heads[c2.id];
        if (!draw) throw new Error(`No turned head for ${c2.id}`);
        // A side seen from the person's left is the same head mirrored (the crew's heads are drawn alike on both sides).
        const turn = sk2.headTurn, flip = turn < -30;
        cv2.raw(`<g${live ? ' data-crew-head=""' : ''} transform="${headPlace(sk2, motion.drift)}">`);
        draw(cv2, c2, flip ? -turn : turn, {...sk2.pose.head, live});
        cv2.raw('</g>');
      }
      : (cv2, c2, sk2, b, motion, opts) => (sk2.headFlip ? flippedHead(cv2, c2, sk2, motion, opts) : CREW_PARTS.head(cv2, c2, sk2, b, motion, opts)),
  };
  for (const [name, draw] of Object.entries(props)) parts[name] = (cv2, c2, sk2) => draw(cv2, c2, sk2);
  if (live) {
    for (const [name, draw] of Object.entries(parts)) {
      parts[name] = (...args) => { cv.raw(`<g data-rb-part="${name}">`); draw(...args); cv.raw('</g>'); };
    }
  }
  drawCrewFigure(cv, c, sk, motion, {parts, art, live, shadow: false});
  return sk;
}

/** A hand of the figure drawn on its own (the far hand over something the arm reaches past): side 'N' or 'F'. */
export function handAlone(cv, c, sk, side, {type = 'flat', size = 1.2} = {}) {
  const w = sk[`w${side}`], e = sk[`e${side}`], along = unit(sub(w, e));
  hand(cv, c, add(w, along, 4.4), deg(along), {size, type});
}
