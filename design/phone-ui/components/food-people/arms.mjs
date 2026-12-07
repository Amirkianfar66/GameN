// Each player's own arms at the foot of their own view, in their character's suit and skin: the crew's own arm (the
// crew drawing's sleeve, its side panel, the cuff in the character's accent and the hand in the character's skin),
// lit as the place lights the bodies (light.mjs), as the player sees them from the eye. The Winch player's fists are on
// the two levers; the Panel player's hand is by the console and goes to Release or to Lock.
//
// Seen from the eye, an arm points away along the line of sight, so the rig's three-dimensional view (which draws a
// person from outside) shows little of it. These are laid out in the picture instead, as first-person arms are (the
// Lead's ruling of 7 December 2026: drawn flat with the crew's own arm drawing, in one atlas): each shoulder below the
// picture's foot, the forearm coming up and in across it to the hand. The hand sits exactly on its anchor (a lever's
// grip, a button), which the Food builder passes in at integration; the elbow follows by the arm's own lengths. The
// picture's foot is the screen's edge. A press moves only when it happens: in over 50 ms, back over 200 ms (motion.mjs
// pressAmount), shown as the press's in-between and then the press.

import {crew, figure, litCanvas, ink} from './rig.mjs';
import {lightingFor} from './light.mjs';
import {STATIONS} from './stations.mjs';
import {pressAmount} from './motion.mjs';

const {CREW, BUILDS} = crew;
const {CREW_PARTS} = figure;

/** The arms' pictures for each place: at rest, and each press's in-between and the press itself. */
export const ARMS = Object.freeze({
  winch: Object.freeze(['rest', 'hold-in', 'hold']),
  panel: Object.freeze(['rest', 'release-in', 'release', 'lock-in', 'lock']),
});

/**
 * The arms' frame: 100 units across and 64 high, in the rig's own units, so the arm is drawn at the thickness the
 * crew's figures have; its foot is the screen's edge. The footprint is today's: the page places this frame.
 */
export const ARMS_VIEW = Object.freeze({box: Object.freeze([0, 0, 100, 64])});

/**
 * Where each hand sits in ARMS_VIEW, until the Food builder passes the page's own: the Winch player's two lever grips
 * and how far Hold pushes them (up the picture and in); the Panel player's hand by the console, and on each button.
 */
export const ANCHORS = Object.freeze({
  winch: Object.freeze({right: Object.freeze([77, 45]), left: Object.freeze([23, 45]), push: Object.freeze([2, -4])}),
  panel: Object.freeze({rest: Object.freeze([64, 46]), release: Object.freeze([62, 48]), lock: Object.freeze([69, 47])}),
});

/** Each arm's shoulder (below the foot), and its upper arm and forearm as drawn (the forearm comes toward the eye, so it is shorter). */
const ARM = Object.freeze({
  winch: Object.freeze({R: Object.freeze({s: [99, 90], upper: 30.1, fore: 21.3, hand: 'fist'}), L: Object.freeze({s: [1, 90], upper: 30.1, fore: 21.3, hand: 'fist'})}),
  panel: Object.freeze({R: Object.freeze({s: [93, 90], upper: 30.9, fore: 22.6, hand: 'flat'})}),
});

/** The elbow of an arm from its shoulder to a wrist, bent outward (away from the picture's middle), by the arm's lengths. */
function elbowOf(s, w, upper, fore) {
  const dx = w[0] - s[0], dy = w[1] - s[1], d = Math.hypot(dx, dy) || 1, u = [dx / d, dy / d];
  if (d >= upper + fore) return [s[0] + u[0] * upper * (d / (upper + fore)), s[1] + u[1] * upper * (d / (upper + fore))];
  const along = (upper * upper + d * d - fore * fore) / (2 * d), across = Math.sqrt(Math.max(0, upper * upper - along * along));
  const out = Math.sign(s[0] - 50) || 1, n = [-u[1], u[0]], side = Math.sign(n[0]) === out ? 1 : -1;
  return [s[0] + u[0] * along + n[0] * across * side, s[1] + u[1] * along + n[1] * across * side];
}

