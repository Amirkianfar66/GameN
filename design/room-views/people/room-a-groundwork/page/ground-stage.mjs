// Room A groundwork: a neutral stage for one person of Room A in one view, at a phone's stage size. No room picture
// exists yet, so the room here is plain: a floor, two walls, and the furniture the pose works at blocked in as boxes
// from the plan's measures (the desk and its monitors, the open hatch with its lid and the toolbox, the capsule on
// the wall), each put where the view's camera sees it. The person is the people module's own drawing, mounted as
// Room B's page mounts a person at a station; a walk uses the module's own walker.
// A stage never advances anything and takes no input. Nothing here is in the repository.

import {cameraOf, PHONES, moved} from './people/room-b-views/camera.mjs';
import {mountStation, drawStation, layerOf, placeLayers} from './people/room-b-views/station.mjs';
import {mountPathWalker, planRise, boxOf, DRAWING_MS} from './people/room-b-views/walker.mjs';
import {VIEW} from './people/room-b-people/draw.mjs';
import {UNITS_PER_METRE as U} from './people/room-b-people/turn.mjs';
import {STATIONS_A, SEEN_IN, CHAIR, CHAIR_OUT} from './people/room-a-views/stations-a.mjs';
import {VISITS} from './people/room-a-views/visits-a.mjs';
import {mountOverlay, OVERLAY_RULES, NUDGE} from './overlay.mjs';
import {MEASURED_A} from './measured-a.mjs';

export {PHONES, STATIONS_A, SEEN_IN, DRAWING_MS};
const SVG = 'http://www.w3.org/2000/svg';
const f1 = n => n.toFixed(1);

/** The plain room: its tones are no room's. */
const TONE = Object.freeze({wall: '#3F2D4E', wallFar: '#46334F', floor: '#56425F', line: '#2A1D36', top: '#8C809D', front: '#6F6384', side: '#5C5171', edge: '#241A30', hole: '#191021', holeWall: '#2E2139', holeWallLit: '#3A2B46', screen: '#7FB8C4', guide: '#FFD27A'});
/**
 * The plan's furniture, room metres (x east, z north, y up): [x0, x1, z0, z1, y0, y1] for a box. These are stand-ins
 * from the plan's measures, to show where the pose's hands and feet go; the room's own pictures replace them.
 */
export const STAND_INS = Object.freeze({
  desk: Object.freeze({boxes: [[-1.66, -0.36, 1.45, 2.0, 0.7, 0.74], [-1.66, -1.6, 1.5, 1.98, 0, 0.7], [-0.42, -0.36, 1.5, 1.98, 0, 0.7], [-1.6, -0.42, 1.94, 1.98, 0.1, 0.7]], foot: [[-1.66, 1.45], [-0.36, 1.45], [-0.36, 2.0], [-1.66, 2.0]]}),
  monitors: Object.freeze({boxes: [[-1.46, -1.04, 1.8, 1.83, 0.86, 1.16], [-1.27, -1.23, 1.82, 1.86, 0.74, 0.88], [-0.98, -0.56, 1.8, 1.83, 0.86, 1.16], [-0.79, -0.75, 1.82, 1.86, 0.74, 0.88]], screens: [[-1.44, -1.06, 0.88, 1.14, 1.8], [-0.96, -0.58, 0.88, 1.14, 1.8]], foot: [[-1.46, 1.8], [-0.56, 1.8], [-0.56, 1.86], [-1.46, 1.86]]}),
  toolbox: Object.freeze({boxes: [[-0.12, 0.08, 0.8, 1.16, 0, 0.2]], foot: [[-0.12, 0.8], [0.08, 0.8], [0.08, 1.16], [-0.12, 1.16]]}),
  // The hatch's lid is 0.48 m long and raised 80 degrees (sheet RA-A version 4; 0.6 m before it): 0.47 m high, here upright.
  lid: Object.freeze({boxes: [[1.13, 1.17, 0.65, 1.15, 0, 0.47]], foot: [[1.13, 0.65], [1.17, 0.65], [1.17, 1.15], [1.13, 1.15]]}),
  capsule: Object.freeze({boxes: [[1.78, 2.0, 0.89, 1.21, 1.0, 1.55]], foot: [[1.78, 0.89], [2.0, 0.89], [2.0, 1.21], [1.78, 1.21]]}),
});
/** The open hatch: a hole in the deck. */
export const HATCH = Object.freeze({x0: 0.13, x1: 1.13, z0: 0.65, z1: 1.15, deep: 0.55});
const ROOM = Object.freeze({half: 2.0, high: 3.0});
/**
 * What lies over the stage: the room's label and controls, and the name tags. The styles are Room B's page's own,
 * as they are; the words on the label and the controls are stand-ins for Room A's.
 */
