// A person walking one of a view's listed paths. Every drawing of the walk is drawn for where the walker then is:
// the angle the view's camera sees them at, its distance, how far off its line they are, and the lamps of that
// stretch of the path. So a walker can cross the picture side-on or pass close to the camera, and a planted foot
// stays where it was put: each drawing is placed so that the foot it stands on has not moved since the drawing before.
//
// The heads are the crew's approved ones (the Lead, 18 November): the three-quarter face up to about 100 degrees
// round, the crew's back view beyond; Lyra's accepted back of the head and Juno's accepted side face where they fit.
// Between about 100 and 118 degrees Atlas and Lyra have a turned head (the owner's choice of 18 November, on the
// sheet 1795013521-ea53): Atlas's own, and Lyra's accepted head seen from the side.
// Walking is twelve drawings a second; the place changes only when the drawing does.
// Room B, all five views: nothing here is in the repository.

import {crew, head as headDrawing, motion as crewMotion} from '../room-b-people/lib.mjs';
import {UNITS_PER_METRE as U, skeleton, drawTurned} from '../room-b-people/turn.mjs';
import {TURNED_HEADS} from '../room-b-people/heads.mjs';
import {litCanvas} from '../room-b-people/lit.mjs';
import {VIEW} from '../room-b-people/draw.mjs';
import {lightingOf} from './lighting.mjs';
import {GROUND, groundOf} from '../room-b-people/ground.mjs';
import {STAND, legTo, between} from '../room-b-visit/stand.mjs';
import {WALK, walkPose3, viewed, feetOf, carriedBy} from '../room-b-visit/walk.mjs';
import {cameraOf, walkOf, lampsAt, around, PHONES} from './camera.mjs';
import {shapeSeenBy, lampsOf, layerOf, placeLayers} from './station.mjs';
import {CHOSEN_HEADS} from './heads-chosen.mjs';

const {CREW} = crew;
const r2 = n => Math.round(n * 100) / 100;
export const DRAWING_MS = 1000 / 12;
/** How far the body goes in a drawing, drawing units: a third of a step. A walk's own advance is close to this. */
export const ADVANCE = (2 * WALK.stride) / (WALK.drawings / 2);
/** The approved face is kept up to this angle round; beyond it, the back view. */
export const FACE_UNTIL = 100;
/** Between FACE_UNTIL and this angle Atlas and Lyra have a turned head (the owner's choice, 18 November). */
export const SIDE_UNTIL = 118;
/** A head shown for fewer drawings than this, between two others, is a flip: it is not shown (steadied). */
export const HEAD_RUN = 4;
/** Half the frame's width on a stage of focal length 1 (the same on both phones: 195 / 278.49 and 215 / 307.05). */
export const FRAME_HALF = 0.7002;
/** Half a walker's box, drawing units, with a little room for a swung arm. */
const BOX_HALF = 46;
/** Nearer the camera's own plane than this (m), nobody is drawn. */
const NEAREST = 0.45;

/**
 * Which head a walker has when seen at an angle: 'face' (the approved three-quarter face), 'side' (a turned head
 * seen from the side: Juno's accepted side face; Atlas's and Lyra's between 100 and 118 degrees) or 'back'.
 */
export function kindFor(id, seen) {
  const a = Math.abs(seen);
  if (id === 'c7') return a < 55 ? 'face' : a <= 115 ? 'side' : 'back';
  if (a <= FACE_UNTIL) return 'face';
  return (id === 'c3' || id === 'c4') && a <= SIDE_UNTIL ? 'side' : 'back';
}
const RANK = Object.freeze({face: 0, side: 1, back: 2});
/**
 * The heads of a walk's drawings with no flip (the Lead, 18 November): a head that would show for a drawing or two
 * and then give way again to what came before, or go against the way the walker is turning, is not shown. Such a
 * short run takes the head beside it that is nearer to its own.
 */
