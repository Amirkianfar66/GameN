// mothership:dev-only
//
// The room scene's preview: the runtime component itself (../room-scene.mjs, unchanged) mounted on the
// phone pack's synthetic fixtures (design/phone-ui/prototype/fixtures.mjs: invented names, seats and
// places, as the review sheets use), at the owner's phone, the two development sizes and a 20:9 Android
// phone, in each state Frontend checks.
// The app's bars around it are plain stand-ins: they are Frontend's. The room pictures come from the
// approved release's own files (room-drawing-1.0.0), set on the CSS properties the game's bundles fill.
//   index.html                                   every state at 402 × 742, 390 × 844, 430 × 932 and 412 × 915
//   index.html?single=1&size=390x844&state=lit   one phone, for the check's captures
//   …&clock=still                                no trusted clock: the ambient layer still at 0 s
//   index.html?single=1&probe=1                  the lifecycle probe (probe.mjs), for the check

import { PLANET_FOOD_TASK_PINS } from '@mothership/contracts';
import { ROOM_NAMES, mountRoomScene } from '../room-scene.mjs';
import { SKY_EPOCH } from '../ambient.mjs';
import { ROOM_ART, ROOM_ART_RELEASE } from '../room-art.mjs';
import { ROOM_EXTENSION } from '../room-extension.mjs';
import { ROOM_VIEWS_ROOM_A } from '../room-views-room-a.mjs';
import { ROOM_VIEWS_RELEASE, ROOM_VIEWS_ROOM_B } from '../room-views-room-b.mjs';
import { FIXTURE_LABEL, ROOM_FIXTURES, SELF, board } from '../../../prototype/fixtures.mjs';
import { runRoomSceneProbe } from './probe.mjs';

export const PREVIEW_SIZES = Object.freeze({ '402x742': [402, 742], '390x844': [390, 844], '430x932': [430, 932], '412x915': [412, 915] });
// The pack's review frames: safe areas 47 and 34 px, a 52 px top bar and 58 px tabs (kit.css). 402 x 742 is the owner's
// own iPhone, one of the beta's three (the owner's direction, 2 December 2026), framed the same way.
const BAR_TOP = 47 + 52, BAR_BOTTOM = 34 + 58;
// 0.7.0: a 20:9 Android phone (the Lead, 30 November 2026): its status bar 24 px and no home bar, so a stage of 412 x 781,
// taller for its width than a painted plate is.
const BARS = Object.freeze({ '412x915': [24 + 52, 58] });

// The release's pictures on the properties the game's art bundles define (room-art.mjs).
for (const art of Object.values(ROOM_ART)) {
  for (const { property, file } of [art.back, ...art.layers, art.dark]) {
    document.documentElement.style.setProperty(property, `url("${new URL(`../../../../room-drawing/assets/${file}`, import.meta.url).href}")`);
  }
}

// The room scene's own extension pictures, on the properties the bundles will define (room-extension.mjs).
for (const ext of Object.values(ROOM_EXTENSION)) {
  for (const { property, file } of [ext.lit, ext.dark]) {
    document.documentElement.style.setProperty(property, `url("${new URL(`../assets/${file}`, import.meta.url).href}")`);
  }
}

// 0.7.0: the painted rooms' release candidate (0.8.0: room-views-1.1.0, Rooms A and B), its web copies on the properties
// its bundle will define (room-views-room-a.mjs, room-views-room-b.mjs). Every picture is AI-generated.
for (const painted of [ROOM_VIEWS_ROOM_A, ROOM_VIEWS_ROOM_B]) {
  for (const view of Object.values(painted.views)) {
    for (const { property, file } of view.pictures) {
      // One path segment for each part, so the bundler finds every copy (<room>/<view>/<picture>.webp).
      const [room, letter, name] = file.split('/');
      document.documentElement.style.setProperty(property, `url("${new URL(`../../../../room-views/release/room-views-1.1.0/${room}/${letter}/${name}`, import.meta.url).href}")`);
    }
  }
}

// The crew release's portraits on the properties the game's crew bundle defines (crewPortraitVariable),
// for the room-picture-unavailable cards.
for (let n = 1; n <= 9; n += 1) {
  document.documentElement.style.setProperty(`--ms-asset-crew-portrait-c${n}`, `url("${new URL(`../../../../crew-drawing/assets/portraits/portrait-c${n}.svg`, import.meta.url).href}")`);
}

