// The room scene: the room surface of the phone's room view, as the phone pack draws it (sheets 20–24
// the rooms, 30 the Blackout, 45 the room art unavailable, 55 the ambient motion). Runtime source,
// Designer's (the owner, 14 and 15 November 2026: Designer builds each visual component once, in
// design/; the game and the preview use it as it is). Frontend mounts it in the space between the app's
// bars, gives it the room's view for this phone, and connects its intents to the game.
//
// What it draws: the room's approved pictures (room-art.mjs), the ambient layer over the back picture
// (ambient.mjs), the people present as the game's own crew figures (crew-runtime.mjs, with their idle
// motion and the match's art pins), their name tags, the Officer's block (sheet 21), the turn mark, the
// offered targets and empty positions, the room's name, its own control ("Windows · 2") and the stale
// veil or concealing cover.
// The tags are whole and apart at every text size (#222 item 34): each pill grows with its words, and
// tag-layout.mjs places them as the board's tags are placed, clear of the room's name and control, of
// the shell's overlays and of what the art keeps clear (0.6.0). Under a shell overlay (a choice's bar,
// the "Other rooms · n" chip), an offered person or position steps clear, on its own place (0.6.0).
// How it frames: framing.mjs's phoneFrame, the owner's T1 decision of 11 November 2026 as corrected in
// #229: the room fills the space, nobody present is cut off, and the frame is held through the Blackout.
//
// What it never does: decide who may act, spend anything, resolve anything or advance the game. Its
// callbacks report a tap; Frontend checks the current offer and sends the command. The room, its art and
// who is in it are the public board. The offers (`targets`) and the room's control are this viewer's
// own: the component drops them when it is concealed or its viewer changes, and nothing it loads ever
// depends on them, or on a role or team: every picture is the same for every phone.

import { sceneOf, slotsOf, LOCATION_OF } from '../../../../apps/game/hosted/board-v2-drawing/slots-four.mjs';
import { FRAME } from '../../../../apps/game/hosted/scene-drawing/body.mjs';
import { INJURED, skeletonOf } from '../../../../apps/game/hosted/scene-drawing/gestures.mjs';
import { crewFigureSvg, crewPortraitVariable, disposeCrewMounts, outfitFor, paintCrewFigure, releaseCrewFigure,
  setCrewMountActivity, setCrewMountMotion } from '../../../../apps/game/hosted/crew-runtime.mjs';
import { iconSvg } from '../icons.mjs';
import { layoutTags } from '../tag-layout.mjs';
import { SKY_EPOCH, ambientLayer } from './ambient.mjs';
import { clearOfOverlays, phoneFrame, pressRects } from './framing.mjs';
import { PAINTED_ROOMS, PAINTED_RELEASE, SET_VIEW, VIEW_OF_PLACE, mountPainted, paintedFrame, paintedPlaces, paintedView } from './painted.mjs';
import { roomLayers } from './room-art.mjs';
import { REACH, extensionLayer, zoomFor } from './room-extension.mjs';
// 0.7.1: the people of a painted view are drawn by their own module, the Motion & Cinematics builder's; the scene
// imports it as it is and drives it (roomPeopleInput and roomPeopleUpdate below).
import { mountRoomPeople } from '../room-people/room-people.mjs';

export const ROOM_SCENE_VERSION = 'room-scene-0.8.0';
/**
 * 0.8.0: the rooms whose people the people's module draws in the painted views: Room A's and Room B's (room-people
 * 0.2.0). The scene names the room to the module (`room`, roomPeopleInput below); in any other room the module is given
 * nothing to draw. The tags, chips and press squares are the scene's own, as in every room.
 */
export const PEOPLE_ROOMS = Object.freeze(['room-a', 'room-b']);
export const ROOM_NAMES = Object.freeze({ 'command-room': 'Command Room', 'room-a': 'Room A', 'room-b': 'Room B', hospital: 'Hospital', jail: 'Jail' });
const STATUSES = Object.freeze(['live', 'stale', 'concealed']);
const [bx, by, box] = FRAME.box;
const [ax, ay] = FRAME.anchor;

/** Every input, with its default. `size` is the measured space between the app's bars, in CSS pixels. */
export const ROOM_SCENE_DEFAULTS = Object.freeze({
  room: 'room-a', roster: 9,
  size: Object.freeze({ width: 390, height: 640 }),
  // The room's name sits in the top inset; the bottom one keeps the last press area off the tab bar.
  insets: Object.freeze({ top: 46, bottom: 8 }),
  people: Object.freeze([]), self: null, active: null,
  lighting: 'lit', hold: null,
  targets: null, control: null,
  status: 'live', artReady: true,
  clock: null, reducedMotion: false, interactive: true,
  versions: null, label: true,
  // The room-art release the match's bundles carry: room-drawing-1.0.0 frames a fifth wider, with the
  // room's extension (room-extension.mjs); anything else, or null, keeps the pack's framing (#229).
  roomArt: null,
  // The game's films that draw a person themselves (a patient, a walk, a release): those people keep
  // their tag, turn mark and press square here, and their figure is not drawn. Seats, as in `people`.
  standIns: Object.freeze([]),
  // A person's recoil ("ATTACK BLOCKED"): { seat, dx, dy } moves that figure by dx, dy CSS pixels; its
  // tag and press square stay. null for none.
  brace: null,
  // A frame a Blackout window holds, from another scene of this room (hold(), 0.5.1): coordinates only. A scene
  // mounted during that window keeps it, so no press square moves when the Room view comes back from the Board.
  heldFrame: null,
  // 0.6.0: the boxes the shell lays over the scene, { left, top, width, height } in CSS pixels from the scene's
  // top left: a choice's bar, the "Other rooms · n" chip. Offered people and positions step clear of them, and
  // the tags and the Blocked pill keep clear. The frame never moves for them.
  overlays: Object.freeze([]),
  // 0.6.0: the seat the Officer has blocked, a public fact: sheet 21's "Blocked" pill over that person's tag.
  // null for none. Seats, as in `people`.
  blocked: null,
  // 0.7.0: which painted view of the room to draw ('A' to 'E'), on a match whose room art is the painted rooms'
  // (0.8.0: room-views-1.1.0, Rooms A and B). null: the view from this viewer's own place in the room, or the room's set view (a shared
  // display, a viewer elsewhere). The view is geometry and art only; who is drawn in it is `people`'s.
  view: null,
});
const VIEWS = Object.freeze(['A', 'B', 'C', 'D', 'E']);

/** One shell overlay, checked and copied: a box in CSS pixels, of no negative size. */
function overlayBox(o, i) {
  if (!o || !['left', 'top', 'width', 'height'].every(k => Number.isFinite(o[k])) || o.width < 0 || o.height < 0) {
    throw new TypeError(`overlays[${i}] is { left, top, width, height } in CSS pixels`);
  }
  return { left: o.left, top: o.top, width: o.width, height: o.height };
}

const sameSeat = (a, b) => a !== null && a !== undefined && String(a) === String(b);
/** The number on a person's tag: `number`, or the digits at the end of the seat's id ("seat-4" → 4). */
export const seatNumber = person => person.number ?? (typeof person.seat === 'number' ? person.seat : Number(String(person.seat).match(/\d+$/)?.[0] ?? NaN));

/** A held frame as hold() gives it, or null: anything else is refused, so no person or seat can ride along. */
function checkHeldFrame(held) {
  if (held === null) return null;
  const numbers = held && ['k', 'tx', 'ty', 'zoom'].every(key => Number.isFinite(held[key]));
  const panel = held?.panel && ['width', 'height', 'cap', 'pad'].every(key => Number.isFinite(held.panel[key]));
  const window = held && (held.window === null || held.window === true || (typeof held.window === 'string' && held.window));
  if (!numbers || !panel || !window || typeof held.context !== 'string' || typeof held.cold !== 'boolean'
    || Object.keys(held).some(key => !HELD_KEYS.includes(key))) {
    throw new TypeError('heldFrame is what hold() gives ({ context, window, k, tx, ty, zoom, panel, cold }), or null');
  }
  return held;
}
const HELD_KEYS = Object.freeze(['context', 'window', 'k', 'tx', 'ty', 'zoom', 'panel', 'cold']);

