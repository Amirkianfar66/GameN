import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_BLACKOUT_ENGINE_PROFILE, PLANET_FOOD_TASK_ENGINE_PROFILE, PLANET_FOOD_TASK_PINS} from '@mothership/contracts';
import {verifyFoodArtworkPersistence} from './planet-food-art-pin-control.mjs';
import {denied, ok, planetServiceHarness} from './planet-service-helper.mjs';

test('Food artwork pins survive service restart, seat recovery and both read paths', async () => {
  await verifyFoodArtworkPersistence();
});

test('reserved Food successor refuses incompatible creation and saved tuples', async () => {
  const h = await planetServiceHarness({engineProfile: PLANET_BLACKOUT_ENGINE_PROFILE});
  const request = {requestId: h.nextId(), playerCount: 7};
  const original = await h.invoke(h.host, 'create', request);
  ok(original);

  h.reload({assetManifestVersion: 'design-0.9.1'});
  const sessions = () => h.store.export().filter(([key]) => key.startsWith('session/'));
  const savedSessions = sessions();
  denied(await h.operation(h.host, 'create', {playerCount: 7}), 'NOT_ALLOWED');
  assert.deepEqual(sessions(), savedSessions);
  assert.deepEqual(await h.invoke(h.host, 'create', request), original);
  const read = () => h.invoke(h.host, 'read', {matchId: h.matchId});
  assert.deepEqual(ok(await read()).versions, (await h.current()).versions);

  const originalSession = await h.current();
  for (const tuple of [originalSession.versions, {...PLANET_FOOD_TASK_PINS, rulesetHash: '0'.repeat(64)}]) {
    const versions = {...tuple, assetManifestVersion: 'design-0.9.1'};
    await h.store.transaction(tx => tx.set('session/' + h.matchId, {...originalSession, versions}));
    denied(await read(), 'UNAVAILABLE');
  }
});

test('a creation-disabled worker with the successor artwork can still read saved Food sessions', async () => {
  const h = await planetServiceHarness({assetManifestVersion: 'design-0.9.0', engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE});
  h.reload({assetManifestVersion: 'design-0.9.1', engineProfile: undefined, enabled: false});
  assert.deepEqual((await h.read()).versions, {...PLANET_FOOD_TASK_PINS, assetManifestVersion: 'design-0.9.0'});
  denied(await h.operation(h.host, 'create', {playerCount: 7}), 'NOT_ALLOWED');
});