const OVERLAY_WORDS = Object.freeze({label: 'ROOM A', board: 'Other rooms on the Board', control: 'Windows · 1'});
const OVERLAY_CSS = `
.ground-overlay { position: absolute; inset: 0; pointer-events: none; --k: 1; z-index: 800; }
.ground-overlay .label { position: absolute; left: 12px; top: 10px; background: #F1B84B; border: 2px solid #10141C; transform: skewX(-9deg) rotate(-1.4deg); font: 800 calc(15px * var(--k))/1 "Arial Narrow", Arial, sans-serif; letter-spacing: 1px; color: #10141C; padding: calc(4px * var(--k)) calc(14px * var(--k)); }
.ground-overlay .you { position: absolute; right: 8px; top: 12px; background: rgba(12,15,22,.86); color: rgba(244,235,221,.85); font: 600 calc(11px * var(--k))/1.3 var(--f-body, Inter, system-ui, sans-serif); padding: calc(3px * var(--k)) calc(8px * var(--k)); border-radius: calc(10px * var(--k)); white-space: nowrap; }
.ground-overlay .chip { position: absolute; bottom: 84px; left: 50%; transform: translateX(-50%); height: 32px; box-sizing: border-box; padding: 0 calc(14px * var(--k)); border-radius: 16px; background: rgba(12,15,22,.86); border: 1px dashed rgba(244,235,221,.4); color: #F4EBDD; font: 600 calc(13px * var(--k))/30px var(--f-body, Inter, system-ui, sans-serif); white-space: nowrap; }
.ground-overlay .control { position: absolute; bottom: 32px; left: 50%; transform: translateX(-50%); height: 44px; padding: 0 calc(30px * var(--k)); border-radius: 22px; background: #F4EBDD; color: #10141C; font: 600 calc(15px * var(--k))/44px var(--f-body, Inter, system-ui, sans-serif); white-space: nowrap; }
.ground-overlay .tag { position: absolute; left: 0; top: 0; display: inline-flex; align-items: center; gap: calc(5px * var(--k)); height: calc(26px * var(--k)); box-sizing: border-box; padding: 0 calc(10px * var(--k)) 0 calc(3px * var(--k)); border-radius: 999px; background: rgba(12,15,22,.86); border: 1.5px solid rgba(244,235,221,.28); color: #F4EBDD; font: 600 calc(13px * var(--k))/1 var(--f-body, Inter, system-ui, sans-serif); white-space: nowrap; }
.ground-overlay .tag .n { width: calc(20px * var(--k)); height: calc(20px * var(--k)); border-radius: 50%; background: #F4EBDD; color: #10141C; display: grid; place-items: center; font: 800 calc(12px * var(--k))/1 var(--f-body, Inter, system-ui, sans-serif); }
.ground-overlay .press { position: absolute; box-sizing: border-box; border: 1.5px dashed #00E5FF; opacity: 0.85; }
`;
function overlayStyle(doc) {
  if (doc.getElementById('ground-overlay-style')) return;
  const style = doc.createElement('style');
  style.id = 'ground-overlay-style';
  style.textContent = OVERLAY_CSS;
  doc.head.append(style);
}

// ---------- The camera's own space, so a shape that passes the camera is cut and not turned inside out ----------

