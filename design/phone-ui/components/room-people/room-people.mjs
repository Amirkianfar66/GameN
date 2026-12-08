// Room people: the crew at a painted room's places, drawn in the room scene's slots by the accepted Room B code
// (the page "Room B · all five views", 1795033977-0ba3, accepted by the owner on 18 November 2026; kept on #335 under
// design/room-views/people/room-b). Runtime source, Designer's (the owner, 14 and 15 November 2026: Designer builds
// each visual component once, in design/; the game and the preview use it as it is). The room scene imports it and
// drives it; Frontend passes nothing new.
//
// What it draws: each person at their place in the view, in the place's pose, props and finish, with the character's
// own figure. The accepted cast at their own places is mounted with the accepted page's own calls: view A's with the
// accepted module's (room-b-people/mount.mjs), the other views' with the stations' (room-b-views/station.mjs). Any
// other character at a place takes the place's station with the character's own figure and head: a turned head where
// the character has one for the angle, else the character's own approved head for it (the head rule, the Lead, 6
// December 2026). The shadow goes in the place's `floor` slot, the body in `body`, and the part the view's occlusion
// draws again over nearer furniture in `front`. Someone eliminated is not drawn; someone injured keeps the standing
// pose (the scene's tag reads "· Out" or "· Injured"). A stand-in's figure is not drawn; a braced figure moves by
// { dx, dy }. The motion is a pure function of the ship's clock, so every phone shows the same moment, and a person
// arriving or leaving fades for 80 ms (opacity only). A film taking a person over, or giving them back, is at once:
// that is decided per seat, so anyone else arriving while a film runs still fades.
//
// The ported files under room-b-people/, room-b-views/ and room-b-visit/ are #335's byte for byte, except the lines
// sources.json lists; the game's crew and scene drawing are imported from apps/game/hosted/, where they live.
//
// What it never does: decide anything, advance the game, or read anything private. Its inputs are public facts and
// geometry: no role, team, offer (`targets`) or room control is ever passed or read. An input it does not know is
// refused by name, without reading its value; in a person, only seat, character, place and health are read.

import { SKY_EPOCH } from '../room-scene/ambient.mjs';
import { crew } from './room-b-people/lib.mjs';
import { mountRoomBPerson } from './room-b-people/mount.mjs';
import { mountStation } from './room-b-views/station.mjs';
import { ROOM_VIEWS, ROOM_B_CREW } from './room-b-views/views.mjs';
import { mountStation as mountRoomAStation } from './room-a-views/station.mjs';
import { ROOM_A_VIEWS, ROOM_A_CREW } from './room-a-views/views.mjs';

export const ROOM_PEOPLE_VERSION = 'room-people-0.2.0';

/**
 * Where the module can paint, for each place a painted view draws, in that view's plate pixels (1024 × 1536):
 * [x0, y0, x1, y1], clipped to the plate. Both rooms' are measured on this module's drawing
 * (design/tools/room-people-reach.mjs; its record is review/reach.json): the measured union, outward to whole pixels
 * and 2 px more. Room A's lie inside the bound they replace, each place's layer square with room below the feet for
 * the floor shadow, which the Rooms builder's front parts (version 2) were cut by.
 */