export function steadied(kinds) {
  const out = kinds.slice();
  for (let pass = 0; pass < 8; pass += 1) {
    const runs = [];
    out.forEach((kind, i) => { const last = runs[runs.length - 1]; if (last && last.kind === kind) last.to = i; else runs.push({kind, from: i, to: i}); });
    const flip = runs.findIndex((run, i) => {
      if (i === 0 || i === runs.length - 1 || run.to - run.from + 1 >= HEAD_RUN) return false;
      const before = RANK[runs[i - 1].kind] - RANK[run.kind], after = RANK[runs[i + 1].kind] - RANK[run.kind];
      return before * after > 0;
    });
    if (flip < 0) break;
    const run = runs[flip], left = runs[flip - 1].kind, right = runs[flip + 1].kind;
    const kind = Math.abs(RANK[left] - RANK[run.kind]) <= Math.abs(RANK[right] - RANK[run.kind]) ? left : right;
    for (let i = run.from; i <= run.to; i += 1) out[i] = kind;
  }
  return out;
}
/** The head of a kind for a walker seen at an angle: only heads the crew has, and the owner's two choices. */
export function headFor(id, seen, kind = kindFor(id, seen)) {
  // A turned head is held in three dimensions and drawn for the angle it is seen at: Juno's accepted side face;
  // Lyra's accepted head, from the side and from behind; Atlas's turned head, from the side.
  const turned = kind === 'side' ? (id === 'c7' || id === 'c3' || id === 'c4') : kind === 'back' && id === 'c3';
  if (turned) return {kind, turned: true, head: {kind: 'turned', yaw: 0, pitch: 0}};
  if (kind !== 'face') return {kind, turned: false, head: {kind: 'traced', view: 'back', tilt: 0}};
  // The approved drawing shows the left side of the face: seen from the person's left it is the drawing as approved.
  return {kind, turned: false, head: {kind: 'traced', view: 'front', tilt: 3, flip: seen < 0}};
}
const ORDER = Object.freeze({
  front: Object.freeze(['armF', 'legF', 'legN', 'neck', 'torso', 'belt', 'head', 'armN']),
  back: Object.freeze(['armF', 'legF', 'neck', 'torso', 'legN', 'belt', 'armN', 'head']),
});

/** The lamp's edge and the ink's weight for a figure at a depth, as the accepted people have them at theirs. */
export function finishAt(depthM) {
  const d = Math.max(0.7, Math.min(3.6, depthM));
  return {edge: {band: r2(2.5 + (d - 1.64) * 0.53), inside: r2(1.3 + (d - 1.64) * 0.41)}, weight: r2(Math.max(0.88, Math.min(1.05, 1 - (d - 1.64) * 0.06)))};
}

/** A standing or walking pose with the head and the parts' order a walker has when seen at an angle. */
export function dressed(id, pose, seen, kind = kindFor(id, seen)) {
  const {head, turned} = headFor(id, seen, kind), out = {...pose, head, order: ORDER[Math.abs(seen) > FACE_UNTIL ? 'back' : 'front']};
  if (turned) out.skull = [0, pose.neck[1] + 26.2, pose.neck[2] + 7.2];
  return out;
}

/** Works out an entry's view of its pose, and where its feet are on the deck as the picture has them. */
export function seenAs(entry, ups = {R: 0, L: 0}) {
  const v = viewed(entry.pose, entry.seen, {distance: entry.distance, off: entry.off});
  const far = v.near === 'R' ? 'L' : 'R', [fn, ff] = feetOf(v, [ups[v.near], ups[far]]);
  entry.v = v;
  entry.feet = {[v.near]: fn, [far]: ff};
  return entry;
}

/**
 * The plan of a walk: one entry for each drawing, from standing at one end to standing at the other.
 * view: 'A' to 'E'. id: the walker. way: 'there' (to the eating spot) or 'back'.
 * Each entry: {drawing: 'stand' or 0..5 of the cycle, m (metres along), point, faces, seen, distance, off, depth,
 * across, lamps, at: {nx, ny, unit}}: at is the feet's point and the scale on a stage of focal length 1 (the same on
 * both phones), with the foot-hold in it. Also {advance, stride, length, slide}: slide is what is left of a planted
 * foot's movement in a drawing, on a stage of focal length 1, after the hold is spread to meet both ends.
 */
