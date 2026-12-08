// The room people component (design/phone-ui/components/room-people): a runtime source the room scene imports as it
// is. Checked here: that its ported files are #335's accepted module byte for byte but for the lines sources.json
// lists, its module graph, its inputs and what it reads of a person, and the head rule. Its drawing and lifecycle are
// checked in a browser, mounted in the room scene's own slots (preview/probe.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOM_VIEWS_ROOM_B } from '../../../design/phone-ui/components/room-scene/room-views-room-b.mjs';
import { paintedView } from '../../../design/phone-ui/components/room-scene/painted.mjs';
import { ROOM_VIEWS_RELEASE } from '../../../design/phone-ui/components/room-scene/room-views-room-b.mjs';
import { ROOM_A_PEOPLE_CAST, ROOM_PEOPLE_CAST, ROOM_PEOPLE_DEFAULTS, ROOM_PEOPLE_VERSION, mountRoomPeople, nextRoomPeopleInput, roomPeopleHead, roomPeopleReach } from '../../../design/phone-ui/components/room-people/room-people.mjs';
import { VISITS } from '../../../design/phone-ui/components/room-people/room-b-views/cameras-data.mjs';
import { ROOM_VIEWS } from '../../../design/phone-ui/components/room-people/room-b-views/views.mjs';
import { VISITS as VISITS_A } from '../../../design/phone-ui/components/room-people/room-a-views/cameras-a.mjs';
import { ROOM_A_VIEWS } from '../../../design/phone-ui/components/room-people/room-a-views/views.mjs';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const COMPONENT = join(REPO, 'design/phone-ui/components/room-people');
const SOURCES = JSON.parse(readFileSync(join(COMPONENT, 'sources.json'), 'utf8'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
const CREW = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9'];
const PLACES = ['B1', 'B2', 'B3', 'B4', 'B5'];

function filesUnder(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? filesUnder(join(folder, e.name)) : [join(folder, e.name)]));
}

/** The static imports of a module, followed through relative ones. */
function graph(entry) {
  const seen = new Map();
  const visit = file => {
    if (seen.has(file)) return;
    const source = readFileSync(file, 'utf8');
    const specifiers = [...source.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+'([^']+)'|^\s*import\s+'([^']+)'|import\(\s*'([^']+)'\s*\)/gm)].map(m => m[1] ?? m[2] ?? m[3]);
    seen.set(file, specifiers);
    for (const s of specifiers) if (s.startsWith('.')) visit(resolve(dirname(file), s));
  };
  visit(entry);
  return seen;
}

test('the version and the inputs', () => {
  assert.equal(ROOM_PEOPLE_VERSION, 'room-people-0.2.0');
  assert.equal(SOURCES.component, ROOM_PEOPLE_VERSION);
  assert.deepEqual(Object.keys(ROOM_PEOPLE_DEFAULTS), ['room', 'slots', 'frame', 'view', 'places', 'people', 'standIns', 'brace', 'clock', 'reducedMotion', 'status']);
  assert.equal(ROOM_PEOPLE_DEFAULTS.room, 'room-b');
  assert.ok(Object.isFrozen(ROOM_PEOPLE_DEFAULTS));
});

/** Undoes each listed change of a ported file, in the source's order, and checks the rebuilt text is the source's. */
function rebuilt(entry) {
  const ported = readFileSync(join(COMPONENT, entry.file), 'utf8');
  let source = '', at = 0, from = 0;
  for (const change of entry.changes) {
    assert.ok(change.why, `${entry.file}: every change says why`);
    const same = change.at - from;
    assert.ok(same >= 0, `${entry.file}: changes in order`);
    source += ported.slice(at, at + same);
    at += same;
    assert.equal(ported.slice(at, at + change.now.length), change.now, `${entry.file}: line ${change.line} is the listed new text`);
    at += change.now.length;
    source += change.was;
    from = change.at + change.was.length;
  }
  return source + ported.slice(at);
}

