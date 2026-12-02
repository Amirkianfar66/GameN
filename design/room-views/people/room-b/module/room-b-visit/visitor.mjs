// Drawing and mounting a visitor at the capsule: a person whose pose changes from one drawing to the next (a reach,
// a turn, a bite), where a person at a station is drawn once and only moved.
//
// A drawing is made part by part (each arm and leg, the trunk, the belt, the neck, the head, what the hand holds), and
// a part is made again only when its own joints have changed since the last drawing: through most of a visit that is
// one arm. Every part made is kept, so a visit played again draws nothing. The head is drawn once for a view and
// then only moved, as the people at their stations move theirs.
// Groundwork for the eating visit: nothing here is in the repository.

import {crew} from '../room-b-people/lib.mjs';
import {skeleton, drawTurned, headPlace} from '../room-b-people/turn.mjs';
import {TURNED_HEADS} from '../room-b-people/heads.mjs';
import {litCanvas, mix} from '../room-b-people/lit.mjs';
import {VIEW} from '../room-b-people/draw.mjs';
import {lightingOf} from '../room-b-views/lighting.mjs';
import {STAND} from './stand.mjs';
import {viewed, feetOf, carriedBy} from './walk.mjs';
import {layerOf, placeLayers, contactShadow} from './player.mjs';
import {head as headDrawing} from '../room-b-people/lib.mjs';

const {CREW} = crew;
const SVG = 'http://www.w3.org/2000/svg';
const STEEL = Object.freeze({mid: '#55657E', light: '#8696AE'});
const PAPER = Object.freeze({plain: '#F4EBDD', shade: '#E3D6C2', deep: '#CBBBA2'});
// Paper in a hand keeps its own pale tone wherever the lamp is (a little of the room in it, a shaded underside), so
// the portion reads as the one that lay on the tray from the front and from behind alike.
const ROOM = Object.freeze({ambient: '#8A5A8C', shade: '#63417F'});
const paper = Object.freeze({top: mix(PAPER.plain, ROOM.ambient, 0.1), under: mix(PAPER.shade, ROOM.shade, 0.24), crumpled: mix(PAPER.deep, ROOM.ambient, 0.1), fold: mix(PAPER.deep, ROOM.shade, 0.45)});
let mounted = 0;

/** Where the near hand holds a thing (out of the fist, past the knuckles), and the forearm's angle (degrees), in the rig's frame. */
function handOf(sk, out = 10.5) {
  const w = sk.wN, e = sk.eN, l = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, along = [(w[0] - e[0]) / l, (w[1] - e[1]) / l];
  return {at: [w[0] + along[0] * out, w[1] + along[1] * out], angle: (Math.atan2(along[1], along[0]) * 180) / Math.PI};
}
/** The portion as the capsule gives it (the approved prop): a short bar in a paper sleeve with a steel band, its end in the fist. */
function portion(cv, c, sk) {
  const {at, angle} = handOf(sk, 12.5);
  cv.group(`translate(${at[0].toFixed(2)} ${at[1].toFixed(2)}) rotate(${angle.toFixed(1)})`, () => {
    const bar = [[-8, -4], [8, -4], [8, 4], [-8, 4]];
    cv.flat(bar, paper.top, {tension: 0});
    cv.flat([[-8, 1.5], [8, 1.5], [8, 4], [-8, 4]], paper.under, {tension: 0});
    // The band, on the part of the bar that shows past the knuckles.
    cv.flat([[1.2, -4], [3.6, -4], [3.6, 4], [1.2, 4]], STEEL.light, {tension: 0});
    cv.flat([[1.2, 1.5], [3.6, 1.5], [3.6, 4], [1.2, 4]], STEEL.mid, {tension: 0});
    cv.outline(bar, 1.5, 11);
  });
}
/** The empty wrapper, crumpled in the hand: some of it shows past the knuckles. */
function wrapper(cv, c, sk) {
  const {at, angle} = handOf(sk, 12.5);
  cv.group(`translate(${at[0].toFixed(2)} ${at[1].toFixed(2)}) rotate(${(angle + 70).toFixed(1)})`, () => {
    const ball = [[-5.4, -3.2], [-1.6, -5.6], [2.2, -4.4], [5.6, -2.2], [4.4, 2.6], [1, 5.4], [-2.6, 3.6], [-5.6, 2.2]];
    cv.flat(ball, paper.crumpled, {tension: 0});
    cv.flat([[-5.6, 2.2], [-2.6, 3.6], [1, 5.4], [4.4, 2.6], [1.2, 1.4], [-2.2, 0.6]], paper.fold, {tension: 0, opacity: 0.55});
    cv.line([[-3.2, -1.2], [-0.4, 1.2]], {weight: 0.7, color: '#8E7C66'});
    cv.line([[0.6, -3.4], [2.6, -0.4]], {weight: 0.7, color: '#8E7C66'});
    cv.outline(ball, 1.3, 13);
  });
}
const PROPS = Object.freeze({portion, wrapper});

