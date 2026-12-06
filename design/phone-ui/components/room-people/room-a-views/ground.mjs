// What a figure leaves on the deck: a dark, soft contact shadow under its feet (and under a seat it sits on), the
// shadow its own lamp casts, long and dark and falling away from that lamp, and a lighter one from the second light.
// A cast shadow is the figure's plain shape as its lamp sees it (draw.mjs shapeSeenBy), laid on the deck: a lamp at a
// person's side throws their profile. It is made at the held pose and does not move: a figure standing or sitting at
// a station does not leave its spot, and a shadow that does not move is drawn once. It is its own layer, so the room
// can put it under every piece of furniture.
// The owner asked for these to be stronger, to show on a phone (18 November 2026, recorded on #280).
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

import {lampOf} from '../room-b-people/lit.mjs';
// ROOM A COPY: the deck's shadow colour is Room A's (room-a-views/tones-a.mjs).
import {TONES} from './tones-a.mjs';

const r2 = n => Math.round(n * 100) / 100;
const r4 = n => Math.round(n * 10000) / 10000;

export const GROUND = Object.freeze({
  /** The deck's shadow colour: the room's deepest tone (Room B: its deepest plum, #170A26). */
  shadow: TONES.deckShadow,
  /** The cast shadow of the person's own lamp: how dark at the feet, how long against the lamp's true length, how soft (drawing units). */
  cast: 0.66, reach: 0.75, blur: 3.4,
  /** No cast shadow lies longer on the deck than this share of the person's height, however low the lamp: past that it stops reading as theirs. */
  longest: 0.55,
  /** What is left of the own lamp's shadow at its middle (castMidAt of the way along it) and at its end; castGone: how far along it has faded to that end. */
  castMid: 0.5, castMidAt: 0.5, castEnd: 0.08, castGone: 1,
  /** The second light's cast shadow: lighter, shorter, and gone sooner. */
  second: 0.2, secondReach: 0.7, secondMid: 0.5, secondMidAt: 0.45, secondEnd: 0.1,
  /** The contact shadow: how dark at its heart, how far it spreads past the feet and how deep it is (drawing units). */
  contact: 0.88, spread: 46, deep: 13.5,
  /** Under a seat: how far the contact shadow spreads past the seat's foot each side, how much deeper it is, and how far it leans from the lamp. */
  seatSpread: 18, seatDeep: 7.5, seatLean: 5,
});

/** A figure's plain shape reaches no further than this each side of the rig's frame, in any view (drawing units). */
const SHAPE = Object.freeze({left: -14, right: 138});

/**
 * prefix: put before every id. floor: the floor's line in the rig's frame (233). anchor: the x of the feet's point in
 * that frame (62). feet: the x of each foot on the floor, as the camera sees the figure. top: the top of the figure.
 * own: the person's own lamp, {lamp, shape}: the lamp as the camera report gives it (the strongest wall lamp on them:
 * the one the warm edge is from), and the id of the figure's plain shape as that lamp sees it, in the rig's frame.
 * second: the same for the second light, or null. eyeOverDepth: the camera's height over the person's depth from it
 * (how much a step into the room rises in the picture). mirror: the figure is drawn mirrored, so the lamps are too.
 * seat: what the person sits on, where its foot stands on the deck: {right, down} from the feet's point as the
 * picture has it, and its half width and half depth {rx, ry}, in drawing units; or null.
 * Returns {defs, under, parts}: under is the whole layer, parts the same in pieces ({contact, cast, second}), for a
 * measure.
 */