// A match pinned to the crew release, as the game's crew runtime requires to draw the approved crew.
const versions = Object.freeze({ assetManifestVersion: 'design-0.9.0', ...PLANET_FOOD_TASK_PINS });
const params = new URLSearchParams(location.search);
// The ship's clock: this device's (a stand-in for the match's server time), none (`clock=still`), or a
// fixed moment of the voyage held still (`at=<seconds>`, as the pack's review sheets hold `amb`).
const at = params.has('at') ? Number(params.get('at')) : null;
const clock = params.get('clock') === 'still' ? null : at !== null ? { now: () => SKY_EPOCH + at * 1000 } : { now: () => Date.now() };

function peopleIn(room) {
  const { place, offices } = ROOM_FIXTURES[room];
  return board({ place }).filter(p => p.location === ROOM_NAMES[room]).map(p => ({
    seat: p.seat, slot: p.slot, character: p.character, name: p.name, health: p.health,
    office: offices.captain === p.seat ? 'captain' : offices.officer === p.seat ? 'officer' : null,
  }));
}
const roomB = peopleIn('room-b');
// A crowded room for the probe (0.6.1): Room A with the pack's four and a fifth at A5, as the Hacker's Scan
// from Room A offers four people there.
const roomA = peopleIn('room-a');
const crowd = Object.freeze({ room: 'room-a', people: [...roomA, { ...roomB.find(p => !roomA.some(q => q.seat === p.seat)), slot: 'A5' }],
  self: SELF, active: SELF, control: null });
const base = Object.freeze({ room: 'room-b', roster: 9, people: roomB, self: SELF, active: ROOM_FIXTURES['room-b'].active,
  control: { id: 'windows', label: 'Windows · 2', icon: 'window' }, versions, clock,
  // A match on the approved room pictures: the owner's "a fifth wider", with the room's extension.
  roomArt: ROOM_ART_RELEASE });
// 0.8.0: Room A on the painted rooms' release, with its own four and no control of its own.
const baseA = Object.freeze({ ...base, room: 'room-a', people: roomA, active: ROOM_FIXTURES['room-a'].active, control: null, roomArt: ROOM_VIEWS_RELEASE });

/** Each state Frontend checks before the first connection (#222), and a few more of sheet 21's. */
export const PREVIEW_STATES = Object.freeze({
  lit: { caption: 'Lit · another player’s turn', input: base },
  own: { caption: 'Lit · your turn', input: { ...base, active: SELF } },
  targets: { caption: 'Targets offered · one picked', input: { ...base, active: SELF, control: null, targets: { seats: [3, 6, 8], picked: [6] } } },
  moves: { caption: 'Empty positions offered', input: { ...base, active: SELF, control: null, targets: { slots: ['B5'], picked: null, icon: 'move' } } },
  dark: { caption: 'Lights out · the lit frame held', input: base, then: { lighting: 'dark', hold: 'blackout-1', control: null } },
  cold: { caption: 'Opened in the dark · no lit frame', input: { ...base, lighting: 'dark', people: [], control: null } },
  stale: { caption: 'Reconnecting · the last room, dimmed', input: { ...base, status: 'stale' } },
  concealed: { caption: 'Concealed', input: { ...base, status: 'concealed' } },
  reduced: { caption: 'Reduce motion · still', input: { ...base, reducedMotion: true } },
  unavailable: { caption: 'Room picture unavailable', input: { ...base, artReady: false } },
  today: { caption: 'Older room art · the pack’s framing (#229)', input: { ...base, roomArt: null } },
  // 0.7.0: the painted view from this player's own place; its people are the people module's, not drawn here.
  painted: { caption: 'Painted view · from your place (people: their own module)', input: { ...base, roomArt: ROOM_VIEWS_RELEASE } },
  'painted-dark': { caption: 'Painted view · lights out, held', input: { ...base, roomArt: ROOM_VIEWS_RELEASE }, then: { lighting: 'dark', hold: 'blackout-1', control: null } },
  // 0.7.0: someone out of view offered and picked: the chip on the right edge is how they are picked.
  'painted-offer': { caption: 'Painted view · targets offered, the one out of view picked', input: { ...base, roomArt: ROOM_VIEWS_RELEASE, active: SELF, control: null, targets: { seats: [3, 6, 8], picked: [6] } } },
  // 0.8.0: Room A painted. Its fixtures' four are players 1, 4, 7 and 9 at A1 to A4; this player (4) is at A2 and sees
  // view B, the round window's. Its people come with the people's module 0.2.0: until then its slots stay empty.
  'painted-a': { caption: 'Room A painted · from your place, A2 (view B)', input: baseA },
  'painted-a-d': { caption: 'Room A painted · view D asked for', input: { ...baseA, view: 'D' } },
  'painted-a-set': { caption: 'Room A painted · a viewer with no place in the room (view A)', input: { ...baseA, self: null } },
  'painted-a-dark': { caption: 'Room A painted · lights out, held', input: baseA, then: { lighting: 'dark', hold: 'blackout-1' } },
  'painted-a-concealed': { caption: 'Room A painted · concealed', input: { ...baseA, status: 'concealed' } },
  'painted-a-offer': { caption: 'Room A painted · targets offered, the one out of view picked', input: { ...baseA, active: SELF, targets: { seats: [1, 7, 9], picked: [7] } } },
});

