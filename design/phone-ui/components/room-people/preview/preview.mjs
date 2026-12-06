// mothership:dev-only
//
// The room people's preview: the runtime component itself (../room-people.mjs, unchanged) mounted in the room
// scene's own slots (../../room-scene/room-scene.mjs 0.7.0, unchanged), on Room B's five painted views, at the two
// development phones. Until the room scene mounts the people itself (0.7.1, the Rooms builder's), the preview wires
// them as the scene will: the scene's slots, layout().frame, the view's places, the people standing at them with
// { seat, character, place, health }, and the scene's clock, status and Reduce motion.
// The names and seats are the phone pack's synthetic fixtures (design/phone-ui/prototype/fixtures.mjs); the room
// pictures are room-views-1.0.0's web copies, on the properties the game's art bundle defines. Every picture is
// AI-generated; every person is drawn by code.
//   index.html                                              every view and state at 390 × 844 and 430 × 932
//   index.html?single=1&size=390x844&view=A&state=cast       one phone, for a check's captures
//   …&at=<seconds>                                           a fixed moment of the voyage, held still
//   index.html?single=1&probe=1                              the lifecycle probe (probe.mjs)

import { ROOM_SCENE_VERSION, mountRoomScene } from '../../room-scene/room-scene.mjs';
import { SKY_EPOCH } from '../../room-scene/ambient.mjs';
import { paintedView } from '../../room-scene/painted.mjs';
import { ROOM_VIEWS_RELEASE, ROOM_VIEWS_ROOM_B } from '../../room-scene/room-views-room-b.mjs';
import { FIXTURE_LABEL, ROSTER } from '../../../prototype/fixtures.mjs';
import { ROOM_PEOPLE_VERSION, mountRoomPeople } from '../room-people.mjs';
import { runRoomPeopleProbe } from './probe.mjs';

export const PREVIEW_SIZES = Object.freeze({ '390x844': [390, 844], '430x932': [430, 932] });
// The pack's review frames: safe areas 47 and 34 px, a 52 px top bar and 58 px tabs (kit.css).
const BAR_TOP = 47 + 52, BAR_BOTTOM = 34 + 58;

const pictureUrls = new Map();
for (const [letter0, view] of Object.entries(ROOM_VIEWS_ROOM_B.views)) {
  const urls = [];
  for (const { property, file } of view.pictures) {
    // One path segment for each part, so the bundler finds every copy (room-b/<view>/<picture>.webp).
    const [, letter, name] = file.split('/');
    const url = new URL(`../../../../room-views/release/room-views-1.0.0/room-b/${letter}/${name}`, import.meta.url).href;
    document.documentElement.style.setProperty(property, `url("${url}")`);
    urls.push(url);
  }
  pictureUrls.set(letter0, urls);
}
/** A view's pictures decoded, and two frames drawn: what a capture waits for. */
const ready = view => Promise.all((pictureUrls.get(view) ?? []).map(url => { const img = new Image(); img.src = url; return img.decode().catch(() => {}); }))
  .then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));

const params = new URLSearchParams(location.search);
const at = params.has('at') ? Number(params.get('at')) : null;
const clock = at !== null ? { now: () => SKY_EPOCH + at * 1000 } : { now: () => Date.now() };

/** Room B's people for a state: the fixture's seats and names, with a character at each place. */
const PLACES = Object.freeze(['B1', 'B2', 'B3', 'B4', 'B5']);
const CAST = Object.freeze({ B1: 'c8', B2: 'c7', B3: 'c3', B4: 'c4', B5: 'c1' });
const OTHERS = Object.freeze({ B1: 'c2', B2: 'c5', B3: 'c6', B4: 'c9', B5: 'c4' });
const roomB = (characters, health = {}) => PLACES.map((slot, i) => ({ seat: ROSTER[i].seat, slot, character: characters[slot], name: ROSTER[i].name, health: health[slot] ?? 'Healthy' }));

/** Each state, with its scene input and, where it differs, the people's. */
export const PREVIEW_STATES = Object.freeze({
  cast: { caption: 'The accepted cast at their own places', people: roomB(CAST) },
  others: { caption: 'Other characters at the places · the head rule', people: roomB(OTHERS) },
  health: { caption: 'Injured: standing · Out: not drawn', people: roomB(CAST, { B2: 'Injured', B3: 'Eliminated', B5: 'Injured' }) },
  reduced: { caption: 'Reduce motion · held at the pose', people: roomB(CAST), scene: { reducedMotion: true } },
  stale: { caption: 'Reconnecting · held where it stands', people: roomB(CAST), scene: { status: 'stale' } },
  dark: { caption: 'Lights out · nobody drawn', people: roomB(CAST), then: { lighting: 'dark', hold: 'blackout-1' } },
  concealed: { caption: 'Concealed · nothing drawn, nothing kept', people: roomB(CAST), scene: { status: 'concealed' } },
});

