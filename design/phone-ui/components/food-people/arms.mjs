// Each player's own arms at the foot of their own view, in their character's suit and skin: the crew's own arm (the
// crew-drawing's sleeve, its side panel, the cuff in the character's accent and the hand), lit as the place lights
// them (light.mjs), as the player sees them from the eye. The Winch player's fists are on the two levers; the Panel
// player's right hand rests on the console ahead and taps it.
//
// Seen from the eye, an arm points away along the line of sight, so the rig's three-dimensional view (which draws a
// person from outside) shows little of it. These are laid out in the picture instead, as first-person arms are: each
// shoulder below the picture's foot, the forearm coming up and in across it to the hand. The joints are the
// picture's (ARMS_VIEW), drawn with the crew's own arm (crew-drawing figure.mjs CREW_PARTS), so the sleeve, cuff and
// hand are the character's as everywhere else. The picture's foot is the screen's edge.

import {crew, ink, figure, litCanvas} from './rig.mjs';
import {lightingFor} from './light.mjs';
import {STATIONS} from './stations.mjs';

const {CREW, BUILDS} = crew;
const {CREW_PARTS} = figure;

/** The arms' pictures for each place: at rest, and as each press shows. */
export const ARMS = Object.freeze({
  winch: Object.freeze(['rest', 'hold']),
  panel: Object.freeze(['rest', 'release', 'lock']),
});

/**
 * The arms' frame: 100 units across and 64 high, in the rig's own units, so the arm is drawn at the thickness the
 * crew's figures have; its foot is the screen's edge.
 */
export const ARMS_VIEW = Object.freeze({box: Object.freeze([0, 0, 100, 64])});

/**
 * Where each arm's joints are in the picture, for each state: shoulder (below the foot), elbow, wrist; and the hand.
 * The upper arm is the rig's own length (30.5 units); the forearm comes toward the eye and is drawn shorter. Hold
 * pushes the levers away from the player: the fists go up the picture and in a little. A tap on the console brings
 * the fingers down on Release, or on Lock a hand's width to the right.
 */
const LAYOUT = Object.freeze({
  winch: Object.freeze({
    rest: Object.freeze({R: Object.freeze({s: [99, 90], e: [91, 61], w: [77, 45], hand: {type: 'fist'}}), L: Object.freeze({s: [1, 90], e: [9, 61], w: [23, 45], hand: {type: 'fist'}})}),
    hold: Object.freeze({R: Object.freeze({s: [99, 90], e: [90, 59], w: [75, 41], hand: {type: 'fist'}}), L: Object.freeze({s: [1, 90], e: [10, 59], w: [25, 41], hand: {type: 'fist'}})}),
  }),
  panel: Object.freeze({
    rest: Object.freeze({R: Object.freeze({s: [93, 90], e: [80, 62], w: [64, 46], hand: {type: 'flat'}})}),
    release: Object.freeze({R: Object.freeze({s: [93, 90], e: [79, 63], w: [62, 48], hand: {type: 'flat'}})}),
    lock: Object.freeze({R: Object.freeze({s: [93, 90], e: [81, 63], w: [69, 47], hand: {type: 'flat'}})}),
  }),
});

/** The rig's skeleton for the arms alone: the joints in the picture, the neck and the pelvis set so the pads lie flat. */
function armsSkeleton(station, frame) {
  const arms = LAYOUT[station][frame], sk = {neck: [50, 80], pelvis: [50, 140], near: 'R', far: 'L', order: []};
  for (const [side, j] of Object.entries(arms)) {
    const k = side === 'R' ? 'N' : 'F';
    Object.assign(sk, {[`s${k}`]: j.s, [`e${k}`]: j.e, [`w${k}`]: j.w, [`hand${k}`]: j.hand});
  }
  sk.head = sk.neck;
  return sk;
}

/**
 * Both arms of a player in one of their states, drawn. character: the crew id; station: 'panel' or 'winch';
 * frame: one of ARMS[station]. Returns {defs, body} in ARMS_VIEW's frame.
 */
export function drawArms({character, station, frame, finish = true, prefix = null}) {
  const c = CREW[character], s = STATIONS[station];
  if (!c || !s) throw new Error(`Not a player of the Food Task: ${character} at ${station}`);
  if (!ARMS[station].includes(frame)) throw new Error(`Not a state of ${station}'s arms: ${frame}`);
  const id = prefix ?? `fa-${station}-${character}-${frame}`, build = BUILDS[c.build] ?? BUILDS.regular;
  const cv = finish ? litCanvas(id, lightingFor(s.place, character, armsSkeleton(station, 'rest'))) : ink.inkCanvas(id);
  const sk = armsSkeleton(station, frame);
  if (sk.wF) CREW_PARTS.armF(cv, c, sk, build);
  CREW_PARTS.armN(cv, c, sk, build);
  return {defs: cv.defs(), body: cv.layer('body')};
}

/** The arms in a state as a picture of their own, px pixels across, to rasterize once; its foot is the screen's edge. */
export function armsSvg(args, px = 600) {
  const {defs, body} = drawArms(args), [x, y, w, h] = ARMS_VIEW.box;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${px}" height="${Math.round((px * h) / w)}"><defs>${defs}</defs><g>${body}</g></svg>`;
}
