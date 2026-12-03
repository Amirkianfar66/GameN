import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_BLACKOUT_ENGINE_PROFILE,PLANET_CANONICAL_FOOD_ART_VERSION,
  PLANET_ROOM_DRAWING_ART_VERSION} from '@mothership/contracts';
import {denied,memoryPlanetStore,planetServiceHarness} from './planet-service-helper.mjs';
import {verifyFoodArtPinPersistence} from './planet-food-art-pins-control.mjs';

test('Food service preserves all three exact saved art pins through restart, recovery and both read paths',async()=>{
  assert.equal(PLANET_CANONICAL_FOOD_ART_VERSION,'design-0.11.0');
  await verifyFoodArtPinPersistence(memoryPlanetStore());
});

for(const assetManifestVersion of [PLANET_ROOM_DRAWING_ART_VERSION,PLANET_CANONICAL_FOOD_ART_VERSION])
test(`${assetManifestVersion} rejects non-Food creation and a mismatched persisted session`,async()=>{
  const store=memoryPlanetStore();
  await assert.rejects(planetServiceHarness({store,assetManifestVersion,
    engineProfile:PLANET_BLACKOUT_ENGINE_PROFILE}));
  assert.deepEqual(store.export(),[],'An invalid creation profile cannot persist a match');

  const existing=await planetServiceHarness({store,assetManifestVersion:'design-0.8.0',
    engineProfile:PLANET_BLACKOUT_ENGINE_PROFILE});
  const saved=await existing.current();
  await store.transaction(tx=>tx.set('session/'+existing.matchId,
    {...saved,versions:{...saved.versions,assetManifestVersion}}));
  denied(await existing.invoke(existing.host,'read',{matchId:existing.matchId}),'UNAVAILABLE');
});
