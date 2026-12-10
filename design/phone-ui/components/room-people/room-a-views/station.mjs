// A person at their station in any view of Room B, drawn and mounted as the accepted module draws and mounts the
// three of Mira's view (room-b-people/draw.mjs and mount.mjs), but from a description passed in, so a view's people
// are data: who they are, the angle and distance the view's camera sees them at, their pose and props, their lamps.
// Mira's view itself keeps the accepted module's own calls, unchanged.
//
// The figure with the room's light on it, what it leaves on the deck, and the part of it that is drawn again over
// furniture nearer than the person. Markup only until it is mounted. A frame is a pure function of the time: the same
// moment is the same picture every time, and 0 ms is the held pose.
// The lamp's-eye shape below is the accepted module's own (draw.mjs keeps it to itself, and it is not to change).
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.
//
// ROOM A GROUNDWORK COPY. One thing is added to Room B's file: a person whose pose reaches far along the deck
// (who.deep: a crouch at an open hatch, someone seated at a desk with a chair) is drawn as a walker is drawn, with
// what is nearer larger and lower, as the camera at 1.6 m sees it (walk.mjs viewed). Without who.deep a person is
// drawn exactly as Room B draws them.

import {crew, ink, head as headDrawing, motion as crewMotion} from '../room-b-people/lib.mjs';
import {makeView, skeleton, drawTurned, headPlace} from '../room-b-people/turn.mjs';
import {TURNED_HEADS} from '../room-b-people/heads.mjs';
import {litCanvas} from '../room-b-people/lit.mjs';
import {groundOf} from './ground.mjs';
import {VIEW} from '../room-b-people/draw.mjs';
import {lightingOf} from './lighting.mjs';
import {offAxis} from './walk.mjs';

const {CREW} = crew;
const SVG = 'http://www.w3.org/2000/svg';
/** The view a person at a station is drawn in: flat, as Room B's people are, or with the camera's distance (who.deep). */
export const stationView = who => (who.deep ? offAxis(makeView(who.angle, {distance: who.distance}), who.off ?? 0) : makeView(who.angle));
const pathDefs = defs => defs.match(/<path id="[^"]+"[^>]*\/>/g) ?? [];
/** The parts of a figure that are its body: what it holds or works at casts no shadow of the person's own. */
const BODY = Object.freeze(['armF', 'armN', 'legF', 'legN', 'neck', 'torso', 'belt']);

/**
 * The figure's plain shape as a lamp sees it (draw.mjs shapeSeenBy, for any pose and angle): the same pose turned to
 * where the lamp stands, the head as the crew's own back-of-head drawing. Returns {id, defs, top}.
 */
export function shapeSeenBy({angle, pose}, c, lamp, prefix) {
  const turn = ((angle + lamp.azimuthDeg + 180 + 540) % 360) - 180, view = makeView(turn);
  const freed = spec => (spec ? {...spec, angle: undefined} : spec);
  const freePose = {...pose, handR: freed(pose.handR), handL: freed(pose.handL)};
  const sv = litCanvas(prefix);
  const sk = drawTurned(sv, c, freePose, view, {heads: TURNED_HEADS, live: false, only: BODY});
  const paths = pathDefs(sv.defs());
  const bv = litCanvas(`${prefix}h`);
  headDrawing.crewHead(bv, c, 'back', {}, {});
  paths.push(...pathDefs(bv.defs()));
  const shape = `${sv.shape()}<g transform="${headPlace(sk)}">${bv.shape()}</g>`;
  const id = `${prefix}-shape`;
  return {id, defs: `${paths.join('')}<g id="${id}">${shape}</g>`, top: (sk.headC ?? sk.head)[1] - 30};
}

/** A person's own lamp (the strongest wall lamp on them: the one their warm edge is from) and the skylight's ring. */
export function lampsOf(lamps) {
  return {own: lamps.filter(lamp => lamp.name !== 'the ring').sort((p, q) => q.share - p.share)[0], ring: lamps.find(lamp => lamp.name === 'the ring') ?? null};
}

/**
 * One person at a station, drawn. who: {id, name, angle, distance, pose, props, lamps, glow, edge, front, seat,
 * depthM, weight, heads}: as the accepted module's PEOPLE describe theirs (poses.mjs). heads: turned heads beyond
 * the accepted ones, if the pose needs one.
 * Returns the layers as {defs, body} in the rig's frame, to go inside VIEW.mirror in a VIEW.box: figure, shadow and
 * front (or null); and the skeleton, for a frame.
 */
