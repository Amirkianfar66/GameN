import assert from 'node:assert/strict';
import test from 'node:test';
import {PLANET_ART_RELEASES, PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS,
  PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS,
  PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION, PlanetVersionsSchema,
  resolvePlanetReleaseCapabilities as resolve, planetCanPlayFilm, planetBoardingFilmRelease} from '../../packages/contracts/dist/index.js';

const profiles = [PLANET_ORIGINAL_PINS, PLANET_SYNC_PINS, PLANET_GAME_PINS,
  PLANET_PHONE_OFFER_PINS, PLANET_BLACKOUT_PINS, PLANET_FOOD_TASK_PINS];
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
      [PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION].includes(art));
  }
  for (const kind of ['role', 'boarding']) {
    for (const flow of [undefined, null, 1, 2, 3, 4, '4', 5]) {
      assert.equal(planetCanPlayFilm(versions, flow, kind), flow === 3 || flow === 4);
    }
    for (const [art, release] of Object.entries(PLANET_ART_RELEASES))
      for (const pins of release.pins)
        assert.equal(planetCanPlayFilm({...pins,assetManifestVersion:art}, 4, kind),
          [PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION].includes(art));
    for (const key of Object.keys(versions))
      assert.equal(planetCanPlayFilm({...versions,[key]:key==='protocolVersion'?2:'unknown'}, 4, kind), false);
  }
});

test('Boarding at Dusk selects only the new saved release and preserves private stories and the public room art', () => {
  const previous = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION};
  const next = {...previous, assetManifestVersion: PLANET_BOARDING_DUSK_ART_VERSION};
  assert.equal(PLANET_ART_RELEASES[next.assetManifestVersion].parent, previous.assetManifestVersion);
  assert.deepEqual(resolve(next), {...resolve(previous), roleFilmSetupFlows:[4], boardingSetupFlows:[4], boardingFilmRelease:'boarding-at-dusk-1.0.0'});
  assert.equal(planetBoardingFilmRelease(next, 4), 'boarding-at-dusk-1.0.0');
  assert.equal(planetCanPlayFilm(next, 4, 'role'), true);
  for (const flow of [undefined, null, 2, 3, 5, '4']) assert.equal(planetBoardingFilmRelease(next, flow), null);
  for (const art of Object.keys(PLANET_ART_RELEASES).filter(v => v !== next.assetManifestVersion))
    assert.equal(planetBoardingFilmRelease({...previous, assetManifestVersion: art}, 4), null);
  for (const pins of profiles.filter(p => p !== PLANET_FOOD_TASK_PINS)) {
    const invalid = {...pins, assetManifestVersion: next.assetManifestVersion};
    assert.equal(PlanetVersionsSchema.safeParse(invalid).success, false);
    assert.equal(planetBoardingFilmRelease(invalid, 4), null);
  }
});