/** Each hand's wrist for a state, from the anchors: the press's own, or halfway to it for its in-between. */
function wristsOf(station, frame, anchors) {
  const a = {...ANCHORS[station], ...anchors}, k = frame.endsWith('-in') ? 0.5 : 1, kind = frame.replace(/-in$/, '');
  const mid = (p, q) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  if (station === 'winch') {
    const push = kind === 'hold' ? a.push : [0, 0], at = (g, side) => mid(g, [g[0] + side * push[0], g[1] + push[1]]);
    return {R: at(a.right, -1), L: at(a.left, 1)};
  }
  return {R: kind === 'rest' ? a.rest : mid(a.rest, a[kind])};
}

/** The rig's skeleton for the arms alone: the joints in the picture, the neck and the pelvis set so the pads lie flat. */
function armsSkeleton(station, frame, anchors) {
  const sk = {neck: [50, 80], pelvis: [50, 140], near: 'R', far: 'L', order: []}, wrists = wristsOf(station, frame, anchors);
  for (const [side, arm] of Object.entries(ARM[station])) {
    const k = side === 'R' ? 'N' : 'F', w = wrists[side];
    Object.assign(sk, {[`s${k}`]: arm.s, [`e${k}`]: elbowOf(arm.s, w, arm.upper, arm.fore), [`w${k}`]: w, [`hand${k}`]: {type: arm.hand}});
  }
  sk.head = sk.neck;
  return sk;
}

/**
 * Both arms of a player in one of their states, drawn. character: the crew id; station: 'panel' or 'winch';
 * frame: one of ARMS[station]; anchors: the page's own hand anchors (ANCHORS' form), or today's. Returns {defs, body}
 * in ARMS_VIEW's frame.
 */
export function drawArms({character, station, frame, anchors = null, finish = true, prefix = null}) {
  const c = CREW[character], s = STATIONS[station];
  if (!c || !s) throw new Error(`Not a player of the Food Task: ${character} at ${station}`);
  if (!ARMS[station].includes(frame)) throw new Error(`Not a state of ${station}'s arms: ${frame}`);
  const id = prefix ?? `fa-${station}-${character}-${frame}`, build = BUILDS[c.build] ?? BUILDS.regular;
  const cv = finish ? litCanvas(id, lightingFor(s.place, character, armsSkeleton(station, 'rest', anchors), {distanceM: 0.6})) : ink.inkCanvas(id);
  const sk = armsSkeleton(station, frame, anchors);
  if (sk.wF) CREW_PARTS.armF(cv, c, sk, build);
  CREW_PARTS.armN(cv, c, sk, build);
  return {defs: cv.defs(), body: cv.layer('body')};
}

/** The arms in a state as a picture of their own, px pixels across, to rasterize once; its foot is the screen's edge. */
export function armsSvg(args, px = 600) {
  const {defs, body} = drawArms(args), [x, y, w, h] = ARMS_VIEW.box;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${px}" height="${Math.round((px * h) / w)}"><defs>${defs}</defs><g>${body}</g></svg>`;
}

/**
 * All of a player's arm pictures in one atlas, to rasterize once: the states side by side, each cellPx pixels across.
 * Returns {svg, cells}: cells[frame] = [x, y, w, h] in the atlas's pixels.
 */
export function armsAtlas({character, station, anchors = null, cellPx = 600}) {
  const frames = ARMS[station], [, , w, h] = ARMS_VIEW.box, cellH = Math.round((cellPx * h) / w), cells = {};
  let defs = '', body = '';
  frames.forEach((frame, i) => {
    const d = drawArms({character, station, frame, anchors, prefix: `fa-${station}-${character}-${frame}`});
    defs += d.defs;
    body += `<g transform="translate(${i * w} 0)">${d.body}</g>`;
    cells[frame] = [i * cellPx, 0, cellPx, cellH];
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w * frames.length} ${h}" width="${cellPx * frames.length}" height="${cellH}"><defs>${defs}</defs><g>${body}</g></svg>`;
  return {svg, cells};
}

/** Which of the arms' pictures shows at t (ms) for the player's last press ({kind, down, up}), as motion.mjs times a press. */
export function armsFrameAt({station, t, press = null, reducedMotion = false}) {
  const kind = press?.kind, ok = station === 'winch' ? kind === 'hold' : kind === 'release' || kind === 'lock';
  if (!ok) return 'rest';
  const amount = pressAmount(press, t, reducedMotion);
  return amount >= 0.75 ? kind : amount >= 0.25 ? `${kind}-in` : 'rest';
}
