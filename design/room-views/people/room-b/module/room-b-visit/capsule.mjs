// The food capsule's parts that code draws, in the lit look, over a neutral stand-in for its body.
//
// The room paints a capsule's body closed. What changes with its state is drawn by code and laid over it: the
// hatch sliding up, the compartment behind it, the tray with a portion (and the wrapper that goes back), and the
// light above the hatch in its three states:
//   stocked: a warm glow;
//   empty: dark glass, unlit;
//   not known: a steel shutter down over the light. It is neither lit nor dark glass, so not known never looks empty.
// No number, no word, no team colour (the approved capsule's own rule, design/ship-life/capsule.mjs).
//
// Here the body is a stand-in: a plain grey box the size of the counter unit (0.24 × 0.40 × 0.22 m) on a plain
// grey block of counter height. Neither is art, and where they stand says nothing of where a capsule will be.
// Groundwork for the eating visit: nothing here is in the repository.

import {ink} from '../room-b-people/lib.mjs';
import {makeView, block, UNITS_PER_METRE as U} from '../room-b-people/turn.mjs';
import {litCanvas, lightFrom} from '../room-b-people/lit.mjs';

const {INK} = ink;
const r2 = n => Math.round(n * 100) / 100;

export const STATES = Object.freeze(['stocked', 'empty', 'unknown']);
/** The counter unit, and the stand-in's counter, in metres. */
export const UNIT = Object.freeze({w: 0.24, h: 0.40, d: 0.22});
export const COUNTER = Object.freeze({w: 0.62, d: 0.46, h: 0.84});

/** The stand-in's tones: plain greys with a little of the room in them, so the parts over them can be judged. */
const STAND_IN = Object.freeze({top: '#8C8496', front: '#756D80', side: '#5F5869', line: '#3A3344'});
/** The approved capsule's own colours (capsule.mjs, props.mjs and the rig's public tones). */
const GLOW = '#F7DFA3', GLASS = '#283142', INSIDE = '#141922';
const STEEL = Object.freeze({deep: '#222B3A', mid: '#55657E', light: '#8696AE', pale: '#B9C4D3'});
const PAPER = Object.freeze({plain: '#F4EBDD', shade: '#E3D6C2', deep: '#CBBBA2'});

/**
 * The parts on the unit's front, as the approved counter unit has them (its 36 × 60 drawing), in shares of the
 * front's width and height from its top left: the hatch, the light above it, the vent under it. The light stands a
 * little higher than in that drawing (13.6 of 60 down, not 15), so its rim and the shutter clear the hatch's frame in
 * this look's heavier ink. The real places come with each room's sheet.
 */
const FRONT = Object.freeze({hatch: [5 / 36, 20 / 60, 26 / 36, 20 / 60], light: [0.5, 13.6 / 60, 4.2 / 36], vent: [47 / 60, 52 / 60], foot: 53 / 60});

/**
 * Draws the stand-in and the capsule's parts. angle: where the camera is round the unit, from its front toward its
 * right side (turn.mjs's views). distance: how far the camera is (drawing units). light: {lamps} for the finish.
 * The layer is a person's (VIEW.box, mirrored), anchored where the unit's middle stands on the deck.
 *
 * Returns {defs, body, places, slide, foot}:
 *   body: the markup, with what changes marked: data-cap="hatch" (moved up by slide × how far open),
 *     data-cap="portion", data-cap="wrapper" (shown or not), data-cap-light="stocked|empty|unknown" (one shown);
 *   places: where a hand goes, in the picture from the anchor (x to the right, y down, drawing units):
 *     handleShut, handleOpen, tray, out, and the hatch's box [left, top, right, bottom];
 *   slide: how far the hatch moves up when fully open (drawing units).
 */