export function planWalk(view, id, way) {
  const walk = walkOf(view, id);
  if (!walk) return null;
  const c = CREW[id], cam = cameraOf(view), path = walk[way], L = path.length * U;
  const n = Math.max(1, Math.round((L / ADVANCE - 1) / 3)), count = 3 * n + 1, advance = L / count, stride = 1.5 * advance;
  const entry = (units, drawing) => {
    const metres = units / U, {point, way: faces} = path.at(metres), s = cam.seen(point);
    return {kind: 'walk', drawing, m: metres, point, faces, seen: cam.seenAngle(point, faces), distance: cam.distanceOf(point), off: cam.offOf(point), depth: s.depth, across: s.across, eye: cam.eye,
      lamps: lampsAt(walk, way === 'there' ? metres : path.length - metres)};
  };
  const drawings = [entry(0, 'stand')];
  for (let j = 0; j < count; j += 1) drawings.push(entry((j + 0.5) * advance, (5 + j) % WALK.drawings));
  drawings.push(entry(L, 'stand'));
  // The head each drawing has, by the angle it is seen at, with no flip between neighbouring drawings.
  const kinds = steadied(drawings.map(d => kindFor(id, d.seen)));
  for (const [k, d] of drawings.entries()) {
    const base = d.drawing === 'stand' ? {pose: {...STAND}, feet: {R: {up: 0}, L: {up: 0}}} : walkPose3(d.drawing / WALK.drawings, {stride});
    d.head = kinds[k];
    d.pose = dressed(id, carriedBy(c, base.pose), d.seen, kinds[k]);
    seenAs(d, {R: base.feet.R.up, L: base.feet.L.up});
    // The true place on a stage of focal length 1: the figure is mirrored about its anchor.
    d.true = {nx: d.across / d.depth, ny: cam.eye / d.depth, unit: 1 / (d.depth * U)};
  }
  // The foot-hold. From one drawing to the next the foot the walker stands on does not move: the next drawing is
  // put where that foot is. (Right foot planted through drawings 0 to 3 of the cycle, left through 3 to 0; from
  // standing the left is planted first.)
  const footAt = (d, side, at) => [at.nx - at.unit * (d.feet[side].x - VIEW.anchor[0]), at.ny + at.unit * d.feet[side].y];
  const raw = [{nx: drawings[0].true.nx, ny: drawings[0].true.ny}];
  for (let k = 1; k < drawings.length; k += 1) {
    const prev = drawings[k - 1], d = drawings[k];
    if (d.drawing === 'stand') { raw.push({nx: d.true.nx + (raw[k - 1].nx - prev.true.nx), ny: d.true.ny + (raw[k - 1].ny - prev.true.ny)}); continue; }
    const side = prev.drawing === 'stand' ? 'L' : (prev.drawing <= 2 ? 'R' : 'L');
    const held = footAt(prev, side, {...prev.true, ...raw[k - 1]}), free = footAt(d, side, d.true);
    raw.push({nx: d.true.nx + held[0] - free[0], ny: d.true.ny + held[1] - free[1]});
    d.support = side;
  }
  // The hold drifts a little from the true path as a walker crosses the picture (a figure is drawn as seen straight
  // on, and the room's lens widens things toward its edges; far out of the frame the drift is large and nobody sees
  // it). The Lead's rule (18 November): every walk starts and ends exactly on its listed points, so nobody jumps into
  // a station's pose or an eating pose. So the correction is nothing at both ends, and it is made where nobody sees
  // it: each stretch of the walk that shows keeps one correction all the way (no planted foot moves in it), and a
  // drawing out of the frame stands on the path itself.
  //   A stretch that shows from an end of the walk is true at that end. A walk that shows all the way is true at both
  // ends, with the small difference spread along it. Someone who only passes through is true where they cross the
  // camera's line.
  const last = drawings.length - 1, drift = k => ({nx: raw[k].nx - drawings[k].true.nx, ny: raw[k].ny - drawings[k].true.ny});
  // May show: the figure's box, with room for the drift, reaches into the frame. (The frame is as wide on both phones.)
  // The room is the least that leaves no drawing in the frame outside a stretch.
  const reach = d => Math.abs(d.true.nx) - BOX_HALF * d.true.unit;
  const shows = (d, at) => d.depth > NEAREST && Math.abs(at.nx) - BOX_HALF * d.true.unit < FRAME_HALF;
  let shift, slide, ties, places;
  for (const room of [0.04, 0.08, 0.12, 0.18, 0.24, 0.32, 0.45, 0.7, 4]) {
    const mayShow = d => d.depth > NEAREST && reach(d) < FRAME_HALF + room;
    shift = new Array(drawings.length).fill(null);
    slide = {nx: 0, ny: 0};
    ties = [];
    const within = new Array(drawings.length).fill(false);
    for (let from = 0; from <= last; from += 1) {
      if (!mayShow(drawings[from])) { shift[from] = drift(from); continue; }
      let to = from;
      while (to < last && mayShow(drawings[to + 1])) to += 1;
      if (from === 0 && to === last) {
        const end = drift(last);
        for (let k = 0; k <= last; k += 1) shift[k] = {nx: (end.nx * k) / last, ny: (end.ny * k) / last};
        slide.nx = Math.abs(end.nx) / last;
        slide.ny = Math.abs(end.ny) / last;
        ties.push('both ends');
      } else {
        let tie = from;
        if (from === 0) ties.push('its start');
        else if (to === last) { tie = last; ties.push('its end'); }
        else {
          for (let k = from; k <= to; k += 1) if (Math.abs(drawings[k].true.nx) < Math.abs(drawings[tie].true.nx)) tie = k;
          ties.push('where it crosses the middle');
        }
        const at = drift(tie);
        for (let k = from; k <= to; k += 1) shift[k] = at;
      }
      for (let k = from; k <= to; k += 1) within[k] = true;
      from = to;
    }
    places = drawings.map((d, k) => ({nx: raw[k].nx - shift[k].nx, ny: raw[k].ny - shift[k].ny, unit: d.true.unit}));
    if (drawings.every((d, k) => within[k] || !shows(d, places[k]))) break;
  }
  drawings.forEach((d, k) => {
    d.at = places[k];
    // Where the drawn feet are in the room: everything that goes by depth (the order among people and furniture)
    // goes by the drawn feet, not by the listed path.
    d.drawnDepth = cam.eye / d.at.ny;
    d.drawnPoint = cam.roomAt({across: d.at.nx * d.drawnDepth, depth: d.drawnDepth});
    d.inFrame = shows(d, d.at);
    d.key = `${way}-${k}`;
  });
  return {view, id, name: c.sign, way, walk, drawings, count, advance, stride, length: path.length, slide, tied: ties.join(', ') || 'never in the frame'};
}