const freezeAll = o => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? Object.freeze(v) : freezeAll(v)])));
const REACH = freezeAll({
  // Room A: measured at the three phones, with the places and frames of the Rooms builder's Room A scene files.
  'room-a': {
    A: { A2: [754, 687, 933, 1087], A3: [384, 689, 584, 1086], A5: [24, 846, 397, 1447] },
    B: { A1: [435, 743, 606, 1097], A4: [21, 693, 397, 1328], A5: [766, 829, 947, 1126] },
    C: { A1: [751, 745, 945, 1083], A2: [76, 672, 368, 1390], A4: [379, 687, 594, 1087] },
    D: { A1: [38, 769, 395, 1431], A3: [747, 687, 1024, 1116], A5: [394, 816, 591, 1107] },
    E: { A2: [367, 688, 553, 1072], A3: [10, 689, 340, 1388], A4: [727, 687, 916, 1087] },
  },
  // Room B: measured at the three phones.
  'room-b': {
    A: { B2: [708, 741, 916, 1050], B3: [404, 675, 607, 1160], B5: [2, 668, 584, 1496] },
    B: { B1: [435, 692, 592, 1038], B4: [0, 703, 355, 1346], B5: [615, 687, 919, 1123] },
    C: { B1: [748, 690, 1013, 1033], B2: [123, 821, 539, 1432], B4: [436, 718, 659, 1066] },
    D: { B1: [66, 675, 600, 1473], B3: [755, 673, 965, 1223], B5: [405, 687, 660, 1148] },
    E: { B2: [289, 742, 473, 1065], B3: [47, 646, 530, 1536], B4: [739, 734, 968, 1126] },
  },
});
const own = (o, k) => (o !== null && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : null);

/**
 * The reach (0.2.0, agreed with Rooms and the Lead on 6 December 2026): where this module can paint for a place of a
 * painted view, so the scene keeps the columns of a front layer wherever a person can be drawn. Returns null where
 * the view does not draw the place (the viewer's own place and the place out of view among them); otherwise
 * { version, box: [x0, y0, x1, y1] } in the view's plate pixels. The box is the union, over all nine characters at the
 * place, of every pixel the module paints there: the figure through its idle cycle, its floor shadow, and each drawn
 * health state (Injured stands as Healthy; someone eliminated is not drawn), at 390 × 844, 402 × 742 and 430 × 932.
 * There is no brace in it: a braced figure's { dx, dy } is the scene's to add.
 */
export function roomPeopleReach(room, view, place) {
  const box = own(own(own(REACH, room), view), place);
  return box ? Object.freeze({ version: ROOM_PEOPLE_VERSION, box }) : null;
}

/** Every input, with its default. */
export const ROOM_PEOPLE_DEFAULTS = Object.freeze({
  // The room (0.2.0): 'room-b', whose places are B1 to B5, or 'room-a', whose places are A1 to A5. Another room keeps
  // nothing of the last one's slots, places or people.
  room: 'room-b',
  // The scene's `slots`: a Map from place ('B2') to { body, front, floor }, each an element in the scene's stacking
  // context: body at the place's depth; front, where the view's order has one, over the bands nearer than the place;
  // floor under every band (0.7.1). Only body is always there. null: nothing is drawn and nothing is kept.
  slots: null,
  // Where the plate is on the stage: { k, tx, ty }, CSS px per plate px and the plate's offset (layout().frame's).
  frame: null,
  // The painted view drawn, 'A' to 'E' (layout().frame.view), the held Blackout view included.
  view: null,
  // The places the drawn view shows, as the scene gives them: { [place]: { crew, pose, feet, head, headR, unit, press,
  // side } } in plate px, as room-views-room-b.mjs gives them (views[view].places). In the viewer's own view, the
  // viewer's place is not among them. When an explicit view shows it, the viewer is drawn there like anyone else.
  // Only the people at these places are drawn.
  places: null,
  // Who is where: [{ seat, character, place, health }], public facts only: the people standing at one of `places`.
  people: Object.freeze([]),
  // The seats a film draws itself: their figure is not drawn here.
  standIns: Object.freeze([]),
  // A person's recoil: { seat, dx, dy } in CSS px, or null.
  brace: null,
  // The ship's clock: { now() } in ms. null holds everyone still, at the pose.
  clock: null,
  // true holds everyone at the pose; a person arriving or leaving still fades for 80 ms.
  reducedMotion: false,
  // 'live' runs; 'stale' holds still where it stands; 'concealed' draws nothing and keeps nothing of who was there.
  status: 'live',
});

