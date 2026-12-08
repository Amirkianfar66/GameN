// The three people of Mira's view of Room B, drawn in full: the figure with the room's light on it, what it leaves on
// the deck, and (for Juno) the part of her that is in front of her cart. Markup only: nothing here needs a document,
// so the same code draws a still for a check and the mounted figure (mount.mjs). A frame (frameAt) is a pure function
// of the time: the same moment is the same picture every time, and 0 ms is the held pose.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {crew, ink, head as headDrawing, motion as crewMotion} from './lib.mjs';
import {makeView, skeleton, drawTurned, headPlace} from './turn.mjs';
import {TURNED_HEADS} from './heads.mjs';
import {litCanvas, lightFrom, lampOf} from './lit.mjs';
import {groundOf} from './ground.mjs';
import {PEOPLE} from './poses.mjs';

const {CREW, SUIT} = crew;

/**
 * The frame every layer of a person is drawn in: the rig's figure frame (the feet's anchor at 62, the floor at 233,
 * 239.7 units a standing figure), in a square 300 units across with the anchor in the middle and 273 units down, as
 * the room's slots are. The people are drawn mirrored inside it: each already faces the way Mira sees them, so a slot
 * never mirrors them again.
 */
export const VIEW = Object.freeze({box: Object.freeze([-88, -40, 300, 300]), anchor: Object.freeze([62, 233]), mirror: 'translate(124 0) scale(-1 1)'});

/** How far a figure reaches along a direction of the picture, from its skeleton: for the light's fall across it. */
function reachOf(sk, dir) {
  const l = Math.hypot(...dir) || 1, u = [dir[0] / l, dir[1] / l], at = p => p[0] * u[0] + p[1] * u[1];
  const joints = ['sF', 'eF', 'wF', 'sN', 'eN', 'wN', 'hipF', 'kF', 'aF', 'hipN', 'kN', 'aN', 'neck', 'pelvis'].map(j => sk[j]).filter(Boolean).map(at);
  const head = at(sk.headC ?? sk.head);
  return {lo: Math.min(head - 30, ...joints.map(v => v - 12)), hi: Math.max(head + 30, ...joints.map(v => v + 12))};
}

/** The room's plum, the lamp's orange and its brightest, as the Lead set them for the test (18 November 2026). */
const PLUM = '#673B65', LAMP = '#EC793C', LAMP_BRIGHT = '#FCE3A0';

/**
 * The room's light on one person, from camera report v4's lamps (mirrored with the figure). One side of each
 * person is the lamp's: the side of the strongest wall lamp on them. The skylight's ring is stronger still, but it
 * is overhead and gives a standing figure no side. Toward the lamp the tones warm and every outline that faces it
 * turns to the lamp's own colours; away from it they go to the room's plum. The lamp's direction is taken 40
 * degrees up in the picture, so the edge runs down the figure's side and not only across its tops. Then the light
 * of a screen near them, if there is one.
 */
function lightingOf(who, sk, cam) {
  const c = CREW[who.id], from = lightFrom(who.lamps, {mirror: true, weight: who.weight});
  const wall = who.lamps.filter(lamp => lamp.name !== 'the ring').map(lampOf).sort((p, q) => q.share - p.share)[0];
  const side = Math.sign(wall.dir[0]) || 1, up = (40 * Math.PI) / 180, dir = [-side * Math.cos(up), -Math.sin(up)];
  const edge = who.edge ?? {};
  // The ink keeps the weight it had under the strongest light of all (the ring), so every outline's footprint, and so
  // each person's box, is the same whichever side their lamp is on.
  const ring = who.lamps.map(lampOf).sort((p, q) => q.share - p.share)[0], rl = Math.hypot(...ring.dir) || 1;
  // The far side goes deep enough into the plum to pay for the lamp's bright edge: each figure's median lightness
  // stays where the room's is around it (about 0.30 to 0.33).
  const falloff = {...reachOf(sk, dir), mid: 0.72, shade: '#7A4F7A', depth: 0.72, plum: PLUM, tint: 0.62, warm: from.warm, lift: 0.1};
  const glow = who.glow ? {...who.glow, at: cam.p2(who.glow.at3), only: who.glow.skin ? [c.skin.toUpperCase()] : null} : null;
  return {
    ...from,
    key: {dir, amount: 1}, inkFrom: [-ring.dir[0] / rl, ring.dir[1] / rl],
    rim: {dir, colour: LAMP, width: edge.band ?? 2.4, amount: 1},
    edge: {dir, colour: LAMP, bright: LAMP_BRIGHT, inside: edge.inside ?? 1.4, from: 0.14, hot: 0.56, amount: 1},
    shade: '#5E3A6E', face: 0.5, ambientMix: 0.2, lightMix: 0.4, warm: '#FFD49A',
    gloss: {[SUIT.pad]: 0.6, [SUIT.boot]: 0.5, [SUIT.belt]: 0.3, [c.accent.toUpperCase()]: 0.45}, falloff, glow,
  };
}