/**
 * The drawings between a station's pose and a walk: out of the pose to standing (what was held is let go of half way,
 * as the game's own figures switch what a hand holds), then turned on the spot, the short way round, to where the
 * walk begins. Kept short, and only with heads the crew has. Read backwards, the same drawings bring a walker home.
 * What stays at the station (station.stays: Juno's laptop on the cart) is not in these drawings: the page keeps it
 * in its place while the person is away.
 * station: a view's station (views.mjs): {angle, pose, props, heads, stays, spot}. plan: the walk it joins. end: 'start'
 * (leaving along plan) or 'end' (arriving along plan).
 * Returns entries like a plan's, each {kind: 'rise', pose, seen, ..., props, heads, at}.
 */
export function planRise(view, id, station, plan, end = 'start') {
  const c = CREW[id], last = plan.drawings.length - 1, join = plan.drawings[end === 'start' ? 0 : last];
  const base = {kind: 'rise', drawing: 'stand', m: join.m, point: join.point, distance: join.distance, off: join.off, depth: join.depth, across: join.across, eye: join.eye, lamps: join.lamps, true: join.true, at: join.at, inFrame: join.inFrame, drawnDepth: join.drawnDepth, drawnPoint: join.drawnPoint};
  const stand = carriedBy(c, {...STAND}), entries = [];
  const stays = new Set(station.stays ?? []), held = Object.fromEntries(Object.entries(station.props ?? {}).filter(([name]) => !stays.has(name)));
  // Out of the pose: two drawings on the way to standing, seen as the station is seen.
  const standing = dressed(id, stand, station.angle);
  for (const [i, t] of [0.38, 0.76].entries()) {
    const pose = {...between(station.pose, standing, t)};
    if (stays.size && pose.order) pose.order = pose.order.filter(name => !stays.has(name));
    for (const [side, sign] of [['R', 1], ['L', -1]]) { const leg = legTo(pose[`hip${side}`], pose[`a${side}`], sign); pose[`k${side}`] = leg.mid; pose[`a${side}`] = leg.end; }
    entries.push(seenAs({...base, key: `rise-${end}-${i}`, seen: station.angle, pose, props: t < 0.5 ? held : {}, heads: station.heads ?? {}}));
  }
  // The turn: standing, a step of at most 50 degrees a drawing, the short way round.
  const turn = around(join.seen - station.angle), steps = Math.ceil(Math.abs(turn) / 50);
  for (let i = 1; i < steps; i += 1) {
    const seen = around(station.angle + (turn * i) / steps);
    entries.push(seenAs({...base, key: `rise-${end}-t${i}`, seen, pose: dressed(id, stand, seen), props: {}, heads: {}}));
  }
  return end === 'start' ? entries : entries.reverse();
}