export function drawCapsule({prefix = 'cap', angle = -14, distance = 1.85 * U, light, counter = COUNTER, unit = UNIT} = {}) {
  const view = makeView(angle, {distance}), p2 = view.p2;
  const from = lightFrom(light.lamps, {mirror: true});
  const cv = litCanvas(prefix, {...from, shade: '#5E3A6E', ambientMix: 0.16, lightMix: 0.3, grain: 0.08, folds: 0, seams: 0});
  const m = metres => metres * U;
  const rect = (w, d) => [[-m(w) / 2, -m(d) / 2], [m(w) / 2, -m(d) / 2], [m(w) / 2, m(d) / 2], [-m(w) / 2, m(d) / 2]];
  // The stand-in: the counter block, with the unit's box at its front edge.
  const zFront = m(counter.d) / 2, top = m(counter.h), boxTop = top + m(unit.h), hw = m(unit.w) / 2;
  const boxFoot = [[-hw, zFront - m(unit.d)], [hw, zFront - m(unit.d)], [hw, zFront], [-hw, zFront]];
  cv.raw('<g data-cap="standin">');
  block(cv, view, rect(counter.w, counter.d), 0, top, STAND_IN);
  block(cv, view, boxFoot, top, boxTop, STAND_IN);
  cv.raw('</g>');

  // A point of the unit's front: u across (0 its left as we face it, 1 its right), v down from its top, out from the face.
  const face = (u, v, out = 0) => p2([hw - u * 2 * hw, boxTop - v * m(unit.h), zFront + out]);
  const quad = (u0, v0, u1, v1, out = 0) => [face(u0, v0, out), face(u1, v0, out), face(u1, v1, out), face(u0, v1, out)];
  const [hx, hy, hwid, hhei] = FRONT.hatch, h1x = hx + hwid, h1y = hy + hhei;
  const flatForm = (points, fill, opts = {}) => cv.form(points, fill, {tension: 0, step: 1, wobble: 0.12, ...opts});

  // The light above the hatch, in its three states. Only one shows.
  const [lu, lv, lr] = FRONT.light, lampAt = face(lu, lv, 0.6), radius = lr * 2 * hw * (view.distance / (view.distance - view.depth([0, 0, zFront])));
  const disc = (c, rr, n = 16) => Array.from({length: n}, (_, i) => [c[0] + Math.cos((i / n) * Math.PI * 2) * rr * Math.abs(view.c), c[1] + Math.sin((i / n) * Math.PI * 2) * rr]);
  const halo = cv.uid('halo');
  cv.def(`<radialGradient id="${halo}"><stop offset="0" stop-color="${GLOW}" stop-opacity="0.75"/><stop offset="0.35" stop-color="#F2A860" stop-opacity="0.34"/><stop offset="1" stop-color="#EC793C" stop-opacity="0"/></radialGradient>`);
  cv.raw('<g data-cap-light="stocked">');
  cv.raw(`<ellipse cx="${r2(lampAt[0])}" cy="${r2(lampAt[1])}" rx="${r2(radius * 3.6)}" ry="${r2(radius * 3.4)}" fill="url(#${halo})"/>`);
  cv.flat(disc(lampAt, radius), GLOW, {tension: 1});
  cv.raw(`<path d="M${disc(lampAt, radius).map(p => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z" fill="none" stroke="${INK}" stroke-width="1.1"/>`);
  cv.flat(disc([lampAt[0] + radius * 0.3, lampAt[1] - radius * 0.32], radius * 0.3, 8), '#FFFFFF', {opacity: 0.8, tension: 1});
  cv.raw('</g><g data-cap-light="empty" display="none">');
  cv.form(disc(lampAt, radius), GLASS, {weight: 1.2, depth: 0.8, hatch: false, rim: false, grain: false, seed: 29, wobble: 0.05, tension: 1});
  cv.line([[lampAt[0] + radius * 0.15, lampAt[1] - radius * 0.62], [lampAt[0] + radius * 0.58, lampAt[1] - radius * 0.2]], {weight: 0.7, color: STEEL.light, taper: 'none'});
  cv.raw('</g><g data-cap-light="unknown" display="none">');
  // The shutter: a steel plate down over the light, its slats and two rivets showing. Wider than the light, and pale.
  const sw = lr * 1.75, sh = (lr * 2 * hw * 1.15) / m(unit.h);
  flatForm(quad(lu - sw, lv - sh, lu + sw, lv + sh, 0.9), STEEL.pale, {weight: 1.3, depth: 1.6, seed: 31, rim: false});
  for (const k of [-0.42, 0.02, 0.46]) cv.line([face(lu - sw * 0.84, lv + sh * k, 0.9), face(lu + sw * 0.84, lv + sh * k, 0.9)], {weight: 0.8, color: STEEL.mid, taper: 'none'});
  for (const side of [-1, 1]) cv.flat(disc(face(lu + side * sw * 0.8, lv - sh * 0.7, 0.9), 0.55, 6), STEEL.deep, {tension: 1});
  cv.raw('</g>');

  // The compartment behind the hatch: dark, a tray across it near the bottom, and what lies on the tray.
  const opening = quad(hx, hy, h1x, h1y);
  cv.form(opening, INSIDE, {tension: 0, step: 1, weight: 0, depth: 0, hatch: false, rim: false, grain: false, seed: 33, wobble: 0});
  const shade = cv.uid('inside');
  cv.def(`<linearGradient id="${shade}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040A" stop-opacity="0.85"/><stop offset="0.45" stop-color="#05040A" stop-opacity="0.15"/><stop offset="1" stop-color="#3B2A4A" stop-opacity="0.35"/></linearGradient>`);
  cv.raw(`<path d="M${opening.map(p => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z" fill="url(#${shade})"/>`);
  const trayV = h1y - (6 / 60), trayL = face(hx + 0.012, trayV), trayR = face(h1x - 0.012, trayV);
  cv.line([[trayL[0], trayL[1] + 0.9], [trayR[0], trayR[1] + 0.9]], {weight: 2.2, color: STEEL.deep, taper: 'none'});
  cv.line([trayL, trayR], {weight: 1.5, color: STEEL.light, taper: 'none'});
  // The portion as a hand takes it (the approved prop): a short bar in a paper sleeve with a steel band.
  const mid = (hx + h1x) / 2, pw = Math.min(18 / 36, hwid - 6 / 36), ph = (pw * 0.5 * 2 * hw) / m(unit.h);
  cv.raw('<g data-cap="portion">');
  flatForm(quad(mid - pw / 2, trayV - 0.004 - ph, mid + pw / 2, trayV - 0.004, 0.2), PAPER.plain, {weight: 1.2, depth: 1.2, seed: 35, rim: false, grain: false});
  cv.flat(quad(mid - pw * 0.16, trayV - 0.004 - ph, mid - pw * 0.04, trayV - 0.004, 0.25), STEEL.light, {tension: 0});
  cv.raw('</g><g data-cap="wrapper" display="none">');
  // The wrapper back on the tray: the sleeve, crumpled, with a fold or two.
  const wc = face(mid + pw * 0.08, trayV - 0.004 - ph * 0.42, 0.2), ws = (pw * 2 * hw) / 16;
  cv.form([[-5, -3], [0, -5], [5, -2], [4, 3], [-1, 5], [-5, 2]].map(([x, y]) => [wc[0] + x * ws * 0.62, wc[1] + y * ws * 0.62]), PAPER.deep, {weight: 1.1, depth: 1, seed: 13, rim: false, grain: false, tension: 0.7});
  for (const crease of [[[-3.2, -0.6], [-0.6, 1.4]], [[0.8, -2.6], [2.6, 0.2]]]) cv.line(crease.map(([x, y]) => [wc[0] + x * ws * 0.62, wc[1] + y * ws * 0.62]), {weight: 0.6, color: '#8E7C66'});
  cv.raw('</g>');

  // The hatch: paper, sliding up into the housing as it opens, its handle along the bottom. The opening clips it.
  const clip = cv.uid('opening');
  cv.def(`<clipPath id="${clip}"><path d="M${quad(hx - 0.01, hy - 0.006, h1x + 0.01, h1y + 0.006, 0.4).map(p => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z"/></clipPath>`);
  const slide = Math.hypot(face(mid, hy)[0] - face(mid, h1y - 3 / 60)[0], face(mid, hy)[1] - face(mid, h1y - 3 / 60)[1]);
  cv.raw(`<g clip-path="url(#${clip})"><g data-cap="hatch">`);
  flatForm(quad(hx, hy, h1x, h1y, 0.4), PAPER.shade, {weight: 1.6, depth: 2, seed: 37, rim: false, edge: false});
  cv.line([face(hx + 4 / 36, hy + 6 / 60, 0.4), face(h1x - 4 / 36, hy + 6 / 60, 0.4)], {weight: 0.9, color: PAPER.deep, taper: 'none'});
  const handleV = h1y - 5.2 / 60;
  flatForm(quad(mid - 7 / 36, handleV - 1.8 / 60, mid + 7 / 36, handleV + 1.8 / 60, 0.7), STEEL.deep, {weight: 1, depth: 0.6, seed: 39, hatch: false, rim: false, grain: false});
  cv.line([face(mid - 5.6 / 36, handleV - 0.9 / 60, 0.8), face(mid + 5.6 / 36, handleV - 0.9 / 60, 0.8)], {weight: 0.6, color: STEEL.light, taper: 'none'});
  cv.raw('</g></g>');
  // The frame round the opening, over the hatch's edge, and the vent under it.
  cv.outline(opening, 2, 41);
  for (const v of FRONT.vent) cv.line([face(hx + 3 / 36, v), face(h1x - 3 / 36, v)], {weight: 1.2, color: '#2E2838', taper: 'none'});

  // Where a hand goes, in the picture from the anchor: the layer is mirrored about the anchor's x, 62.
  const [ax, floor] = [62, 233], pic = p => [r2(ax - p[0]), r2(p[1] - floor)];
  const handle = face(mid, handleV, 0.8);
  return {
    defs: cv.defs(), body: cv.layer('body'), slide: r2(slide),
    // The counter's foot on the deck, in the layer's own frame (before it is mirrored): for whoever lays a shadow under it.
    foot: rect(counter.w, counter.d).map(([x, z]) => p2([x, 0, z]).map(r2)),
    places: {
      handleShut: pic(handle), handleOpen: pic([handle[0], handle[1] - slide]),
      tray: pic(face(mid, trayV - 0.004 - ph / 2, 0.2)), out: pic(face(mid, h1y + 2 / 60, 6)),
      hatch: [pic(face(hx, hy))[0], pic(face(hx, hy))[1], pic(face(h1x, h1y))[0], pic(face(h1x, h1y))[1]],
      top: pic(p2([0, boxTop, zFront]))[1], counterTop: pic(p2([0, top, zFront]))[1],
    },
  };
}

/** What the capsule shows: sets the marked parts of a mounted capsule layer. state: STATES; open: 0 to 1; portion, wrapper: on the tray or not. */
export function setCapsule(root, slide, {state = 'unknown', open = 0, portion = false, wrapper = false} = {}) {
  if (!STATES.includes(state)) throw new Error(`A capsule is ${STATES.join(', ')}, not ${state}`);
  for (const el of root.querySelectorAll('[data-cap-light]')) {
    if (el.getAttribute('data-cap-light') === state) el.removeAttribute('display'); else el.setAttribute('display', 'none');
  }
  const show = (name, on) => { for (const el of root.querySelectorAll(`[data-cap="${name}"]`)) { if (on) el.removeAttribute('display'); else el.setAttribute('display', 'none'); } };
  // A portion lies on the tray only when the capsule is stocked; nothing of the kind shows when it is not known.
  show('portion', portion && state === 'stocked');
  show('wrapper', wrapper && state === 'stocked');
  for (const el of root.querySelectorAll('[data-cap="hatch"]')) el.setAttribute('transform', `translate(0 ${r2(-slide * Math.max(0, Math.min(1, open)))})`);
}