const pathDefs = defs => defs.match(/<path id="[^"]+"[^>]*\/>/g) ?? [];

/**
 * One person, drawn. id: 'c1' (Vega), 'c3' (Lyra) or 'c7' (Juno). prefix: put before every id in the markup, so
 * several drawings can share a document. live: the parts that move carry hooks (data-rb-part, the crew's own
 * data-crew-head, data-crew-lid and data-crew-lash, and data-rb-lid), so a frame sets attributes and nothing is drawn
 * again. finish: false draws the same figure in the crew's plain ink, with no light and no shadow (for a comparison).
 * only: just these parts of the figure. ground: other numbers for the deck's shadows than ground.mjs GROUND (for
 * trying them; a mounted person uses GROUND).
 *
 * Returns the layers as {defs, body} in the rig's frame, to go inside VIEW.mirror in a VIEW.box: figure; shadow (the
 * deck's shadow, to go under every piece of furniture; null with finish: false); front (what is drawn again in front
 * of the furniture nearer than the person; null for all but Juno). Also the skeleton, for frameAt.
 */
export function drawPerson(id, {prefix = `rb-${id}`, live = true, finish = true, only = null, ground = null} = {}) {
  const who = PEOPLE[id];
  if (!who) throw new Error(`Not one of Mira's view of Room B: ${id}`);
  const c = CREW[id], cam = makeView(who.angle), scene = makeView(who.angle, {distance: who.distance});
  const lighting = lightingOf(who, skeleton(who.pose, cam, scene), cam);
  const canvas = p => (finish ? litCanvas(p, lighting) : ink.inkCanvas(p));
  // The finish always draws with the hooks: the approved head's own mark is how the canvas knows the head to light it.
  const options = {heads: TURNED_HEADS, props: who.props, scene, live: live || finish};
  const cv = canvas(prefix);
  const sk = drawTurned(cv, c, who.pose, cam, {...options, only});
  const figure = {defs: cv.defs(), body: cv.layer('body')};
  let front = null;
  if (who.front && !only) {
    const fv = canvas(`${prefix}-f`);
    drawTurned(fv, c, who.pose, cam, {...options, only: who.front});
    front = {defs: fv.defs(), body: fv.layer('body')};
  }
  let shadow = null;
  if (finish && !only) {
    // The shadow falls away from the person's own lamp, the one their warm edge is from; the skylight's ring casts the second, lighter one.
    const own = who.lamps.filter(lamp => lamp.name !== 'the ring').sort((p, q) => q.share - p.share)[0], ring = who.lamps.find(lamp => lamp.name === 'the ring') ?? null;
    const shapes = [shapeSeenBy(who, c, own, `${prefix}-so`), ring ? shapeSeenBy(who, c, ring, `${prefix}-sr`) : null];
    const laid = groundOf({
      prefix: `${prefix}-g`, feet: [sk.aF[0], sk.aN[0]], top: Math.min(...shapes.filter(Boolean).map(s => s.top)),
      own: {lamp: own, shape: shapes[0].id}, second: ring ? {lamp: ring, shape: shapes[1].id} : null,
      eyeOverDepth: 1.6 / who.depthM, mirror: true, seat: who.seat ?? null, ...(ground ? {look: ground} : {}),
    });
    shadow = {defs: `${shapes.filter(Boolean).map(s => s.defs).join('')}${laid.defs}`, body: laid.under, parts: laid.parts};
  }
  return {id, name: who.name, who, sk, figure, front, shadow, lighting};
}

