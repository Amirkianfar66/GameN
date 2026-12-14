// The Jail and the Private Room in 3D (design/phone-ui/components/jail-room3d, private-room3d and room3d-kit): their
// contracts, checked without a browser and without Three.js. What each room reads (only its view's keys, refused by name
// without the value being read, and nothing private), who it draws for which phone (no one in the Blackout; the Private
// Room only for the two talkers), the 2D fallback (no WebGL rejects before Three.js is loaded), and that the walls are
// painted in code, with nothing written, and their small things merged at build. Their look is reviewed by the Lead
// Designer and the owner on captures; there are no visual baselines here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  JAIL_ROOM3D_VERSION, JAIL_PLACES, JAIL_BENCH, JAIL_PEOPLE_SCALE, JAIL_VIEW_KEYS, JAIL_PERSON_KEYS,
  checkJailView, jailCast, createJailRoom3d, NoWebGLError,
} from '../../../design/phone-ui/components/jail-room3d/jail-room3d.mjs';
import {
  PRIVATE_ROOM3D_VERSION, PRIVATE_PLACES, PRIVATE_VIEW_KEYS, PRIVATE_TALKER_KEYS,
  checkPrivateView, privateCast, createPrivateRoom3d,
  partnerMotion, partnerMoves, PARTNER_FRAMES, PARTNER_TURNS, PARTNER_TIMING,
} from '../../../design/phone-ui/components/private-room3d/private-room3d.mjs';
import { assertCanPaint } from '../../../design/phone-ui/components/room3d-kit/support.mjs';
import { seatedFacingSvg, SEATED_ANGLE } from '../../../design/phone-ui/components/room3d-kit/seated.mjs';
import { INJURED } from '../../../apps/game/hosted/scene-drawing/gestures.mjs';
import { HEADS } from '../../../apps/game/hosted/crew-drawing/head.mjs';
import { AT_YOU, atYouArt } from '../../../design/phone-ui/components/faces-at-you/at-you.mjs';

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
  for (const path of ['jail-room3d/jail-room3d.mjs', 'jail-room3d/view.mjs', 'jail-room3d/places.mjs', 'private-room3d/private-room3d.mjs', 'private-room3d/view.mjs', 'private-room3d/places.mjs', 'private-room3d/motion.mjs', 'room3d-kit/support.mjs', 'room3d-kit/seated.mjs']) {
    assert.doesNotMatch(source(path), /from 'three'/, `${path} imports Three.js`);
  }
  assert.match(source('jail-room3d/jail-room3d.mjs'), /await import\('\.\/scene\.mjs'\)/);
  assert.match(source('private-room3d/private-room3d.mjs'), /await import\('\.\/scene\.mjs'\)/);
  assert.match(source('jail-room3d/scene.mjs'), /from 'three'/);
  assert.equal(JAIL_ROOM3D_VERSION, 'jail-room3d-0.5.0');
  assert.equal(PRIVATE_ROOM3D_VERSION, 'private-room3d-0.6.0');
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

// ── The partner across the table, alive (the owner, 11 December 2026) ──

/** A motion's drawings, sampled every millisecond over a span: the share of time in each look, and every change. */
function sample(motion, span) {
  const share = {}, changes = [];
  let prev = null;
  for (let t = 0; t < span; t += 1) {
    const { frame } = motion.at(t);
    const look = frame.startsWith('away') ? 'away' : frame.startsWith('down') ? 'down' : 'you';
    share[look] = (share[look] ?? 0) + 1 / span;
    if (frame !== prev) { changes.push([t, frame]); prev = frame; }
  }
  return { share, changes };
}

test('the partner\'s motion takes only a seed chosen on the phone and reduced motion: any other option is refused by name, its value never read', () => {
  for (const key of PRIVATE_KEYS) {
    const { object, reads } = withPoisonedKey({ seed: 7 }, key);
    assert.throws(() => partnerMotion(object), { name: 'TypeError', message: `The partner's motion has no ${key}` });
    assert.equal(reads.count, 0, `${key}'s value was read`);
  }
  const log = [];
  partnerMotion(watched({ seed: 7, reduced: false }, log)).at(5000);
  assert.deepEqual([...new Set(log)].sort(), ['reduced', 'seed']);
  assert.throws(() => partnerMotion({ seed: -1 }), { name: 'TypeError' });
  // The same seed, the same moments; another seed, other moments.
  assert.deepEqual(sample(partnerMotion({ seed: 7 }), 60000).changes, sample(partnerMotion({ seed: 7 }), 60000).changes);
  assert.notDeepEqual(sample(partnerMotion({ seed: 7 }), 60000).changes, sample(partnerMotion({ seed: 8 }), 60000).changes);
});

