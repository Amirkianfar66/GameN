// Everything that moves on a Food Task person at a moment: which picture each layer shows, how it is placed and in
// what order, as a pure function of the time and the task's state, as room people's frames are (room-b-people/draw.mjs
// frameAt): the same moment and state give the same answer every time. Nothing is drawn here; the page moves the
// layers it rasterized once (layers.mjs).
//
// The motion is small, as the owner asked (the Lead's rulings of 7 December 2026): Room B's idle life (the breath, the
// blink, a slow shift of weight) and the head following the crate (small turns and tilts, never the eyes; the art's
// own lowered lids when looking down). As the other phone sees it: Release and Lock, the near hand reaches to the
// console (the same reach for both); Hold, the levers pushed; the flinch, the shoulders up and half a step back; the
// look up, the head and the chest up; the relief, the shoulders dropping. A press moves only when it happens: in over
// 50 ms, back over 200 ms (the Hold button's own timing). The brace starts when the drop or the lock is shown, never
// before, and is whole in about 120 ms; if the brake catches it eases into the relief. From contact no body is drawn.
// Reduced motion holds the pose, as Room B's does: no idle life, no head follow, no flinch and no relief; a press and
// the brace still show, cut straight to their pictures.

import {crewMotion} from './rig.mjs';
import {LAYERS} from './layers.mjs';
import {SHRUG} from './stations.mjs';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp01 = v => clamp(v, 0, 1);
const ease = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
/** A bump: up over rise ms from start, held, and down over fall ms, 0 outside. */
const bump = (t, start, rise, hold, fall) => (t < start ? 0 : t < start + rise ? ease((t - start) / rise) : t < start + rise + hold ? 1 : 1 - ease((t - start - rise - hold) / fall));
/** Steps too small to see, as room people's slow movements are set; + 0 so a held pose is never -0. */
const stepped = (v, step) => Math.round(v / step) * step + 0;

/** How long a breath takes, each of the nine on their own (ms). */
const BREATH = Object.freeze({c1: 4300, c2: 4550, c3: 3900, c4: 4800, c5: 4400, c6: 4050, c7: 4700, c8: 4150, c9: 4600});
/** The head's turn and tilt at full (degrees, drawing units): the Lead's "about ±12°". */
export const HEAD = Object.freeze({tilt: 12, turn: 4, shift: 2.4, rise: 1.6, lag: 180});
/**
 * The timing (ms). snap and back: a press goes in and comes back (the Hold button's own, FOOD-05/06); held: the least
 * a tap shows; brace: the brace whole, its in-between shown for braceIn; unbrace: out of it when the brake catches;
 * flinch: its rise, hold and fall; relief: the exhale's.
 */
export const TIMES = Object.freeze({snap: 50, back: 200, held: 150, brace: 120, braceIn: 60, unbrace: 240, flinch: Object.freeze([120, 260, 520]), relief: Object.freeze([300, 200, 900])});
/** The flinch's half step back, in the person's own metres along the floor (the page moves the holder by it, times Larger). */
export const FLINCH_STEP = 0.2;

/** Where the crate is from the person's head at t, from state.look: an object, or a function of the time. */
function lookAt(look, t) {
  const v = typeof look === 'function' ? look(t) : look;
  return v ? {turn: clamp(v.turn ?? 0, -1, 1), up: clamp(v.up ?? 0, -1, 1)} : {turn: 0, up: 0};
}

/**
 * How far a press is in at t (0 out, 1 in): in over TIMES.snap from down, held to up (a tap at least TIMES.held; a
 * Hold while up is null), back over TIMES.back. Reduced motion: in or out at once.
 */
export function pressAmount(press, t, reducedMotion = false) {
  if (!press || t < press.down) return 0;
  const end = press.kind === 'hold' ? press.up ?? Infinity : Math.max(press.up ?? press.down, press.down + TIMES.held);
  if (reducedMotion) return t < end ? 1 : 0;
  const into = clamp01((Math.min(t, end) - press.down) / TIMES.snap);
  return t < end ? into : into * (1 - clamp01((t - end) / TIMES.back));
}