test('every ported file is #335\'s byte for byte, but for the lines sources.json lists', () => {
  assert.equal(SOURCES.from.pr, 335);
  assert.equal(SOURCES.from.commit, '670c6f120fa164b9d82805021c4675c60a8977fa');
  assert.equal(SOURCES.files.length, 23);
  for (const entry of SOURCES.files) {
    const ported = readFileSync(join(COMPONENT, entry.file), 'utf8');
    // Undo each listed change in the source's order: what is between them is the same text in both.
    let source = '', at = 0, from = 0;
    for (const change of entry.changes) {
      assert.ok(change.why, `${entry.file}: every change says why`);
      const same = change.at - from;
      assert.ok(same >= 0, `${entry.file}: changes in order`);
      source += ported.slice(at, at + same);
      at += same;
      assert.equal(ported.slice(at, at + change.now.length), change.now, `${entry.file}: line ${change.line} is the listed new text`);
      at += change.now.length;
      source += change.was;
      from = change.at + change.was.length;
    }
    source += ported.slice(at);
    assert.equal(Buffer.byteLength(source), entry.bytes, `${entry.file}: the source's size`);
    assert.equal(sha256(source), entry.sha256, `${entry.file}: rebuilt, it is #335's file`);
  }
});

test('the listed changes are only the imports, the header lines and the walks cut from the camera', () => {
  const kinds = SOURCES.files.flatMap(entry => entry.changes.map(change => ({ file: entry.file, kind: change.why.split(':')[0], change })));
  assert.deepEqual([...new Set(kinds.map(k => k.kind))].sort(), ['cut', 'header', 'imports']);
  for (const { file, kind, change } of kinds) {
    if (kind === 'imports') assert.match(change.now, /^(?:export \* as \w+|import \{\w+\}) from '[^']+';$/, `${file}: an import line`);
    if (kind === 'header') assert.ok(change.now.split('\n').every(line => line.startsWith('//')), `${file}: a comment`);
    if (kind === 'cut') {
      assert.equal(file, 'room-b-views/camera.mjs');
      assert.equal(change.now, '');
      for (const name of ['pathOf', 'walkOf', 'lampsAt']) assert.match(change.was, new RegExp(`export function ${name}\\(`));
    }
  }
});

test('the two excerpts are their sources\' text: finishAt from the walker, the cameras from the visits\' data', () => {
  const [finish, cameras] = SOURCES.excerpts;
  assert.equal(finish.file, 'room-b-views/finish.mjs');
  const text = readFileSync(join(COMPONENT, finish.file), 'utf8');
  const body = text.slice(text.indexOf('\n\n') + 2).replace(/\n$/, '');
  assert.equal(sha256(body), finish.taken);
  assert.equal(cameras.file, 'room-b-views/cameras-data.mjs');
  assert.equal(sha256(JSON.stringify(VISITS)), cameras.taken);
  assert.deepEqual(Object.keys(VISITS.views), ['A', 'B', 'C', 'D', 'E']);
  for (const view of Object.values(VISITS.views)) assert.deepEqual(Object.keys(view), ['camera']);
});

test('Room A (0.2.0): every ported file is #403\'s byte for byte, but for the lines sources.json lists', () => {
  const roomA = SOURCES.roomA;
  assert.equal(roomA.from.pr, 403);
  assert.equal(roomA.from.commit, 'd38d8d729b090ed46328c17ba6aded5f6f024690');
  assert.equal(roomA.from.set, 'room-a-view-d');
  assert.equal(roomA.files.length, 12);
  for (const entry of roomA.files) {
    assert.ok(entry.file.startsWith('room-a-views/'), `${entry.file}: in Room A's folder`);
    const source = rebuilt(entry);
    assert.equal(Buffer.byteLength(source), entry.bytes, `${entry.file}: the source's size`);
    assert.equal(sha256(source), entry.sha256, `${entry.file}: rebuilt, it is #403's file`);
  }
});

test('Room A\'s listed changes: the header lines, the imports, the walks cut from the camera, and the B, C and E sheet', () => {
  const kinds = SOURCES.roomA.files.flatMap(entry => entry.changes.map(change => ({ file: entry.file, kind: change.why.split(':')[0], change })));
  assert.deepEqual([...new Set(kinds.map(k => k.kind))].sort(), ['cut', 'header', 'imports', 'sheet']);
  const sheet = ['room-a-views/measured.mjs', 'room-a-views/people-views.mjs', 'room-a-views/stations-a.mjs', 'room-a-views/views.mjs'];
  for (const { file, kind, change } of kinds) {
    if (kind === 'imports') assert.ok(change.now.split('\n').filter(Boolean).every(line => /^import \{[^}]+\} from '[^']+';$/.test(line)), `${file}: import lines`);
    if (kind === 'header') assert.ok(change.now.split('\n').filter(Boolean).every(line => line.startsWith('//')), `${file}: a comment`);
    if (kind === 'cut') {
      assert.equal(file, 'room-a-views/camera.mjs');
      assert.equal(change.now, '');
      for (const name of ['pathOf', 'walkOf', 'lampsAt']) assert.match(change.was, new RegExp(`export function ${name}\\(`));
    }
    if (kind === 'sheet') assert.ok(sheet.includes(file), `${file}: the sheet's drawing is in the views' files only`);
  }
});