function projector(cam, phone) {
  const st = cam.stage(phone);
  /** A room point [x, y up, z] in the camera's space: [across, up from the eye, depth]. */
  const space = ([x, y, z]) => { const s = cam.seen([x, z]); return [s.across, y - cam.eye, s.depth]; };
  const flat = ([a, h, d]) => [st.cx + (st.f * a) / d, st.hy - (st.f * h) / d];
  const NEAR = 0.12;
  /** A polygon of room points on the stage, cut where it passes the camera; null if none of it is in front. */
  const poly = points => {
    const pts = points.map(space), out = [];
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    return out.length >= 3 ? out.map(flat) : null;
  };
  return {st, poly, point: p => flat(space(p)), depth: p => space(p)[2]};
}
const d = pts => `M${pts.map(p => `${f1(p[0])} ${f1(p[1])}`).join('L')}Z`;

/** A box's faces the camera sees, far to near, as paths. */
function boxPaths(pr, cam, [x0, x1, z0, z1, y0, y1]) {
  const at = [cam.at[0], cam.eye, cam.at[1]];
  const faces = [
    {n: [0, 1, 0], pts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], tone: TONE.top},
    {n: [0, -1, 0], pts: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], tone: TONE.side},
    {n: [-1, 0, 0], pts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], tone: TONE.side},
    {n: [1, 0, 0], pts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], tone: TONE.side},
    {n: [0, 0, -1], pts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], tone: TONE.front},
    {n: [0, 0, 1], pts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], tone: TONE.front},
  ];
  const seen = [];
  for (const face of faces) {
    const c = face.pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
    if (face.n[0] * (at[0] - c[0]) + face.n[1] * (at[1] - c[1]) + face.n[2] * (at[2] - c[2]) <= 0) continue;
    const flat = pr.poly(face.pts);
    if (flat) seen.push({far: Math.hypot(at[0] - c[0], at[1] - c[1], at[2] - c[2]), path: `<path d="${d(flat)}" fill="${face.tone}" stroke="${TONE.edge}" stroke-width="1" stroke-linejoin="round"/>`});
  }
  return seen.sort((p, q) => q.far - p.far).map(face => face.path).join('');
}

const svgAt = (doc, st, name) => {
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${st.width} ${st.height}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('data-ground', name);
  svg.style.cssText = `position:absolute;left:0;top:0;width:${st.width}px;height:${st.height}px;display:block;overflow:hidden;pointer-events:none`;
  return svg;
};

/** The floor, the walls and the open hatch: everything that is under every person. */
function roomMarkup(pr, cam, {hatch}) {
  const h = ROOM.half, floor = pr.poly([[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h]]);
  let out = `<rect width="${pr.st.width}" height="${pr.st.height}" fill="${TONE.wall}"/>`;
  // The walls the camera looks at: each from the deck to the ceiling.
  for (const [a, b] of [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]]]) {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (mid[0] * (cam.at[0] - mid[0]) + mid[1] * (cam.at[1] - mid[1]) >= 0) continue;   // a wall behind the camera's own side
    const wall = pr.poly([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], ROOM.high, b[1]], [a[0], ROOM.high, a[1]]]);
    if (wall) out += `<path d="${d(wall)}" fill="${TONE.wallFar}" stroke="${TONE.line}" stroke-width="1"/>`;
  }
  if (floor) out += `<path d="${d(floor)}" fill="${TONE.floor}" stroke="${TONE.line}" stroke-width="1"/>`;
  // Deck seams every half metre, faint: so a place on the deck can be read.
  let seams = '';
  for (let k = -3; k <= 3; k += 1) {
    const a = pr.poly([[-h, 0, k * 0.5], [h, 0, k * 0.5], [h, 0, k * 0.5 + 0.001]]), b = pr.poly([[k * 0.5, 0, -h], [k * 0.5, 0, h], [k * 0.5 + 0.001, 0, h]]);
    if (a) seams += `<path d="${d(a)}"/>`;
    if (b) seams += `<path d="${d(b)}"/>`;
  }
  out += `<g fill="none" stroke="${TONE.line}" stroke-width="0.7" opacity="0.4">${seams}</g>`;
  if (hatch) {
    const {x0, x1, z0, z1, deep} = HATCH, rim = pr.poly([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]]);
    if (rim) {
      const id = `hatch-${cam.view}-${pr.st.width}`;
      out += `<clipPath id="${id}"><path d="${d(rim)}"/></clipPath><path d="${d(rim)}" fill="${TONE.hole}"/><g clip-path="url(#${id})">`;
      // The inside walls: the ones that face the camera.
      for (const [a, b, n, tone] of [[[x0, z1], [x1, z1], [0, -1], TONE.holeWallLit], [[x0, z0], [x1, z0], [0, 1], TONE.holeWall], [[x0, z0], [x0, z1], [1, 0], TONE.holeWall], [[x1, z0], [x1, z1], [-1, 0], TONE.holeWallLit]]) {
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (n[0] * (cam.at[0] - mid[0]) + n[1] * (cam.at[1] - mid[1]) <= 0) continue;
        const wall = pr.poly([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], -deep, b[1]], [a[0], -deep, a[1]]]);
        if (wall) out += `<path d="${d(wall)}" fill="${tone}" stroke="${TONE.edge}" stroke-width="0.8"/>`;
      }
      out += `</g><path d="${d(rim)}" fill="none" stroke="${TONE.edge}" stroke-width="1.6" stroke-linejoin="round"/>`;
    }
  }
  return out;
}

