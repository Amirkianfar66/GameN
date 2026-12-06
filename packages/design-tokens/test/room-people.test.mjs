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
import { ROOM_PEOPLE_CAST, ROOM_PEOPLE_DEFAULTS, ROOM_PEOPLE_VERSION, mountRoomPeople, nextRoomPeopleInput, roomPeopleHead } from '../../../design/phone-ui/components/room-people/room-people.mjs';
import { VISITS } from '../../../design/phone-ui/components/room-people/room-b-views/cameras-data.mjs';
import { ROOM_VIEWS } from '../../../design/phone-ui/components/room-people/room-b-views/views.mjs';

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
  assert.equal(ROOM_PEOPLE_VERSION, 'room-people-0.1.0');
  assert.equal(SOURCES.component, ROOM_PEOPLE_VERSION);
  assert.deepEqual(Object.keys(ROOM_PEOPLE_DEFAULTS), ['slots', 'frame', 'view', 'places', 'people', 'standIns', 'brace', 'clock', 'reducedMotion', 'status']);
  assert.ok(Object.isFrozen(ROOM_PEOPLE_DEFAULTS));
});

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

test('the folder holds the ported files, the excerpts, the component and its record, its preview and its review', () => {
  const listed = new Set([...SOURCES.files.map(f => f.file), ...SOURCES.excerpts.map(f => f.file), 'room-people.mjs', 'sources.json']);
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