/** Where a planned drawing goes on a phone's stage: the feet's point and the scale (stage px). */
export function placeOn(view, phone, at) {
  const st = cameraOf(view).stage(phone);
  return {feet: [st.cx + st.f * at.nx, st.hy + st.f * at.ny], unit: st.f * at.unit};
}

/**
 * Draws one entry of a plan: the figure with the light of that stretch on it, and what it leaves on the deck (the
 * dark under each foot, lighter while that foot is carried, and the shadow its own lamp casts).
 * art: {ref} when the approved head's art is placed once on the page and used from there (the walker's own layer
 * does this). blink: the approved face's lids, 0 open to 1 shut.
 * An entry with front (a list of its parts) has those parts drawn again on their own: what of the figure is in front
 * of something painted nearer than its feet (a hand at the capsule).
 * Returns {figure: {defs, body}, shadow: {defs, body}, front: {defs, body} or null, sk}: in the rig's frame, to go
 * inside VIEW.mirror.
 */
export function drawEntry(id, d, {prefix, art = null, blink = 0, cast = true} = {}) {
  const c = CREW[id], fin = finishAt(d.depth);
  const who = {id, lamps: d.lamps, edge: fin.edge, glow: null, weight: fin.weight};
  const sk0 = skeleton(d.v.pose, d.v.view), lighting = lightingOf(who, sk0, d.v.view);
  const cv = litCanvas(prefix, lighting);
  const sk = drawTurned(cv, c, d.v.pose, d.v.view, {heads: {...TURNED_HEADS, ...CHOSEN_HEADS, ...(d.heads ?? {})}, props: d.props ?? {}, live: true, art, motion: {blink}});
  // The deck: the wide soft pool under the walker, a darker one under each foot where that foot is on the deck.
  const floor = VIEW.anchor[1], G = GROUND, {own} = lampsOf(d.lamps), feet = [d.feet.R, d.feet.L];
  const lo = Math.min(feet[0].x, feet[1].x), hi = Math.max(feet[0].x, feet[1].x), down = (feet[0].y + feet[1].y) / 2;
  const away = own ? Math.sign(Math.sin((own.azimuthDeg * Math.PI) / 180)) : 0;
  let defs = `<radialGradient id="${prefix}-ct"><stop offset="0" stop-color="${G.shadow}" stop-opacity="${G.contact}"/><stop offset="0.42" stop-color="${G.shadow}" stop-opacity="${r2(G.contact * 0.8)}"/><stop offset="0.76" stop-color="${G.shadow}" stop-opacity="${r2(G.contact * 0.32)}"/><stop offset="1" stop-color="${G.shadow}" stop-opacity="0"/></radialGradient>`;
  let body = '';
  if (cast && own) {
    const shape = shapeSeenBy({angle: d.seen, pose: d.v.pose}, c, own, `${prefix}-so`);
    const laid = groundOf({prefix: `${prefix}-g`, feet: [feet[0].x, feet[1].x], top: shape.top, own: {lamp: own, shape: shape.id}, second: null, eyeOverDepth: d.eye / d.depth, mirror: true});
    defs += shape.defs + laid.defs;
    body += laid.parts.cast;
  }
  body += `<ellipse data-rb-contact="wide" cx="${r2((lo + hi) / 2 + away * 6)}" cy="${r2(floor + 3 + down)}" rx="${r2((hi - lo) / 2 + G.spread)}" ry="${G.deep}" fill="url(#${prefix}-ct)"/>`
    + feet.map((f, i) => `<ellipse data-rb-contact="${i === 0 ? 'R' : 'L'}" cx="${r2(f.x)}" cy="${r2(floor + 1.6 + f.y)}" rx="22" ry="6.6" fill="url(#${prefix}-ct)" opacity="${r2(1 - 0.72 * Math.min(1, (f.up ?? 0) / 11))}"/>`).join('');
  let front = null;
  if (d.front && d.front.length) {
    const fv = litCanvas(`${prefix}-f`, lighting);
    drawTurned(fv, c, d.v.pose, d.v.view, {heads: {...TURNED_HEADS, ...CHOSEN_HEADS, ...(d.heads ?? {})}, props: d.props ?? {}, live: false, art, only: d.front});
    front = {defs: fv.defs(), body: fv.layer('body')};
  }
  return {figure: {defs: cv.defs(), body: cv.layer('body')}, shadow: {defs, body}, front, sk};
}
/** One drawing of a walk's plan, by its place in it (drawEntry of plan.drawings[k]). */
export const drawWalkDrawing = (plan, k, opts = {}) => drawEntry(plan.id, plan.drawings[k], {prefix: `rbw-${plan.id}-${plan.way}-${k}`, ...opts});

