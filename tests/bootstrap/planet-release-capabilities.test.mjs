import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_ART_RELEASES, PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS,
  PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS,
  PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION, PLANET_BOARDING_LAST_LIGHT_ART_VERSION, PLANET_PAINTED_ROOMS_FOOD_ART_VERSION, PlanetVersionsSchema,
  resolvePlanetReleaseCapabilities as resolve, planetCanPlayFilm, planetBoardingFilmRelease} from '../../packages/contracts/dist/index.js';

const profiles = [PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS,
  PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS];
const roomArt = [PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION,
  PLANET_BOARDING_LAST_LIGHT_ART_VERSION, PLANET_PAINTED_ROOMS_FOOD_ART_VERSION];
test('Planet presentation admits only exact gameplay and art pairs', () => {
  let accepted = 0;
  for (const [i, pins] of profiles.entries()) for (let art = 5; art <= 10; art++) {
    const v = {...pins, assetManifestVersion: `design-0.${art}.0`};
    const expected = i === 5 ? art === 9 || art === 10 : art === 5 || i >= 2 && art >= 6 && art <= 8;
    assert.equal(resolve(v) !== null, expected, `${pins.engineVersion} / ${v.assetManifestVersion}`);
    if (expected) accepted++;
    if (art === 10) assert.equal(PlanetVersionsSchema.safeParse(v).success, expected);
  }
  assert.equal(accepted, 16);
});
test('changed or incomplete pins cannot activate a presentation capability', () => {
  const valid = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION};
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

test('room drawing inherits Food presentation and only its exact tuple admits the private-film setup', () => {
  const versions = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION};
  const previous = {...versions, assetManifestVersion: 'design-0.9.0'};
  assert.equal(PLANET_ART_RELEASES[versions.assetManifestVersion].parent, previous.assetManifestVersion);
  assert.deepEqual(resolve(versions), {...resolve(previous), roomDrawing:'room-drawing-1.0.0',
    roleFilmSetupFlows:[3,4], boardingSetupFlows:[3,4]});
  for (const [art, release] of Object.entries(PLANET_ART_RELEASES)) {
    assert.equal(Object.hasOwn(release.capabilities, 'roomDrawing'),
      roomArt.includes(art));
  }
  for (const kind of ['role', 'boarding']) {
    for (const flow of [undefined, null, 1, 2, 3, 4, '4', 5]) {
      assert.equal(planetCanPlayFilm(versions, flow, kind), flow === 3 || flow === 4);
    }
    for (const [art, release] of Object.entries(PLANET_ART_RELEASES))
      for (const pins of release.pins)
        assert.equal(planetCanPlayFilm({...pins,assetManifestVersion:art}, 4, kind),
          roomArt.includes(art));
    for (const key of Object.keys(versions))
      assert.equal(planetCanPlayFilm({...versions,[key]:key==='protocolVersion'?2:'unknown'}, 4, kind), false);
  }
});

test('boarding selects the film of the saved release and preserves its inherited capabilities', () => {
  const films = new Map([
    [PLANET_BOARDING_DUSK_ART_VERSION, 'boarding-at-dusk-1.0.0'],
    [PLANET_BOARDING_LAST_LIGHT_ART_VERSION, 'boarding-at-last-light-1.0.0'],
  ]);
  let previous = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION};
  for (const [art, film] of films) {
    const next = {...previous, assetManifestVersion: art};
    assert.equal(PLANET_ART_RELEASES[art].parent, previous.assetManifestVersion);
    assert.deepEqual(resolve(next), {...resolve(previous), roleFilmSetupFlows:[4], boardingSetupFlows:[4], boardingFilmRelease:film});
    assert.equal(planetCanPlayFilm(next, 4, 'role'), true);
    for (const flow of [undefined, null, 1, 2, 3, 5, '4']) assert.equal(planetBoardingFilmRelease(next, flow), null);
    for (const pins of profiles.filter(p => p !== PLANET_FOOD_TASK_PINS)) {
      const invalid = {...pins, assetManifestVersion: art};
      assert.equal(PlanetVersionsSchema.safeParse(invalid).success, false);
      assert.equal(planetBoardingFilmRelease(invalid, 4), null);
    }
    previous = next;
  }
  films.set(PLANET_PAINTED_ROOMS_FOOD_ART_VERSION, 'boarding-at-last-light-1.0.0');
  for (const art of [...Object.keys(PLANET_ART_RELEASES), 'unregistered-art-test']) {
    assert.equal(planetBoardingFilmRelease({...PLANET_FOOD_TASK_PINS, assetManifestVersion: art}, 4), films.get(art) ?? null);
  }
});

test('painted rooms and canonical Food 0.2.2 are selected only on the exact new saved tuple', () => {
  const art = PLANET_PAINTED_ROOMS_FOOD_ART_VERSION;
  const versions = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: art};
  const previous = {...versions, assetManifestVersion: PLANET_BOARDING_LAST_LIGHT_ART_VERSION};
  assert.equal(PLANET_ART_RELEASES[art].parent, previous.assetManifestVersion);
  assert.deepEqual(resolve(versions), {
    ...resolve(previous), roomDrawing:'room-views-1.1.0', foodSurface:'food-0.2.2',
  });
  assert.equal(planetBoardingFilmRelease(versions, 4), 'boarding-at-last-light-1.0.0');
  assert.equal(planetCanPlayFilm(versions, 4, 'role'), true);
  for (const flow of [undefined, null, 1, 2, 3, 5, '4']) {
    assert.equal(planetCanPlayFilm(versions, flow, 'role'), false);
    assert.equal(planetCanPlayFilm(versions, flow, 'boarding'), false);
  }
  for (const pins of profiles.filter(pins => pins !== PLANET_FOOD_TASK_PINS)) {
    const otherGameplay = {...pins, assetManifestVersion: art};
    assert.equal(PlanetVersionsSchema.safeParse(otherGameplay).success, false);
    assert.equal(resolve(otherGameplay), null);
  }
  assert.equal(resolve({...versions, rulesetHash: '0'.repeat(64)}), null);
  for (const [otherArt, release] of Object.entries(PLANET_ART_RELEASES)) {
    if (otherArt === art) continue;
    assert.equal(release.capabilities.foodSurface, undefined);
    assert.notEqual(release.capabilities.roomDrawing, 'room-views-1.1.0');
  }
});
