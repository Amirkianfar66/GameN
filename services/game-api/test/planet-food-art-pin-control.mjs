import assert from 'node:assert/strict';
import {PLANET_FOOD_TASK_ENGINE_PROFILE, PLANET_FOOD_TASK_PINS, resolvePlanetReleaseCapabilities} from '@mothership/contracts';
import {denied, ok, planetServiceHarness} from './planet-service-helper.mjs';
import {enterTimedPlanetBoarding} from './planet-timed-reading-helper.mjs';

const frozenArt = 'design-0.9.0';
const successorArt = 'design-0.9.1';
const pins = assetManifestVersion => ({...PLANET_FOOD_TASK_PINS, assetManifestVersion});

async function initialize(h, artwork) {
  const {reading, session} = await enterTimedPlanetBoarding(h);
  assert.deepEqual(reading.versions, pins(artwork));
  assert.deepEqual(session.versions, pins(artwork));
  assert.deepEqual(session.prepared.versions, pins(artwork));
  assert.deepEqual(session.preparedState.versions, pins(artwork));
  h.setTime(session.setup.endsAt);
  assert.equal((await h.service.runDeadline(await h.currentJob())).status, 'advanced');
  const saved = await h.current();
  assert.equal(saved.status, 'running');
  assert.deepEqual(saved.versions, pins(artwork));
  assert.deepEqual(saved.state.versions, pins(artwork));
}

async function readThrough(h, uid, artwork, expectedAdmissions) {
  const nextSequence = async () => (await h.store.transaction(
    tx => tx.get('foodIngressControl/' + h.matchId),
  ))?.nextSequence ?? 1;
  const before = await nextSequence();
  const snapshot = await h.read(uid);
  assert.equal(snapshot.status, 'running');
  for (const view of [snapshot, snapshot.publicView, snapshot.playerView, snapshot.foodPublicView, snapshot.foodPlayerView]) {
    assert.deepEqual(view.versions, pins(artwork));
  }
  const capabilities = resolvePlanetReleaseCapabilities(snapshot.versions);
  assert.equal(capabilities?.food, true);
  assert.equal(capabilities.foodSurface, artwork === successorArt ? 'food-0.1.0' : undefined);
  assert.equal(snapshot.selfSeatId, 'seat-1');
  assert.equal(snapshot.foodPlayerView.seatId, 'seat-1');
  assert.equal(await nextSequence(), before + expectedAdmissions,
    expectedAdmissions ? 'The read was admitted to the ordered Food queue' : 'The settled read used the Food fast path');
}

export async function verifyFoodArtworkPersistence(store) {
  const options = {store, humans: 7, setupFlowVersion: 3, engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE};
  const original = await planetServiceHarness({...options, assetManifestVersion: frozenArt});
  await initialize(original, frozenArt);

  original.reload({assetManifestVersion: successorArt});
  await readThrough(original, original.players[0], frozenArt, 1);
  await readThrough(original, original.players[0], frozenArt, 0);

  const recoveredUid = original.nextId();
  const token = ok(await original.operation(original.host, 'issueRecovery', {matchId: original.matchId, seatId: 'seat-1'}));
  ok(await original.operation(recoveredUid, 'redeemRecovery', {matchId: original.matchId, recoveryCode: token.recoveryCode}));
  original.reload({assetManifestVersion: successorArt});
  denied(await original.invoke(original.players[0], 'read', {matchId: original.matchId}));
  await readThrough(original, recoveredUid, frozenArt, 0);
  original.setTime((await original.current()).foodService.scheduler.endsAt);
  await readThrough(original, recoveredUid, frozenArt, 1);
  await readThrough(original, recoveredUid, frozenArt, 0);

  const successor = await planetServiceHarness({...options, assetManifestVersion: successorArt, store: original.store});
  assert.deepEqual((await successor.read()).versions, pins(successorArt));
  await initialize(successor, successorArt);
  await readThrough(successor, successor.players[0], successorArt, 1);
  successor.reload({assetManifestVersion: frozenArt});
  await readThrough(successor, successor.players[0], successorArt, 0);
  assert.deepEqual((await original.current()).state.versions, pins(frozenArt));
  assert.deepEqual((await successor.current()).state.versions, pins(successorArt));
}
