// Everything that moves on a Food Task person at a moment: which picture each layer shows and how it is placed, as a
// pure function of the time and the task's state, as room people's frames are (room-b-people/draw.mjs frameAt): the
// same moment and state give the same answer every time. Nothing is drawn here; the page moves the layers it
// rasterized once (layers.mjs).
//
// The motion is kept small, as the Lead asked (7 December 2026): the breath and the blink of Rooms A and B, a slow
// shift of weight, the head following the crate (small turns and tilts, never the eyes; the art's own lowered lids
// when looking down), the hands pressing when their player presses, the Panel player's flinch as the crate passes
// over, a brace before the ending's contact, and a small relief at delivery (a nod and an exhale). Reduce motion holds
// the pose: only the presses still show, as a change of picture.

import {crewMotion} from './rig.mjs';
import {LAYERS} from './layers.mjs';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp01 = v => clamp(v, 0, 1);
const ease = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
/** A bump: up over rise ms from start, held, and down over fall ms, 0 outside. */
const bump = (t, start, rise, hold, fall) => (t < start ? 0 : t < start + rise ? ease((t - start) / rise) : t < start + rise + hold ? 1 : 1 - ease((t - start - rise - hold) / fall));
/** Steps too small to see, as room people's slow movements are set: a layer whose values have not changed is not drawn again. */
const stepped = (v, step) => Math.round(v / step) * step + 0; // + 0: never -0, so a held pose is the same value

/** How long a breath takes, each of the nine on their own (ms). */
const BREATH = Object.freeze({c1: 4300, c2: 4550, c3: 3900, c4: 4800, c5: 4400, c6: 4050, c7: 4700, c8: 4150, c9: 4600});
/** The head's turn and tilt at full (degrees, drawing units): the Lead's "about ±12°". */
export const HEAD = Object.freeze({tilt: 12, turn: 4, shift: 2.4, rise: 1.6, lag: 180});
/** How long a tap shows (ms); the flinch, the brace and the relief. */
export const TIMES = Object.freeze({tap: 240, flinch: 520, brace: 110, nod: 900});

/** Where the crate is from the person's head at t, from state.look: an object, or a function of the time. */
function lookAt(look, t) {
  const v = typeof look === 'function' ? look(t) : look;
  return v ? {turn: clamp(v.turn ?? 0, -1, 1), up: clamp(v.up ?? 0, -1, 1)} : {turn: 0, up: 0};
}

/**
 * A layer's placing: frame (the picture), and x, y, rotate (degrees), scaleX, scaleY about origin, in the figure's
 * frame (drawing units, mirrored as drawn: layers.mjs VIEW). The page applies: translate(x y) rotate(rotate about
 * origin) scale(scaleX scaleY about origin).
 */
const placed = (frame, origin, {x = 0, y = 0, rotate = 0, scaleX = 1, scaleY = 1} = {}) => ({
  frame, origin, x: stepped(x, 0.05), y: stepped(y, 0.05), rotate: stepped(rotate, 0.05), scaleX: stepped(scaleX, 0.0005), scaleY: stepped(scaleY, 0.0005),
});

/**
 * A person at t ms. character: the crew id; station: 'panel' or 'winch'; anchors: layers.mjs anchorsOf(station)
 * (where the layers turn); faceDir: which way the approved face looks in the picture (1 right, -1 left).
 * state, every time on t's clock (ms), each optional:
 *   look: {turn, up} (-1..1: the crate to the picture's left or right of the head, below or above it), or a
 *     function of the time giving it (the head follows it a little late, as eyes and a neck do);
 *   press: {kind, down, up}: the last press, kind 'release' or 'lock' (the panel's taps) or 'hold' (the winch,
 *     held from down to up; up null while held);
 *   overhead: when the crate passed over the Panel player (the flinch);
 *   fall: when the drop's 300 ms fall began (the Panel player looks up and braces);
 *   enter: when the crate or the hook came into the cab (the Winch player braces);
 *   contact: when it met the person: from then the person is not drawn;
 *   delivered: when the food was delivered (the relief, for a person still there).
 * reducedMotion: hold the pose (the presses still show).
 * Returns {visible, layers: {armF, body, armN, head}}.
 */