/** The joints a part is drawn from: when none of them has moved, the part is the same drawing. */
const JOINTS = Object.freeze({
  armN: ['sN', 'eN', 'wN', 'neck', 'pelvis'], armF: ['sF', 'eF', 'wF', 'neck', 'pelvis'],
  legN: ['hipN', 'kN', 'aN', 'hipF'], legF: ['hipF', 'kF', 'aF', 'hipN'],
  torso: ['pelvis', 'neck', 'sN', 'sF'], belt: ['pelvis', 'neck'], neck: ['neck', 'pelvis', 'head'],
  portion: ['eN', 'wN'], wrapper: ['eN', 'wN'],
});
const round = v => (Array.isArray(v) ? v.map(n => Math.round(n * 50) / 50).join(',') : JSON.stringify(v ?? null));

/**
 * A drawer of one person's visit. id: any of the nine. light: {lamps, edge}.
 * drawing(pose, angle, held) gives one drawing: {order, parts, head}: the parts' names far to near, each part's
 * {key, markup} (the same key is the same markup), and the head's transform.
 */
export function visitorDrawer(id, light, {prefix = `visitor-${id}`} = {}) {
  const c = CREW[id];
  if (!c) throw new Error(`Not one of the nine: ${id}`);
  const who = {id, lamps: light.lamps, edge: light.edge ?? {}, glow: null, weight: light.weight ?? 1};
  const lights = new Map(), made = new Map();
  let count = 0;
  /** The light is set once for a view, on the person standing, so a part's tones do not change from drawing to drawing. */
  const lighting = angle => {
    if (!lights.has(angle)) { const v = viewed(carriedBy(c, {...STAND}), angle); lights.set(angle, lightingOf(who, skeleton(v.pose, v.view), v.view)); }
    return lights.get(angle);
  };
  function drawing(pose, angle, held = null) {
    const front = Math.abs(angle) <= 90;
    // From behind, a hand brought before the body is hidden by it: that arm is drawn first, under the trunk.
    const hidden = !front && pose.wR[2] > 9 && Math.abs(pose.wR[0]) < 23;
    const hand = held ? [held] : [];
    const order = front ? ['armF', 'legF', 'legN', 'neck', 'torso', 'belt', 'head', ...hand, 'armN']
      : hidden ? ['armF', ...hand, 'armN', 'legF', 'neck', 'torso', 'legN', 'belt', 'head']
        : ['armF', 'legF', 'neck', 'torso', 'legN', 'belt', ...hand, 'armN', 'head'];
    // A build carries its arms out or in (stand.mjs carried); a hand that is at something stays there (pose.reach).
    const v = viewed({...carriedBy(c, pose, {keep: pose.reach ?? []}), order}, angle), sk = skeleton(v.pose, v.view), parts = {};
    for (const name of order) {
      const key = name === 'head' ? `head|${angle}|${pose.head.view}` : `${name}|${angle}|${(JOINTS[name] ?? []).map(j => round(j === 'head' ? pose.head : sk[j])).join('|')}|${name.startsWith('arm') ? round(sk[`hand${name.slice(3)}`]) : ''}`;
      if (!made.has(key)) {
        const cv = litCanvas(`${prefix}-${(count += 1)}`, lighting(angle));
        drawTurned(cv, c, v.pose, v.view, {heads: TURNED_HEADS, props: PROPS, live: name === 'head', only: [name]});
        made.set(key, `<defs>${cv.defs()}</defs>${cv.layer('body')}`);
      }
      parts[name] = {key, markup: made.get(key)};
    }
    return {order, parts, head: headPlace(sk), feet: feetOf(v)};
  }
  return {id, name: c.sign, drawing, get made() { return made.size; }};
}

