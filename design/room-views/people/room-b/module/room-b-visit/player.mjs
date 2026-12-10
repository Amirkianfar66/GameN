// Mounting a walker: one element for the person and one for the contact shadow that goes with them, each an SVG
// placed by the feet's point and the scale, as the people at their stations are.
//
//   const walker = mountWalker({id: 'c8', light});
//   world.append(walker.shadow, walker.figure);
//   walker.place({feet, unit});
//   walker.show({angle: 40, drawing: 2, distance});   // one of the cycle's drawings, or 'stand'; distance: the camera's, in drawing units
//
// A view's drawings are made the first time that view is shown and kept. Showing a drawing draws nothing: it sets
// which of the made limbs are seen, moves the trunk and head by that drawing's rise, and moves the shadow's feet.
// When and where each drawing shows is the caller's: walking is about twelve drawings a second, and the person's
// place changes only when the drawing does, so a planted foot does not slide.
// Groundwork for the eating visit: nothing here is in the repository.

import {VIEW} from '../room-b-people/draw.mjs';
import {GROUND} from '../room-b-people/ground.mjs';
import {lampOf} from '../room-b-people/lit.mjs';
import {head as headDrawing} from '../room-b-people/lib.mjs';
import {drawWalk} from './walk.mjs';

const SVG = 'http://www.w3.org/2000/svg';
const r2 = n => Math.round(n * 100) / 100;
let mounted = 0;

/** An empty layer in the people's frame. */
export function layerOf(doc, kind, id) {
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', VIEW.box.join(' '));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-rb-person', id);
  svg.setAttribute('data-rb-layer', kind);
  svg.style.cssText = 'position:absolute;display:block;overflow:visible;pointer-events:none;max-width:none;max-height:none';
  return svg;
}

/** Puts layers at a feet point and scale (stage px), as mount.mjs places a person. */
export function placeLayers(layers, {feet, unit}) {
  const [bx, by, bw, bh] = VIEW.box, [ax, ay] = VIEW.anchor;
  const left = feet[0] - (ax - bx) * unit, top = feet[1] - (ay - by) * unit;
  for (const svg of layers) {
    svg.style.left = `${left.toFixed(2)}px`;
    svg.style.top = `${top.toFixed(2)}px`;
    svg.style.width = `${(bw * unit).toFixed(2)}px`;
    svg.style.height = `${(bh * unit).toFixed(2)}px`;
  }
}

/**
 * The contact shadow that travels with a person: the wide soft pool under them and a darker one under each foot,
 * lighter while that foot is off the deck. The same shadow as a person at a station has (ground.mjs GROUND), without
 * the cast shadows: those need the lamps along the way.
 * Returns {defs, body, set(feet)}: feet is [{x, up}, {x, up}] in the rig's frame; set gives the attributes to write.
 */
export function contactShadow(prefix, light, G = GROUND) {
  const own = light.lamps.filter(lamp => lamp.name !== 'the ring').sort((p, q) => q.share - p.share)[0];
  // The layer is mirrored, as every person's is: away from the lamp, in the rig's frame.
  const away = own ? Math.sign(Math.sin(lampOf(own).azimuth)) : 0, floor = VIEW.anchor[1];
  const defs = `<radialGradient id="${prefix}-ct"><stop offset="0" stop-color="${G.shadow}" stop-opacity="${G.contact}"/><stop offset="0.42" stop-color="${G.shadow}" stop-opacity="${r2(G.contact * 0.8)}"/><stop offset="0.76" stop-color="${G.shadow}" stop-opacity="${r2(G.contact * 0.32)}"/><stop offset="1" stop-color="${G.shadow}" stop-opacity="0"/></radialGradient>`;
  const body = `<ellipse data-rb-contact="wide" cy="${floor + 3}" ry="${G.deep}" fill="url(#${prefix}-ct)"/><ellipse data-rb-contact="0" cy="${floor + 1.6}" rx="22" ry="6.6" fill="url(#${prefix}-ct)"/><ellipse data-rb-contact="1" cy="${floor + 1.6}" rx="22" ry="6.6" fill="url(#${prefix}-ct)"/>`;
  // Each foot's pool lies where that foot is on the deck: a foot nearer the camera is lower in the picture (y).
  const set = feet => {
    const lo = Math.min(feet[0].x, feet[1].x), hi = Math.max(feet[0].x, feet[1].x), down = ((feet[0].y ?? 0) + (feet[1].y ?? 0)) / 2;
    return {
      wide: {cx: r2((lo + hi) / 2 + away * 6), cy: r2(floor + 3 + down), rx: r2((hi - lo) / 2 + G.spread)},
      feet: feet.map(f => ({cx: r2(f.x), cy: r2(floor + 1.6 + (f.y ?? 0)), opacity: r2(1 - 0.72 * Math.min(1, f.up / 11))})),
    };
  };
  /** Writes a set of pools to the mounted ellipses: {wide, feet: [near, far]}. */
  const apply = (pools, pool) => {
    pools.wide.setAttribute('cx', pool.wide.cx);
    pools.wide.setAttribute('cy', pool.wide.cy);
    pools.wide.setAttribute('rx', pool.wide.rx);
    pool.feet.forEach((foot, i) => {
      pools.feet[i].setAttribute('cx', foot.cx);
      pools.feet[i].setAttribute('cy', foot.cy);
      pools.feet[i].setAttribute('opacity', foot.opacity);
    });
  };
  return {defs, body, set, apply};
}