test('Room A\'s three excerpts are their sources\' text: placeInFrame, offAxis, and the cameras from the visits\' data', () => {
  const [capsule, walk, cameras] = SOURCES.roomA.excerpts;
  for (const excerpt of [capsule, walk]) {
    const text = readFileSync(join(COMPONENT, excerpt.file), 'utf8');
    assert.equal(sha256(text.slice(text.indexOf('\n\n') + 2).replace(/\n$/, '')), excerpt.taken, `${excerpt.file}: the lines taken`);
  }
  assert.deepEqual([capsule.file, walk.file, cameras.file], ['room-a-views/at-capsule.mjs', 'room-a-views/walk.mjs', 'room-a-views/cameras-a.mjs']);
  assert.equal(sha256(JSON.stringify(VISITS_A)), cameras.taken);
  assert.equal(VISITS_A.room, 'room-a');
  assert.deepEqual(Object.keys(VISITS_A.views), ['A', 'B', 'C', 'D', 'E']);
  for (const view of Object.values(VISITS_A.views)) assert.deepEqual(Object.keys(view), ['camera', 'people']);
});

test('the folder holds the ported files, the excerpts, the component and its record, its preview and its review', () => {
  const listed = new Set([...SOURCES.files.map(f => f.file), ...SOURCES.excerpts.map(f => f.file), ...SOURCES.roomA.files.map(f => f.file), ...SOURCES.roomA.excerpts.map(f => f.file), 'room-people.mjs', 'sources.json']);
  const runtime = filesUnder(COMPONENT).map(f => relative(COMPONENT, f).split('\\').join('/')).filter(f => !f.startsWith('preview/') && !f.startsWith('review/'));
  assert.deepEqual(runtime.sort(), [...listed].sort());
});

test('the module graph: the component, the scene\'s ship clock, and the game\'s crew and scene drawing where they live', () => {
  const files = [...graph(join(COMPONENT, 'room-people.mjs')).entries()];
  const allowed = [
    'design/phone-ui/components/room-people/',
    'design/phone-ui/components/room-scene/ambient.mjs',
    // The ship's clock's epoch (SKY_EPOCH), with what ambient.mjs itself imports: the board's night lighting.
    'apps/game/hosted/board-v2-drawing/lighting.mjs',
    'apps/game/hosted/board-v2-drawing/scene-kit.mjs',
    'apps/game/hosted/crew-drawing/',
    'apps/game/hosted/scene-drawing/',
  ];
  for (const [file, specifiers] of files) {
    const path = relative(REPO, file).split('\\').join('/');
    assert.ok(allowed.some(prefix => path.startsWith(prefix)), `${path} is outside the component's graph`);
    assert.doesNotMatch(path, /walker|visits-data|room-b-visit\/(?!stand\.mjs)/, `${path}: walkers and visits are the second version's`);
    for (const s of specifiers) assert.ok(s.startsWith('.'), `${path} imports a package: ${s}`);
  }
  for (const [file] of files.filter(([f]) => f.startsWith(COMPONENT))) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /mothership:dev-only/, `${relative(REPO, file)}: no development marker in runtime source`);
    assert.doesNotMatch(source, /\bfetch\(|localStorage|sessionStorage|console\.|\beval\(|new Function/, `${relative(REPO, file)}: nothing fetched, stored or logged`);
  }
});

test('the room scene\'s places are the accepted cast\'s, in every view', () => {
  assert.deepEqual(ROOM_PEOPLE_CAST, { B1: 'c8', B2: 'c7', B3: 'c3', B4: 'c4', B5: 'c1' });
  for (const [view, spec] of Object.entries(ROOM_VIEWS_ROOM_B.views)) {
    const places = Object.keys(spec.places).sort();
    const stations = Object.keys(ROOM_VIEWS[view].stations).map(id => Object.keys(ROOM_PEOPLE_CAST).find(p => ROOM_PEOPLE_CAST[p] === id)).sort();
    assert.deepEqual(places, stations, `view ${view}: the scene's places are the stations`);
    for (const place of places) assert.equal(spec.places[place].crew, ROOM_PEOPLE_CAST[place], `view ${view} ${place}`);
  }
});