/** The box a drawn walker fills on a stage, from where their feet are and their scale (stage px): [left, top, right, bottom]. */
export const boxOf = ({feet, unit}) => [feet[0] - 40 * unit, feet[1] - 243 * unit, feet[0] + 40 * unit, feet[1] + 3 * unit];

let mounted = 0;

/**
 * Mounts a walker for a view: one element for the person and one for what they leave on the deck, to be put in the
 * room's depth order by whoever mounts them (a walker's depth changes as they go).
 * Returns {id, name, figure, shadow, plans, prepare(entries, budgetMs), show(entry), hide(), place(phone), placed,
 * hideBehind(spec), keepOnly(entries), forget(), dispose()}. An entry is one drawing of a plan (planWalk's drawings,
 * planRise's). prepare makes drawings ahead and keeps them until keepOnly() or forget() drops them; show puts one up
 * and draws nothing that is already made.
 */
export function mountPathWalker({view, id, phone = PHONES[0], cast = true, document: doc = globalThis.document} = {}) {
  const pre = `rbw-${id}-${(mounted += 1)}`, c = CREW[id];
  const figure = layerOf(doc, 'figure', id), shadow = layerOf(doc, 'shadow', id);
  figure.setAttribute('data-rb-walker', '');
  shadow.setAttribute('data-rb-walker', '');
  // The approved head's art, once: every drawing uses it from here.
  // And what hides them: a mask that takes out of the figure the painted furniture nearer than they are (hideBehind).
  figure.innerHTML = `<defs>${headDrawing.headArt(id, `${pre}-art-${id}`)}<filter id="${pre}-ink" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter><clipPath id="${pre}-near"></clipPath><mask id="${pre}-hide" maskUnits="userSpaceOnUse" x="${VIEW.box[0] - VIEW.box[2]}" y="${VIEW.box[1] - VIEW.box[3]}" width="${3 * VIEW.box[2]}" height="${3 * VIEW.box[3]}"></mask></defs><g></g><g data-rb-over=""></g>`;
  shadow.innerHTML = '<g></g>';
  // The figure's own group, which furniture nearer than the walker is taken out of, and over it the parts of the
  // figure that are in front of that furniture (an entry's front), which nothing is taken out of.
  const over = figure.lastChild, slot = over.previousSibling, under = shadow.lastChild, art = {ref: `${pre}-art`};
  const nearEl = figure.querySelector('clipPath'), maskEl = figure.querySelector('mask');
  let hiding = null, hidingKey = '';
  const plans = {there: planWalk(view, id, 'there'), back: planWalk(view, id, 'back')};
  const made = new Map();
  let onPhone = phone, shown = null, at = null, serial = 0;
  const make = (entry, t = 0) => {
    if (!made.has(entry.key)) made.set(entry.key, drawEntry(id, entry, {prefix: `${pre}-${(serial += 1)}`, art, cast, blink: crewMotion.blinkAt(t, id)}));
    return made.get(entry.key);
  };
  const layers = [shadow, figure];
  // The mask is in the figure's own units, so it is set again whenever the figure is put somewhere.
  const hide = () => {
    const key = hiding && at ? `${at.feet[0].toFixed(2)},${at.feet[1].toFixed(2)},${at.unit.toFixed(4)}|${hiding.key}` : '';
    if (key === hidingKey) return;
    hidingKey = key;
    if (!key) { slot.removeAttribute('mask'); nearEl.textContent = ''; maskEl.textContent = ''; return; }
    const [bx, by, bw, bh] = VIEW.box, [ax, ay] = VIEW.anchor, k = 1 / at.unit;
    nearEl.innerHTML = hiding.outlines.map(o => `<polygon points="${o.map(q => `${r2(q[0])},${r2(q[1])}`).join(' ')}"/>`).join('');
    // The stage's own px inside the figure's units: the painted pieces inside the outlines, and whole shapes drawn
    // elsewhere on the stage (what someone left at a station: {id, feet, unit}, a group in the people's frame).
    maskEl.innerHTML = `<rect x="${bx - bw}" y="${by - bh}" width="${3 * bw}" height="${3 * bh}" fill="#fff"/>`
      + `<g transform="translate(${(ax - at.feet[0] * k).toFixed(3)} ${(ay - at.feet[1] * k).toFixed(3)}) scale(${k.toFixed(5)})"><g clip-path="url(#${pre}-near)">`
      + hiding.pieces.map(q => `<image href="${q.href}" x="${q.left}" y="${q.top}" width="${q.width}" height="${q.height}" preserveAspectRatio="none" filter="url(#${pre}-ink)"/>`).join('') + '</g>'
      + (hiding.shapes ?? []).map(q => `<g transform="translate(${(q.feet[0] - ax * q.unit).toFixed(3)} ${(q.feet[1] - ay * q.unit).toFixed(3)}) scale(${q.unit.toFixed(5)})" filter="url(#${pre}-ink)"><use href="#${q.id}"/></g>`).join('') + '</g>';
    slot.setAttribute('mask', `url(#${pre}-hide)`);
  };
  const put = () => {
    if (!shown) return;
    at = placeOn(view, onPhone, shown.at);
    placeLayers(layers, at);
    hide();
  };
  return {
    id, name: c.sign, view, figure, shadow, plans,
    /**
     * Makes the drawings of these entries that are not made yet: all of them, or as many as fit in budgetMs (one at
     * least). timeOf(entry): the moment it will show at, for the blink. Returns how many are left.
     */
    prepare(entries, budgetMs = Infinity, timeOf = (entry, i) => i * DRAWING_MS) {
      const from = globalThis.performance ? performance.now() : 0;
      let left = 0;
      entries.forEach((entry, i) => {
        if (made.has(entry.key)) return;
        if (globalThis.performance && performance.now() - from > budgetMs) { left += 1; return; }
        make(entry, timeOf(entry, i));
      });
      return left;
    },
    /** Shows one drawing: an entry of a plan. t: the moment of the visit it shows at (ms), for the blink. */
    show(entry, t = 0) {
      if (shown === entry) return;
      const d = make(entry, t);
      slot.innerHTML = `<defs>${d.figure.defs}</defs><g transform="${VIEW.mirror}">${d.figure.body}</g>`;
      over.innerHTML = d.front ? `<defs>${d.front.defs}</defs><g transform="${VIEW.mirror}">${d.front.body}</g>` : '';
      under.innerHTML = `<defs>${d.shadow.defs}</defs><g transform="${VIEW.mirror}">${d.shadow.body}</g>`;
      figure.style.display = 'block';
      shadow.style.display = 'block';
      shown = entry;
      put();
    },
    /** Takes the walker out of the picture (they are at their station, or out of the frame). */
    hide() { figure.style.display = 'none'; shadow.style.display = 'none'; slot.textContent = ''; over.textContent = ''; under.textContent = ''; shown = null; at = null; hiding = null; hide(); },
    /**
     * What hides the walker where they now stand: {key, outlines, pieces}, or null for nothing. outlines: on the
     * stage (px), the outline of each part of the furniture that is nearer the camera than the walker; pieces: the
     * painted layers those parts are in ([{href, left, top, width, height}], as they lie on the stage). The figure
     * is taken out wherever a piece is painted inside an outline. shapes: whole things drawn elsewhere on the stage
     * that also hide the figure ([{id, feet, unit}]: a group of the document, in the people's frame, where it stands).
     * key: a name for this state, so it is set once.
     */
    hideBehind(spec) { hiding = spec && ((spec.outlines.length && spec.pieces.length) || spec.shapes?.length) ? spec : null; hide(); },
    place(toPhone) { onPhone = toPhone; put(); },
    /** Where an entry would stand on the phone's stage, without showing it. */
    placeOf(entry) { return placeOn(view, onPhone, entry.at); },
    get placed() { return at; },
    get shown() { return shown; },
    /** Drops every drawing made: a walk that is over keeps nothing. */
    forget() { made.clear(); },
    /** Drops every drawing made but these entries': a drawing that has been shown is not kept for later. */
    keepOnly(entries) { const keys = new Set(entries.map(e => e.key)); for (const key of [...made.keys()]) if (!keys.has(key)) made.delete(key); },
    made: () => made.size,
    dispose() { for (const svg of layers) svg.remove(); },
  };
}