/**
 * id: any of the nine. light: {lamps, edge} for the finish (the lamps as a camera report gives them).
 * Returns {id, name, figure, shadow, show, place, lids, dispose}.
 */
export function mountWalker({id, light, prefix = null, document: doc = globalThis.document} = {}) {
  const pre = prefix ?? `rbw-${id}-${(mounted += 1)}`;
  const figure = layerOf(doc, 'figure', id), shadow = layerOf(doc, 'shadow', id);
  figure.innerHTML = `<defs></defs><g transform="${VIEW.mirror}"></g>`;
  const defs = figure.firstChild, root = figure.lastChild;
  const contact = contactShadow(pre, light);
  shadow.innerHTML = `<defs>${contact.defs}</defs><g transform="${VIEW.mirror}">${contact.body}</g>`;
  const pools = {wide: shadow.querySelector('[data-rb-contact="wide"]'), feet: [shadow.querySelector('[data-rb-contact="0"]'), shadow.querySelector('[data-rb-contact="1"]')]};
  const views = new Map();
  let name = id;

  /** Makes a view's drawings, once: a view is an angle round the walker, the camera's distance (drawing units) and how far off its line the walker is (degrees). */
  function view(angle, distance = Infinity, off = 0) {
    const far = Number.isFinite(distance) ? `${Math.round(distance)}-${off < 0 ? 'l' : 'r'}${Math.round(Math.abs(off) * 10)}` : 'far', key = `${angle}|${far}`;
    if (views.has(key)) return views.get(key);
    const walk = drawWalk(id, angle, {prefix: `${pre}-${angle < 0 ? 'm' : 'p'}${Math.abs(angle)}-${far}`, light, distance, off});
    name = walk.name;
    const g = doc.createElementNS(SVG, 'g');
    g.setAttribute('data-rb-view', String(angle));
    g.setAttribute('display', 'none');
    const holder = doc.createElementNS(SVG, 'g');
    holder.innerHTML = walk.defs;
    defs.append(...holder.childNodes);
    g.innerHTML = walk.order.map(part => (walk.still[part] !== undefined
      ? `<g data-rb-still="${part}">${walk.still[part]}</g>`
      : `<g data-rb-limb="${part}">${walk.limbs.map((drawing, k) => `<g data-rb-drawing="${k}" display="none">${drawing[part]}</g>`).join('')}</g>`)).join('');
    root.append(g);
    const made = {
      walk, g, drawing: null,
      still: [...g.querySelectorAll('[data-rb-still]')],
      limbs: [...g.querySelectorAll('[data-rb-limb]')].map(limb => [...limb.children]),
      lids: [],
    };
    for (let i = 0; ; i += 1) {
      const lid = [...g.querySelectorAll(`[data-crew-lid="${i}"]`)], lash = [...g.querySelectorAll(`[data-crew-lash="${i}"]`)];
      if (!lid.length && !lash.length) break;
      made.lids.push({lid, lash});
    }
    views.set(key, made);
    return made;
  }

  let shown = null;
  const index = (made, drawing) => (drawing === 'stand' ? made.walk.drawings : ((drawing % made.walk.drawings) + made.walk.drawings) % made.walk.drawings);
  /** Shows one drawing of one view: angle and distance as walk.mjs drawWalk has them; drawing 0 to 5 of the cycle, or 'stand'. */
  function show({angle, drawing = 'stand', distance = Infinity, off = 0}) {
    const made = view(angle, distance, off), k = index(made, drawing);
    if (shown !== made) {
      if (shown) shown.g.setAttribute('display', 'none');
      made.g.removeAttribute('display');
      shown = made;
    }
    if (made.drawing === k) return;
    for (const limb of made.limbs) {
      if (made.drawing !== null) limb[made.drawing].setAttribute('display', 'none');
      limb[k].removeAttribute('display');
    }
    const up = `translate(0 ${r2(-made.walk.rise[k])})`;
    for (const part of made.still) part.setAttribute('transform', up);
    contact.apply(pools, contact.set(made.walk.feet[k]));
    made.drawing = k;
  }

  /** The approved face's lids, as the crew's own blink has them: closed 0 (open) to 1. Nothing for a view with no face. */
  function lids(closed) {
    if (!shown || !shown.lids.length) return;
    const k = Math.round(closed * 4) / 4;
    if (shown.lidsNow === k) return;
    shown.lidsNow = k;
    const paths = headDrawing.lidPaths(id, k);
    if (!paths) return;
    paths.forEach(({lid, lash}, i) => {
      if (!shown.lids[i]) return;
      for (const el of shown.lids[i].lid) el.setAttribute('d', lid);
      for (const el of shown.lids[i].lash) el.setAttribute('d', lash);
    });
  }

  const layers = [shadow, figure];
  return {
    id, get name() { return name; }, figure, shadow, show, lids,
    /** Makes a view's drawings ahead of showing them (so the first step does not wait for them). */
    ready(angle, distance = Infinity, off = 0) { view(angle, distance, off); },
    /** Drops every view made, so a walk that is over keeps nothing: the next show() makes its view again. */
    forget() { for (const made of views.values()) made.g.remove(); views.clear(); defs.textContent = ''; shown = null; },
    place(at) { placeLayers(layers, at); },
    dispose() { for (const svg of layers) svg.remove(); },
  };
}