/**
 * 0.7.1: the farthest a brace moves a figure, in CSS pixels each way: the blocked film's own largest recoil
 * (apps/game/hosted/board-v2-drawing/blocked-film.mjs: [-2, 1] times an ease from 0 to 1). A finite brace past it is
 * clamped, never refused; a malformed one is still refused (the Lead, 6 December 2026). The people's own module moves a
 * figure and its shadow by exactly the brace, so this bounds how far anyone at a place can draw.
 */
export const BRACE_LIMIT = Object.freeze({ dx: 2, dy: 1 });
const clampBrace = (value, limit) => Math.max(-limit, Math.min(limit, value));

/**
 * The next input from the previous one and an update. The offers and the room's control belong to this
 * viewer: they are dropped while the scene is concealed (never kept for when it shows again), and when
 * the viewer (`self`) changes, unless the same update gives the new viewer's own.
 */
export function nextRoomSceneInput(previous, input) {
  const next = { ...previous, ...input };
  if (!ROOM_NAMES[next.room]) throw new TypeError(`Unknown room ${JSON.stringify(next.room)}`);
  if (![7, 8, 9].includes(next.roster)) throw new TypeError(`A roster is 7, 8 or 9 players, not ${JSON.stringify(next.roster)}`);
  const { width, height } = next.size ?? {};
  if (!(width > 0 && height > 0)) throw new TypeError('A room scene needs a positive size');
  if (!['lit', 'dark'].includes(next.lighting)) throw new TypeError(`Lighting is lit or dark, not ${JSON.stringify(next.lighting)}`);
  if (!STATUSES.includes(next.status)) throw new TypeError(`Status is ${STATUSES.join(', ')}, not ${JSON.stringify(next.status)}`);
  if (next.clock !== null && typeof next.clock?.now !== 'function') throw new TypeError('A clock is null or has now()');
  if (next.hold !== null && next.hold !== false && next.hold !== true && typeof next.hold !== 'string') throw new TypeError('hold is a Blackout window\'s id, true, or null');
  if (next.roomArt !== null && typeof next.roomArt !== 'string') throw new TypeError('roomArt is a room-art release, or null');
  if (next.view !== null && next.view !== undefined && !VIEWS.includes(next.view)) throw new TypeError(`view is one of ${VIEWS.join(', ')}, or null`);
  next.view = next.view ?? null;
  const standIns = next.standIns ?? [];
  if (!Array.isArray(standIns)) throw new TypeError('standIns is a list of seats');
  const brace = next.brace ?? null;
  if (brace !== null && !(brace.seat !== null && brace.seat !== undefined && Number.isFinite(brace.dx) && Number.isFinite(brace.dy))) {
    throw new TypeError('brace is { seat, dx, dy } in CSS pixels, or null');
  }
  const overlays = next.overlays ?? [];
  if (!Array.isArray(overlays)) throw new TypeError('overlays is a list of boxes');
  const blocked = next.blocked ?? null;
  if (blocked !== null && typeof blocked !== 'string' && typeof blocked !== 'number') throw new TypeError('blocked is a seat, or null');
  next.standIns = [...standIns];
  next.brace = brace === null ? null : { seat: brace.seat, dx: clampBrace(brace.dx, BRACE_LIMIT.dx), dy: clampBrace(brace.dy, BRACE_LIMIT.dy) };
  next.overlays = overlays.map(overlayBox);
  next.blocked = blocked;
  next.size = { width, height };
  next.insets = { ...ROOM_SCENE_DEFAULTS.insets, ...(next.insets ?? {}) };
  next.people = [...(next.people ?? [])];
  next.heldFrame = checkHeldFrame(next.heldFrame ?? null);
  const viewerChanged = 'self' in input && !(previous.self === input.self || sameSeat(previous.self, input.self));
  // Concealed, nothing this viewer was shown is kept (0.5.1): the people, who is "you", whose turn it is, the
  // films' stand-ins and recoil, the offers and the control, and who is blocked (0.6.0). Only a fresh input
  // brings them back; a wake that gives the status alone shows the room empty. The frame, which is geometry
  // only, is kept, and so are the shell's overlays.
  if (next.status === 'concealed') Object.assign(next, { targets: null, control: null, people: [], self: null, active: null, standIns: [], brace: null, blocked: null });
  else if (viewerChanged) {
    if (!('targets' in input)) next.targets = null;
    if (!('control' in input)) next.control = null;
  }
  return next;
}

/** The place each person stands in, from the room's own table; a person at an unknown place is not drawn. */
function placed(state) {
  const places = new Map(slotsOf(state.room, state.roster).map(slot => [slot.id, slot]));
  return state.people.map(person => ({ person, slot: places.get(person.slot) })).filter(p => p.slot);
}

/**
 * 0.7.1: the keys of each person the people's own module is given, and the only ones: the same list in room-people,
 * in this call and in its test (the Lead, 6 December 2026). Public facts: no role, team, offer or the room's control.
 */
export const ROOM_PEOPLE_KEYS = Object.freeze(['seat', 'character', 'place', 'health']);

/**
 * 0.7.1: what the people's own module (../room-people/room-people.mjs) is given for this scene. In a painted view the
 * lit room shows: its slots, the frame (k, tx, ty), the view, its places and the people standing at those places, each
 * by ROOM_PEOPLE_KEYS alone: the viewer too when a view asked for shows their place, as the scene draws their tag there
 * (the view from their own place never does; the Lead, 6 December 2026); nobody out of view, whose chip is the scene's. Elsewhere
 * (today's pictures, the dark, concealed) `slots` is null and nobody is passed: the module takes down what it drew.
 * 0.8.0: `room` names the room, one of PEOPLE_ROOMS (the module's 0.2.0 draws Room A's people as well as Room B's), or
 * null in a room the module doesn't draw: an update never sends a null room, and the module keeps the last.
 * Reads only those facts of a person, and never the offers (`targets`) or the room's control.
 */
export function roomPeopleInput(state, { slots = null, frame = null, view = null, places = null, deviceReduced = false } = {}) {
  const showing = !!(slots && frame && view && places) && state.status !== 'concealed' && state.lighting === 'lit' && state.artReady;
  const people = showing ? placed(state).filter(({ slot }) => places[slot.id])
    .map(({ person, slot }) => ({ seat: person.seat, character: person.character, place: slot.id, health: person.health })) : [];
  return {
    room: PEOPLE_ROOMS.includes(state.room) ? state.room : null,
    slots: showing ? slots : null,
    frame: frame ? { k: frame.k, tx: frame.tx, ty: frame.ty } : null,
    view: view ?? null,
    places: places ?? null,
    people,
    standIns: [...(state.standIns ?? [])],
    brace: state.brace ? { seat: state.brace.seat, dx: state.brace.dx, dy: state.brace.dy } : null,
    clock: state.clock ?? null,
    reducedMotion: !!(state.reducedMotion || deviceReduced),
    status: state.status,
  };
}

const samePeopleInput = Object.freeze({
  room: (a, b) => b === null || a === b,   // a null room is never sent: the module keeps the last
  slots: (a, b) => a === b, view: (a, b) => a === b, places: (a, b) => a === b, clock: (a, b) => a === b,
  reducedMotion: (a, b) => a === b, status: (a, b) => a === b,
  frame: (a, b) => a === b || (!!a && !!b && a.k === b.k && a.tx === b.tx && a.ty === b.ty),
  people: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  standIns: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  brace: (a, b) => JSON.stringify(a) === JSON.stringify(b),
});

/**
 * 0.7.1: the update the people's module needs, from what it was last given (`sent`) to what it should have now
 * (`wanted`, from roomPeopleInput): only the inputs that changed, or null when none did. New slots come with their
 * frame and view in one update; going dark or concealed is `slots: null` (with the status and nobody).
 */