/** A stand-in piece as markup. */
function pieceMarkup(pr, cam, piece) {
  let out = piece.boxes.map(box => ({box, far: Math.hypot(cam.at[0] - (box[0] + box[1]) / 2, cam.at[1] - (box[2] + box[3]) / 2)})).sort((p, q) => q.far - p.far).map(({box}) => boxPaths(pr, cam, box)).join('');
  for (const [x0, x1, y0, y1, z] of piece.screens ?? []) {
    if (cam.at[1] >= z) continue;   // the screens face south: the camera sees them from the south
    const flat = pr.poly([[x0, y0, z - 0.002], [x1, y0, z - 0.002], [x1, y1, z - 0.002], [x0, y1, z - 0.002]]);
    if (flat) out += `<path d="${d(flat)}" fill="${TONE.screen}" opacity="0.85"/>`;
  }
  return out;
}

// ---------- What is in front of what, on the deck ----------

const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
/** How far along the line from the camera to a deck point a footprint is met first: under 1 means before the point. */
function metBefore(from, to, foot) {
  const r = [to[0] - from[0], to[1] - from[1]];
  let first = Infinity;
  for (let i = 0; i < foot.length; i += 1) {
    const a = foot[i], b = foot[(i + 1) % foot.length], s = [b[0] - a[0], b[1] - a[1]], den = cross2(r, s);
    if (Math.abs(den) < 1e-9) continue;
    const t = cross2([a[0] - from[0], a[1] - from[1]], s) / den, u = cross2([a[0] - from[0], a[1] - from[1]], r) / den;
    if (u >= 0 && u <= 1 && t > 0) first = Math.min(first, t);
  }
  return first;
}
/** Is a footprint in front of someone standing at a deck point, as the camera sees them (they are about 0.5 m across)? */
export function inFrontOf(cam, foot, point, half = 0.24) {
  const way = [point[0] - cam.at[0], point[1] - cam.at[1]], l = Math.hypot(way[0], way[1]) || 1, side = [way[1] / l, -way[0] / l];
  return [-1, 0, 1].some(k => metBefore(cam.at, [point[0] + side[0] * half * k, point[1] + side[1] * half * k], foot) < 0.999);
}

/** A deck point of the body's frame (X to the person's right, Z ahead; drawing units) in the room. */
export const roomOf = (station, [X, Z]) => moved(moved(station.spot, station.faces, Z / U), station.faces + 90, X / U);

// ---------- The stage ----------

let serial = 0;

