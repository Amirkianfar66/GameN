// The light on the Food Task's people: room people's finish (room-people/room-b-people/lit.mjs), used exactly as
// Room B uses it (room-b-people/draw.mjs lightingOf): three tones for each material from the lamps, the rim and the
// warm edge on the side of the person's strongest wall lamp, the room's plum on the far side, and the ink thinner
// with distance and lightest toward the strongest light of all. Nothing is drawn by hand: the light is a parameter.
//
// The Lead's ruling of 7 December 2026: the bay takes Room B's own values; the cab is warmer, from the cab's orange
// frame; the heads take the light as Room B's heads do (their drawings unchanged); and each figure's median lightness
// is within 0.03 of the scene directly behind it on the Food page (Room B's rule). The one number set for that rule
// is how far each place's fall into the plum reaches (FALL), as Room B set its own for its room.

import {crew, lightFrom, lampOf, ROOM_B_LIGHT} from './rig.mjs';

const {CREW, SUIT} = crew;

/** Each place's colours. The bay's are Room B's own; the cab's lamp and brightest are its frame's orange and light orange. */
export const TONES = Object.freeze({
  bay: Object.freeze({
    place: 'the bay',
    plum: '#673B65', lamp: '#EC793C', lampBright: '#FCE3A0', shade: '#5E3A6E', falloffShade: '#7A4F7A', warm: '#FFD49A',
    base: ROOM_B_LIGHT,
  }),
  cab: Object.freeze({
    place: 'the cab',
    plum: '#6A3F5E', lamp: '#E8962A', lampBright: '#FFC86A', shade: '#62405F', falloffShade: '#80566F', warm: '#FFDCA4',
    base: Object.freeze({...ROOM_B_LIGHT, ambient: '#94647F', shade: '#6A4672'}),
  }),
});

/**
 * Each place's lamps on its person, as Room B's camera reports give them: azimuth 0 behind the person, +90 at the
 * picture's right, 180 toward the camera; elevation above level; share of all the light. overhead: the light above
 * the person (Room B's ring), which gives a standing figure no side, so the side is the strongest wall lamp's.
 * Read from the Food page's default layout (version 1796672333-75a1): in both views the nearest lamps are on the
 * picture's right, and the bay's ceiling bars are overhead.
 */
export const LAMPS = Object.freeze({
  bay: Object.freeze([
    Object.freeze({name: 'the ceiling bars', azimuthDeg: 150, elevationDeg: 66, share: 0.58, overhead: true}),
    Object.freeze({name: 'the wall lamp', azimuthDeg: 70, elevationDeg: 42, share: 0.2}),
    Object.freeze({name: 'the far end', azimuthDeg: -40, elevationDeg: 18, share: 0.08}),
  ]),
  cab: Object.freeze([
    Object.freeze({name: 'the ceiling bars', azimuthDeg: 30, elevationDeg: 62, share: 0.55, overhead: true}),
    Object.freeze({name: 'the wall lamps', azimuthDeg: 80, elevationDeg: 25, share: 0.22}),
    Object.freeze({name: 'the cab frame', azimuthDeg: -120, elevationDeg: 30, share: 0.08}),
  ]),
});

/**
 * How far each place's fall into the plum reaches (Room B's falloff mid and depth: 0.72 and 0.72 in its room), set
 * so each figure's median lightness is within 0.03 of the scene behind it on the Food page.
 */
export const FALL = Object.freeze({
  bay: Object.freeze({mid: 0.72, depth: 0.72, tint: 0.62, lift: 0.1}),
  cab: Object.freeze({mid: 0.72, depth: 0.72, tint: 0.62, lift: 0.1}),
});

/**
 * The ink's weight against the crew's, thinner with distance as Room B's people have it: Lyra at 2.92 m takes 0.94,
 * Juno at 3.74 m 0.9 (room-b-people/poses.mjs). distanceM: the camera's distance in the person's own metres.
 */
export function inkWeight(distanceM) {
  const w = 0.94 + ((distanceM - 2.924) * (0.9 - 0.94)) / (3.739 - 2.924);
  return Math.round(Math.min(1, Math.max(0.85, w)) * 1000) / 1000;
}

/** How far a figure reaches along a direction of the picture, from its skeleton: for the light's fall across it. */
function reachOf(sk, dir) {
  const l = Math.hypot(...dir) || 1, u = [dir[0] / l, dir[1] / l], at = p => p[0] * u[0] + p[1] * u[1];
  const joints = ['sF', 'eF', 'wF', 'sN', 'eN', 'wN', 'hipF', 'kF', 'aF', 'hipN', 'kN', 'aN', 'neck', 'pelvis'].map(j => sk[j]).filter(Boolean).map(at);
  const head = at(sk.headC ?? sk.head);
  return {lo: Math.min(head - 30, ...joints.map(v => v - 12)), hi: Math.max(head + 30, ...joints.map(v => v + 12))};
}

/**
 * The place's light on one person (place: 'bay' or 'cab'), built as Room B's lightingOf builds it. id: the
 * character; sk: the person's skeleton at rest, in the picture; distanceM: the camera's distance (person metres).
 */
export function lightingFor(place, id, sk, {distanceM = 3.7} = {}) {
  const tones = TONES[place], lamps = LAMPS[place], fall = FALL[place];
  if (!tones) throw new Error(`Not a place of the Food Task: ${place}`);
  const c = CREW[id], from = lightFrom(lamps, {mirror: true, weight: inkWeight(distanceM), base: tones.base});
  const wall = lamps.filter(lamp => !lamp.overhead).map(lampOf).sort((p, q) => q.share - p.share)[0];
  const side = Math.sign(wall.dir[0]) || 1, up = (40 * Math.PI) / 180, dir = [-side * Math.cos(up), -Math.sin(up)];
  const strongest = lamps.map(lampOf).sort((p, q) => q.share - p.share)[0], rl = Math.hypot(...strongest.dir) || 1;
  const falloff = {...reachOf(sk, dir), mid: fall.mid, shade: tones.falloffShade, depth: fall.depth, plum: tones.plum, tint: fall.tint, warm: from.warm, lift: fall.lift};
  return {
    ...from,
    key: {dir, amount: 1}, inkFrom: [-strongest.dir[0] / rl, strongest.dir[1] / rl],
    rim: {dir, colour: tones.lamp, width: 2.4, amount: 1},
    edge: {dir, colour: tones.lamp, bright: tones.lampBright, inside: 1.4, from: 0.14, hot: 0.56, amount: 1},
    shade: tones.shade, face: 0.5, ambientMix: 0.2, lightMix: 0.4, warm: tones.warm,
    gloss: {[SUIT.pad]: 0.6, [SUIT.boot]: 0.5, [SUIT.belt]: 0.3, [c.accent.toUpperCase()]: 0.45}, falloff, glow: null,
  };
}