export function roomPeopleUpdate(sent, wanted) {
  const next = {};
  for (const [key, same] of Object.entries(samePeopleInput)) if (!same(sent[key], wanted[key])) next[key] = wanted[key];
  return Object.keys(next).length ? next : null;
}

/** The hold's window: a Blackout window's id, `true` for one Frontend does not name, or null for none. */
const holdWindow = hold => (hold === true ? true : typeof hold === 'string' && hold ? hold : null);
/** Two holds are different windows only when both are named and the names differ. */
const sameWindow = (a, b) => a === null || b === null || a === true || b === true || a === b;
/** Another scene's held frame, as this scene's previous one: it was holding, so roomSceneFrame keeps it in its window. */
const heldFrom = held => (held ? { ...held, panel: { ...held.panel }, holding: true, held: true } : null);

/**
 * The scene's frame: the room's picture scaled by k and moved by (tx, ty) in its panel, with that panel.
 * Lit and not held, phoneFrame frames who the lit room shows in the current size.
 * A hold (a Blackout window in `hold`, or the lights out) keeps one frame, and the panel it was made for,
 * whatever the size, the insets, the people or the lights do, so no press square moves for the whole
 * window: its lit seconds and its dark ones. A hold that begins lit frames the room as it is then; one
 * that begins in the dark keeps the last lit frame. The hold ends, and the room is framed again in the
 * current size, when the window ends (`hold` cleared with the lights on) or a differently named window
 * begins; a different room or roster frames afresh. Entered in the dark with no frame to keep, it frames
 * the people given (Frontend's public pre-Blackout board) or, without them, every place as if occupied:
 * the opened-in-the-dark fallback, which depends only on the room and the phone. A scene mounted with a
 * `heldFrame` (another scene's hold(), 0.5.1) starts from it: in the same window it keeps that frame, as the scene
 * it came from would have; otherwise it frames afresh.
 */
export function roomSceneFrame(state, previous = null) {
  const panel = { width: state.size.width, height: state.size.height, cap: state.insets.top, pad: state.insets.bottom };
  const window = holdWindow(state.hold);
  const dark = state.lighting === 'dark';
  const holding = window !== null || dark;
  // With no frame of its own yet, a scene starts from the held frame it was given (0.5.1).
  const from = previous ?? heldFrom(state.heldFrame ?? null);
  const concealed = state.status === 'concealed';
  // 0.7.0: a painted view frames by its camera alone. Its view is the one asked for, or this viewer's own place's; a
  // hold, or concealment, keeps the view it had, since whose place it is may not be known in the dark.
  const painted = state.roomArt === PAINTED_RELEASE && !!PAINTED_ROOMS[state.room];
  const kept = painted ? viewOfFrame(from, state) : null;
  const letter = painted ? state.view ?? ((holding || concealed) && kept ? kept : roomSceneView(state)) : null;
  // The owner's "a fifth wider" with the approved room pictures; the pack's framing with older art.
  const zoom = painted ? 1 : zoomFor(state.roomArt);
  const context = JSON.stringify(painted ? [state.room, state.roster, PAINTED_RELEASE, letter] : [state.room, state.roster, zoom]);
  const prev = from?.context === context ? from : null;
  if (holding && prev && (prev.holding ? sameWindow(prev.window, window) : dark)) {
    return { ...prev, holding: true, held: true, window: typeof window === 'string' ? window : prev.window ?? window };
  }
  // Concealed, the room keeps the frame it had (0.5.1): it is geometry only, and the people it was made for
  // are no longer in the input.
  if (concealed && prev) return prev;
  if (painted) {
    const view = paintedView(state.room, state.roomArt, letter);
    return { ...paintedFrame(view, panel), panel, context, zoom, holding, window, held: false, cold: dark && !state.people.length };
  }
  const scene = sceneOf(state.room, state.roster);
  const people = placed(state).map(({ person, slot }) => ({ ...slot, eliminated: person.health === 'Eliminated' }));
  const cold = dark && !people.length;
  const shown = cold || (concealed && !people.length) ? slotsOf(state.room, state.roster).map(slot => ({ ...slot, eliminated: false })) : people;
  return { ...phoneFrame(scene, panel, shown, { zoom, reach: zoom < 1 ? REACH : 0 }), panel, context, zoom, holding, window, held: false, cold };
}

/**
 * The press square of each place in a frame, in the frame's own panel: what a tap on a person or a position
 * uses. 0.6.0: a square under one of the shell's overlays steps clear of it, on its own place and inside the
 * panel and the scene (framing.mjs clearOfOverlays); one that cannot is marked `covered`.
 */
export function roomScenePlaces(state, frame) {
  const { width, height, cap, pad } = frame.panel;
  const bounds = { left: 0, top: cap, right: Math.min(width, state.size.width), bottom: Math.min(height - pad, state.size.height - state.insets.bottom) };
  return clearOfOverlays(ownPlaces(state, frame), state.overlays ?? [], { room: state.room, roster: state.roster, frame, bounds });
}

/**
 * 0.7.0: the painted view a frame draws ('A' to 'E'), read from its context, or null for a frame of today's pictures.
 * A frame carries its view in its context, so a held frame keeps it across a remount (hold(), 0.5.1).
 */
export function viewOfFrame(frame, state = null) {
  let context = null;
  try { context = JSON.parse(frame?.context ?? 'null'); } catch { return null; }
  if (!Array.isArray(context) || context[2] !== PAINTED_RELEASE) return null;
  if (state && (context[0] !== state.room || context[1] !== state.roster)) return null;
  return VIEWS.includes(context[3]) ? context[3] : null;
}

/** 0.7.0: the painted view for this input when nothing holds one: the one asked for, the viewer's own place's, or the room's set view. */
export function roomSceneView(state) {
  if (state.roomArt !== PAINTED_RELEASE || !PAINTED_ROOMS[state.room]) return null;
  if (state.view) return state.view;
  const own = state.people.find(p => sameSeat(state.self, p.seat))?.slot;
  return VIEW_OF_PLACE[state.room]?.[own] ?? SET_VIEW[state.room];
}

/** Each place's own press square in a frame, before any overlay: the room's places, or a painted view's (0.7.0). */
function ownPlaces(state, frame) {
  const letter = viewOfFrame(frame);
  if (letter) return paintedPlaces(paintedView(state.room, PAINTED_RELEASE, letter), frame, frame.panel);
  return pressRects(state.room, state.roster, frame.panel, frame);
}

/**
 * What the tags and the Blocked pill keep clear of, besides each other and the room's name and control
 * (measured where they are drawn) (0.6.0): the shell's overlays, and the boxes the room's art keeps clear
 * (`art`: [x0, y0, x1, y1] in the art's own units, such as a window's voyage, a screen or a hatch), placed by
 * the frame. Today's pictures (room-drawing-1.0.0 and older) keep none, so their tags are where 0.5.1 put
 * them; the painted views keep theirs (0.7.0). In the scene's CSS pixels.
 */
export function roomSceneKeepClear(state, frame, art = []) {
  return [...(state.overlays ?? []).map(o => ({ ...o })),
    ...art.map(([x0, y0, x1, y1]) => ({ left: frame.tx + x0 * frame.k, top: frame.ty + y0 * frame.k, width: (x1 - x0) * frame.k, height: (y1 - y0) * frame.k }))];
}

