// Mounting one of the three people of Mira's view of Room B in a slot of the room.
//
//   const person = mountRoomBPerson({id: 'c1', feet: [63.5, 574], unit: 1.2194});
//   world.append(person.shadow);            // under every piece of furniture
//   world.append(person.figure);            // in the room's depth order
//   if (person.front) world.append(person.front);   // Juno: just above the furniture drawn over her
//   person.play();
//
// One element for a person (figure), one for what the person leaves on the deck (shadow) and, for Juno alone, one
// for her hands and the laptop (front), to go just above the part of her cart that is nearer than she is. Each is an
// SVG placed by the feet's point and the scale, in stage px: the slot never mirrors a person, each is already drawn
// the way Mira sees them. Nothing is drawn again while it runs: a frame sets attributes on the mounted elements.
//
// A person never advances the game and takes no input. It is held (the pose, 0 ms) until play(); it also holds
// itself while any ancestor has data-motion="reduced" or the system asks for reduced motion.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {drawPerson, frameAt, VIEW} from './draw.mjs';
import {MEASURED} from './measured.mjs';

const SVG = 'http://www.w3.org/2000/svg';
let mounted = 0;

// One clock for every mounted person: a single animation frame callback, running only while someone plays.
const playing = new Set();
let tick = 0;
function run(now) {
  tick = 0;
  for (const person of playing) person.step(now);
  if (playing.size) tick = requestAnimationFrame(run);
}
const wake = () => { if (!tick && playing.size) tick = requestAnimationFrame(run); };

/**
 * id: 'c1' (Vega), 'c3' (Lyra) or 'c7' (Juno). feet: the feet's point on the stage, px. unit: stage px for one
 * drawing unit (a standing figure is 239.7 units). prefix: put before every id in the markup; by default each mount
 * gets its own. finish: false mounts the same figure in the crew's plain ink, with no light and no shadow (shadow
 * is then null): for a comparison, not for the room.
 *
 * Returns {id, name, figure, shadow, front, place, boxes, at, play, hold, suspend, resume, dispose}.
 */
export function mountRoomBPerson({id, feet, unit, prefix = null, finish = true, document: doc = globalThis.document} = {}) {
  const drawn = drawPerson(id, {prefix: prefix ?? `rb-${id}-${(mounted += 1)}`, live: true, finish});
  const layer = (part, kind) => {
    if (!part) return null;
    const svg = doc.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', VIEW.box.join(' '));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('data-rb-person', id);
    svg.setAttribute('data-rb-layer', kind);
    svg.style.cssText = 'position:absolute;display:block;overflow:visible;pointer-events:none;max-width:none;max-height:none';
    svg.innerHTML = `<defs>${part.defs}</defs><g transform="${VIEW.mirror}">${part.body}</g>`;
    return svg;
  };
  const figure = layer(drawn.figure, 'figure'), shadow = layer(drawn.shadow, 'shadow'), front = layer(drawn.front, 'front');
  const layers = [shadow, figure, front].filter(Boolean), roots = [figure, front].filter(Boolean);

  let at = {feet: [0, 0], unit: 1};
  /** Puts the person at a feet point and scale (stage px): every layer has the same box. */
  function place({feet: f, unit: u}) {
    at = {feet: [f[0], f[1]], unit: u};
    const [bx, by, bw, bh] = VIEW.box, [ax, ay] = VIEW.anchor;
    // The drawing is mirrored about the anchor, and the box has the anchor in its middle, so the box does not move.
    const left = f[0] - (ax - bx) * u, top = f[1] - (ay - by) * u;
    for (const svg of layers) {
      svg.style.left = `${left.toFixed(2)}px`;
      svg.style.top = `${top.toFixed(2)}px`;
      svg.style.width = `${(bw * u).toFixed(2)}px`;
      svg.style.height = `${(bh * u).toFixed(2)}px`;
    }
  }
  place({feet, unit});

  /**
   * The person's boxes on the stage, px, in the held pose: {feet, figure, head, face}. Each box is [left, top, right,
   * bottom]. face is the part of the head where the face shows, or null when none does (Lyra, seen from behind).
   * They are measured from the drawing itself when the module is built (measured.mjs), not from the slot.
   */
  function boxes() {
    const m = MEASURED[id], on = box => (box ? [at.feet[0] + box[0] * at.unit, at.feet[1] + box[1] * at.unit, at.feet[0] + box[2] * at.unit, at.feet[1] + box[3] * at.unit] : null);
    return {feet: at.feet.slice(), figure: on(m.figure), head: on(m.head), face: on(m.face)};
  }

  // The elements a frame sets, found once.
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
  /** Shows the moment t ms (0 is the held pose). The same moment is the same picture every time. */
  function show(t, moving = true) {
    const frame = frameAt(drawn, t, {moving});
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
      // Held while the room asks for reduced motion, or the system does: the pose, and nothing moves.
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
    id, name: drawn.name, figure, shadow, front, place, boxes,
    /** Shows one moment and stays there (ms; 0 is the held pose). For a check or a capture. */
    at(t = 0) { state.wanted = false; sync(); state.clock = t; state.held = t === 0; show(t, t !== 0); },
    /** Runs the live motion from where it is. */
    play() { state.wanted = true; sync(); },
    /** Goes back to the held pose and stays there. */
    hold() { state.wanted = false; sync(); state.clock = 0; state.held = true; show(0, false); },
    /** Stops the clock where it is (the screen is covered or away); resume() goes on from there. */
    suspend() { state.suspended = true; sync(); },
    resume() { state.suspended = false; sync(); },
    /** Stops, and takes the person's elements out of the document. */
    dispose() { state.disposed = true; sync(); for (const svg of layers) svg.remove(); },
  };
}

/** The crew's ids of the three, far to near from Mira's place: the order the room draws them in. */
export {PEOPLE_ORDER} from './poses.mjs';
