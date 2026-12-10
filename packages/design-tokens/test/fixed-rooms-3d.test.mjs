// The Jail and the Private Room in 3D (design/phone-ui/components/jail-room3d, private-room3d and room3d-kit): their
// contracts, checked without a browser and without Three.js. What each room reads (only its view's keys, refused by name
// without the value being read, and nothing private), who it draws for which phone (no one in the Blackout; the Private
// Room only for the two talkers), and the 2D fallback (no WebGL rejects before Three.js is loaded). Their look is
// reviewed by the Lead Designer and the owner on captures; there are no visual baselines here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  JAIL_ROOM3D_VERSION, JAIL_PLACES, JAIL_BENCH, JAIL_PEOPLE_SCALE, JAIL_VIEW_KEYS, JAIL_PERSON_KEYS,
  checkJailView, jailCast, createJailRoom3d, NoWebGLError,
} from '../../../design/phone-ui/components/jail-room3d/jail-room3d.mjs';
import {
  PRIVATE_ROOM3D_VERSION, PRIVATE_PLACES, PRIVATE_VIEW_KEYS, PRIVATE_TALKER_KEYS,
  checkPrivateView, privateCast, createPrivateRoom3d,
} from '../../../design/phone-ui/components/private-room3d/private-room3d.mjs';
import { assertCanPaint } from '../../../design/phone-ui/components/room3d-kit/support.mjs';
import { seatedFacingSvg, SEATED_ANGLE } from '../../../design/phone-ui/components/room3d-kit/seated.mjs';
import { INJURED } from '../../../apps/game/hosted/scene-drawing/gestures.mjs';

const COMPONENTS = new URL('../../../design/phone-ui/components/', import.meta.url);
const source = path => readFileSync(fileURLToPath(new URL(path, COMPONENTS)), 'utf8');

// The plates' cast: five in the Jail (J1 to J5), the private talk's two.
const JAILED = Object.freeze([
  { seat: 'seat-1', character: 'c3', slot: 'J1', health: 'Healthy' },
  { seat: 'seat-3', character: 'c9', slot: 'J2', health: 'Healthy' },
  { seat: 'seat-6', character: 'c1', slot: 'J3', health: 'Healthy' },
  { seat: 'seat-8', character: 'c2', slot: 'J4', health: 'Healthy' },
  { seat: 'seat-9', character: 'c7', slot: 'J5', health: 'Healthy' },
]);
const PAIR = Object.freeze([{ seat: 'seat-5', character: 'c4' }, { seat: 'seat-2', character: 'c8' }]);
const PRIVATE_KEYS = ['role', 'team', 'side', 'claim', 'name', 'offers', 'targets', 'evidence'];

/** An object with one more key whose value throws if it is read, and a count of the reads. */
function withPoisonedKey(base, key) {
  const reads = { count: 0 };
  const object = { ...base };
  Object.defineProperty(object, key, { enumerable: true, get() { reads.count += 1; throw new Error(`${key} was read`); } });
  return { object, reads };
}

/** A deep proxy that records every property read (but array plumbing: indices, length and methods). */
function watched(value, log, path = '') {
  if (value === null || typeof value !== 'object') return value;
  return new Proxy(value, {
    get(target, key, receiver) {
      const result = Reflect.get(target, key, receiver);
      if (typeof key === 'symbol') return result;
      const isArray = Array.isArray(target);
      if (!(isArray && (/^\d+$/.test(key) || key === 'length' || typeof result === 'function' || key === 'constructor'))) log.push(`${path}${isArray ? '[]' : '.'}${key}`.replace(/^\./, ''));
      return watched(result, log, isArray && /^\d+$/.test(key) ? `${path}[]` : `${path}.${key}`);
    },
  });
}

test('the entries, the views and the places load without Three.js; the scenes load it on demand', () => {
  for (const path of ['jail-room3d/jail-room3d.mjs', 'jail-room3d/view.mjs', 'jail-room3d/places.mjs', 'private-room3d/private-room3d.mjs', 'private-room3d/view.mjs', 'private-room3d/places.mjs', 'room3d-kit/support.mjs', 'room3d-kit/seated.mjs']) {
    assert.doesNotMatch(source(path), /from 'three'/, `${path} imports Three.js`);
  }
  assert.match(source('jail-room3d/jail-room3d.mjs'), /await import\('\.\/scene\.mjs'\)/);
  assert.match(source('private-room3d/private-room3d.mjs'), /await import\('\.\/scene\.mjs'\)/);
  assert.match(source('jail-room3d/scene.mjs'), /from 'three'/);
  assert.equal(JAIL_ROOM3D_VERSION, 'jail-room3d-0.3.0');
  assert.equal(PRIVATE_ROOM3D_VERSION, 'private-room3d-0.3.0');
});