const intents = [];
const handlers = {
  onSeat: seat => intents.push(['seat', seat]),
  onSlot: slot => intents.push(['slot', slot]),
  onControl: id => intents.push(['control', id]),
};

/** A phone at a development size: the stand-in bars, and the host between them that the scene fills. */
function shell(sizeKey) {
  const [width, height] = PREVIEW_SIZES[sizeKey];
  const [barTop, barBottom] = BARS[sizeKey] ?? [BAR_TOP, BAR_BOTTOM];
  const frame = document.createElement('div');
  frame.className = 'pv-phone';
  frame.style.width = `${width}px`;
  frame.style.height = `${height}px`;
  const top = document.createElement('div');
  top.className = 'pv-bar'; top.dataset.at = 'top'; top.style.height = `${barTop}px`; top.textContent = 'App top bar (Frontend’s)';
  const bottom = document.createElement('div');
  bottom.className = 'pv-bar'; bottom.dataset.at = 'bottom'; bottom.style.height = `${barBottom}px`; bottom.textContent = 'App tabs (Frontend’s)';
  const host = document.createElement('div');
  host.className = 'pv-host';
  host.style.top = `${barTop}px`;
  frame.append(top, host, bottom);
  return { frame, host, size: { width, height: height - barTop - barBottom } };
}

function phone(sizeKey, stateKey) {
  const state = PREVIEW_STATES[stateKey];
  const { frame, host, size } = shell(sizeKey);
  return { frame, mount: () => {
    const scene = mountRoomScene(host, { ...state.input, size }, handlers);
    if (state.then) scene.update(state.then);
    // A fixed moment is a still picture: the voyage and the crew hold where they are.
    if (at !== null) scene.suspend();
    return scene;
  } };
}

const scenes = [];
let probe = null;
if (params.get('probe')) {
  // The probe mounts its own scenes in a 390 × 844 phone and resizes one to 430 × 932's room area; the
  // crowded room's checks size their scenes to each phone's room area.
  document.body.classList.add('pv-single');
  const { frame, host, size } = shell('390x844');
  document.body.append(frame);
  const large = shell('430x932').size;
  const phones = Object.fromEntries(Object.keys(PREVIEW_SIZES).map(key => [key, shell(key).size]));
  probe = document.fonts.ready.then(() => runRoomSceneProbe({ host, base, size, large, phones, crowd }))
    .catch(error => ({ mode: 'error', ok: false, checks: [], error: String(error?.stack ?? error) }));
} else if (params.get('single')) {
  document.body.classList.add('pv-single');
  const sizeKey = params.get('size') ?? '390x844', stateKey = params.get('state') ?? 'lit';
  if (!PREVIEW_SIZES[sizeKey] || !PREVIEW_STATES[stateKey]) throw new Error(`Unknown size or state: ${sizeKey} ${stateKey}`);
  const p = phone(sizeKey, stateKey);
  document.body.append(p.frame);
  scenes.push(p.mount());
} else {
  const head = document.createElement('header');
  head.className = 'pv-head';
  head.innerHTML = `<h1>Room scene · preview</h1><p>The runtime component, Room B, on the phone pack’s fixtures. ${FIXTURE_LABEL}. The bars are stand-ins for Frontend’s. Desktop browser at each phone’s CSS size: not a phone.</p>`;
  const grid = document.createElement('div');
  grid.className = 'pv-grid';
  document.body.append(head, grid);
  for (const sizeKey of Object.keys(PREVIEW_SIZES)) {
    for (const [stateKey, state] of Object.entries(PREVIEW_STATES)) {
      const cell = document.createElement('figure');
      cell.className = 'pv-cell';
      const caption = document.createElement('figcaption');
      caption.innerHTML = `${state.caption}<small>${sizeKey.replace('x', ' × ')} · state=${stateKey}</small>`;
      const p = phone(sizeKey, stateKey);
      cell.append(caption, p.frame);
      grid.append(cell);
      scenes.push(p.mount());
    }
  }
}

// For the check: settled once fonts and two frames have passed.
window.__roomScene = {
  intents, scenes, probe,
  ready: document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))),
};