export function drawStation(who, {prefix = `rbs-${who.id}`, live = true, finish = true, only = null, art = null} = {}) {
  const c = CREW[who.id], cam = stationView(who), scene = who.deep ? cam : makeView(who.angle, {distance: who.distance});
  const lighting = lightingOf(who, skeleton(who.pose, cam, scene), cam);
  const canvas = p => (finish ? litCanvas(p, lighting) : ink.inkCanvas(p));
  const options = {heads: {...TURNED_HEADS, ...(who.heads ?? {})}, props: who.props ?? {}, scene, live: live || finish, art};
  const cv = canvas(prefix);
  const sk = drawTurned(cv, c, who.pose, cam, {...options, only});
  const figure = {defs: cv.defs(), body: cv.layer('body')};
  let front = null;
  if (who.front && !only) {
    const fv = canvas(`${prefix}-f`);
    drawTurned(fv, c, who.pose, cam, {...options, only: who.front});
    front = {defs: fv.defs(), body: fv.layer('body')};
  }
  let shadow = null;
  if (finish && !only) {
    const {own, ring} = lampsOf(who.lamps);
    const shapes = [shapeSeenBy(who, c, own, `${prefix}-so`), ring ? shapeSeenBy(who, c, ring, `${prefix}-sr`) : null];
    const laid = groundOf({
      prefix: `${prefix}-g`, feet: [sk.aF[0], sk.aN[0]], top: Math.min(...shapes.filter(Boolean).map(s => s.top)),
      own: {lamp: own, shape: shapes[0].id}, second: ring ? {lamp: ring, shape: shapes[1].id} : null,
      eyeOverDepth: 1.6 / who.depthM, mirror: true, seat: who.seat ?? null,
    });
    shadow = {defs: `${shapes.filter(Boolean).map(s => s.defs).join('')}${laid.defs}`, body: laid.under, parts: laid.parts};
  }
  return {id: who.id, name: who.name, who, sk, figure, front, shadow, lighting};
}

// ---------- A moment ----------

const TAU = Math.PI * 2;
const clamp01 = v => Math.max(0, Math.min(1, v));
export const ease = v => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const f3 = n => (Math.abs(n) < 0.0005 ? '0' : n.toFixed(3));
/** A value in steps too small to see, so an attribute changes on a few frames in a hundred and not on every one. */
export const stepped = (value, step) => Math.round(value / step) * step;
const unit2 = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
function hash(seed, i) {
  let h = Math.imul(seed * 374761393 + i * 668265263, 1274126177);
  h ^= h >>> 15;
  return ((h >>> 0) % 10000) / 10000;
}
/** A hand at work: it goes from one of a few places to another and taps there (draw.mjs working). */
export function working(t, seed, places, step) {
  const k = Math.floor(t / step), u = t / step - k;
  const pick = i => places[Math.floor(hash(seed, i) * places.length) % places.length];
  const from = pick(k - 1), to = pick(k);
  return {at: from + (to - from) * ease(u / 0.32), tap: u > 0.42 && u < 0.66 ? Math.sin(((u - 0.42) / 0.24) * Math.PI) : 0};
}

/**
 * Everything that moves on a person at a station at t ms, as attribute values: head (the head group's transform),
 * lids (the approved head's lids, or null), lid (a turned head's shut lid, or null), parts (each moving part's
 * transform by its data-rb-part name). The motion stays inside the pose: a breath, the crew's own blink and idle of
 * the head, and what the person is doing (who.work: a function that adds to the frame).
 */
export function stationFrame(drawn, t, {moving = true} = {}) {
  const {id, sk, who} = drawn, T = moving ? Math.max(0, t) : 0, r = moving ? ease(T / 1200) : 0;
  const breath = stepped((r * (1 - Math.cos((TAU * T) / (who.breathMs ?? 4300)))) / 2, 0.1), rise = 0.5 * breath;
  const idle = crewMotion.idleDrift(T, id);
  const drift = {dx: r * idle.dx, dy: r * idle.dy - rise, tilt: r * idle.tilt};
  const up = `translate(0 ${f3(-rise)})`, [px, py] = sk.pelvis;
  const parts = {
    torso: `translate(${f3(px)} ${f3(py)}) scale(${(1 + 0.005 * breath).toFixed(4)} ${(1 + 0.0095 * breath).toFixed(4)}) translate(${f3(-px)} ${f3(-py)})`,
    neck: up, armF: up, armN: up,
  };
  const blink = moving ? crewMotion.blinkAt(T, id) : 0;
  const frame = {drift, parts, lids: null, lid: null};
  const traced = who.pose.head?.kind !== 'turned';
  // The approved face blinks with the crew's own lids, unless its eyes are down already; a turned head has one lid.
  if (traced && who.pose.head?.view === 'front') frame.lids = headDrawing.lidPaths(id, blink);
  else if (!traced && who.face !== false) frame.lid = blink;
  if (who.work) who.work({T, r, rise, up, sk, parts, drift, f3, stepped, unit2, working, ease});
  return {head: headPlace(sk, drift), lids: frame.lids, lid: frame.lid, parts};
}