/** The parts of a figure that are its body: what it holds or works at casts no shadow of the person's own. */
const BODY = Object.freeze(['armF', 'armN', 'legF', 'legN', 'neck', 'torso', 'belt']);

/**
 * The figure's plain shape as a lamp sees it: the same pose, turned to where the lamp stands. A shadow is the shape
 * the light is stopped by, so a lamp at a person's side throws their profile on the deck, whichever way the camera
 * sees them. The picture is mirrored, so the lamp's azimuth (0 behind them, +90 at the picture's right, 180 at the
 * camera) is added to the person's own angle; the lamp at the camera sees what the camera sees.
 * The head is the crew's own back-of-head drawing, at the head's place and tilt: a head's shadow is its hair's
 * outline from wherever the light comes, and that drawing is the one head every character has that is a plain shape
 * (the approved traced head is not a shape the canvas knows, and the heads drawn turned are drawn for the camera).
 * Returns {id, defs, top}: the shape's id, its markup, and the top of the figure in that view.
 */
function shapeSeenBy(who, c, lamp, prefix) {
  const turn = ((who.angle + lamp.azimuthDeg + 180 + 540) % 360) - 180, view = makeView(turn);
  // A hand's angle in the pose is set for the camera's picture; turned to the lamp it follows its forearm.
  const freed = spec => (spec ? {...spec, angle: undefined} : spec);
  const pose = {...who.pose, handR: freed(who.pose.handR), handL: freed(who.pose.handL)};
  const sv = litCanvas(prefix);
  const sk = drawTurned(sv, c, pose, view, {heads: TURNED_HEADS, live: false, only: BODY});
  const paths = pathDefs(sv.defs());
  const bv = litCanvas(`${prefix}h`);
  headDrawing.crewHead(bv, c, 'back', {}, {});
  paths.push(...pathDefs(bv.defs()));
  const shape = `${sv.shape()}<g transform="${headPlace(sk)}">${bv.shape()}</g>`;
  const id = `${prefix}-shape`;
  return {id, defs: `${paths.join('')}<g id="${id}">${shape}</g>`, top: (sk.headC ?? sk.head)[1] - 30};
}

// ---------- A moment ----------

const TAU = Math.PI * 2;
const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
function hash(seed, i) {
  let h = Math.imul(seed * 374761393 + i * 668265263, 1274126177);
  h ^= h >>> 15;
  return ((h >>> 0) % 10000) / 10000;
}
const f3 = n => (Math.abs(n) < 0.0005 ? '0' : n.toFixed(3));
/**
 * A value in steps. A slow movement (a breath, the tube's turn) is set in steps too small to see, so the attribute
 * changes on a few frames in a hundred and not on every one: a part whose attribute has not changed is not drawn again.
 */
const stepped = (value, step) => Math.round(value / step) * step;
const unit2 = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/**
 * A hand at work: it goes from one of a few places to another and taps there. Returns where it is ({at}, one number:
 * the places are along one line) and how far into a tap (0..1) at t ms. step: how long a place lasts.
 */
function working(t, seed, places, step) {
  const k = Math.floor(t / step), u = t / step - k;
  const pick = i => places[Math.floor(hash(seed, i) * places.length) % places.length];
  const from = pick(k - 1), to = pick(k);
  return {at: from + (to - from) * ease(u / 0.32), tap: u > 0.42 && u < 0.66 ? Math.sin(((u - 0.42) / 0.24) * Math.PI) : 0};
}

/** How long a breath takes, each on their own. */
const BREATH = Object.freeze({c1: 4300, c3: 3900, c7: 4700});

/**
 * Everything that moves on a drawn person at t ms, as attribute values: head (the head group's transform), lids
 * (the approved head's lids, as the crew's own frames give them, or null), lid (a turned head's shut lid, 0..1, or
 * null) and parts (each moving part's transform, by its data-rb-part name). moving: false gives the held pose,
 * which is also what 0 ms gives: the motion starts from the pose and eases in over the first second.
 *
 * The motion stays inside the pose: a breath, the crew's own blink and idle of the head, and what each is doing:
 * Vega tilts the tube at her eyes, Lyra's hands work across her console, Juno types at the laptop and stops to read.
 */
