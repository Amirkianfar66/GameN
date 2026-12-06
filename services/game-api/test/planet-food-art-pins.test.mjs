import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_BLACKOUT_ENGINE_PROFILE} from '@mothership/contracts';
import {denied,memoryPlanetStore,planetServiceHarness} from './planet-service-helper.mjs';
import {successorFoodArt,verifyFoodArtPinPersistence} from './planet-food-art-pins-control.mjs';

test('Food service preserves both exact saved art pins through restart, recovery and both read paths',async()=>{
  await verifyFoodArtPinPersistence(memoryPlanetStore());
});

test('Food successor art rejects non-Food creation and a mismatched persisted session',async()=>{
  const store=memoryPlanetStore();
  await assert.rejects(planetServiceHarness({store,assetManifestVersion:successorFoodArt,
    engineProfile:PLANET_BLACKOUT_ENGINE_PROFILE}));
  assert.deepEqual(store.export(),[],'An invalid creation profile cannot persist a match');

  const existing=await planetServiceHarness({store,assetManifestVersion:'design-0.8.0',
    engineProfile:PLANET_BLACKOUT_ENGINE_PROFILE});
  const saved=await existing.current();
  await store.transaction(tx=>tx.set('session/'+existing.matchId,
    {...saved,versions:{...saved.versions,assetManifestVersion:successorFoodArt}}));
  denied(await existing.invoke(existing.host,'read',{matchId:existing.matchId}),'UNAVAILABLE');
});