test('the Jail reads only its view: any other key is refused by name, its value never read', () => {
  assert.deepEqual(JAIL_VIEW_KEYS, ['people', 'self', 'lighting']);
  assert.deepEqual(JAIL_PERSON_KEYS, ['seat', 'character', 'slot', 'health']);
  for (const key of PRIVATE_KEYS) {
    const { object, reads } = withPoisonedKey({ people: [], self: 'seat-1', lighting: 'lit' }, key);
    assert.throws(() => jailCast(object), { name: 'TypeError', message: `The Jail's view has no ${key}` });
    const person = withPoisonedKey(JAILED[0], key);
    assert.throws(() => jailCast({ people: [person.object], self: 'seat-1', lighting: 'lit' }), { name: 'TypeError', message: `people[0] has no ${key}` });
    assert.equal(reads.count + person.reads.count, 0, `${key}'s value was read`);
  }
  assert.throws(() => checkJailView({ lighting: 'dim' }), { name: 'TypeError', message: 'Lighting is lit or dark' });
});

test('each jailed phone sees from its own place; the others are drawn at theirs, and the phone with no place sees the open front', () => {
  for (const me of JAILED) {
    const cast = jailCast({ people: JAILED, self: me.seat, lighting: 'lit' });
    assert.equal(cast.place, me.slot);
    assert.deepEqual(cast.drawn.map(p => p.slot), JAILED.filter(p => p !== me).map(p => p.slot));
    for (const p of cast.drawn) assert.equal(p.gesture, JAIL_PLACES[p.slot].pose);
  }
  const outside = jailCast({ people: JAILED, self: 'seat-4', lighting: 'lit' });
  assert.equal(outside.place, 'set');
  assert.equal(outside.drawn.length, JAILED.length);
});

test('in the Jail no one eliminated, unplaced or this phone\'s own is drawn; someone injured in their place\'s pose, injured', () => {
  const people = [
    { ...JAILED[0] }, { ...JAILED[1], health: 'Eliminated' }, { ...JAILED[2], health: 'Injured' }, { seat: 'seat-7', character: 'c5', slot: null, health: 'Healthy' },
  ];
  const cast = jailCast({ people, self: 'seat-1', lighting: 'lit' });
  assert.deepEqual(cast.drawn.map(p => [p.seat, p.gesture]), [['seat-6', `${JAIL_PLACES.J3.pose}${INJURED}`]]);
});

test('in the Blackout the Jail draws no one, from every place and from the open front', () => {
  for (const self of [...JAILED.map(p => p.seat), 'seat-4', null]) {
    const cast = jailCast({ people: JAILED, self, lighting: 'dark' });
    assert.deepEqual(cast.drawn, []);
    assert.equal(cast.lighting, 'dark');
  }
});

test('J5 sits at the bench\'s free end, and both on the bench are drawn in front of its edge, on it', () => {
  assert.deepEqual(Object.keys(JAIL_PLACES), ['J1', 'J2', 'J3', 'J4', 'J5']);
  for (const key of ['J1', 'J5']) {
    const place = JAIL_PLACES[key];
    assert.equal(place.pose, 'benchHunched');
    assert.ok(place.sits[0] > JAIL_BENCH.front, `${key} is drawn behind the bench's edge`);
    assert.ok(place.sits[1] > JAIL_BENCH.from && place.sits[1] < JAIL_BENCH.to, `${key} is off the bench`);
  }
  assert.ok(JAIL_PEOPLE_SCALE > 1 && JAIL_PEOPLE_SCALE <= 1.5);
});

test('the Private Room reads only the pair, this phone and the light: any other key is refused by name, its value never read', () => {
  assert.deepEqual(PRIVATE_VIEW_KEYS, ['pair', 'self', 'lighting']);
  assert.deepEqual(PRIVATE_TALKER_KEYS, ['seat', 'character']);
  for (const key of PRIVATE_KEYS) {
    const { object, reads } = withPoisonedKey({ pair: PAIR, self: 'seat-2', lighting: 'lit' }, key);
    assert.throws(() => privateCast(object), { name: 'TypeError', message: `The Private Room's view has no ${key}` });
    const talker = withPoisonedKey(PAIR[0], key);
    assert.throws(() => privateCast({ pair: [talker.object, PAIR[1]], self: 'seat-2', lighting: 'lit' }), { name: 'TypeError', message: `pair[0] has no ${key}` });
    assert.equal(reads.count + talker.reads.count, 0, `${key}'s value was read`);
  }
  assert.throws(() => checkPrivateView({ pair: [PAIR[0]] }), { name: 'TypeError' });
});

