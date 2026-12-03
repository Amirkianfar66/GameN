import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_ART_RELEASES, PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS,
  PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS,
  PLANET_ROOM_DRAWING_ART_VERSION, PLANET_CANONICAL_FOOD_ART_VERSION, PlanetVersionsSchema,
  resolvePlanetReleaseCapabilities as resolve, planetCanPlayFilm} from '../../packages/contracts/dist/index.js';

const profiles = [PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS,
  PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS];
test('Planet presentation admits only exact gameplay and art pairs', () => {
  let accepted = 0;
  for (const [i, pins] of profiles.entries()) for (let art = 5; art <= 11; art++) {
    const v = {...pins, assetManifestVersion: `design-0.${art}.0`};
    const expected = i === 5 ? art >= 9 : art === 5 || i >= 2 && art >= 6 && art <= 8;
    assert.equal(resolve(v) !== null, expected, `${pins.engineVersion} / ${v.assetManifestVersion}`);
    if (expected) accepted++;
    if (art >= 10) assert.equal(PlanetVersionsSchema.safeParse(v).success, expected);
  }
  assert.equal(accepted, 17);
});
test('changed or incomplete pins cannot activate a presentation capability', () => {
  const valid = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_CANONICAL_FOOD_ART_VERSION};
  for (const key of Object.keys(valid)) {
    const missing = {...valid}; delete missing[key]; assert.equal(resolve(missing), null, `missing ${key}`);
    assert.equal(resolve({...valid, [key]: key === 'protocolVersion' ? 2 : 'unknown'}), null, `changed ${key}`);
  }
  for (const value of [null, undefined, {}, [], {...valid, extra: true}, {...valid, assetManifestVersion: '__proto__'}])
    assert.equal(resolve(value), null);
});
test('Food inherits the existing library, crew and both films without granting other setup flows', () => {
  const pins = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: 'design-0.9.0'};
  const capabilities = resolve(pins);
  for (const key of ['libraryArt', 'crewDrawing', 'roleFilms', 'boardingFilm', 'food']) assert.equal(capabilities[key], true);
  for (const kind of ['role', 'boarding']) {
    assert.equal(planetCanPlayFilm(pins, 3, kind), true);
    for (const flow of [null, undefined, 1, 2, 4, '3']) assert.equal(planetCanPlayFilm(pins, flow, kind), false);
  }
  // A non-film saved flow does not prevent reading the valid match tuple.
  assert.notEqual(resolve(pins), null);
});
test('historical pregame flow semantics stay separate from capability admission', () => {
  const pins = {...PLANET_GAME_PINS, assetManifestVersion: 'design-0.8.0'};
  for (const flow of [undefined, null, 2, 3]) assert.equal(planetCanPlayFilm(pins, flow, 'role'), true);
  for (const flow of [2, 3]) assert.equal(planetCanPlayFilm(pins, flow, 'boarding'), true);
  for (const flow of [undefined, null, 1, 4]) assert.equal(planetCanPlayFilm(pins, flow, 'boarding'), false);
  assert.equal(planetCanPlayFilm({...pins, assetManifestVersion: 'design-0.7.0'}, 3, 'role'), false);
});
test('registered successors retain predecessor capabilities and callers cannot mutate the registry', () => {
  for (const release of Object.values(PLANET_ART_RELEASES)) {
    assert.ok(Object.isFrozen(release) && Object.isFrozen(release.capabilities) && Object.isFrozen(release.pins));
    if (!release.parent) continue;
    const previous = PLANET_ART_RELEASES[release.parent].capabilities;
    for (const key of ['libraryArt', 'crewDrawing', 'roleFilms', 'boardingFilm', 'food'])
      if (previous[key]) assert.equal(release.capabilities[key], true, `successor dropped ${key}`);
  }
});

test('room drawing is opt-in and inherits exactly the original Food presentation', () => {
  const versions = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION};
  const previous = {...versions, assetManifestVersion: 'design-0.9.0'};
  assert.equal(PLANET_ART_RELEASES[versions.assetManifestVersion].parent, previous.assetManifestVersion);
  assert.deepEqual(resolve(versions), {...resolve(previous), roomDrawing:'room-drawing-1.0.0'});
  for (const [art, release] of Object.entries(PLANET_ART_RELEASES)) {
    assert.equal(Object.hasOwn(release.capabilities, 'roomDrawing'), [PLANET_ROOM_DRAWING_ART_VERSION, PLANET_CANONICAL_FOOD_ART_VERSION].includes(art));
  }
  for (const kind of ['role', 'boarding']) for (const flow of [undefined, 1, 2, 3]) {
    assert.equal(planetCanPlayFilm(versions, flow, kind), flow === 3);
  }
});

test('combined art inherits all room and film capabilities and admits canonical Food alone', () => {
  const versions = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_CANONICAL_FOOD_ART_VERSION};
  const previous = {...versions, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION};
  assert.equal(PLANET_ART_RELEASES[versions.assetManifestVersion].parent, previous.assetManifestVersion);
  assert.deepEqual(resolve(versions), {...resolve(previous), foodSurface:'food-0.1.0'});
  for (const [art, release] of Object.entries(PLANET_ART_RELEASES))
    assert.equal(Object.hasOwn(release.capabilities,'foodSurface'), art === versions.assetManifestVersion);
  assert.equal(resolve({...versions,assetManifestVersion:'design-0.9.1'}),null);
  for (const kind of ['role','boarding']) for (const flow of [undefined,1,2,3])
    assert.equal(planetCanPlayFilm(versions,flow,kind),flow===3);
});