export function mountRoomScene(host, input = {}, handlers = {}) {
  if (!host?.ownerDocument) throw new TypeError('A room scene needs a host element');
  const doc = host.ownerDocument;
  const el = (tag, className, attrs = {}) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  const root = el('div', 'ms-room-scene', { role: 'group', tabindex: '-1' });
  const layers = el('div', 'ms-rs-layers', { 'aria-hidden': 'true' });
  const crowd = el('div', 'ms-rs-people');
  const over = el('div', 'ms-rs-over');
  // The game's films (0.4.0): a container in the scene's own stacking context, like the others, so what
  // the game puts in it interleaves with the pictures and the people by z-index. See films below.
  const films = el('div', 'ms-rs-films', { 'aria-hidden': 'true' });
  root.append(layers, films, crowd, over);
  host.append(root);

  let state = nextRoomSceneInput(ROOM_SCENE_DEFAULTS, input);
  let frame = null, layersKey = null, suspended = false, disposed = false, seq = 0;
  // 0.7.0: a painted view's slots for its people, by place: { body, front, floor (0.7.1) }, in the view's depth order.
  // null otherwise.
  let placeSlots = null;
  // 0.7.1: the people's own module, mounted when the lit room first shows a painted view, and what it was last given.
  let crew = null, crewSent = null;
  // The ambient layer's time: running on the ship's clock, or held still at one sampled moment.
  let ambientLive = false, heldMs = null;
  const people = new Map();
  // The overlay's controls, kept by identity so a focused one survives every ordinary update.
  const overlay = { cover: null, label: null, notice: null, cards: null, cardsBySeat: new Map(), slots: new Map(), control: null, veil: null, away: new Map() };
  const on = { onSeat: handlers.onSeat ?? null, onSlot: handlers.onSlot ?? null, onControl: handlers.onControl ?? null,
    onFocusReturn: handlers.onFocusReturn ?? null };

  const onClick = event => {
    const target = event.target.closest?.('button[data-intent]');
    if (!target || !root.contains(target) || target.getAttribute('aria-disabled') === 'true' || !accepting()) return;
    const { intent, value } = target.dataset;
    if (intent === 'seat') on.onSeat?.(state.people.find(p => String(p.seat) === value)?.seat ?? value);
    else if (intent === 'slot') on.onSlot?.(value);
    else if (intent === 'control') on.onControl?.(value);
  };
  root.addEventListener('click', onClick);
  const accepting = () => !disposed && state.interactive && state.status === 'live';
  // Not taking taps now (reconnecting, not interactive, a control turned off): announced as unavailable
  // and ignored, but still focusable, so an update never drops the focus from under the player.
  const unavailable = (node, off) => (off ? node.setAttribute('aria-disabled', 'true') : node.removeAttribute('aria-disabled'));

  /**
   * Removes a node. If it held the focus (an offer or control that ended), the focus moves to the scene
   * itself, and then onFocusReturn({ intent, value }) tells Frontend which one ended, so it can move the
   * focus on. That is the only time the component moves the focus.
   */
  function remove(node) {
    if (!node) return;
    const active = doc.activeElement;
    const focused = !!active && node.contains(active);
    const ended = focused ? active.closest?.('[data-intent]') : null;
    node.remove();
    if (!focused || disposed) return;
    root.focus({ preventScroll: true });
    const detail = ended ? { intent: ended.dataset.intent, value: ended.dataset.value } : null;
    // After the update has finished, and only if the focus is still on the scene.
    queueMicrotask(() => { if (!disposed && doc.activeElement === root) on.onFocusReturn?.(detail); });
  }
  function release(entry) {
    for (const node of [entry.body, entry.front]) if (node) releaseCrewFigure(root, node);
    remove(entry.group);
  }
  // The boxes the room's art keeps clear, in its own units: none for today's pictures (0.6.0); a painted view's own
  // (0.7.0): its wall screen, its food capsule's hatch and its wall window, in the plate's pixels.
  const artKeepClear = () => { const letter = viewOfFrame(frame); return letter ? paintedView(state.room, PAINTED_RELEASE, letter).keepClear : []; };
  function clearPeople() {
    for (const entry of people.values()) release(entry);
    people.clear();
  }
  const deviceReducedNow = () => !!doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  /**
   * 0.7.1: gives the people's module what changed since it was last given anything (roomPeopleUpdate), and mounts it
   * when the lit room first shows a painted view. The scene's own suspend() and resume() follow its update().
   */
  function driveCrew() {
    const letter = PEOPLE_ROOMS.includes(state.room) ? viewOfFrame(frame) : null;
    const view = letter ? paintedView(state.room, PAINTED_RELEASE, letter) : null;
    const wanted = roomPeopleInput(state, { slots: letter ? placeSlots : null, frame, view: letter, places: view?.places ?? null, deviceReduced: deviceReducedNow() });
    if (!crew) {
      if (!wanted.slots || !wanted.room) return;
      crew = mountRoomPeople(wanted);
      crewSent = wanted;
      if (suspended) crew.suspend();
      return;
    }
    const next = roomPeopleUpdate(crewSent, wanted);
    if (next) { crew.update(next); crewSent = { ...crewSent, ...next }; }
  }
  /** 0.7.1: the slots emptied by the scene itself, whatever the module did, so nothing of the people is left in them. */
  function emptySlots() {
    for (const parts of placeSlots?.values() ?? []) for (const node of [parts.body, parts.front, parts.floor]) node?.replaceChildren();
  }

  /** Builds the room's pictures and ambient layer when the room, the lights or the frame change; true if rebuilt. */
  function paintLayers() {
    const letter = viewOfFrame(frame);
    const key = JSON.stringify([state.room, state.lighting, frame.k, frame.tx, frame.ty, frame.zoom, state.artReady, letter, state.size.width, state.size.height]);
    if (key === layersKey) return false;
    layersKey = key;
    layers.replaceChildren();
    placeSlots = null;
    if (!state.artReady) return true;
    const dark = state.lighting === 'dark';
    if (letter) {
      // 0.7.0: the painted view: its plate, the sky in its openings, its bands and its people's slots, far to near.
      const view = paintedView(state.room, PAINTED_RELEASE, letter);
      placeSlots = mountPainted(doc, layers, { room: state.room, view, frame, size: state.size, dark, id: `rs${++seq}` }).slots;
      return true;
    }
    for (const layer of roomLayers(state.room, { dark })) {
      const art = el('span', 'ms-rs-art');
      art.dataset.layer = layer.id;
      Object.assign(art.style, { left: `${frame.tx}px`, top: `${frame.ty}px`, width: `${1024 * frame.k}px`, height: `${768 * frame.k}px`,
        backgroundImage: `var(${layer.property})`, zIndex: String(2 * Math.round(layer.depth) + 1) });
      layers.append(art);
    }
    // A wider view shows past the picture: the room's extension continues its ceiling and deck there.
    if (frame.zoom < 1) {
      const ext = extensionLayer(state.room, { dark });
      const art = el('span', 'ms-rs-art');
      art.dataset.layer = ext.id;
      Object.assign(art.style, { left: `${frame.tx}px`, top: `${frame.ty - ext.reach * frame.k}px`, width: `${1024 * frame.k}px`,
        height: `${(768 + 2 * ext.reach) * frame.k}px`, backgroundImage: `var(${ext.property})`, zIndex: String(2 * ext.depth + 1) });
      layers.append(art);
    }
    const ambient = ambientLayer(state.room, frame, { dark });
    if (ambient) layers.append(ambient);
    return true;
  }

  // Each ambient animation with how far its opening's clock runs ahead of the ship's (0.7.0: a painted view's wall
  // window, so nothing the ship passes is in two openings at once), in ms; 0 elsewhere.
  const ambientAnimations = () => [...layers.querySelectorAll('svg.amb')].flatMap(svg => {
    const ahead = 1000 * (Number(svg.dataset.ahead) || 0);
    return (svg.getAnimations?.({ subtree: true }) ?? []).map(animation => ({ animation, ahead }));
  });
  /**
   * Where the running voyage stands now on the ship's clock (NaN when it is not running). Read before an update
   * changes anything, so the moment survives an update that also rebuilds the pictures (a new size, the lights).
   */
  const standingNow = () => { const [first] = ambientAnimations(); return ambientLive && first ? Number(first.animation.currentTime) - first.ahead : NaN; };

  /**
   * The ambient layer runs on the ship's one clock while the scene is current, in motion and has a trusted
   * clock: it is set to the clock when it starts running and when its pictures are rebuilt, and then left
   * to run. Otherwise it stands still at one moment, sampled once when it stops: where it stood (`standing`,
   * read before the update, so a rebuild in the same update cannot lose it), or, if it was not running,
   * the clock's moment; with no trusted clock ever given, 0 s. While it stands still no update moves it,
   * whatever the clock does or the pictures do; it goes back on the clock when it runs again.
   */
  function settle(rebuilt, standing = NaN) {
    // The device's Reduce motion counts as well as the game's: a play() here would override the CSS pause.
    const deviceReduced = deviceReducedNow();
    const live = !suspended && state.status === 'live' && !state.reducedMotion && !deviceReduced && state.clock !== null;
    const animations = ambientAnimations();
    if (live) {
      if (!ambientLive || rebuilt) {
        const ms = state.clock.now() - SKY_EPOCH;
        for (const { animation, ahead } of animations) { animation.currentTime = ms + ahead; animation.play(); }
      }
      heldMs = null;
    } else {
      const stopping = ambientLive || heldMs === null;
      if (heldMs === null) {
        heldMs = Number.isFinite(standing) ? standing : state.clock ? state.clock.now() - SKY_EPOCH : 0;
      }
      if (stopping || rebuilt || animations.some(({ animation, ahead }) => animation.currentTime !== heldMs + ahead || animation.playState !== 'paused')) {
        for (const { animation, ahead } of animations) { animation.currentTime = heldMs + ahead; animation.pause(); }
      }
    }
    ambientLive = live;
    setCrewMountMotion(root, state.reducedMotion);
    setCrewMountActivity(root, !suspended && state.status === 'live');
  }

  function figure(entry, person, slot) {
    const dead = person.health === 'Eliminated';
    const gesture = dead ? slot.down : person.health === 'Injured' ? `${slot.gesture}${INJURED}` : slot.gesture;
    const sk = skeletonOf(gesture);
    const outfit = outfitFor(LOCATION_OF[state.room]);
    const unit = slot.scale * frame.k;
    const place = { left: `${frame.tx + slot.at[0] * frame.k - (ax - bx) * unit}px`, top: `${frame.ty + slot.at[1] * frame.k - (ay - by) * unit}px`,
      width: `${box * unit}px`, height: `${box * unit}px` };
    for (const layer of ['body', 'front']) {
      let node = entry[layer];
      if (layer === 'front' && !sk.front?.length) {
        if (node) { releaseCrewFigure(root, node); node.remove(); entry.front = null; }
        continue;
      }
      if (!node) {
        node = el('span', 'ms-rs-fig', { 'aria-hidden': 'true' });
        node.dataset.part = layer;
        entry.group.prepend(node);
        entry[layer] = node;
      }
      const drawn = paintCrewFigure(root, node, state.versions, person.character, sk, { outfit, layer, gesture, still: dead,
        seat: seatNumber(person), point: [sk.head[0] + slot.at[0] / slot.scale, sk.head[1] + slot.at[1] / slot.scale],
        mirror: slot.mirror, cacheTemplate: gesture === slot.gesture });
      if (!drawn) {
        // A match pinned before the crew release: the crew it was drawn with, still.
        const key = JSON.stringify([person.character, outfit, gesture, layer]);
        if (node.dataset.figure !== key) {
          node.innerHTML = crewFigureSvg(person.character, sk, { versions: state.versions, outfit, layer, prefix: `rs${++seq}-${layer}` }) ?? '';
          node.dataset.figure = key;
        }
      }
      Object.assign(node.style, place, { zIndex: String(layer === 'body' ? 2 * Math.round(slot.depth) : 1500 + Math.round(slot.depth)),
        transform: slot.mirror ? 'scaleX(-1)' : '', transformOrigin: `${((ax - bx) / box) * 100}% 0` });
      node.toggleAttribute('data-elim', dead);
    }
  }

  /** Stand-ins and the recoil, on each drawn figure: cheap enough for every frame of a film. */
  function figureMarks() {
    for (const [seat, entry] of people) {
      const standIn = state.standIns.some(s => sameSeat(s, seat));
      const braced = state.brace && sameSeat(state.brace.seat, seat) ? state.brace : null;
      for (const node of [entry.body, entry.front]) {
        if (!node) continue;
        node.toggleAttribute('data-stand-in', standIn);
        node.style.translate = braced ? `${braced.dx}px ${braced.dy}px` : '';
      }
    }
  }

  function tag(entry, person, rect, dim) {
    let node = entry.tag;
    if (!node) { node = el('span', 'ms-rs-tag'); entry.group.append(node); entry.tag = node; }
    const self = sameSeat(state.self, person.seat);
    const status = person.health === 'Injured' ? '· Injured' : person.health === 'Eliminated' ? '· Out' : '';
    const office = person.office === 'captain' || person.office === 'officer' ? person.office : null;
    const content = JSON.stringify([seatNumber(person), self ? 'You' : person.name, status, office]);
    if (node.dataset.content !== content) {
      node.replaceChildren();
      const num = el('b', 'ms-rs-tag__num');
      num.textContent = String(seatNumber(person));
      node.append(num);
      if (office) {
        const badge = el('i', 'ms-rs-tag__office', { title: office === 'captain' ? 'Captain' : 'Officer' });
        badge.innerHTML = iconSvg(office, { filled: true, className: 'ms-rs-ic' });
        node.append(badge);
      }
      const name = el('span', 'ms-rs-tag__name');
      name.textContent = self ? 'You' : person.name;
      node.append(name);
      if (status) { const s = el('span', 'ms-rs-tag__status'); s.textContent = status; node.append(s); }
      node.dataset.content = content;
    }
    node.toggleAttribute('data-self', self);
    node.toggleAttribute('data-active', sameSeat(state.active, person.seat));
    node.toggleAttribute('data-dim', dim);
    // Where it goes is placeTags()'s, once every tag, the room's name and its control are drawn.
    entry.at = { x: rect.left + rect.side / 2, bottom: rect.top + rect.side };
    entry.self = self;
    // The Officer's block (0.6.0, sheet 21): a paper pill over the tag, "Blocked" with the block icon.
    const blocked = sameSeat(state.blocked, person.seat);
    if (blocked && !entry.blocked) {
      entry.blocked = el('span', 'ms-rs-blocked');
      entry.blocked.innerHTML = iconSvg('block', { className: 'ms-rs-ic' });
      const words = el('span');
      words.textContent = 'Blocked';
      entry.blocked.append(words);
      entry.group.append(entry.blocked);
    } else if (!blocked && entry.blocked) { entry.blocked.remove(); entry.blocked = null; }
    entry.blocked?.toggleAttribute('data-dim', dim);
  }

  /**
   * 0.7.0, the owner's rule of 17 November: whoever is in the room but outside this painted view, other than the
   * viewer, shows as a chip on the right edge, "Juno · out of view". Presence is public. Offered, the chip is how they
   * are picked (a seat intent, as a press square's); otherwise it takes no taps. None in the dark or concealed, and
   * none with today's pictures, which show everyone.
   */
  function paintAway() {
    const letter = frame ? viewOfFrame(frame) : null;
    const view = letter ? paintedView(state.room, PAINTED_RELEASE, letter) : null;
    const lit = !!view && state.status !== 'concealed' && state.lighting !== 'dark' && state.artReady;
    const away = lit ? placed(state).filter(({ person, slot }) => !view.places[slot.id] && !sameSeat(state.self, person.seat)) : [];
    const seats = state.targets?.seats ?? null;
    const wanted = new Set(away.map(({ person }) => String(person.seat)));
    for (const [seat, node] of overlay.away) if (!wanted.has(seat)) { remove(node); overlay.away.delete(seat); }
    for (const { person } of away) {
      const id = String(person.seat);
      const offered = !!seats?.some(seat => sameSeat(seat, person.seat));
      let node = overlay.away.get(id);
      if (node && node.dataset.kind !== (offered ? 'offer' : 'chip')) { remove(node); overlay.away.delete(id); node = null; }
      if (!node) {
        node = el(offered ? 'button' : 'span', 'ms-rs-away', offered ? { type: 'button' } : {});
        node.dataset.kind = offered ? 'offer' : 'chip';
        if (offered) node.dataset.intent = 'seat';
        over.append(node);
        overlay.away.set(id, node);
      }
      node.dataset.seat = id;
      const content = JSON.stringify([seatNumber(person), person.name]);
      if (node.dataset.content !== content) {
        const num = el('b', 'ms-rs-tag__num');
        num.textContent = String(seatNumber(person));
        const name = el('span', 'ms-rs-away__name');
        name.textContent = person.name;
        const where = el('span', 'ms-rs-away__where');
        where.textContent = '· out of view';
        const way = el('span', 'ms-rs-away__way', { 'aria-hidden': 'true' });
        way.innerHTML = iconSvg('chevronRight', { className: 'ms-rs-ic' });
        node.replaceChildren(num, name, where, way);
        node.dataset.content = content;
      }
      if (offered) {
        node.dataset.value = String(person.seat);
        node.setAttribute('aria-label', `${person.name}, player ${seatNumber(person)}, out of view`);
        node.toggleAttribute('data-picked', !!state.targets?.picked?.some(seat => sameSeat(seat, person.seat)));
        unavailable(node, !accepting());
      }
      node.toggleAttribute('data-dim', !!seats?.length && !offered);
    }
  }

  /**
   * The out-of-view chips on the right edge, 8 px inside it, level with the room's name and one under another: the
   * ceiling's corner, where nobody stands in any view, so a chip stays put whether or not anyone is offered. Where the
   * text is too large for the name and a chip side by side, the chip goes under the name. Clear of the room's name and
   * control, the shell's overlays (a choice's bar moves them down), what the art keeps clear and every offered square:
   * 6 px clear, or 12 px while offered, so an offered chip's ring stays clear too. Their boxes join `keepClear`, so the
   * tags keep clear of them.
   */
  function placeAway(keepClear) {
    const chips = [...overlay.away.values()];
    if (!chips.length) return;
    const { width, height, pad: bottom } = frame.panel;
    const space = chips.some(node => node.tagName === 'BUTTON') ? 12 : 6;
    const offers = [...people.values()].filter(entry => entry.press?.offsetWidth)
      .map(({ press }) => ({ left: press.offsetLeft, top: press.offsetTop, width: press.offsetWidth, height: press.offsetHeight }));
    // layoutTags keeps a tag clear of a kept box with no space: the chips' space is added to the boxes here.
    const clear = [...keepClear, ...offers].map(b => ({ left: b.left - space, top: b.top - space, width: b.width + 2 * space, height: b.height + 2 * space }));
    let y = overlay.label?.offsetTop ?? 10;
    const measured = chips.map(node => {
      const w = node.offsetWidth || 150, h = node.offsetHeight || 26;
      // layoutTags puts a tag's top `lift` above `at.bottom`: with no lift, `at.bottom` is where the chip's top goes.
      const item = { seat: `away-${node.dataset.seat}`, at: { x: width - 8 - w / 2, bottom: y }, width: w, height: h, self: false };
      y += h + space;
      return item;
    });
    const { places } = layoutTags({ panel: { width, height }, pad: 8, gap: space, lift: 0, footClear: bottom + 8, keepClear: clear, tags: measured });
    const spot = new Map(places.map(p => [String(p.seat), p]));
    chips.forEach((node, i) => {
      const { left, top } = spot.get(measured[i].seat);
      Object.assign(node.style, { left: `${left}px`, top: `${top}px` });
      keepClear.push({ left, top, width: measured[i].width, height: measured[i].height });
    });
  }

  /**
   * The tags whole on screen and apart (#222 item 34), by tag-layout.mjs's rules with the pack's room
   * numbers: centred on the press square and 2 px above its foot, 4 px inside the scene and no lower
   * than the bottom inset and a standard tag's height above its foot, clear of the room's name and its
   * control, the shell's overlays and what the art keeps clear (0.6.0); where two would meet, one moves
   * up, or else down, no further than it needs ("You" first). At the standard text, where none meet and
   * nothing overlays the scene, each is where the pack puts it. The Blocked pill (sheet 21) is centred over
   * its person's tag, 8 px above it as the pack draws it: 0.6.1 places the two as one, before the other
   * tags and by the same rules, so the other tags give way and the pill never leaves its tag.
   * Offsets, not boxes on screen, so a transform around the scene (the board's zoom) never moves a tag.
   */
  function placeTags() {
    const { width, height, pad: bottom } = frame.panel;
    const keepClear = roomSceneKeepClear(state, frame, artKeepClear());
    const label = overlay.label;
    if (label?.offsetWidth) keepClear.push({ left: label.offsetLeft, top: label.offsetTop, width: label.offsetWidth, height: label.offsetHeight });
    const control = overlay.control;
    // The control is centred by a translateX(-50%): its box starts half its width left of its offset.
    if (control?.offsetWidth) keepClear.push({ left: control.offsetLeft - control.offsetWidth / 2, top: control.offsetTop, width: control.offsetWidth, height: control.offsetHeight });
    placeAway(keepClear);
    const shown = [...people.values()].filter(entry => entry.tag && entry.at);
    if (!shown.length) return;
    const measure = entry => ({ seat: entry.group.dataset.seat, at: entry.at, self: entry.self,
      width: entry.tag.offsetWidth || 72, height: entry.tag.offsetHeight || 26 });
    const rules = { panel: { width, height }, pad: 4, gap: 2, lift: 2, footClear: bottom + 26 };
    // The Blocked pill and its person's tag, as one: the pill's height and 8 px ride on the tag's top, the
    // two centred on the tag's press point. Placed first, so the other tags keep 2 px clear of both.
    let others = shown;
    const pilled = shown.find(entry => entry.blocked);
    if (pilled) {
      const pill = pilled.blocked, rise = (pill.offsetHeight || 24) + 8, tag = measure(pilled);
      const w = Math.max(tag.width, pill.offsetWidth || 88), h = tag.height + rise;
      const [unit] = layoutTags({ ...rules, keepClear, tags: [{ ...tag, at: { x: tag.at.x, bottom: tag.at.bottom - rise }, width: w, height: h }] }).places;
      // Both are centred on their left by a translateX(-50%), as the pack's.
      Object.assign(pilled.tag.style, { left: `${unit.left + w / 2}px`, top: `${unit.top + rise}px` });
      Object.assign(pill.style, { left: `${unit.left + w / 2}px`, top: `${unit.top}px` });
      keepClear.push({ left: unit.left - 2, top: unit.top - 2, width: w + 4, height: h + 4 });
      others = shown.filter(entry => entry !== pilled);
    }
    if (!others.length) return;
    const measured = others.map(measure);
    const { places } = layoutTags({ ...rules, keepClear, tags: measured });
    const at = new Map(places.map(p => [String(p.seat), p]));
    others.forEach((entry, i) => {
      const place = at.get(measured[i].seat);
      // The tag is centred on its left by a translateX(-50%), as the pack's.
      Object.assign(entry.tag.style, { left: `${place.left + measured[i].width / 2}px`, top: `${place.top}px` });
    });
  }

  /** The turn mark at the place's own square (`rect`); the press square where a tap lands (`press`, 0.6.0: clear of the shell's overlays). */
  function marks(entry, person, slot, rect, press = rect) {
    const active = sameSeat(state.active, person.seat);
    if (active) {
      if (!entry.turn) { entry.turn = el('span', 'ms-rs-turn', { 'aria-hidden': 'true' }); entry.turn.innerHTML = iconSvg('turn', { filled: true, className: 'ms-rs-ic' }); entry.group.append(entry.turn); }
      // Over the head: the room's drawing's, or a painted view's place's (0.7.0), with room for the mark.
      const headTop = slot.painted ? frame.ty + (slot.painted.head[1] - slot.painted.headR) * frame.k - 26 : frame.ty + (slot.at[1] - 250 * slot.scale) * frame.k;
      Object.assign(entry.turn.style, { left: `${rect.left + rect.side / 2}px`, top: `${Math.max(frame.panel.cap + 2, Math.min(rect.top - 30, headTop))}px` });
    } else if (entry.turn) { entry.turn.remove(); entry.turn = null; }
    rect = press;
    const seats = state.targets?.seats ?? null;
    const target = !!seats?.some(seat => sameSeat(seat, person.seat));
    if (target) {
      if (!entry.press) {
        entry.press = el('button', 'ms-rs-press', { type: 'button' });
        entry.press.dataset.intent = 'seat';
        entry.group.append(entry.press);
      }
      const p = entry.press;
      p.dataset.value = String(person.seat);
      p.setAttribute('aria-label', `${sameSeat(state.self, person.seat) ? 'You' : person.name}, player ${seatNumber(person)}`);
      p.toggleAttribute('data-picked', !!state.targets?.picked?.some(seat => sameSeat(seat, person.seat)));
      unavailable(p, !accepting());
      Object.assign(p.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.side}px`, height: `${rect.side}px` });
    } else if (entry.press) { remove(entry.press); entry.press = null; }
  }

  /** `base`: each place's own square, where its tag and turn mark go; `rects`: where its press square goes (0.6.0). */
  function paintPeople(rects, base = rects) {
    // 0.7.0: in a painted view, those at the places it shows; the people's own module draws them in the slots.
    const letter = viewOfFrame(frame);
    const view = letter ? paintedView(state.room, PAINTED_RELEASE, letter) : null;
    const all = state.status === 'concealed' || state.lighting === 'dark' || !state.artReady ? [] : placed(state);
    const shown = view ? all.filter(({ slot }) => view.places[slot.id]).map(({ person, slot }) => ({ person, slot: { ...slot, painted: view.places[slot.id] } })) : all;
    const keep = new Set(shown.map(({ person }) => String(person.seat)));
    for (const [seat, entry] of people) if (!keep.has(seat)) { release(entry); people.delete(seat); }
    const seats = state.targets?.seats ?? null;
    for (const { person, slot } of shown) {
      const id = String(person.seat);
      let entry = people.get(id);
      if (!entry) {
        entry = { group: el('div', 'ms-rs-person'), body: null, front: null, tag: null, turn: null, press: null, blocked: null };
        crowd.append(entry.group);
        people.set(id, entry);
      }
      entry.group.dataset.seat = id;
      const rect = base.get(slot.id);
      const dim = !!seats?.length && !seats.some(seat => sameSeat(seat, person.seat));
      if (!view) figure(entry, person, slot);
      for (const node of [entry.body, entry.front]) node?.toggleAttribute('data-dim', dim);
      tag(entry, person, rect, dim);
      marks(entry, person, slot, rect, rects.get(slot.id));
    }
  }

  /** One overlay node by name: made once, kept while wanted, removed (focus to the scene) when not. */
  function keep(name, wanted, make) {
    if (!wanted) { remove(overlay[name]); overlay[name] = null; return null; }
    if (!overlay[name]) { overlay[name] = make(); over.append(overlay[name]); }
    return overlay[name];
  }

  function paintOver(rects) {
    const concealed = state.status === 'concealed';
    keep('cover', concealed, () => el('div', 'ms-rs-cover'));
    const label = keep('label', !concealed && state.label !== false, () => {
      const node = el('div', 'ms-rs-label');
      node.append(el('span', 'ms-rs-label__text'));
      return node;
    });
    if (label) label.firstChild.textContent = ROOM_NAMES[state.room];
    paintUnavailable(!concealed && !state.artReady);
    // Offered empty positions, kept by their place.
    const wanted = concealed ? [] : (state.targets?.slots ?? []).filter(id => rects.has(id));
    for (const [id, node] of overlay.slots) if (!wanted.includes(id)) { remove(node); overlay.slots.delete(id); }
    for (const id of wanted) {
      let mark = overlay.slots.get(id);
      if (!mark) {
        mark = el('button', 'ms-rs-slot', { type: 'button', 'aria-label': `Position ${id}` });
        mark.dataset.intent = 'slot';
        mark.dataset.value = id;
        over.append(mark);
        overlay.slots.set(id, mark);
      }
      const picked = state.targets.picked === id || (Array.isArray(state.targets.picked) && state.targets.picked.includes(id));
      const iconKey = state.targets.icon === false ? '' : `${state.targets.icon ?? 'position'}${picked ? ':filled' : ''}`;
      if (mark.dataset.icon !== iconKey) {
        mark.innerHTML = iconKey ? iconSvg(state.targets.icon ?? 'position', { filled: picked, className: 'ms-rs-ic' }) : '';
        mark.dataset.icon = iconKey;
      }
      mark.toggleAttribute('data-picked', picked);
      unavailable(mark, !accepting());
      const r = rects.get(id);
      Object.assign(mark.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.side}px`, height: `${r.side}px` });
    }
    // The room's own control, lit and current only: a button ("Windows · 2"), or a status pill (the Jail's
    // "Detained · you can still vote"). While reconnecting the pack shows none. Kept while its kind stays.
    const c = state.control, status = c?.kind === 'status';
    const showControl = !!c && !concealed && state.lighting === 'lit' && state.status === 'live';
    if (overlay.control && (!showControl || overlay.control.dataset.kind !== (status ? 'status' : 'button'))) { remove(overlay.control); overlay.control = null; }
    if (showControl) {
      if (!overlay.control) {
        overlay.control = el(status ? 'span' : 'button', 'ms-rs-control', status ? {} : { type: 'button' });
        overlay.control.dataset.kind = status ? 'status' : 'button';
        overlay.control.append(el('span', 'ms-rs-control__icon'), el('span', 'ms-rs-control__label'));
        if (!status) overlay.control.dataset.intent = 'control';
        over.append(overlay.control);
      }
      const node = overlay.control;
      if (node.firstChild.dataset.icon !== (c.icon ?? '')) {
        node.firstChild.innerHTML = c.icon ? iconSvg(c.icon, { filled: true, className: 'ms-rs-ic' }) : '';
        node.firstChild.dataset.icon = c.icon ?? '';
      }
      node.lastChild.textContent = c.label;
      if (!status) { node.dataset.value = String(c.id ?? ''); unavailable(node, c.enabled === false || !accepting()); }
    }
    keep('veil', !concealed && state.status === 'stale', () => el('div', 'ms-rs-veil'));
  }

  /** Sheet 45, the room picture unavailable: who is here and where, as portraits; positions and controls still work. */
  function paintUnavailable(shown) {
    const notice = keep('notice', shown, () => {
      const node = el('div', 'ms-rs-notice', { role: 'status' });
      node.innerHTML = iconSvg('warning', { filled: true, className: 'ms-rs-ic' });
      const words = el('span'), title = el('b'), sub = el('small');
      title.textContent = 'Room picture unavailable';
      sub.textContent = 'Positions and controls still work';
      words.append(title, sub);
      node.append(words);
      return node;
    });
    const grid = keep('cards', !!notice && state.lighting === 'lit', () => el('div', 'ms-rs-cards'));
    const shownPeople = grid ? placed(state) : [];
    const keepSeats = new Set(shownPeople.map(({ person }) => String(person.seat)));
    for (const [seat, card] of overlay.cardsBySeat) if (!grid || !keepSeats.has(seat)) { remove(card); overlay.cardsBySeat.delete(seat); }
    if (!grid) return;
    const seats = state.targets?.seats ?? null;
    for (const { person, slot } of shownPeople) {
      const id = String(person.seat);
      const target = !!seats?.some(seat => sameSeat(seat, person.seat));
      let card = overlay.cardsBySeat.get(id);
      if (card && (card.tagName === 'BUTTON') !== target) { remove(card); overlay.cardsBySeat.delete(id); card = null; }
      if (!card) {
        card = el(target ? 'button' : 'div', 'ms-rs-card', target ? { type: 'button' } : {});
        if (target) card.dataset.intent = 'seat';
        const face = el('span', 'ms-rs-card__face', { 'aria-hidden': 'true' });
        const name = el('span', 'ms-rs-card__name');
        name.append(el('b', 'ms-rs-tag__num'), el('span'));
        card.append(face, name, el('small', 'ms-rs-card__place'));
        grid.append(card);
        overlay.cardsBySeat.set(id, card);
      }
      card.dataset.value = id;
      card.children[0].style.backgroundImage = crewPortraitVariable(person.character, state.versions);
      card.children[1].children[0].textContent = String(seatNumber(person));
      card.children[1].children[1].textContent = `${sameSeat(state.self, person.seat) ? 'You' : person.name}${person.health === 'Injured' ? ' · Injured' : person.health === 'Eliminated' ? ' · Out' : ''}`;
      card.children[2].textContent = slot.id;
      if (target) {
        unavailable(card, !accepting());
        card.toggleAttribute('data-picked', !!state.targets?.picked?.some(seat => sameSeat(seat, person.seat)));
      }
    }
  }

  function render() {
    if (disposed) return;
    // Where the voyage stands, before this update replaces any picture.
    const standing = standingNow();
    const { width, height } = state.size;
    const concealed = state.status === 'concealed';
    Object.assign(root.style, { width: `${width}px`, height: `${height}px` });
    // Concealed, not even the room's name is left on the scene for a screen reader to read out.
    if (concealed) delete root.dataset.room; else root.dataset.room = state.room;
    root.dataset.lighting = state.lighting;
    root.dataset.status = state.status;
    root.dataset.motion = state.reducedMotion ? 'reduced' : 'full';
    root.setAttribute('aria-label', concealed ? 'Room hidden' : ROOM_NAMES[state.room]);
    root.toggleAttribute('data-unavailable', !state.artReady);
    crowd.toggleAttribute('inert', concealed);
    // Concealed, the game's films are hidden with everything else of the room.
    films.hidden = concealed;
    frame = roomSceneFrame(state, frame);
    if (concealed) {
      // 0.7.1: the people's module takes down what it drew, then the scene empties the slots itself.
      driveCrew();
      emptySlots();
      placeSlots = null;
      layers.replaceChildren();
      layersKey = null;
      clearPeople();
      paintAway();
      paintOver(new Map());
      settle(true, standing);
      return;
    }
    const rects = new Map(roomScenePlaces(state, frame).map(r => [r.id, r]));
    const base = new Map(ownPlaces(state, frame).map(r => [r.id, r]));
    // 0.7.1: going dark, the people's module takes down what it drew before the room is drawn again, and the scene
    // empties the slots itself.
    if (crewSent?.slots && state.lighting !== 'lit') { driveCrew(); emptySlots(); }
    const rebuilt = paintLayers();
    paintPeople(rects, base);
    driveCrew();
    paintAway();
    figureMarks();
    paintOver(rects);
    placeTags();
    settle(rebuilt, standing);
  }

  function update(next = {}) {
    if (disposed) return;
    state = nextRoomSceneInput(state, next);
    // A film's every frame changes only its stand-ins or recoil: nothing else is drawn again.
    const keys = Object.keys(next);
    if (keys.length && keys.every(key => key === 'brace' || key === 'standIns')) { figureMarks(); driveCrew(); return; }
    render();
  }
  function suspend() { if (disposed) return; const standing = standingNow(); suspended = true; settle(false, standing); crew?.suspend(); }
  function resume() { if (disposed) return; suspended = false; settle(false, standingNow()); crew?.resume(); }
  function dispose() {
    if (disposed) return;
    disposed = true;
    root.removeEventListener('click', onClick);
    // 0.7.1: the people's module goes with the scene and keeps nothing; the scene empties the slots itself.
    crew?.dispose();
    crew = null;
    crewSent = null;
    emptySlots();
    placeSlots = null;
    clearPeople();
    disposeCrewMounts(root);
    root.remove();
  }
  /**
   * The frame a Blackout window holds, or null when nothing is held (lit, outside a window) or after dispose()
   * (0.5.1). Coordinates only: no seat, no person, no target. When the Room view goes (the Board), the mount keeps
   * it with the match, the viewer, the room and the art, and gives it to the next scene of this room as
   * `heldFrame` while the same window lasts, so no press square moves.
   */
  function hold() {
    if (disposed || !frame?.holding) return null;
    const { width, height, cap, pad } = frame.panel;
    return Object.freeze({ context: frame.context, window: frame.window ?? null, k: frame.k, tx: frame.tx, ty: frame.ty, zoom: frame.zoom,
      panel: Object.freeze({ width, height, cap, pad }), cold: !!frame.cold });
  }
  /**
   * Where the scene is: its frame (and the size it was made for, which a hold keeps), each place's press
   * square and, only while the lit room shows them, who is where, in the scene's CSS pixels from its top
   * left. In the dark or concealed it is geometry alone: no seat, no person. After dispose(), null.
   */
  function layout() {
    if (disposed) return null;
    const rects = roomScenePlaces(state, frame);
    const places = rects.map(({ id, left, top, side }) => ({ slot: id, left, top, side }));
    const bySlot = new Map(places.map(p => [p.slot, p]));
    const showsPeople = state.status !== 'concealed' && state.lighting === 'lit';
    const view = viewOfFrame(frame);
    const present = showsPeople ? placed(state) : [];
    return {
      // 0.7.0: `view` is the painted view drawn ('A' to 'E'), or null; its k is CSS pixels per plate pixel.
      frame: { k: frame.k, tx: frame.tx, ty: frame.ty, zoom: frame.zoom, panel: { width: frame.panel.width, height: frame.panel.height },
        held: frame.held, window: frame.window, cold: frame.cold, view },
      places,
      people: present.filter(({ slot }) => bySlot.has(slot.id)).map(({ person, slot }) => ({ seat: person.seat, ...bySlot.get(slot.id) })),
      // 0.7.0: who is in the room but not in this painted view: the viewer, whose eyes it is, and whoever stands out of
      // its slice. Frontend's text alternative lists them; the room's chip for them is the next step.
      offView: present.filter(({ slot }) => !bySlot.has(slot.id)).map(({ person, slot }) => ({ seat: person.seat, slot: slot.id })),
      // 0.6.0: the places whose press square an overlay covers and could not step clear of: offer them another way.
      covered: rects.filter(r => r.covered).map(r => r.id),
    };
  }

  render();
  return Object.freeze({
    update, suspend, resume, dispose, layout, hold, element: root,
    /**
     * The container for the game's films (0.4.0), or null after dispose(). It is in the scene's stacking
     * context and makes none of its own, so its children interleave with the scene by z-index, on the
     * scene's scale: a picture at 2 x depth + 1, a person's body at 2 x depth and front parts at 1500 + depth,
     * the turn mark 3001, positions 3050, press squares 3100, tags 3150, the room's name and control 3200.
     * Coordinates are CSS pixels from the scene's top left, as in layout(). Hidden while concealed; the
     * scene never touches what the game puts in it.
     */
    get films() { return disposed ? null : films; },
    /**
     * 0.7.0: a painted view's slots for its people, by place ('B1'): { body, front, floor }, each an element in the
     * scene's stacking context at its depth in the view's order, between the bands that hide the person and the ones
     * they stand in front of; the floor (0.7.1) under every band, for the shadow. The scene gives them to the people's
     * own module itself (0.7.1), which draws each person there, in the plate's pixels placed by layout().frame
     * (k, tx, ty). null for today's pictures, in the dark, concealed, and after dispose(). Each rebuild of the pictures
     * (a new size, the lights) makes new slots, which the scene hands the module in its next update.
     */
    get slots() { return disposed || !placeSlots || state.status === 'concealed' || state.lighting === 'dark' ? null : placeSlots; },
  });
}