const INPUTS = Object.freeze(Object.keys(ROOM_PEOPLE_DEFAULTS));
const VIEWS = Object.freeze(['A', 'B', 'C', 'D', 'E']);
const ROOMS = Object.freeze(['room-b', 'room-a']);
const PLACES_OF = Object.freeze({ 'room-b': Object.freeze(['B1', 'B2', 'B3', 'B4', 'B5']), 'room-a': Object.freeze(['A1', 'A2', 'A3', 'A4', 'A5']) });
const HEALTH = Object.freeze(['Healthy', 'Injured', 'Eliminated']);
const STATUSES = Object.freeze(['live', 'stale', 'concealed']);
const { CREW } = crew;
const FADE_MS = 80;

/** The accepted cast by place: whose station each place is (views.mjs gives each its place as the view letter). */
const PLACE_OF_LETTER = Object.freeze({ A: 'B1', B: 'B2', C: 'B3', D: 'B4', E: 'B5' });
export const ROOM_PEOPLE_CAST = Object.freeze(Object.fromEntries(Object.entries(ROOM_B_CREW).map(([id, c]) => [PLACE_OF_LETTER[c.place], id])));
/** Room A's cast by place (0.2.0): Vega at A1, Mira at A2, Echo at A3, Atlas at A4 and Lyra at A5. */
const ROOM_A_PLACE_OF_LETTER = Object.freeze({ A: 'A1', B: 'A2', C: 'A3', D: 'A4', E: 'A5' });
export const ROOM_A_PEOPLE_CAST = Object.freeze(Object.fromEntries(Object.entries(ROOM_A_CREW).map(([id, c]) => [ROOM_A_PLACE_OF_LETTER[c.place], id])));

/**
 * The turned heads the accepted code draws at a station, by the band of angles each covers (room-b-people/heads.mjs):
 * from the side (40° round and more, up to 118°), Vega, Lyra and Juno; from three-quarter behind (over 118°), Lyra;
 * from the front (under 40°), Juno.
 */
const TURNED = Object.freeze({ side: Object.freeze(['c1', 'c3', 'c7']), back: Object.freeze(['c3']), front: Object.freeze(['c7']) });
const bandOf = angle => (Math.abs(angle) > 118 ? 'back' : Math.abs(angle) >= 40 ? 'side' : 'front');

/**
 * The head a character wears at a place in a view (the head rule, the Lead, 6 December 2026). The place's pose names
 * its head. A traced head (the crew's own approved drawing) is every character's. Where the pose asks for a turned
 * head, a character with a turned head for the angle wears it; any other wears its own approved head for the angle:
 * the three-quarter face, looking down where the pose's head looks down, up to 118°, and the back view beyond.
 * Returns { kind: 'traced' | 'turned', view, band, replaced, pose } (pose: the pose to draw, the place's own unless
 * replaced), or null where the view has no station at the place.
 */
export function roomPeopleHead(view, place, character, room = 'room-b') {
  if (room === 'room-a') {
    // Every head of Room A's stations is a traced one, the crew's own approved drawing: every character's.
    const station = ROOM_A_VIEWS[view]?.stations[ROOM_A_PEOPLE_CAST[place]];
    if (!station) return null;
    return { kind: 'traced', view: station.pose.head?.view ?? 'front', band: null, replaced: false, pose: station.pose };
  }
  const station = ROOM_VIEWS[view]?.stations[ROOM_PEOPLE_CAST[place]];
  if (!station) return null;
  const head = station.pose.head ?? {};
  if (head.kind !== 'turned') return { kind: 'traced', view: head.view ?? 'front', band: null, replaced: false, pose: station.pose };
  const band = bandOf(station.angle);
  if (character === ROOM_PEOPLE_CAST[place] || TURNED[band].includes(character)) return { kind: 'turned', view: null, band, replaced: false, pose: station.pose };
  const traced = Math.abs(station.angle) > 118 ? 'back' : (head.pitch ?? 0) >= 20 ? 'down' : 'front';
  return { kind: 'traced', view: traced, band, replaced: true, pose: { ...station.pose, head: { view: traced } } };
}

const isSeat = seat => (typeof seat === 'string' && seat !== '') || (typeof seat === 'number' && Number.isFinite(seat));
const isPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const isLayer = node => !!node && typeof node === 'object' && typeof node.append === 'function';
const isOptionalLayer = node => node === undefined || node === null || isLayer(node);