test('the head rule: 135 pairs, 34 take the character\'s own approved head, the accepted cast wears its own', () => {
  let pairs = 0, replaced = 0;
  const flagged = [];
  for (const view of ['A', 'B', 'C', 'D', 'E']) {
    for (const place of PLACES) {
      for (const character of CREW) {
        const head = roomPeopleHead(view, place, character);
        if (!head) continue;
        pairs += 1;
        if (head.replaced) {
          replaced += 1;
          assert.ok(['front', 'down', 'back'].includes(head.view));
          assert.equal(head.pose.head.view, head.view);
          const angle = Math.abs(ROOM_VIEWS[view].stations[ROOM_PEOPLE_CAST[place]].angle);
          assert.equal(head.view === 'back', angle > 118, `${view} ${place} ${character}: the back view beyond 118°`);
          if (angle > 65 && angle <= 118) flagged.push(`${view}-${place}-${character}`);
        }
        if (character === ROOM_PEOPLE_CAST[place]) assert.equal(head.replaced, false, `${view} ${place}: the accepted cast's own head`);
      }
    }
  }
  assert.equal(pairs, 135);
  assert.equal(replaced, 34);
  // The twelve on the sheet for the Lead's call: a three-quarter face on a body seen side-on, at A's B2 and E's B3.
  assert.equal(flagged.length, 12);
  assert.deepEqual([...new Set(flagged.map(f => f.slice(0, 4)))].sort(), ['A-B2', 'E-B3']);
});

test('Room A (0.2.0): the cast by place, three stations a view, and every head the character\'s own traced drawing', () => {
  assert.deepEqual(ROOM_A_PEOPLE_CAST, { A1: 'c1', A2: 'c8', A3: 'c9', A4: 'c4', A5: 'c3' });
  let pairs = 0;
  for (const view of ['A', 'B', 'C', 'D', 'E']) {
    const stations = Object.keys(ROOM_A_VIEWS[view].stations).filter(id => ROOM_A_VIEWS[view].stations[id]);
    assert.equal(stations.length, 3, `${view}: three stations`);
    for (const place of ['A1', 'A2', 'A3', 'A4', 'A5']) for (const character of CREW) {
      const head = roomPeopleHead(view, place, character, 'room-a');
      if (!stations.includes(ROOM_A_PEOPLE_CAST[place])) { assert.equal(head, null, `${view} ${place}: no station`); continue; }
      pairs += 1;
      assert.equal(head.kind, 'traced', `${view} ${place} ${character}`);
      assert.equal(head.replaced, false, `${view} ${place} ${character}`);
      assert.equal(head.pose, ROOM_A_VIEWS[view].stations[ROOM_A_PEOPLE_CAST[place]].pose, `${view} ${place}: the place's own pose`);
    }
  }
  assert.equal(pairs, 135);
});

test('the room: Room A takes A1 to A5, and a change of room keeps nothing of the last one', () => {
  const layer = { append() {} };
  const b = nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { view: 'B', slots: new Map([['B2', { body: layer }]]), people: [{ seat: 1, character: 'c2', place: 'B2', health: 'Healthy' }], standIns: [1] });
  const a = nextRoomPeopleInput(b, { room: 'room-a' });
  assert.deepEqual([a.room, a.slots, a.places, a.people, a.standIns, a.brace, a.view], ['room-a', null, null, [], [], null, 'B']);
  assert.throws(() => nextRoomPeopleInput(a, { people: [{ seat: 1, character: 'c2', place: 'B2', health: 'Healthy' }] }), /place is one of/);
  const atA4 = nextRoomPeopleInput(a, { people: [{ seat: 1, character: 'c2', place: 'A4', health: 'Healthy' }] });
  assert.equal(atA4.people[0].place, 'A4');
  assert.equal(nextRoomPeopleInput(atA4, { room: 'room-a' }).people.length, 1, 'the same room again keeps its people');
  assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { room: 'room-c' }), /room is/);
});

/** An object whose listed keys throw when read, to show they never are. */
function trap(base, keys) {
  const object = { ...base };
  for (const key of keys) Object.defineProperty(object, key, { enumerable: true, get() { throw new Error(`${key} was read`); } });
  return object;
}

test('the inputs are a closed set: anything else is refused by its name, and never read', () => {
  for (const key of ['targets', 'control', 'role', 'team', 'office', 'name']) {
    assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, trap({}, [key])), new RegExp(`take no "${key}"`));
    assert.throws(() => mountRoomPeople(trap({}, [key])), new RegExp(`take no "${key}"`));
  }
});