// Room scene 0.7.0 gives each place its slots and draws nobody in them, so the preview mounts the people itself.
// From 0.7.1 the scene mounts and drives this component itself, from the same `people` input: the preview then mounts
// none of its own, or everyone would be drawn twice.
const SCENE_DRAWS_PEOPLE = ROOM_SCENE_VERSION !== 'room-scene-0.7.0';

/** Mounts the people in a scene's slots, as room scene 0.7.1 does itself. */
export function wirePeople(scene, sceneInput, people) {
  const frame = scene.layout()?.frame ?? null;
  const view = frame?.view ?? null;
  const places = view ? paintedView('room-b', ROOM_VIEWS_RELEASE, view).places : null;
  const standing = places ? people.filter(p => places[p.slot]) : [];
  return mountRoomPeople({
    slots: scene.slots, frame, view, places,
    people: standing.map(({ seat, character, slot, health }) => ({ seat, character, place: slot, health })),
    clock: sceneInput.clock ?? null, status: sceneInput.status ?? 'live', reducedMotion: !!sceneInput.reducedMotion,
  });
}

function shell(sizeKey) {
  const [width, height] = PREVIEW_SIZES[sizeKey];
  const frame = document.createElement('div');
  frame.className = 'pv-phone';
  Object.assign(frame.style, { width: `${width}px`, height: `${height}px` });
  const top = document.createElement('div');
  top.className = 'pv-bar'; top.dataset.at = 'top'; top.style.height = `${BAR_TOP}px`; top.textContent = 'App top bar (Frontend’s)';
  const bottom = document.createElement('div');
  bottom.className = 'pv-bar'; bottom.dataset.at = 'bottom'; bottom.style.height = `${BAR_BOTTOM}px`; bottom.textContent = 'App tabs (Frontend’s)';
  const host = document.createElement('div');
  host.className = 'pv-host';
  host.style.top = `${BAR_TOP}px`;
  frame.append(top, host, bottom);
  return { frame, host, size: { width, height: height - BAR_TOP - BAR_BOTTOM } };
}

/** One phone showing a view in a state: the scene, then the people in its slots. */
function phone(sizeKey, view, stateKey) {
  const state = PREVIEW_STATES[stateKey];
  const { frame, host, size } = shell(sizeKey);
  return { frame, mount: () => {
    const input = { room: 'room-b', roster: 9, size, people: state.people, roomArt: ROOM_VIEWS_RELEASE, view, clock, label: true, ...(state.scene ?? {}) };
    const scene = mountRoomScene(host, input);
    if (state.then) scene.update(state.then);
    const people = SCENE_DRAWS_PEOPLE ? null : wirePeople(scene, input, state.people);
    if (at !== null) { scene.suspend(); people?.suspend(); }
    return { scene, people };
  } };
}

if (params.get('single') === '1') {
  document.body.classList.add('pv-single');
  if (params.get('probe') === '1') {
    runRoomPeopleProbe().then(probe => { globalThis.__roomPeople = { probe }; }, error => { globalThis.__roomPeople = { probe: { failed: 1, passed: 0, results: [], error: String(error) } }; });
  } else {
    const view = params.get('view') ?? 'A';
    const { frame, mount } = phone(params.get('size') ?? '390x844', view, params.get('state') ?? 'cast');
    document.body.append(frame);
    globalThis.__roomPeople = { ...mount(), ready: ready(view) };
  }
} else {
  const head = document.createElement('header');
  head.className = 'pv-head';
  head.innerHTML = `<h1>Room people · ${ROOM_PEOPLE_VERSION}</h1><p>Room B’s people in the room scene’s own slots, each painted view, at 390 × 844 and 430 × 932. ${FIXTURE_LABEL}.</p>`;
  const grid = document.createElement('main');
  grid.className = 'pv-grid';
  document.body.append(head, grid);
  for (const stateKey of Object.keys(PREVIEW_STATES)) {
    for (const view of ['A', 'B', 'C', 'D', 'E']) {
      for (const sizeKey of Object.keys(PREVIEW_SIZES)) {
        const cell = document.createElement('figure');
        cell.className = 'pv-cell';
        const caption = document.createElement('figcaption');
        caption.innerHTML = `View ${view} · ${PREVIEW_STATES[stateKey].caption}<small>${sizeKey.replace('x', ' × ')}</small>`;
        const { frame, mount } = phone(sizeKey, view, stateKey);
        cell.append(caption, frame);
        grid.append(cell);
        mount();
      }
    }
  }
}