export function groundOf({prefix, floor = 233, anchor = 62, feet = [50, 74], top = 0, own, second = null, eyeOverDepth = 0.5, mirror = false, seat = null, look = GROUND}) {
  const G = {...GROUND, ...look}, side = mirror ? 1 : -1, flip = -side;
  const defs = [
    `<radialGradient id="${prefix}-ct"><stop offset="0" stop-color="${G.shadow}" stop-opacity="${G.contact}"/><stop offset="0.42" stop-color="${G.shadow}" stop-opacity="${r2(G.contact * 0.8)}"/><stop offset="0.76" stop-color="${G.shadow}" stop-opacity="${r2(G.contact * 0.32)}"/><stop offset="1" stop-color="${G.shadow}" stop-opacity="0"/></radialGradient>`,
  ];
  /**
   * A shadow cast on the deck away from a lamp, as long as the lamp is low, fading toward its far end (mid: what is
   * left of it midAt of the way along; end: what is left from gone of the way along to its end). The lamp sees a point of the figure u to the side of the
   * feet and h above the floor. On the deck its shadow lies u across the light's way and h × reach along it, away
   * from the lamp; and the camera sees the deck from above, so a step toward it is eyeOverDepth of a step down the
   * picture. All of it is softened after it is laid, so its edge is as soft across the shadow as along it.
   */
  const castFrom = (name, {lamp, shape}, strength, reachBy, mid, end, midAt = 0.45, gone = 1) => {
    const l = lampOf(lamp), reach = Math.min(l.cot * reachBy, G.longest), sa = Math.sin(l.azimuth) * side, ca = Math.cos(l.azimuth), e = eyeOverDepth;
    const M = [-ca, e * sa, -reach * sa, -e * reach * ca, anchor * (1 + ca) + floor * reach * sa, floor - e * anchor * sa + e * floor * reach * ca];
    const at = ([x, y]) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
    // Where the laid shape can land, with room for its soft edge.
    const corners = [[SHAPE.left, top], [SHAPE.right, top], [SHAPE.left, floor + 3], [SHAPE.right, floor + 3]].map(at), pad = G.blur * 3 + 6;
    const x0 = Math.min(...corners.map(p => p[0])) - pad, x1 = Math.max(...corners.map(p => p[0])) + pad;
    const y0 = Math.min(...corners.map(p => p[1])) - pad, y1 = Math.max(...corners.map(p => p[1])) + pad;
    const box = `x="${r2(x0)}" y="${r2(y0)}" width="${r2(x1 - x0)}" height="${r2(y1 - y0)}"`, [hx, hy] = at([anchor, top]);
    defs.push(
      `<filter id="${prefix}-b${name}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" ${box}><feGaussianBlur stdDeviation="${G.blur}"/></filter>`,
      // The fade runs along the shadow, from the feet to where the top of the figure falls.
      `<linearGradient id="${prefix}-f${name}g" gradientUnits="userSpaceOnUse" x1="${anchor}" y1="${floor}" x2="${r2(hx)}" y2="${r2(hy)}"><stop offset="0" stop-color="#fff"/><stop offset="${midAt}" stop-color="#fff" stop-opacity="${mid}"/><stop offset="${Math.max(midAt, Math.min(1, gone))}" stop-color="#fff" stop-opacity="${end}"/>${gone < 1 ? `<stop offset="1" stop-color="#fff" stop-opacity="${end}"/>` : ''}</linearGradient>`,
      `<mask id="${prefix}-f${name}" maskUnits="userSpaceOnUse" ${box}><rect ${box} fill="url(#${prefix}-f${name}g)"/></mask>`,
    );
    return `<g opacity="${r2(strength)}" filter="url(#${prefix}-b${name})" mask="url(#${prefix}-f${name})"><use href="#${shape}" transform="matrix(${M.slice(0, 4).map(r4).join(' ')} ${r2(M[4])} ${r2(M[5])})" fill="${G.shadow}" stroke="${G.shadow}" stroke-width="2.4" stroke-linejoin="round"/></g>`;
  };
  // The person's own shadow stays dark a long way out; the second light's is gone sooner.
  const parts = {second: second ? castFrom('s', second, G.second, G.secondReach, G.secondMid, G.secondEnd, G.secondMidAt) : '', cast: castFrom('o', own, G.cast, G.reach, G.castMid, G.castEnd, G.castMidAt, G.castGone)};
  // The contact shadow: a wide soft one under the whole figure, leaning a little away from its lamp, a darker one under
  // each foot, and a pool under the foot of a seat, wider than the foot so that it shows on the deck around it.
  const lo = Math.min(...feet), hi = Math.max(...feet), away = -Math.sign(Math.sin(lampOf(own.lamp).azimuth)) * flip;
  const contact = [`<ellipse cx="${r2((lo + hi) / 2 + away * 6)}" cy="${floor + 3}" rx="${r2((hi - lo) / 2 + G.spread)}" ry="${G.deep}" fill="url(#${prefix}-ct)"/>`];
  for (const x of feet) contact.push(`<ellipse cx="${r2(x)}" cy="${floor + 1.6}" rx="22" ry="6.6" fill="url(#${prefix}-ct)"/>`);
  if (seat) contact.push(`<ellipse cx="${r2(anchor + seat.right * flip + away * G.seatLean)}" cy="${r2(floor + seat.down + 2)}" rx="${r2(seat.rx + G.seatSpread)}" ry="${r2(seat.ry + G.seatDeep)}" fill="url(#${prefix}-ct)"/>`);
  parts.contact = contact.join('');
  return {defs: defs.join(''), under: `${parts.second}${parts.cast}${parts.contact}`, parts};
}