// ---------- Mounting ----------

let mounted = 0;
const playing = new Set();
let tick = 0;
function run(now) {
  tick = 0;
  for (const person of playing) person.step(now);
  if (playing.size) tick = requestAnimationFrame(run);
}
const wake = () => { if (!tick && playing.size) tick = requestAnimationFrame(run); };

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
/** Puts layers at a feet point and scale (stage px): the drawing is mirrored about the anchor, so the box does not move. */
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
 * Mounts a person at a station: one element for the figure, one for what they leave on the deck, and one for the
 * part drawn again over nearer furniture (or null). who: as drawStation. feet, unit: the slot's (stage px).
 * Returns {id, name, figure, shadow, front, place, at, play, hold, suspend, resume, dispose, drawn}, as the accepted
 * mount does. A person never advances the game and takes no input; it is held until play(), and while an ancestor has
 * data-motion="reduced" or the system asks for reduced motion.
 */
export function mountStation({who, feet, unit, prefix = null, finish = true, document: doc = globalThis.document} = {}) {
  const drawn = drawStation(who, {prefix: prefix ?? `rbs-${who.id}-${(mounted += 1)}`, live: true, finish});
  const layer = (part, kind) => {
    if (!part) return null;
    const svg = layerOf(doc, kind, who.id);
    svg.innerHTML = `<defs>${part.defs}</defs><g transform="${VIEW.mirror}">${part.body}</g>`;
    return svg;
  };
  const figure = layer(drawn.figure, 'figure'), shadow = layer(drawn.shadow, 'shadow'), front = layer(drawn.front, 'front');
  const layers = [shadow, figure, front].filter(Boolean), roots = [figure, front].filter(Boolean);
  let at = {feet: [0, 0], unit: 1};
  const place = to => { at = {feet: [to.feet[0], to.feet[1]], unit: to.unit}; placeLayers(layers, at); };
  place({feet, unit});

  const all = selector => roots.flatMap(root => [...root.querySelectorAll(selector)]);
  const hooks = {head: all('[data-crew-head]'), lid: all('[data-rb-lid]'), lids: [], parts: new Map()};
  for (const el of all('[data-rb-part]')) {
    const name = el.getAttribute('data-rb-part');
    if (!hooks.parts.has(name)) hooks.parts.set(name, []);
    hooks.parts.get(name).push(el);
  }
  for (let i = 0; ; i += 1) {
    const lid = all(`[data-crew-lid="${i}"]`), lash = all(`[data-crew-lash="${i}"]`);
    if (!lid.length && !lash.length) break;
    hooks.lids.push({lid, lash});
  }
  const last = new Map();
  const set = (els, name, value, key) => {
    if (last.get(key) === value) return;
    last.set(key, value);
    for (const el of els) el.setAttribute(name, value);
  };
  function show(t, moving = true) {
    const frame = stationFrame(drawn, t, {moving});
    set(hooks.head, 'transform', frame.head, 'head');
    if (frame.lids) frame.lids.forEach(({lid, lash}, i) => {
      if (!hooks.lids[i]) return;
      set(hooks.lids[i].lid, 'd', lid, `lid${i}`);
      set(hooks.lids[i].lash, 'd', lash, `lash${i}`);
    });
    if (frame.lid !== null) set(hooks.lid, 'opacity', frame.lid < 0.02 ? '0' : frame.lid.toFixed(2), 'shut');
    for (const [name, els] of hooks.parts) {
      const value = frame.parts[name];
      if (value !== undefined) set(els, 'transform', value, name);
    }
  }
  const reduce = globalThis.matchMedia ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const state = {wanted: false, suspended: false, disposed: false, clock: 0, since: null, held: true};
  const person = {
    step(now) {
      if ((reduce && reduce.matches) || figure.closest('[data-motion="reduced"]')) {
        state.since = null;
        if (!state.held) { state.held = true; state.clock = 0; show(0, false); }
        return;
      }
      if (state.since === null) state.since = now - state.clock;
      state.clock = now - state.since;
      state.held = false;
      show(state.clock);
    },
  };
  const sync = () => {
    if (state.wanted && !state.suspended && !state.disposed) { playing.add(person); wake(); } else { playing.delete(person); state.since = null; }
  };
  show(0, false);
  return {
    id: who.id, name: drawn.name, figure, shadow, front, place, drawn,
    get placed() { return at; },
    at(t = 0) { state.wanted = false; sync(); state.clock = t; state.held = t === 0; show(t, t !== 0); },
    play() { state.wanted = true; sync(); },
    hold() { state.wanted = false; sync(); state.clock = 0; state.held = true; show(0, false); },
    suspend() { state.suspended = true; sync(); },
    resume() { state.suspended = false; sync(); },
    dispose() { state.disposed = true; sync(); for (const svg of layers) svg.remove(); },
  };
}