/** A state of a press or brace by how far in it is: its in-between from a quarter, itself from three quarters. */
const stage = (amount, name) => (amount >= 0.75 ? name : amount >= 0.25 ? `${name}-in` : 'rest');

/**
 * A layer's placing: frame (the picture), and x, y, rotate (degrees), scaleX, scaleY about origin, in the figure's
 * frame (drawing units, mirrored as drawn: layers.mjs VIEW). The page applies: translate(x y) rotate(rotate about
 * origin) scale(scaleX scaleY about origin).
 */
const placed = (frame, origin, {x = 0, y = 0, rotate = 0, scaleX = 1, scaleY = 1} = {}) => ({
  frame, origin, x: stepped(x, 0.05), y: stepped(y, 0.05), rotate: stepped(rotate, 0.05), scaleX: stepped(scaleX, 0.0005), scaleY: stepped(scaleY, 0.0005),
});

/**
 * A person at t ms. character: the crew id; station: 'panel' or 'winch'; anchors: layers.mjs anchorsOf(station);
 * faceDir: which way the approved face looks in the picture (1 right, -1 left).
 * state, every time on t's clock (ms), each optional:
 *   look: {turn, up} (-1..1: the crate to the picture's left or right of the head, below or above it), or a function
 *     of the time giving it (the head follows it a little late, as a neck does);
 *   press: {kind, down, up}: the last press, kind 'release' or 'lock' (the Panel player's taps) or 'hold' (the
 *     Winch player's, held from down to up; up null while held);
 *   overhead: when the crate passed over the Panel player (the flinch);
 *   fall: when the drop is shown (the Panel player braces); lock: when the lock is shown (the Winch player braces);
 *   caught: when the brake caught (out of the brace, into the relief);
 *   contact: when it met the person: from then no body is drawn;
 *   delivered: when the food was delivered (the relief, for a person still there).
 * Returns {visible, order, step, layers}: order, the layers back to front; step, metres along the floor (- back) for
 * the page to move the person's holder by (times Larger); layers {armF, body, armN, head}.
 */