test('each talker sees the other across the table from their own chair, P1 the lower player number', () => {
  const mira = privateCast({ pair: PAIR, self: 'seat-2', lighting: 'lit' });
  assert.deepEqual(mira, { place: 'P1', lighting: 'lit', other: { seat: 'seat-5', character: 'c4', place: 'P2' } });
  const atlas = privateCast({ pair: PAIR, self: 'seat-5', lighting: 'lit' });
  assert.deepEqual(atlas, { place: 'P2', lighting: 'lit', other: { seat: 'seat-2', character: 'c8', place: 'P1' } });
  assert.equal(PRIVATE_PLACES.P1.at[0] < PRIVATE_PLACES.P2.at[0], true);
});

test('the Private Room draws nothing, and keeps nothing of the pair, for anyone but the two talkers', () => {
  for (const self of ['seat-1', 'seat-4', null]) {
    const view = checkPrivateView({ pair: PAIR, self, lighting: 'lit' });
    assert.deepEqual(view, { pair: null, self: null, lighting: 'lit' });
    assert.deepEqual(privateCast({ pair: PAIR, self, lighting: 'lit' }), { place: null, lighting: 'lit', other: null });
  }
  assert.deepEqual(privateCast({ pair: null, self: 'seat-2', lighting: 'lit' }), { place: null, lighting: 'lit', other: null });
});

test('in the Blackout the Private Room draws no one', () => {
  for (const self of ['seat-2', 'seat-5']) {
    const cast = privateCast({ pair: PAIR, self, lighting: 'dark' });
    assert.equal(cast.other, null);
    assert.ok(cast.place);
  }
});

test('nothing but the views\' own keys is read', () => {
  const jailLog = [];
  jailCast(watched({ people: JAILED.map(p => ({ ...p })), self: 'seat-1', lighting: 'lit' }, jailLog));
  const jailAllowed = new Set(['people', 'self', 'lighting', ...JAIL_PERSON_KEYS.map(k => `people[].${k}`)]);
  assert.ok(jailLog.includes('people[].health') && jailLog.includes('lighting'), 'the reads were not watched');
  assert.deepEqual([...new Set(jailLog)].filter(key => !jailAllowed.has(key)), []);
  const privateLog = [];
  privateCast(watched({ pair: PAIR.map(p => ({ ...p })), self: 'seat-2', lighting: 'lit' }, privateLog));
  const privateAllowed = new Set(['pair', 'self', 'lighting', ...PRIVATE_TALKER_KEYS.map(k => `pair[].${k}`)]);
  assert.ok(privateLog.includes('pair[].character') && privateLog.includes('self'), 'the reads were not watched');
  assert.deepEqual([...new Set(privateLog)].filter(key => !privateAllowed.has(key)), []);
});

test('the partner across the table is the room people\'s seated pose with an approved head, and nothing else', () => {
  const svg = seatedFacingSvg('c8', { width: 720, height: 720 });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="-90 -40 300 300" width="720" height="720">/);
  assert.equal(SEATED_ANGLE, 35);
  assert.ok(seatedFacingSvg('c4', { head: 'down', width: 10, height: 10 }).length > 1000);
  for (const head of ['back', 'turned', 'side']) assert.throws(() => seatedFacingSvg('c8', { head, width: 10, height: 10 }), /approved face or eyes down/);
  assert.throws(() => seatedFacingSvg('c99', { width: 10, height: 10 }), /No figure for c99/);
});

test('without WebGL both rooms reject with NoWebGLError before Three.js is loaded, and the app keeps its 2D picture', async () => {
  const lost = { count: 0 };
  const canvasWith = webgl => ({
    getContext: kind => (kind === '2d' ? { clearRect() {} } : null),
    ownerDocument: { createElement: () => ({ getContext: kind => (webgl && kind === 'webgl2' ? { getExtension: () => ({ loseContext: () => { lost.count += 1; } }) } : null) }) },
  });
  // No WebGL: rejected here, so scene.mjs (and Three.js, which is not installed for these tests) is never loaded.
  await assert.rejects(createJailRoom3d({ canvas: canvasWith(false) }), NoWebGLError);
  await assert.rejects(createPrivateRoom3d({ canvas: canvasWith(false) }), NoWebGLError);
  // No 2D canvas to draw into: refused as a mistake.
  await assert.rejects(createJailRoom3d({}), { name: 'TypeError' });
  await assert.rejects(createPrivateRoom3d({ canvas: { getContext: () => null } }), { name: 'TypeError' });
  // With WebGL, the probe's context is let go at once.
  assert.ok(assertCanPaint(canvasWith(true)));
  assert.equal(lost.count, 1);
});