export function frameAt(drawn, t, {moving = true} = {}) {
  const {id, sk} = drawn, T = moving ? Math.max(0, t) : 0, r = moving ? ease(T / 1200) : 0;
  const breath = stepped((r * (1 - Math.cos((TAU * T) / BREATH[id]))) / 2, 0.1), rise = 0.5 * breath;
  const idle = crewMotion.idleDrift(T, id);
  const drift = {dx: r * idle.dx, dy: r * idle.dy - rise, tilt: r * idle.tilt};
  const up = `translate(0 ${f3(-rise)})`, [px, py] = sk.pelvis;
  const parts = {
    torso: `translate(${f3(px)} ${f3(py)}) scale(${(1 + 0.005 * breath).toFixed(4)} ${(1 + 0.0095 * breath).toFixed(4)}) translate(${f3(-px)} ${f3(-py)})`,
    neck: up, armF: up, armN: up,
  };
  const blink = moving ? crewMotion.blinkAt(T, id) : 0;
  let lids = null, lid = null;
  if (id === 'c1') {
    // The tube turns about the fist that holds it, a little one way and the other, and her head follows it.
    const turn = t2 => r * 7.5 * Math.sin((TAU * t2) / 5200) * (0.62 + 0.38 * Math.sin((TAU * t2) / 17000 + 1));
    const a = stepped(turn(T), 0.25), along = unit2(sk.eN, sk.wN), fist = [sk.wN[0] + along[0] * 4.4, sk.wN[1] + along[1] * 4.4];
    const about = `rotate(${f3(a)} ${f3(fist[0])} ${f3(fist[1])})`;
    parts.handN = about;
    parts.tube = `${up} ${about}`;
    // Her far hand stays on the bench while her shoulder rises.
    parts.handF = `translate(0 ${f3(rise)})`;
    drift.tilt += 0.16 * turn(Math.max(0, T - 320));
    lids = headDrawing.lidPaths(id, blink);
  } else if (id === 'c3') {
    // Each hand goes across the glass and taps: the arm turns a little at the shoulder, the hand presses.
    for (const [side, seed, step] of [['N', 19, 610], ['F', 23, 520]]) {
      const w = working(T, seed, [-2.4, -1, 0.5, 1.9], step), s = sk[`s${side}`], along = unit2(sk[`e${side}`], sk[`w${side}`]);
      const press = stepped(r * w.tap * 0.9, 0.1);
      parts[`arm${side}`] = `${up} rotate(${f3(stepped(r * w.at, 0.1))} ${f3(s[0])} ${f3(s[1])})`;
      parts[`hand${side}`] = `translate(${f3(press * along[0])} ${f3(press * along[1])})`;
    }
    drift.tilt += r * 0.8 * Math.sin((TAU * T) / 2700);
  } else {
    // She types for a few seconds, then stops to read: the hands rest and the head comes up a little.
    const cycle = 6600, u = T % cycle, typing = ease(u / 300) * (1 - ease((u - 4200) / 300)), reading = 1 - typing;
    const near = working(T, 29, [-1.5, -0.4, 0.8, 1.6], 300), far = working(T, 31, [-1.4, 0.2, 1.5], 260), s = sk.sN;
    parts.armN = `${up} rotate(${f3(stepped(r * typing * 0.7 * near.at, 0.1))} ${f3(s[0])} ${f3(s[1])})`;
    parts.handN = `translate(0 ${f3(stepped(r * typing * near.tap * 0.7, 0.1))})`;
    parts.handFar = `${up} translate(${f3(stepped(r * typing * far.at, 0.1))} ${f3(stepped(r * typing * far.tap * 0.7, 0.1))})`;
    drift.tilt += r * (0.5 * typing * Math.sin((TAU * T) / 900) - 2.2 * reading);
    lid = blink;
  }
  return {head: headPlace(sk, drift), lids, lid, parts};
}