function checkSlots(slots, PLACES) {
  if (slots === null) return null;
  if (!(slots instanceof Map)) throw new TypeError('slots is the scene\'s Map of place to { body, front, floor }, or null');
  const copy = new Map();
  for (const [place, slot] of slots) {
    if (!PLACES.includes(place)) throw new TypeError(`slots: unknown place ${JSON.stringify(place)}`);
    if (!isLayer(slot?.body) || !isOptionalLayer(slot.front) || !isOptionalLayer(slot.floor)) {
      throw new TypeError(`slots.get(${JSON.stringify(place)}) is { body, front, floor }: body an element, front and floor an element or absent`);
    }
    copy.set(place, Object.freeze({ body: slot.body, front: slot.front ?? null, floor: slot.floor ?? null }));
  }
  return copy;
}

function checkFrame(frame) {
  if (frame === null) return null;
  const { k, tx, ty } = frame ?? {};
  if (!(Number.isFinite(k) && k > 0 && Number.isFinite(tx) && Number.isFinite(ty))) throw new TypeError('frame is { k, tx, ty } (k > 0), or null');
  return Object.freeze({ k, tx, ty });
}

function checkPlaces(places, PLACES) {
  if (places === null) return null;
  if (!places || typeof places !== 'object' || Array.isArray(places)) throw new TypeError('places is the view\'s places by id, or null');
  const copy = {};
  for (const place of Object.keys(places)) {
    if (!PLACES.includes(place)) throw new TypeError(`places: unknown place ${JSON.stringify(place)}`);
    const p = places[place];
    if (!p || !isPoint(p.feet) || !(Number.isFinite(p.unit) && p.unit > 0) || typeof p.pose !== 'string') {
      throw new TypeError(`places.${place} is { crew, pose, feet, head, headR, unit, press, side } in plate px`);
    }
    copy[place] = Object.freeze({ crew: p.crew ?? null, pose: p.pose, feet: Object.freeze([...p.feet]), head: isPoint(p.head) ? Object.freeze([...p.head]) : null,
      headR: Number.isFinite(p.headR) ? p.headR : null, unit: p.unit, press: isPoint(p.press) ? Object.freeze([...p.press]) : null, side: p.side ?? null });
  }
  return Object.freeze(copy);
}

/** One person: only the four public fields the drawing uses are read, whatever else the entry carries. */
function checkPerson(person, i, PLACES) {
  if (!person || typeof person !== 'object') throw new TypeError(`people[${i}] is { seat, character, place, health }`);
  const seat = person.seat, character = person.character, place = person.place, health = person.health;
  if (!isSeat(seat)) throw new TypeError(`people[${i}].seat is a seat`);
  if (typeof character !== 'string' || !Object.hasOwn(CREW, character)) throw new TypeError(`people[${i}].character is one of the crew, c1 to c9`);
  if (!PLACES.includes(place)) throw new TypeError(`people[${i}].place is one of ${PLACES.join(', ')}`);
  if (!HEALTH.includes(health)) throw new TypeError(`people[${i}].health is one of ${HEALTH.join(', ')}`);
  return Object.freeze({ seat, character, place, health });
}

/**
 * The next inputs from the previous ones and an update. Only the known inputs are read; any other is refused by its
 * name alone. Concealed, nothing of who was there is kept (the room scene's rule since 0.5.1): the people, the
 * stand-ins and the recoil; only a fresh input brings them back. The geometry (frame, view, places) is kept.
 */
