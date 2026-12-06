// The room's light on one person: the accepted module's own (room-b-people/draw.mjs lightingOf), copied as it is,
// because draw.mjs keeps it to itself and the accepted module is not to change by a letter. It must stay the same as
// the accepted one: the kept check draws the accepted three through this copy and compares them with the accepted
// module's own drawing, part by part.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.
//
// ROOM A COPY. One thing differs from Room B's file: the room's tones are Room A's (room-a-views/tones-a.mjs), in
// the same roles: the far side, the shades, the ambient, the lamp's edge and the warm light.

import {crew} from '../room-b-people/lib.mjs';
import {lightFrom, lampOf, ROOM_B_LIGHT} from '../room-b-people/lit.mjs';
import {TONES} from './tones-a.mjs';

const {CREW, SUIT} = crew;

/** How far a figure reaches along a direction of the picture, from its skeleton: for the light's fall across it. */
function reachOf(sk, dir) {
  const l = Math.hypot(...dir) || 1, u = [dir[0] / l, dir[1] / l], at = p => p[0] * u[0] + p[1] * u[1];
  const joints = ['sF', 'eF', 'wF', 'sN', 'eN', 'wN', 'hipF', 'kF', 'aF', 'hipN', 'kN', 'aN', 'neck', 'pelvis'].map(j => sk[j]).filter(Boolean).map(at);
  const head = at(sk.headC ?? sk.head);
  return {lo: Math.min(head - 30, ...joints.map(v => v - 12)), hi: Math.max(head + 30, ...joints.map(v => v + 12))};
}

/** The room's plum, the lamp's orange and its brightest, as the Lead set them for the test (18 November 2026). */
const PLUM = TONES.far, LAMP = TONES.lamp, LAMP_BRIGHT = TONES.lampBright;
/** The base light with the room's own ambient and shade. */
const BASE = Object.freeze({...ROOM_B_LIGHT, ambient: TONES.ambient, shade: TONES.baseShade});

/**
 * The room's light on one person, from camera report v4's lamps (mirrored with the figure). One side of each
 * person is the lamp's: the side of the strongest wall lamp on them. The skylight's ring is stronger still, but it
 * is overhead and gives a standing figure no side. Toward the lamp the tones warm and every outline that faces it
 * turns to the lamp's own colours; away from it they go to the room's plum. The lamp's direction is taken 40
 * degrees up in the picture, so the edge runs down the figure's side and not only across its tops. Then the light
 * of a screen near them, if there is one.
 */
export function lightingOf(who, sk, cam) {
  const c = CREW[who.id], from = lightFrom(who.lamps, {mirror: true, weight: who.weight, base: BASE});
  const wall = who.lamps.filter(lamp => lamp.name !== 'the ring').map(lampOf).sort((p, q) => q.share - p.share)[0];
  const side = Math.sign(wall.dir[0]) || 1, up = (40 * Math.PI) / 180, dir = [-side * Math.cos(up), -Math.sin(up)];
  const edge = who.edge ?? {};
  // The ink keeps the weight it had under the strongest light of all (the ring), so every outline's footprint, and so
  // each person's box, is the same whichever side their lamp is on.
  const ring = who.lamps.map(lampOf).sort((p, q) => q.share - p.share)[0], rl = Math.hypot(...ring.dir) || 1;
  // The far side goes deep enough into the plum to pay for the lamp's bright edge: each figure's median lightness
  // stays where the room's is around it (about 0.30 to 0.33).
  const falloff = {...reachOf(sk, dir), mid: 0.72, shade: TONES.falloffShade, depth: 0.72, plum: PLUM, tint: 0.62, warm: from.warm, lift: 0.1};
  const glow = who.glow ? {...who.glow, at: cam.p2(who.glow.at3), only: who.glow.skin ? [c.skin.toUpperCase()] : null} : null;
  return {
    ...from,
    key: {dir, amount: 1}, inkFrom: [-ring.dir[0] / rl, ring.dir[1] / rl],
    rim: {dir, colour: LAMP, width: edge.band ?? 2.4, amount: 1},
    edge: {dir, colour: LAMP, bright: LAMP_BRIGHT, inside: edge.inside ?? 1.4, from: 0.14, hot: 0.56, amount: 1},
    shade: TONES.shade, face: 0.5, ambientMix: 0.2, lightMix: 0.4, warm: TONES.warm,
    gloss: {[SUIT.pad]: 0.6, [SUIT.boot]: 0.5, [SUIT.belt]: 0.3, [c.accent.toUpperCase()]: 0.45}, falloff, glow,
  };
}