export function poseAt({character, station, anchors, t, state = {}, reducedMotion = false, faceDir = 1}) {
  const s = state, T = Math.max(0, t), still = reducedMotion;
  if (s.contact != null && T >= s.contact) return {visible: false, layers: {}};
  const seated = station === 'winch';
  const {feet, neck, pelvis, shoulderN, shoulderF} = anchors;

  // ---------- The presses ----------
  let arm = 'rest', body = 'rest', tap = 0;
  const p = s.press;
  if (p && T >= p.down) {
    if (p.kind === 'hold') {
      if (p.up == null || T < p.up) { arm = 'hold'; body = 'hold'; }
    } else if (T < p.down + TIMES.tap) {
      arm = p.kind;
      tap = still ? 0 : Math.sin(clamp01((T - p.down) / TIMES.tap) * Math.PI);
    }
  }

  // ---------- The endings' braces ----------
  const bracing = !seated ? s.fall != null && T >= s.fall + TIMES.brace : s.enter != null && T >= s.enter + 60;
  if (bracing && !still) { arm = 'brace'; if (seated) body = 'brace'; }

  // ---------- The breath, the blink and the weight ----------
  const r = still ? 0 : ease(T / 1200);
  const breath = r * (1 - Math.cos((TAU * T) / (BREATH[character] ?? 4400))) / 2, rise = 0.5 * breath;
  const shift = r * Math.sin((TAU * T) / 7300 + 0.7) * (0.6 + 0.4 * Math.sin((TAU * T) / 17900));
  const blink = still ? 0 : crewMotion.blinkAt(T, character);
  const idle = still ? {dx: 0, dy: 0, tilt: 0} : crewMotion.idleDrift(T, character);

  // ---------- The head follows the crate ----------
  let turn = 0, up = 0;
  if (!still) {
    const now = lookAt(s.look, T), late = lookAt(s.look, Math.max(0, T - HEAD.lag));
    turn = 0.4 * now.turn + 0.6 * late.turn;
    up = 0.4 * now.up + 0.6 * late.up;
    if (!seated && s.fall != null && T >= s.fall) up = Math.max(up, ease((T - s.fall) / 90));
    if (seated && s.enter != null && T >= s.enter) up = Math.max(up, 0.6 * ease((T - s.enter) / 120));
  }

  // ---------- The flinch, the relief ----------
  const flinch = !still && !seated && s.overhead != null ? bump(T, s.overhead, 120, 60, 340) : 0;
  const nod = !still && s.delivered != null ? bump(T, s.delivered + 150, 220, 80, 600) : 0;
  const exhale = !still && s.delivered != null ? bump(T, s.delivered, 300, 200, 900) : 0;

  // The shoulders rise with the breath and the flinch, and drop with the exhale; the arms and the head go with them.
  const shoulders = -rise - 1.6 * flinch + 1.1 * exhale;
  const bodyScaleY = 1 + 0.0095 * breath - 0.015 * flinch - 0.01 * exhale;
  const sway = seated ? 0.35 * shift : 0.8 * shift;
  const bodyOrigin = seated ? pelvis : feet;
  const headY = shoulders + 2.4 * flinch + 2.6 * nod - HEAD.rise * up + idle.dy * r;
  const headX = sway + HEAD.shift * turn * faceDir + idle.dx * r;
  // Up tilts the face toward the crate overhead, the nod and the flinch bring it down; faceDir sets which way is up.
  const tilt = -faceDir * (HEAD.tilt * up) + faceDir * (5 * nod + 4 * flinch) + HEAD.turn * turn + idle.tilt * r;
  const lowered = up < -0.45 || nod > 0.6;
  const eyes = lowered ? 'down' : blink > 0.66 ? 'shut' : blink > 0.33 ? 'half' : 'open';

  // A layer shows a state it has, or its rest: the far arm of the panel has no tap of its own.
  const frames = Object.fromEntries(LAYERS[station].map(l => [l.name, l.frames]));
  const own = (layer, frame) => (frames[layer].includes(frame) ? frame : 'rest');
  return {
    visible: true,
    layers: {
      armF: placed(own('armF', arm), shoulderF, {x: sway, y: shoulders}),
      body: placed(own('body', body), bodyOrigin, {x: sway, scaleX: 1 + 0.005 * breath, scaleY: bodyScaleY}),
      armN: placed(own('armN', arm), shoulderN, {x: sway, y: shoulders + 1.2 * tap}),
      head: placed(eyes, neck, {x: headX, y: headY, rotate: tilt}),
    },
  };
}
