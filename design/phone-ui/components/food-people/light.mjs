// The light on the Food Task's people, in room people's own finish (room-people/room-b-people/lit.mjs): three tones for
// each material from the lights, a warm edge on the lamp's side, the room's colour on the far side, the ink lighter
// toward the light. Nothing is drawn by hand for a picture: the light is a parameter, as in Rooms A and B.
//
// Two places, each with its own light, in the same roles as Room A's tones (room-people/room-a-views/tones-a.mjs):
//   the bay, where the Panel player stands: violet under cream ceiling bars, the same colours as Room B's own
//     (the bay is the violet of Room B's room), so the bay's people are lit as Room B's are;
//   the cab, where the Winch player sits: the cab's own warm lamp inside it, the bay's violet outside its windows.
// A PROPOSAL for the Lead's ruling (7 December 2026): the people's light is part of the visual system.

import {crew, lightFrom, lampOf, ROOM_B_LIGHT} from './rig.mjs';

const {CREW, SUIT} = crew;

export const TONES = Object.freeze({
  bay: Object.freeze({
    place: 'the bay',
    /** Room B's own tones, unchanged: plum on the far side, orange and cream on the lamp's edge. */
    far: '#673B65', falloffShade: '#7A4F7A', shade: '#5E3A6E', baseShade: '#63417F', ambient: '#8A5A8C',
    deckShadow: '#170A26', lamp: '#EC793C', lampBright: '#FCE3A0', warm: '#FFD49A',
  }),
  cab: Object.freeze({
    place: 'the cab',
    /**
     * The cab's lamp is warm and close: the lit side is warmer and lighter than the bay's, and the far side keeps the
     * bay's violet coming in at the windows, a little warmer.
     */
    far: '#6A3F5E', falloffShade: '#80566F', shade: '#62405F', baseShade: '#6A4672', ambient: '#94647F',
    deckShadow: '#1C0D1E', lamp: '#F29A45', lampBright: '#FFE6B0', warm: '#FFDCA4',
  }),
});

/** Each place's lamps on a person, as room people's camera reports give theirs: where they are round and above. */
export const LAMPS = Object.freeze({
  /** The bay's ceiling bars overhead and a little ahead of the person; the bay's far end glows behind. */
  bay: Object.freeze([
    Object.freeze({name: 'the bars', azimuthDeg: -35, elevationDeg: 62, share: 0.7}),
    Object.freeze({name: 'the far end', azimuthDeg: 150, elevationDeg: 25, share: 0.3}),
  ]),
  /** The cab's lamp in its roof, beside and in front of the person; the bay's light through the windows. */
  cab: Object.freeze([
    Object.freeze({name: 'the cab lamp', azimuthDeg: 40, elevationDeg: 55, share: 0.75}),
    Object.freeze({name: 'the windows', azimuthDeg: -150, elevationDeg: 10, share: 0.25}),
  ]),
});

/** How far a figure reaches along a direction of the picture, from its skeleton: for the light's fall across it. */
function reachOf(sk, dir) {
  const l = Math.hypot(...dir) || 1, u = [dir[0] / l, dir[1] / l], at = p => p[0] * u[0] + p[1] * u[1];
  const joints = ['sF', 'eF', 'wF', 'sN', 'eN', 'wN', 'hipF', 'kF', 'aF', 'hipN', 'kN', 'aN', 'neck', 'pelvis'].map(j => sk[j]).filter(Boolean).map(at);
  const head = at(sk.headC ?? sk.head);
  return {lo: Math.min(head - 30, ...joints.map(v => v - 12)), hi: Math.max(head + 30, ...joints.map(v => v + 12))};
}

/**
 * The place's light on one person (place: 'bay' or 'cab'), as room people's lightingOf builds it
 * (room-people/room-a-views/lighting.mjs), from the place's tones and lamps. id: the character.
 */
export function lightingFor(place, id, sk) {
  const tones = TONES[place], lamps = LAMPS[place];
  if (!tones) throw new Error(`Not a place of the Food Task: ${place}`);
  const c = CREW[id], base = {...ROOM_B_LIGHT, ambient: tones.ambient, shade: tones.baseShade};
  const from = lightFrom(lamps, {mirror: true, weight: 1, base});
  const own = lamps.map(lampOf).sort((p, q) => q.share - p.share)[0];
  const side = Math.sign(own.dir[0]) || 1, up = (40 * Math.PI) / 180, dir = [-side * Math.cos(up), -Math.sin(up)];
  const rl = Math.hypot(...own.dir) || 1;
  const falloff = {...reachOf(sk, dir), mid: 0.72, shade: tones.falloffShade, depth: 0.72, plum: tones.far, tint: 0.62, warm: from.warm, lift: 0.1};
  return {
    ...from,
    key: {dir, amount: 1}, inkFrom: [-own.dir[0] / rl, own.dir[1] / rl],
    rim: {dir, colour: tones.lamp, width: 2.4, amount: 1},
    edge: {dir, colour: tones.lamp, bright: tones.lampBright, inside: 1.4, from: 0.14, hot: 0.56, amount: 1},
    shade: tones.shade, face: 0.5, ambientMix: 0.2, lightMix: 0.4, warm: tones.warm,
    gloss: {[SUIT.pad]: 0.6, [SUIT.boot]: 0.5, [SUIT.belt]: 0.3, [c.accent.toUpperCase()]: 0.45}, falloff, glow: null,
  };
}