test('a person: only seat, character, place and health are read; nothing of a role, team, offer or control', () => {
  const plain = { seat: 4, character: 'c2', place: 'B3', health: 'Injured' };
  const person = trap(plain, ['role', 'team', 'targets', 'control', 'name', 'office']);
  const next = nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { people: [person] });
  assert.deepEqual(next.people, [plain]);
  assert.deepEqual(Object.keys(next.people[0]), ['seat', 'character', 'place', 'health']);
  assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { people: [{ ...plain, character: 'c10' }] }), /one of the crew/);
  assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { people: [{ ...plain, place: 'A1' }] }), /place is one of/);
  assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { people: [{ ...plain, health: 'Down' }] }), /health is one of/);
});

test('concealed, nothing of who was there is kept; the geometry is', () => {
  const people = [{ seat: 1, character: 'c8', place: 'B1', health: 'Healthy' }];
  const lit = nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { view: 'B', people, standIns: [1], brace: { seat: 1, dx: 2, dy: 0 } });
  const hidden = nextRoomPeopleInput(lit, { status: 'concealed' });
  assert.deepEqual([hidden.people, hidden.standIns, hidden.brace, hidden.view], [[], [], null, 'B']);
  assert.deepEqual(nextRoomPeopleInput(hidden, { status: 'live' }).people, [], 'only a fresh input brings them back');
});

test('the slots: body always, front and floor where the scene has them', () => {
  const layer = { append() {} };
  const slots = new Map([['B2', { body: layer, front: layer }], ['B3', { body: layer }], ['B5', { body: layer, floor: layer }]]);
  const next = nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { slots });
  assert.deepEqual([...next.slots.keys()], ['B2', 'B3', 'B5']);
  assert.equal(next.slots.get('B3').front, null);
  assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { slots: new Map([['B2', { front: layer }]]) }), /body an element/);
  assert.throws(() => nextRoomPeopleInput(ROOM_PEOPLE_DEFAULTS, { slots: new Map([['C1', { body: layer }]]) }), /unknown place/);
});

test('with no slots nothing is drawn, and the lifecycle calls are safe in any order', () => {
  const people = mountRoomPeople({ view: 'A', people: [{ seat: 1, character: 'c7', place: 'B2', health: 'Healthy' }] });
  people.suspend(); people.suspend(); people.update({ slots: null }); people.resume(); people.resume();
  people.dispose(); people.dispose(); people.update({ view: 'B' }); people.resume();
  assert.ok(Object.isFrozen(people));
  assert.deepEqual(Object.keys(people).sort(), ['dispose', 'resume', 'suspend', 'update']);
});

// The reach (0.2.0): where the module can paint for each place of a painted view, in the view's plate pixels.
const REACH = JSON.parse(readFileSync(join(COMPONENT, 'review/reach.json'), 'utf8'));
const PLATE = [0, 0, 1024, 1536];
const VIEWS = ['A', 'B', 'C', 'D', 'E'];
const clip = b => [Math.max(PLATE[0], b[0]), Math.max(PLATE[1], b[1]), Math.min(PLATE[2], b[2]), Math.min(PLATE[3], b[3])];
const inside = (m, b) => m[0] >= b[0] && m[1] >= b[1] && m[2] <= b[2] && m[3] <= b[3];
// The bound Room A's measured boxes replace (0.2.0): the layer square (300 units across, 273 above the feet), 110 below.
const rule = (feet, unit) => clip([Math.floor(feet[0] - 150 * unit), Math.floor(feet[1] - 273 * unit), Math.ceil(feet[0] + 150 * unit), Math.ceil(feet[1] + 110 * unit)]);