/**
 * Mounts a neutral stage. host: an element. view: 'A' to 'D'. id: 'c3' (Lyra) or 'c1' (Vega). phone: one of PHONES.
 * Returns {el, view, id, phone, station, person, walker, frames, setPhone(phone), play(), hold(), suspend(),
 * resume(), dispose(), visit({onEnd, onFrame}), showFrame(i), showAway(), showHome(), guides(on), tags(on), tagState(),
 * placeOf(), keptPoint(name)}.
 *   play / hold: the person's work, as a mounted station has it (held under reduced motion).
 *   visit: the person gets up, walks the view's provisional path to the capsule's standing place, waits a moment,
 *     walks back and settles. It plays once and ends at home; under reduced motion it does not play.
 *   showFrame(i): one drawing of that visit, held (for a check or a picture). showAway(): the station as it is left.
 */
export function mountGround(host, {view, id, phone = PHONES[0], document: doc = globalThis.document} = {}) {
  const station = STATIONS_A[view]?.[id];
  if (!station) throw new Error(`No station for ${id} in view ${view}`);
  const cam = cameraOf(view), tag = `ga${(serial += 1)}`;
  const el = doc.createElement('div');
  el.className = 'ground-stage';
  el.setAttribute('data-ground-stage', `${view}-${id}`);
  el.style.cssText = 'position:relative;overflow:hidden;contain:layout paint';
  host.append(el);

  const isLyra = id === 'c3';
  const pieceNames = isLyra ? ['toolbox', 'lid', 'capsule'] : ['desk', 'monitors', 'keyboard', 'toolbox', 'lid', 'capsule'];
  // The keyboard is where Vega's hands are: on the desk's near edge, in front of the spot the view has Vega at.
  const [sx] = station.spot, keyboard = {boxes: [[sx - 0.3, sx + 0.14, 1.47, 1.6, 0.74, 0.755]], foot: [[sx - 0.3, 1.47], [sx + 0.14, 1.47], [sx + 0.14, 1.6], [sx - 0.3, 1.6]], follows: 'c1'};
  const room = svgAt(doc, cam.stage(phone), 'room'), pieces = pieceNames.map(name => ({name, piece: name === 'keyboard' ? keyboard : STAND_INS[name], svg: svgAt(doc, cam.stage(phone), name)}));
  const guide = svgAt(doc, cam.stage(phone), 'guide');
  guide.style.display = 'none';

  // The person at the station, and what the station keeps while they are away.
  const person = mountStation({who: station, feet: [0, 0], unit: 1, prefix: `${tag}-st`, document: doc});
  const kept = [];
  const keptLayer = (name, set, order) => {
    const drawn = drawStation({...station, pose: {...station.pose, ...set, order}}, {prefix: `${tag}-k${kept.length}`, live: false, only: order});
    const svg = layerOf(doc, 'kept', id);
    svg.innerHTML = `<defs>${drawn.figure.defs}</defs><g transform="${VIEW.mirror}">${drawn.figure.body}</g>`;
    svg.style.display = 'none';
    kept.push({name, svg, set});
    return svg;
  };
  if (station.away) {
    for (const [k, set] of (station.away.leaving ?? []).entries()) keptLayer(`leaving-${k}`, set, station.away.order);
    keptLayer('away', station.away.set ?? {}, station.away.order);
  }
  const walker = mountPathWalker({view, id, phone, document: doc});
  walker.hide();
  overlayStyle(doc);
  const ov = doc.createElement('div');
  ov.className = 'ground-overlay';
  el.append(room, ...pieces.map(p => p.svg), ...kept.map(k => k.svg), person.shadow, walker.shadow, person.figure, ...(person.front ? [person.front] : []), walker.figure, guide, ov);
  person.shadow.style.zIndex = '2';
  walker.shadow.style.zIndex = '2';
  room.style.zIndex = '0';
  guide.style.zIndex = '900';

  // The visit: frames of a twelfth of a second.
  const {there, back} = walker.plans, frames = [];
  const push = (part, entry) => frames.push({part, entry});
  for (let i = 0; i < 3; i += 1) push('stop', null);
  for (const entry of planRise(view, id, station, there, 'start')) push('rise', entry);
  for (const entry of there.drawings) push('there', entry);
  for (let i = 0; i < 10; i += 1) push('at', there.drawings[there.drawings.length - 1]);
  for (const entry of back.drawings) push('back', entry);
  for (const entry of planRise(view, id, station, back, 'end')) push('settle', entry);
  for (let i = 0; i < 2; i += 1) push('stop', null);
  const entries = [...new Set(frames.map(f => f.entry).filter(Boolean))];

  /** Which kept drawing shows with a frame: none while the person is at the station (it is in their own drawing). */
  const keptFor = frame => {
    if (!station.away || !frame || !frame.entry) return null;
    const key = frame.entry.key ?? '', leaving = /^rise-(start|end)-(\d)$/.exec(key);
    if (leaving && station.away.leaving) return `leaving-${leaving[2]}`;
    // What was held is let go of half way through the rise: until then it is in the person's own drawing.
    if (leaving && !station.away.leaving) return leaving[2] === '0' ? null : 'away';
    return 'away';
  };
  /** Where a kept thing stands in the room: the chair's column where it has rolled to; anything else, the spot. */
  const keptPoint = name => {
    const set = kept.find(k => k.name === name)?.set, roll = set?.chair?.roll;
    return roll ? roomOf(station, [CHAIR.column[0] + roll[0], CHAIR.column[1] + roll[1]]) : station.spot;
  };

  // The tags. One person of the view is on this stage, so one tag is: the others of the view are not drawn here.
  const V = VISITS.views[view], me = {id, num: V.people[id].num, name: station.name}, measured = MEASURED_A[view][id];
  const tagged = {id: me.id, num: me.num, name: me.name, walking: false, boxes: null};
  let overlay = null, tagsOn = true;
  /** The person's boxes on the stage (px), from the measured drawing: the figure, the head, and the feet's point. */
  const boxesOn = next => { const at = cam.feetOn(next, station.spot), on = b => [at.feet[0] + b[0] * at.unit, at.feet[1] + b[1] * at.unit, at.feet[0] + b[2] * at.unit, at.feet[1] + b[3] * at.unit]; return {feet: at.feet, figure: on(measured.figure), head: on(measured.head)}; };
  let onPhone = null, state = {mode: 'home', frame: null};
  /** Puts everything in order for where the person (or their walker) now is. */
  function order() {
    const frame = state.frame, away = state.mode === 'away' || (frame && frame.entry);
    const where = frame?.entry ? (frame.entry.drawnPoint ?? frame.entry.point) : station.spot;
    const keptName = state.mode === 'away' ? 'away' : keptFor(frame);
    for (const k of kept) k.svg.style.display = k.name === keptName ? 'block' : 'none';
    for (const layer of [person.figure, person.shadow, person.front].filter(Boolean)) layer.style.display = away ? 'none' : 'block';
    // The stand-ins: in front of the person where the camera meets them first.
    for (const p of pieces) {
      const follows = p.piece.follows === id && !away;   // what the person's hands are on is under the hands
      p.svg.style.zIndex = !follows && inFrontOf(cam, p.piece.foot, where) ? '300' : '50';
    }
    // The chair and the person are about as large as each other: the one nearer the camera is in front.
    const far = p => Math.hypot(p[0] - cam.at[0], p[1] - cam.at[1]), chair = keptName && station.seated ? far(keptPoint(keptName)) < far(where) : false;
    for (const k of kept) k.svg.style.zIndex = station.seated ? (chair ? '220' : '90') : '3';
    person.figure.style.zIndex = '100';
    if (person.front) person.front.style.zIndex = '110';
    walker.figure.style.zIndex = '100';
    // The tags: the person's own at the station, or the walker's, which follows them (a chip when they are out of the frame).
    if (overlay) {
      if (tagged.walking !== Boolean(away)) { tagged.walking = Boolean(away); overlay.rebuild(); }
      const placed = frame?.entry ? walker.placed : null;
      overlay.update(away ? [{...me, box: placed ? boxOf(placed) : null, feet: placed ? placed.feet : null}] : []);
    }
  }
  function setPhone(next) {
    onPhone = next;
    const pr = projector(cam, next), st = pr.st;
    el.style.width = `${st.width}px`;
    el.style.height = `${st.height}px`;
    for (const svg of [room, guide, ...pieces.map(p => p.svg)]) { svg.setAttribute('viewBox', `0 0 ${st.width} ${st.height}`); svg.style.width = `${st.width}px`; svg.style.height = `${st.height}px`; }
    room.innerHTML = roomMarkup(pr, cam, {hatch: true});
    for (const p of pieces) p.svg.innerHTML = pieceMarkup(pr, cam, p.piece);
    const at = cam.feetOn(next, station.spot);
    person.place(at);
    placeLayers(kept.map(k => k.svg), at);
    walker.place(next);
    // The overlay is laid out for this stage's size.
    if (overlay) overlay.dispose();
    tagged.boxes = () => boxesOn(next);
    tagged.walking = false;
    overlay = mountOverlay({ov, stage: el, P: {W: st.width, SH: st.height}, you: {id: V.viewer, num: V.viewerNum, name: V.viewerName}, away: {id: V.outOfView, num: V.outOfViewNum, name: V.outOfViewName}, people: [tagged], words: OVERLAY_WORDS});
    ov.style.display = tagsOn ? 'block' : 'none';
    // The guide: the stage's frame, the spot, and a band 0.75 m across at the spot, as the camera sees it.
    const half = (0.375 * st.f) / at.depth;
    guide.innerHTML = `<rect x="0.5" y="0.5" width="${st.width - 1}" height="${st.height - 1}" fill="none" stroke="${TONE.guide}" stroke-width="1"/>`
      + `<path d="M${f1(at.feet[0] - half)} ${f1(at.feet[1] + 6)}V${f1(at.feet[1] - 170 * at.unit)}M${f1(at.feet[0] + half)} ${f1(at.feet[1] + 6)}V${f1(at.feet[1] - 170 * at.unit)}" stroke="${TONE.guide}" stroke-width="1" stroke-dasharray="4 3" fill="none"/>`
      + `<path d="M${f1(at.feet[0] - 5)} ${f1(at.feet[1])}H${f1(at.feet[0] + 5)}M${f1(at.feet[0])} ${f1(at.feet[1] - 5)}V${f1(at.feet[1] + 5)}" stroke="${TONE.guide}" stroke-width="1.2"/>`;
    order();
  }
  setPhone(phone);

  const reduce = globalThis.matchMedia ? globalThis.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => Boolean((reduce && reduce.matches) || el.closest('[data-motion="reduced"]'));
  let raf = 0, wanted = false, suspended = false, disposed = false, visiting = null;
  function show(i) {
    const frame = frames[Math.max(0, Math.min(frames.length - 1, i))];
    state = {mode: 'visit', frame};
    if (frame.entry) walker.show(frame.entry, i * DRAWING_MS); else walker.hide();
    order();
    return frame;
  }
  function home() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    visiting = null;
    walker.hide();
    state = {mode: 'home', frame: null};
    order();
    if (wanted && !suspended) person.play(); else person.hold();
  }
  return {
    el, view, id, station, person, walker, frames, entries, cam,
    get phone() { return onPhone; },
    setPhone,
    play() { wanted = true; if (!visiting && !suspended) person.play(); },
    hold() { wanted = false; person.hold(); },
    suspend() { if (suspended) return; suspended = true; person.suspend(); if (visiting) visiting.pause(); if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    resume() { if (!suspended) return; suspended = false; person.resume(); if (visiting) { visiting.unpause(); visiting.tick(); } else if (wanted) person.play(); },
    dispose() { disposed = true; if (raf) cancelAnimationFrame(raf); if (overlay) overlay.dispose(); person.dispose(); walker.dispose(); el.remove(); },
    /** One drawing of the visit, held. */
    showFrame(i) { if (raf) cancelAnimationFrame(raf); raf = 0; visiting = null; person.hold(); return show(i); },
    /** The station as it is left: nobody there, the kept things where they stay. */
    showAway() { if (raf) cancelAnimationFrame(raf); raf = 0; visiting = null; walker.hide(); person.hold(); state = {mode: 'away', frame: null}; order(); },
    showHome: home,
    guides(on) { guide.style.display = on ? 'block' : 'none'; },
    /** Shows or hides the tags and the room's controls. */
    tags(on) { tagsOn = Boolean(on); ov.style.display = tagsOn ? 'block' : 'none'; },
    /**
     * For a check: where the tags now are, and what the overlay's own checks say. where: 'at the feet', 'nudged' (by
     * at most NUDGE px from the feet) or 'the accepted place' (where the accepted layout puts it).
     */
    tagState() {
      const m = overlay.measure(), R = OVERLAY_RULES, st = cam.stage(onPhone), b = boxesOn(onPhone);
      const tags = m.tags.map(t => { const w = t.box[2] - t.box[0], h = t.box[3] - t.box[1], left = Math.max(R.pad, Math.min(st.width - R.pad - w, b.feet[0] - w / 2)), top = Math.max(R.pad, Math.min(st.height - R.pad - h, st.height - R.footClear, b.figure[3] + 3 + 2 - R.lift));
        const atFeet = Math.abs(t.box[0] - left) < 0.01 && Math.abs(t.box[1] - top) < 0.01;
        return {id: t.id, box: t.box, where: atFeet ? 'at the feet' : t.nudged ? 'nudged' : 'the accepted place', nudged: t.nudged, whole: t.box[0] >= 0 && t.box[1] >= 0 && t.box[2] <= st.width && t.box[3] <= st.height, feetPlace: [left, top]}; });
      // The person's press area is their figure's box on the stage, cut clear of the room's controls (the overlay's rule).
      const mine = m.press.find(q => q.id === id && !q.walker && !q.chip), on = [Math.max(0, b.figure[0]), Math.max(0, b.figure[1]), Math.min(st.width, b.figure[2]), Math.min(st.height, b.figure[3])];
      const cut = mine ? mine.box.some((v, i) => Math.abs(v - on[i]) > 0.01) : false;
      return {tags, walkerTags: m.walkerTags.map(t => ({id: t.id, box: t.box, moved: t.moved})), chips: m.chips.map(c => ({id: c.id, chip: c.chip})), press: m.press, pressOfPerson: mine ? {box: mine.box, figureOnStage: on, cutByControls: cut} : null, issues: m.issues, nudgeMost: NUDGE, figure: b.figure, head: b.head};
    },
    /** Plays the visit once. A visit never advances anything; under reduced motion it does not play. */
    visit({onEnd = null, onFrame = null} = {}) {
      if (disposed || reduced()) { if (onEnd) onEnd(false); return false; }
      if (raf) cancelAnimationFrame(raf);
      person.hold();
      walker.prepare(entries, 60);
      // The visit's own clock: it stops while the stage is suspended, so a visit picks up where it was, and one that
      // is started while the stage is suspended begins at its first drawing when the stage is resumed.
      let from = performance.now(), pausedAt = suspended ? from : null, last = -1;
      const tick = () => {
        raf = 0;
        if (disposed || suspended) return;
        if (reduced()) { home(); if (onEnd) onEnd(false); return; }
        const i = Math.floor((performance.now() - from) / DRAWING_MS);
        if (i >= frames.length) { home(); if (onEnd) onEnd(true); return; }
        if (i !== last) { last = i; const frame = show(i); walker.prepare(entries, 6); if (onFrame) onFrame(i, frame); }
        raf = requestAnimationFrame(tick);
      };
      visiting = {tick, pause() { pausedAt = performance.now(); }, unpause() { if (pausedAt !== null) { from += performance.now() - pausedAt; pausedAt = null; } }};
      tick();
      return true;
    },
    /** For a check: the stage's own measures. */
    placeOf: () => cam.feetOn(onPhone, station.spot),
    keptPoint,
  };
}