/**
 * Mounts a visitor: {id, name, figure, shadow, show, place, dispose, made}. show({pose, angle, held}) shows one
 * drawing; only the parts that differ from the one showing are set.
 */
export function mountVisitor({id, light, prefix = null, document: doc = globalThis.document} = {}) {
  const pre = prefix ?? `rbv-${id}-${(mounted += 1)}`;
  const drawer = visitorDrawer(id, light, {prefix: pre});
  const figure = layerOf(doc, 'figure', id), shadow = layerOf(doc, 'shadow', id);
  figure.innerHTML = `<g transform="${VIEW.mirror}"></g>`;
  const root = figure.firstChild, contact = contactShadow(pre, light);
  shadow.innerHTML = `<defs>${contact.defs}</defs><g transform="${VIEW.mirror}">${contact.body}</g>`;
  const pools = {wide: shadow.querySelector('[data-rb-contact="wide"]'), feet: [shadow.querySelector('[data-rb-contact="0"]'), shadow.querySelector('[data-rb-contact="1"]')]};
  const groups = new Map(), showing = new Map();
  let orderNow = '', headEl = null, headNow = '', lidEls = [], lidsNow = -1;
  const group = name => {
    if (!groups.has(name)) { const g = doc.createElementNS(SVG, 'g'); g.setAttribute('data-rb-part', name); groups.set(name, g); }
    return groups.get(name);
  };
  function show({pose, angle, held = null}) {
    const d = drawer.drawing(pose, angle, held), order = d.order.join(' ');
    if (order !== orderNow) {
      // The parts in their order, far to near; a part no longer drawn (what the hand held) is taken out.
      for (const [name, g] of groups) if (!d.order.includes(name)) { g.remove(); showing.delete(name); }
      for (const name of d.order) root.append(group(name));
      orderNow = order;
    }
    for (const name of d.order) {
      const part = d.parts[name];
      if (showing.get(name) === part.key) continue;
      group(name).innerHTML = part.markup;
      showing.set(name, part.key);
      if (name === 'head') {
        headEl = group(name).querySelector('[data-crew-head]');
        headNow = '';
        lidEls = [];
        for (let i = 0; ; i += 1) {
          const lid = [...group(name).querySelectorAll(`[data-crew-lid="${i}"]`)], lash = [...group(name).querySelectorAll(`[data-crew-lash="${i}"]`)];
          if (!lid.length && !lash.length) break;
          lidEls.push({lid, lash});
        }
        lidsNow = -1;
      }
    }
    if (headEl && headNow !== d.head) { headEl.setAttribute('transform', d.head); headNow = d.head; }
    contact.apply(pools, contact.set(d.feet));
  }
  /** The approved face's lids, as the crew's own blink has them: closed 0 (open) to 1. Nothing while no face shows. */
  function lids(closed) {
    const k = Math.round(closed * 4) / 4;
    if (!lidEls.length || k === lidsNow) return;
    const paths = headDrawing.lidPaths(id, k);
    paths.forEach(({lid, lash}, i) => {
      if (!lidEls[i]) return;
      for (const el of lidEls[i].lid) el.setAttribute('d', lid);
      for (const el of lidEls[i].lash) el.setAttribute('d', lash);
    });
    lidsNow = k;
  }
  const layers = [shadow, figure];
  return {
    id, name: drawer.name, figure, shadow, show, lids,
    /** Makes every drawing of a list ahead of showing them: [{pose, angle, held}]. */
    prepare(list) { for (const one of list) drawer.drawing(one.pose, one.angle, one.held ?? null); },
    place(at) { placeLayers(layers, at); },
    dispose() { for (const svg of layers) svg.remove(); },
    get made() { return drawer.made; },
  };
}