test('the reach: a box in the plate where the view draws the place, null anywhere else', () => {
  const rooms = { 'room-a': ['A1', 'A2', 'A3', 'A4', 'A5'], 'room-b': PLACES };
  for (const [room, places] of Object.entries(rooms)) for (const [i, view] of VIEWS.entries()) {
    const drawn = room === 'room-b' ? Object.keys(paintedView('room-b', ROOM_VIEWS_RELEASE, view).places) : Object.keys(REACH.roomA.views[view]);
    assert.ok(!drawn.includes(places[i]), `${room} ${view}: the viewer's own place is not drawn`);
    assert.equal(drawn.length, 3, `${room} ${view}: three places, one out of view`);
    for (const place of places) {
      const reach = roomPeopleReach(room, view, place);
      if (!drawn.includes(place)) { assert.equal(reach, null, `${room} ${view} ${place}`); continue; }
      assert.deepEqual(Object.keys(reach), ['version', 'box']);
      assert.equal(reach.version, 'room-people-0.2.0');
      assert.ok(Object.isFrozen(reach) && Object.isFrozen(reach.box));
      const [x0, y0, x1, y1] = reach.box;
      assert.ok(reach.box.every(Number.isInteger) && x0 < x1 && y0 < y1, `${room} ${view} ${place}: whole pixels, in order`);
      assert.deepEqual(clip(reach.box), reach.box, `${room} ${view} ${place}: inside the plate`);
    }
  }
  for (const args of [['room-c', 'A', 'B2'], ['room-b', 'F', 'B2'], ['room-b', 'A', 'B9'], ['room-b', 'a', 'B2'], ['__proto__', 'A', 'B2'], ['room-b', 'constructor', 'B2'], ['room-b', 'A', 'toString'], [null, null, null], []]) {
    assert.equal(roomPeopleReach(...args), null, JSON.stringify(args));
  }
});

test('the reach: each room\'s boxes hold every pixel measured at the three phones, inside the bound they replace', () => {
  assert.equal(REACH.module, ROOM_PEOPLE_VERSION);
  assert.equal(REACH.moduleFile.sha256, sha256(readFileSync(join(COMPONENT, 'room-people.mjs'))), 'measured on this module file');
  assert.deepEqual(REACH.checks.failed, []);
  assert.deepEqual(REACH.measure.rooms, ['room-b', 'room-a']);
  assert.deepEqual(Object.keys(REACH.measure.sizes).sort(), ['390x844', '402x742', '430x932']);
  assert.equal(REACH.measure.characters, 9);
  assert.equal(REACH.measure.edges, 0);
  assert.equal(REACH.measure.injuredAsHealthy, true);
  for (const view of VIEWS) {
    const places = paintedView('room-b', ROOM_VIEWS_RELEASE, view).places;
    assert.deepEqual(Object.keys(REACH.roomB[view]).sort(), Object.keys(places).sort());
    for (const [place, sizes] of Object.entries(REACH.roomB[view])) {
      assert.deepEqual(Object.keys(sizes).sort(), ['390x844', '402x742', '430x932', 'union']);
      const box = roomPeopleReach('room-b', view, place).box;
      for (const [size, measured] of Object.entries(sizes)) assert.ok(inside(clip(measured), box), `room-b ${view} ${place} ${size}`);
      // The rule Room A's boxes follow holds where the module draws.
      assert.ok(inside(clip(sizes.union), rule(places[place].feet, places[place].unit)), `room-b ${view} ${place}: the rule holds`);
    }
    for (const [place, entry] of Object.entries(REACH.roomA.views[view])) {
      let bound = null;
      for (const { feet, unit } of Object.values(entry.at)) {
        const b = rule(feet, unit);
        bound = bound ? [Math.min(bound[0], b[0]), Math.min(bound[1], b[1]), Math.max(bound[2], b[2]), Math.max(bound[3], b[3])] : b;
      }
      const box = roomPeopleReach('room-a', view, place).box;
      assert.deepEqual(Object.keys(entry.measured).sort(), ['390x844', '402x742', '430x932', 'union']);
      for (const [size, measured] of Object.entries(entry.measured)) assert.ok(inside(clip(measured), box), `room-a ${view} ${place} ${size}`);
      // The measured union, outward to whole pixels and 2 px more. The record keeps it to 0.01 px, so an edge within
      // 0.005 px of a whole pixel may have been on either side of it when the box was made.
      const u = clip(entry.measured.union);
      const low = v => [Math.floor(v - 0.005) - 2, Math.floor(v + 0.005) - 2].map(e => Math.max(0, e));
      const high = (v, end) => [Math.ceil(v - 0.005) + 2, Math.ceil(v + 0.005) + 2].map(e => Math.min(end, e));
      const want = [low(u[0]), low(u[1]), high(u[2], PLATE[2]), high(u[3], PLATE[3])];
      assert.ok(box.every((b, i) => want[i].includes(b)), `room-a ${view} ${place}: the measured union, outward and 2 px more: ${box} for ${u}`);
      // Inside the bound it replaces, which the Rooms builder's front parts, version 2, were cut by.
      assert.ok(inside(box, bound), `room-a ${view} ${place}: inside the bound it replaces`);
    }
  }
});