export function nextRoomPeopleInput(previous, next = {}) {
  if (!next || typeof next !== 'object') throw new TypeError('An update is an object of inputs');
  const unknown = Object.keys(next).filter(key => !INPUTS.includes(key));
  if (unknown.length) throw new TypeError(`Room people take no ${unknown.map(key => JSON.stringify(key)).join(', ')}`);
  const state = { ...previous };
  const has = key => Object.hasOwn(next, key);
  if (has('room')) {
    if (!ROOMS.includes(next.room)) throw new TypeError(`room is ${ROOMS.map(r => JSON.stringify(r)).join(' or ')}`);
    // Another room keeps nothing of the last one's slots, places or people: the update brings the new room's.
    if (next.room !== state.room) Object.assign(state, { room: next.room, slots: null, places: null, people: Object.freeze([]), standIns: Object.freeze([]), brace: null });
  }
  const PLACES = PLACES_OF[state.room];
  if (has('slots')) state.slots = checkSlots(next.slots ?? null, PLACES);
  if (has('frame')) state.frame = checkFrame(next.frame ?? null);
  if (has('view')) {
    const view = next.view ?? null;
    if (view !== null && !VIEWS.includes(view)) throw new TypeError(`view is one of ${VIEWS.join(', ')}, or null`);
    state.view = view;
  }
  if (has('places')) state.places = checkPlaces(next.places ?? null, PLACES);
  if (has('people')) {
    const people = next.people ?? [];
    if (!Array.isArray(people)) throw new TypeError('people is a list');
    state.people = Object.freeze(people.map((person, i) => checkPerson(person, i, PLACES)));
  }
  if (has('standIns')) {
    const standIns = next.standIns ?? [];
    if (!Array.isArray(standIns) || !standIns.every(isSeat)) throw new TypeError('standIns is a list of seats');
    state.standIns = Object.freeze([...standIns]);
  }
  if (has('brace')) {
    const brace = next.brace ?? null;
    if (brace !== null && !(isSeat(brace.seat) && Number.isFinite(brace.dx) && Number.isFinite(brace.dy))) throw new TypeError('brace is { seat, dx, dy } in CSS px, or null');
    state.brace = brace === null ? null : Object.freeze({ seat: brace.seat, dx: brace.dx, dy: brace.dy });
  }
  if (has('clock')) {
    const clock = next.clock ?? null;
    if (clock !== null && typeof clock.now !== 'function') throw new TypeError('clock is { now() }, or null');
    state.clock = clock;
  }
  if (has('reducedMotion')) {
    if (typeof next.reducedMotion !== 'boolean') throw new TypeError('reducedMotion is true or false');
    state.reducedMotion = next.reducedMotion;
  }
  if (has('status')) {
    if (!STATUSES.includes(next.status)) throw new TypeError(`status is ${STATUSES.join(', ')}, not ${JSON.stringify(next.status)}`);
    state.status = next.status;
  }
  if (state.status === 'concealed') Object.assign(state, { people: Object.freeze([]), standIns: Object.freeze([]), brace: null });
  return state;
}

const sameSeat = (a, b) => String(a) === String(b);

/**
 * Mounts the people of one painted view, and returns { update(next), suspend(), resume(), dispose() }.
 *
 * The lifecycle, as agreed with Rooms on 6 December 2026:
 * - update(next) takes the inputs that changed. With slots, a frame, a view and places, the people are drawn at the
 *   clock's moment, never carrying on from before; a rebuild for a new size or view is an update with the new slots.
 * - update({ slots: null }) takes them down: what was drawn is removed and every reference to the old slots dropped;
 *   only the inputs are kept. The scene sends it when the room goes dark or is concealed, then empties the slots.
 * - suspend() is a freeze: every timer, frame and listener stops, and what is drawn stays as it stood. The scene
 *   suspends when its page is hidden, its window loses focus, or the food surface takes the screen.
 * - resume() draws the clock's moment into the same slots, and runs again.
 * - Within one change the scene calls update() first, then suspend() or resume(). New slots given while suspended
 *   are drawn at the clock's moment and stay still until resume().
 * - dispose() removes everything and keeps nothing. A remount is a new mount with the same clock.
 */