test('the partner looks at you most of the time, and turns away or down at irregular moments, every few seconds', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const { share, changes } = sample(partnerMotion({ seed }), 120000);
    assert.ok(share.you > 0.6, `seed ${seed}: looking at you ${share.you}`);
    assert.ok(share.you > (share.away ?? 0) && share.you > (share.down ?? 0));
    // The glances: when each turn starts, and how far apart they are.
    const starts = changes.filter(([, f], i) => i > 0 && changes[i - 1][1] === 'you').map(([t]) => t);
    assert.ok(starts.length >= 12 && starts.length <= 40, `seed ${seed}: ${starts.length} glances in two minutes`);
    const gaps = starts.slice(1).map((t, i) => t - starts[i]);
    assert.ok(Math.min(...gaps) >= 2600 + 1100 && Math.max(...gaps) <= 6400 + 2600 + 2 * 440 + 1, `seed ${seed}: gaps ${Math.min(...gaps)}–${Math.max(...gaps)}`);
    assert.ok(new Set(gaps.map(g => Math.round(g / 100))).size > gaps.length / 2, `seed ${seed}: the moments are too regular`);
  }
  const looks = new Set(sample(partnerMotion({ seed: 1 }), 120000).changes.map(([, f]) => f));
  assert.deepEqual([...looks].sort(), Object.keys(PARTNER_FRAMES).sort(), 'every drawing is shown');
});

test('a turn is eased through the drawings in between over a fraction of a second, never a pop', () => {
  const neighbours = new Set();
  for (const path of Object.values(PARTNER_TURNS)) path.forEach((f, i) => { if (i) { neighbours.add(`${path[i - 1]}>${f}`); neighbours.add(`${f}>${path[i - 1]}`); } });
  for (let seed = 1; seed <= 8; seed += 1) {
    const motion = partnerMotion({ seed }), { changes } = sample(motion, 60000);
    for (let i = 1; i < changes.length; i += 1) assert.ok(neighbours.has(`${changes[i - 1][1]}>${changes[i][1]}`), `seed ${seed}: ${changes[i - 1][1]} to ${changes[i][1]} skips the drawings in between`);
    // Each turn, from leaving one look to reaching the next, takes a fraction of a second.
    for (let i = 0; i < changes.length; i += 1) {
      if (!['you', 'away', 'down'].includes(changes[i][1]) || i === 0) continue;
      let j = i - 1; while (j > 0 && !['you', 'away', 'down'].includes(changes[j - 1][1])) j -= 1;
      const took = changes[i][0] - changes[j][0];
      assert.ok(took >= 150 && took <= Math.max(...Object.values(PARTNER_TIMING.turn)), `seed ${seed}: a turn took ${took} ms`);
    }
  }
  for (const f of Object.values(PARTNER_FRAMES)) assert.ok(['front', 'down'].includes(f.head), 'only the approved heads');
});

test('the motion tells the room honestly when the drawing next changes, so a held look draws no frames', () => {
  const motion = partnerMotion({ seed: 3 });
  for (let t = 0; t < 40000; t += 37) {
    const { frame, next, moving } = motion.at(t);
    assert.ok(next > 0);
    // Nothing changes before `next`, and something does at it.
    for (const u of [t + 1, t + next / 2, t + next - 1]) if (u < t + next) assert.equal(motion.at(u).frame, frame);
    assert.notEqual(motion.at(t + next).frame, frame);
    if (!moving) assert.ok(next >= 1 || frame === 'you');
  }
});

test('with reduced motion the partner holds still, looking at you; in the Blackout, or on any other phone, nothing moves', () => {
  const still = partnerMotion({ reduced: true });
  for (const t of [0, 1000, 60000, 3600000]) assert.deepEqual(still.at(t), { frame: 'you', moving: false, next: Infinity });
  const lit = privateCast({ pair: PAIR, self: 'seat-2', lighting: 'lit' });
  assert.equal(partnerMoves(lit, false), true);
  assert.equal(partnerMoves(lit, true), false);
  assert.equal(partnerMoves(privateCast({ pair: PAIR, self: 'seat-2', lighting: 'dark' }), false), false);
  assert.equal(partnerMoves(privateCast({ pair: PAIR, self: 'seat-4', lighting: 'lit' }), false), false);
  assert.equal(partnerMoves(privateCast({ pair: null, self: 'seat-2', lighting: 'lit' }), false), false);
});