export function poseAt({character, station, anchors, t, state = {}, reducedMotion = false, faceDir = 1}) {
  const s = state, T = Math.max(0, t), still = reducedMotion, seated = station === 'winch';
  if (s.contact != null && T >= s.contact) return {visible: false, order: [], step: 0, layers: {}};
  const {feet, neck, pelvis, shoulderN, shoulderF, necks = {}} = anchors;

  // ---------- The brace: from the drop (or the lock) shown, whole in TIMES.brace; out of it if the brake catches ----------
  const from = seated ? s.lock : s.fall;
  let brace = 0;
  if (from != null && T >= from) {
    brace = still ? 1 : clamp01((T - from) / TIMES.brace);
    if (s.caught != null && T >= s.caught) brace *= still ? 0 : 1 - clamp01((T - s.caught) / TIMES.unbrace);
  }

  // ---------- The presses, as the other phone sees them ----------
  const p = s.press, pressed = pressAmount(p, T, still);
  const press = seated ? (p?.kind === 'hold' ? stage(pressed, 'hold') : 'rest') : p && p.kind !== 'hold' ? stage(pressed, 'reach') : 'rest';
  let armN = press, armF = press, body = press.endsWith('-in') ? 'rest' : press;
  if (brace > 0) {
    armN = armF = still || brace >= TIMES.braceIn / TIMES.brace ? 'brace' : 'brace-in';
    body = seated ? 'brace' : 'shrug';
  }

  // ---------- The breath, the blink and the weight (Room B's idle life) ----------
  const r = still ? 0 : ease(T / 1200);
  const breath = r * (1 - Math.cos((TAU * T) / (BREATH[character] ?? 4400))) / 2, rise = 0.5 * breath;
  const shift = r * Math.sin((TAU * T) / 7300 + 0.7) * (0.6 + 0.4 * Math.sin((TAU * T) / 17900));
  const blink = still ? 0 : crewMotion.blinkAt(T, character);
  const idle = still ? {dx: 0, dy: 0, tilt: 0} : crewMotion.idleDrift(T, character);

  // ---------- The head follows the crate; the chest comes up with it ----------
  let turn = 0, up = 0;
  if (!still) {
    const now = lookAt(s.look, T), late = lookAt(s.look, Math.max(0, T - HEAD.lag));
    turn = 0.4 * now.turn + 0.6 * late.turn;
    up = 0.4 * now.up + 0.6 * late.up;
  }
  const lookUp = Math.max(0, up);

  // ---------- The flinch (shoulders up, half a step back), the relief (the shoulders drop, a nod) ----------
  const flinch = !still && !seated && s.overhead != null && brace === 0 ? bump(T, s.overhead, ...TIMES.flinch) : 0;
  const relieved = s.delivered ?? s.caught ?? null;
  const exhale = !still && relieved != null ? bump(T, relieved, ...TIMES.relief) : 0;
  const nod = !still && s.delivered != null ? bump(T, s.delivered + 150, 220, 80, 600) : 0;
  if (flinch >= 0.5 && body === 'rest') body = 'shrug';
  const braced = ease(brace);

  // The shoulders: the breath and the flinch lift them (the shrug's picture has them up, and the arms at rest go up
  // with it), the exhale drops them. The chest comes up with the look up.
  const shrugged = body === 'shrug' ? 1 : 0;
  const chest = 3.4 * lookUp;
  const armsY = -rise - (brace > 0 ? 0 : SHRUG * flinch) + 1.8 * exhale - chest;
  const bodyScaleY = 1 + 0.0095 * breath + 0.012 * lookUp - 0.012 * exhale;
  const sway = seated ? 0.35 * shift : 0.8 * shift;
  const bodyOrigin = seated ? pelvis : feet;
  const [nx, ny] = necks[body] ?? [0, 0];

  // The head: on the body's neck; up toward the crate overhead, a nod and the flinch bring it down; in the brace, down
  // into the shoulders and away from the crate, the eyes shut.
  const away = -(Math.sign(turn) || 1);
  const headY = ny - rise - 0.5 * SHRUG * shrugged + 2.4 * flinch + 2.6 * nod - HEAD.rise * up - chest + 1.8 * exhale + (seated ? 0 : 3.5 * braced) + idle.dy * r;
  const headX = nx + sway + HEAD.shift * turn * faceDir * (1 - braced) + 2.4 * away * faceDir * braced + idle.dx * r;
  const tilt = (1 - braced) * (-faceDir * HEAD.tilt * up + faceDir * (5 * nod + 4 * flinch) + HEAD.turn * turn) + 7 * away * faceDir * braced + idle.tilt * r;
  const lowered = up < -0.45 || nod > 0.6;
  const eyes = brace > 0 ? 'shut' : lowered ? 'down' : blink > 0.66 ? 'shut' : blink > 0.33 ? 'half' : 'open';

  // In the brace the forearms are before the face: the near one (the Panel player) or both (the Winch player) go over the head.
  const order = brace > 0 ? (seated ? ['body', 'head', 'armF', 'armN'] : ['armF', 'body', 'head', 'armN']) : ['armF', 'body', 'armN', 'head'];
  const frames = Object.fromEntries(LAYERS[station].map(l => [l.name, l.frames]));
  const own = (layer, frame) => (frames[layer].includes(frame) ? frame : 'rest');
  return {
    visible: true,
    order,
    step: stepped(-FLINCH_STEP * flinch, 0.001),
    layers: {
      armF: placed(own('armF', armF), shoulderF, {x: sway, y: armsY}),
      body: placed(own('body', body), bodyOrigin, {x: sway, scaleX: 1 + 0.005 * breath, scaleY: bodyScaleY}),
      armN: placed(own('armN', armN), shoulderN, {x: sway, y: armsY}),
      head: placed(eyes, neck, {x: headX, y: headY, rotate: tilt}),
    },
  };
}