export function mountRoomPeople(input = {}) {
  let state = nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, input);
  let suspended = false, disposed = false, raf = 0, geometry = null, media = null;
  // Who is drawn, by seat: { place, character, handle, layers, feet, unit, fade }. Leaving: fading out, then gone.
  const drawn = new Map();
  const leaving = new Set();
  // The seats a film stood in for at the previous render: a seat given back by a film appears at once.
  let lastStandIns = new Set();

  const drawable = () => state.slots !== null && state.frame !== null && state.view !== null && state.places !== null && state.status !== 'concealed';
  const anyLayer = () => { for (const entry of drawn.values()) return entry.layers[0]; return null; };
  const win = () => anyLayer()?.ownerDocument?.defaultView ?? globalThis;
  /** The game's Reduce motion, the system's, or an ancestor's data-motion="reduced": everyone held at the pose. */
  function reduced() {
    if (state.reducedMotion) return true;
    const layer = anyLayer();
    if (layer?.closest?.('[data-motion="reduced"]')) return true;
    return !!win().matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  const running = () => !disposed && !suspended && state.status === 'live' && state.clock !== null && drawn.size > 0 && !reduced();
  /** The moment to draw: the ship's time on the clock, or null to hold the pose. */
  const moment = () => (state.clock === null || reduced() ? null : Math.max(1, state.clock.now() - SKY_EPOCH));
  const show = (entry, t) => { if (t === null) entry.handle.hold(); else entry.handle.at(t); };

  function frame() {
    raf = 0;
    if (!running()) { settle(); return; }
    const t = moment();
    for (const entry of drawn.values()) show(entry, t);
    raf = win().requestAnimationFrame(frame);
  }
  function stopLoop() { if (raf) { win().cancelAnimationFrame?.(raf); raf = 0; } }
  /** After any change: run on the clock, or stand still (frozen where it stood, or held at the pose). */
  function settle() {
    if (running()) { if (!raf) raf = win().requestAnimationFrame(frame); return; }
    stopLoop();
    if (reduced() || state.clock === null) for (const entry of drawn.values()) show(entry, null);
  }
  function listen(on) {
    const query = on && !disposed && !suspended ? (win().matchMedia?.('(prefers-reduced-motion: reduce)') ?? null) : null;
    if (query === media) return;
    media?.removeEventListener?.('change', settle);
    media = query;
    media?.addEventListener?.('change', settle);
  }

  function fade(entry, from, to, done = null) {
    entry.fade?.forEach(a => a.cancel());
    entry.fade = null;
    if (suspended || typeof entry.layers[0]?.animate !== 'function') { done?.(); return; }
    entry.fade = entry.layers.map(layer => layer.animate([{ opacity: from }, { opacity: to }], { duration: FADE_MS, easing: 'linear', fill: done ? 'forwards' : 'none' }));
    if (done) entry.fade[0].onfinish = done;
  }
  function remove(entry) {
    entry.fade?.forEach(a => a.cancel());
    entry.fade = null;
    entry.handle.dispose();
    leaving.delete(entry);
  }
  /** Takes everything down: nothing drawn is left, and no reference to the slots is kept. */
  function takeDown() {
    stopLoop();
    for (const entry of [...drawn.values(), ...leaving]) remove(entry);
    drawn.clear();
    leaving.clear();
    geometry = null;
    listen(false);
  }

  /** Mounts one person at a place, as the accepted page mounts them, or null where the view has no station there. */
  function mountAt(person) {
    const roomA = state.room === 'room-a', cast = roomA ? ROOM_A_PEOPLE_CAST : ROOM_PEOPLE_CAST;
    const slot = state.slots.get(person.place), p = state.places[person.place], own = cast[person.place];
    const station = (roomA ? ROOM_A_VIEWS : ROOM_VIEWS)[state.view]?.stations[own];
    if (!slot || !p || !station) return null;
    const { k, tx, ty } = state.frame;
    const feet = [tx + p.feet[0] * k, ty + p.feet[1] * k], unit = p.unit * k;
    const doc = slot.body.ownerDocument ?? globalThis.document;
    let handle;
    if (roomA) {
      // Room A: the accepted page's own station, or any other character at it with their own figure and head.
      const who = person.character === own ? station : { ...station, id: person.character, name: CREW[person.character].sign };
      handle = mountRoomAStation({ who, feet, unit, document: doc });
    } else if (person.character === own) {
      handle = state.view === 'A' ? mountRoomBPerson({ id: own, feet, unit, document: doc }) : mountStation({ who: station, feet, unit, document: doc });
    } else {
      const head = roomPeopleHead(state.view, person.place, person.character);
      handle = mountStation({ who: { ...station, id: person.character, name: CREW[person.character].sign, pose: head.pose, heads: {} }, feet, unit, document: doc });
    }
    if (handle.shadow) {
      if (slot.floor) slot.floor.append(handle.shadow);
      else slot.body.append(handle.shadow);
    }
    slot.body.append(handle.figure);
    // The part drawn again over nearer furniture: in the place's front slot, or over the figure where the view has none.
    if (handle.front) (slot.front ?? slot.body).append(handle.front);
    const layers = [handle.shadow, handle.figure, handle.front].filter(Boolean);
    return { place: person.place, character: person.character, handle, layers, feet, unit, fade: null };
  }

  function render() {
    const wasStandIn = lastStandIns;
    lastStandIns = new Set(state.standIns.map(String));
    if (!drawable()) { takeDown(); return; }
    const key = JSON.stringify([state.view, state.frame, state.places]);
    const rebuilt = geometry === null || key !== geometry.key || state.slots !== geometry.slots;
    if (rebuilt) { takeDown(); geometry = { key, slots: state.slots }; listen(true); }
    // Who is wanted where: one person a place, the first given; nobody eliminated, nobody a film draws.
    const wanted = new Map(), taken = new Set();
    for (const person of state.people) {
      if (person.health === 'Eliminated' || !state.places[person.place] || taken.has(person.place)) continue;
      if (state.standIns.some(seat => sameSeat(seat, person.seat))) continue;
      taken.add(person.place);
      wanted.set(String(person.seat), person);
    }
    for (const [seat, entry] of drawn) {
      const person = wanted.get(seat);
      if (person && person.place === entry.place && person.character === entry.character) continue;
      drawn.delete(seat);
      // A film taking a person over takes them at once; anyone else leaving fades.
      const standIn = state.standIns.some(s => sameSeat(s, seat));
      if (standIn || rebuilt) remove(entry);
      else { leaving.add(entry); fade(entry, 1, 0, () => remove(entry)); }
    }
    const t = moment();
    for (const [seat, person] of wanted) {
      if (drawn.has(seat)) continue;
      const entry = mountAt(person);
      if (!entry) continue;
      drawn.set(seat, entry);
      show(entry, t);
      // Anyone arriving fades in, also while a film runs; a person a film gives back appears at once.
      if (!rebuilt && !wasStandIn.has(seat)) fade(entry, 0, 1);
    }
    // The recoil moves the braced figure, with what it leaves on the deck; everyone else stands at their place.
    for (const [seat, entry] of drawn) {
      const brace = state.brace && sameSeat(state.brace.seat, seat) ? state.brace : null;
      entry.handle.place({ feet: brace ? [entry.feet[0] + brace.dx, entry.feet[1] + brace.dy] : entry.feet, unit: entry.unit });
    }
    settle();
  }

  function update(next = {}) {
    if (disposed) return;
    state = nextRoomPeopleInput(state, next);
    render();
  }
  function suspend() {
    if (disposed || suspended) return;
    suspended = true;
    stopLoop();
    listen(false);
    for (const entry of drawn.values()) { entry.fade?.forEach(a => a.finish()); entry.fade = null; }
    for (const entry of [...leaving]) remove(entry);
  }
  function resume() {
    if (disposed || !suspended) return;
    suspended = false;
    if (!drawable()) return;
    listen(true);
    const t = moment();
    for (const entry of drawn.values()) show(entry, t);
    settle();
  }
  function dispose() {
    if (disposed) return;
    takeDown();
    disposed = true;
    state = { ...ROOM_PEOPLE_DEFAULTS };
  }

  render();
  return Object.freeze({ update, suspend, resume, dispose });
}