test('only the Private Room\'s partner moves: the Jail has no motion and wakes itself for nothing', () => {
  for (const file of ['jail-room3d/jail-room3d.mjs', 'jail-room3d/scene.mjs', 'jail-room3d/view.mjs', 'jail-room3d/room.mjs']) {
    assert.doesNotMatch(source(file), /setTimeout|requestAnimationFrame|setInterval|motion\.mjs/, `${file} moves`);
  }
  // The Private Room wakes itself only for the partner's turns, and stops while the page is hidden.
  const scene = source('private-room3d/scene.mjs');
  assert.match(scene, /visibilitychange/);
  assert.match(scene, /partnerMoves\(cast, reduced\)/);
  // Every drawing of the motion is one the seated partner can be drawn in.
  for (const [key, f] of Object.entries(PARTNER_FRAMES)) assert.ok(seatedFacingSvg('c8', { ...f, prefix: key, width: 10, height: 10 }).length > 1000, key);
});

// ── The walls (the owner, 14 December 2026: "We need more details on the walls of jail and Private Room") ──

test('the walls are painted in code: nothing written on them, and no picture loaded or drawn into them', () => {
  for (const file of ['room3d-kit/paint.mjs', 'room3d-kit/build.mjs', 'jail-room3d/room.mjs', 'private-room3d/room.mjs']) {
    const text = source(file);
    assert.doesNotMatch(text, /fillText|strokeText/, `${file} writes words`);
    assert.doesNotMatch(text, /new Image|drawImage|TextureLoader|ImageLoader|fetch\(/, `${file} loads or draws a picture`);
    assert.doesNotMatch(text, /['"`][^'"`\n]*\.(png|jpe?g|webp|avif)['"`]/, `${file} names a picture`);
  }
});

test('the walls\' small things are built once and merged per material: no draw call per part, nothing per frame', () => {
  assert.match(source('room3d-kit/build.mjs'), /export function mergeStatic\(holder\)/);
  for (const file of ['jail-room3d/room.mjs', 'private-room3d/room.mjs']) {
    const text = source(file);
    assert.match(text, /createBuilder\(detail, ink, \{ lean: true(, shine)? \}\)/, `${file} builds its wall detail lean`);
    const merged = text.indexOf('mergeStatic(detail);'), returned = text.lastIndexOf('return { group, setLighting');
    assert.ok(merged > 0 && merged < returned, `${file} merges its wall detail before the room is returned`);
    assert.doesNotMatch(text, /setTimeout|requestAnimationFrame|setInterval/, `${file} runs something per frame`);
  }
  // Behind the other talker's face the Private Room's side walls are kept calm.
  assert.match(source('private-room3d/room.mjs'), /calmPatch\(group, at\(0\.004, face\.y, face\.z\)/);
});

test('the Jail\'s walls read at a glance by painted light: no light added, the highlights merged, the washes and the lift only in the lit room, calm where heads are seen', () => {
  const text = source('jail-room3d/room.mjs');
  // The same six lights as before: the panel, its glow, the fill, the caged lamp, the signal and the room's own.
  assert.equal((text.match(/new THREE\.(Hemisphere|Spot|Point|Directional|Ambient|RectArea)Light\(/g) ?? []).length, 6);
  // Every pipe's highlight goes into the wall detail, merged with it.
  assert.match(text, /const shine = \{ material: M\.shine, holder: detail, light \}/);
  // The light washed on the walls and the walls' lift are the lit room's only; in the Blackout the highlights are all but out.
  assert.match(text, /lampHalo\.visible = washes\.visible = !dark/);
  assert.match(text, /setScalar\(dark \? 1 : WALL_LIFT\)/);
  assert.match(text, /M\.shine\.emissiveIntensity = dark \? 0\.06 :/);
  // Calm where a head is seen against a wall, as one mesh.
  assert.match(text, /calmPatches\(group, \[/);
  assert.match(source('room3d-kit/build.mjs'), /export function calmPatches\(group, patches, color/);
});

// ── The faces that look at you (the owner, 13 December 2026: "I approve it") ──

test('the faces that look at you are Motion & Cinematics\' file, byte for byte, as the owner approved it', () => {
  const bytes = readFileSync(fileURLToPath(new URL('faces-at-you/at-you.mjs', COMPONENTS)));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '631a0dbf40e15728db7e3aa266609dacaa94204650f81c19ff177b6cda9b43c9');
  assert.equal(AT_YOU, 'at-you');
});

test('looking at you, the partner has the face that looks at you for the eight with eyes; Echo, away and down keep the approved faces', () => {
  assert.equal(PARTNER_FRAMES.you.atYou, true);
  assert.equal(PARTNER_FRAMES.you.head, 'front');
  for (const [key, f] of Object.entries(PARTNER_FRAMES)) if (key !== 'you') assert.ok(!f.atYou, `${key} must keep the approved face`);
  const draw = (id, frame, extra = {}) => seatedFacingSvg(id, { ...PARTNER_FRAMES[frame], prefix: 'f', width: 10, height: 10, ...extra });
  const eight = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
  for (const id of eight) {
    assert.ok(HEADS[id].eyes.length > 0);
    const you = draw(id, 'you'), approved = draw(id, 'you', { atYou: false });
    assert.notEqual(you, approved, `${id} does not look at you`);
    // The view's own art is in the drawing: each eye's new white and iris, exactly as Motion's view draws them.
    const moved = [...atYouArt(id, 'probe').matchAll(/<g clip-path="url\(#probe-eye\d+\)"><g clip-path="url\(#probe-open\d+\)">(.*?)<\/g><\/g>/g)].map(m => m[1]);
    assert.ok(moved.length >= 1, `${id}: Motion's view has no eyes to move`);
    for (const eye of moved) assert.ok(you.includes(eye), `${id}: the drawing lacks the eye that looks at you`);
    for (const eye of moved) assert.ok(!approved.includes(eye), `${id}: the approved face already has it`);
    assert.ok(/at-you/.test(you), `${id}'s face is not the at-you view`);
    for (const frame of ['away', 'away2', 'down', 'down1']) assert.doesNotMatch(draw(id, frame), /at-you/, `${id} ${frame}`);
  }
  // Echo's eyes are behind the visor: the same drawing whether or not the face looks at you.
  assert.equal(HEADS.c9.eyes.length, 0);
  assert.equal(draw('c9', 'you'), draw('c9', 'you', { atYou: false }));
  assert.doesNotMatch(draw('c9', 'you'), /at-you/);
});

test('with the faces, reduced motion still holds the partner looking at you, and the Blackout still draws no one', () => {
  for (const t of [0, 2500, 90000]) assert.equal(partnerMotion({ reduced: true }).at(t).frame, 'you');
  assert.equal(PARTNER_FRAMES[partnerMotion({ reduced: true }).at(0).frame].atYou, true);
  for (const self of ['seat-2', 'seat-5']) {
    const dark = privateCast({ pair: PAIR, self, lighting: 'dark' });
    assert.equal(dark.other, null);
    assert.equal(partnerMoves(dark, false), false);
  }
});

test('when the partner looks at you never depends on a role, side or what was said: only the phone\'s seed and the time', () => {
  // The same seed and time give the same look whatever else is going on; the motion is given nothing else to read.
  for (const key of ['role', 'side', 'team', 'claim', 'said', 'talk', 'evidence']) {
    assert.throws(() => partnerMotion({ seed: 11, [key]: 'anything' }), { name: 'TypeError', message: `The partner's motion has no ${key}` });
  }
  const a = partnerMotion({ seed: 11 }), b = partnerMotion({ seed: 11 });
  for (let t = 0; t < 30000; t += 113) assert.deepEqual(a.at(t), b.at(t));
  assert.equal(partnerMotion.length <= 1, true);
  assert.equal(a.at.length, 1);
  // The scene seeds it on the phone, at random unless a seed is given, and passes it the time alone.
  const scene = source('private-room3d/scene.mjs');
  assert.match(scene, /partnerMotion\(reduced \? \{ reduced \} : \{ seed: ownSeed \}\)/);
  assert.match(scene, /motion\.at\(now\(\) - shownAt\)/);
  assert.match(scene, /getRandomValues/);
});
