import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {waitForPublishedPhase} from '../dist/planet-phase-wait.js';
import {memoryPlanetStore, planetServiceHarness, startPlanetHarness, ok, denied} from './planet-service-helper.mjs';

// Deliver notifications only for committed session writes. Reads have no write surface.
function observedStore() {
  const memory = memoryPlanetStore();
  const listeners = new Map();
  return {...memory,
    readOnly: operation => memory.transaction(tx => operation({get: tx.get})),
    async transaction(operation) {
      const writes = new Set();
      const value = await memory.transaction(tx => operation({...tx, set(key, data) { writes.add(key); tx.set(key, data); }}));
      for (const key of writes) for (const notify of listeners.get(key) ?? []) notify();
      return value;
    },
    watchPrivateKey(key, notify) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      const list = listeners.get(key);
      list.add(notify);
      return () => list.delete(notify);
    },
    watchers(key) { return listeners.get(key)?.size ?? 0; },
  };
}

test('a committed Pass wakes both phones and the admitted display, then each fetches its own authorized view', async () => {
  const store = observedStore();
  const h = await planetServiceHarness({humans: 7, hostPlayerName: 'Host', store});
  ok(await h.approve(await h.admission(h.display, 'display', 'Board')));
  await startPlanetHarness(h);
  let view = await h.read(h.players[0]);
  for (let i=0; i<20 && view.publicView.phase.kind !== 'ORDINARY_TURN'; i++) {
    await h.deadline();
    view = await h.read(h.players[0]);
  }
  assert.equal(view.publicView.phase.kind, 'ORDINARY_TURN');
  const phaseId = view.publicView.phase.id, key = 'session/'+h.matchId;
  const actor = (await h.current()).members.find(m => m.seatId === view.publicView.activeSeatId).uid;
  const guest = h.players.find(id => id !== actor);
  const request = {operation: 'phaseWait', matchId: h.matchId, phaseId};
  const watch = uid => h.service.waitForTurn(uid, request, new AbortController().signal);
  denied(await watch('observer-without-admission'));
  assert.equal(store.watchers(key), 0);
  const signals = [actor, guest, h.display].map(watch);
  await tick();
  assert.equal(store.watchers(key), 3);
  denied(await watch(actor), 'RATE_LIMITED');
  const rejected = await h.command(guest, {type: 'PASS_TURN'});
  assert.equal(ok(rejected.response).receipt.status, 'rejected');
  await tick();
  assert.equal(store.watchers(key), 3, 'a private rejection must not become a phase event');
  const committed = await h.command(actor, {type: 'PASS_TURN'});
  assert.equal(ok(committed.response).receipt.status, 'accepted');
  for (const result of await Promise.all(signals)) assert.deepEqual(ok(result), {changed: true});
  assert.equal(store.watchers(key), 0);
  assert.deepEqual(ok(await watch(guest)), {changed: true}, 'a missed or simultaneous transition is observable on connect');
  const display = await h.read(h.display), own = await h.read(guest);
  assert.notEqual(display.publicView.phase.id, phaseId);
  assert.equal(display.publicView.phase.id, own.playerView.phase.id);
  assert.equal(display.playerView, null);
  assert.equal(display.privateRole, null);
  assert.ok(own.playerView.self.role);
});

test('subscribe/read gap, multiple signals during a read and transport teardown do not lose or duplicate a handoff', async () => {
  let checkCount = 0, unsubscribeCount = 0, release, notify;
  const controller = new AbortController();
  const result = waitForPublishedPhase({signal: controller.signal,
    changed: async () => {
      checkCount++;
      if (checkCount === 2) await new Promise(done => {release = done;});
      return checkCount >= 3;
    },
    subscribe(onChange) { notify = onChange; onChange(); return () => { unsubscribeCount++; }; },
  });
  await tick();
  assert.equal(checkCount, 2);
  notify(); notify(); release();
  assert.equal(await result, true);
  controller.abort(); notify();
  assert.deepEqual([checkCount, unsubscribeCount], [3, 1]);
});

test('idle expiry, disconnect and lost membership release the listener without any gameplay command', async () => {
  for (const outcome of ['timeout', 'disconnect', 'revoked']) {
    const controller = new AbortController();
    let notify, revoked = false, stops = 0;
    const result = waitForPublishedPhase({signal: controller.signal, timeoutMs: outcome === 'timeout' ? 12 : 1000,
      changed: async () => { if (revoked) throw new Error('forbidden'); return false; },
      subscribe(callback) { notify = callback; return () => { stops++; }; },
    });
    await tick();
    if (outcome === 'disconnect') controller.abort();
    if (outcome === 'revoked') { revoked = true; notify(); await assert.rejects(result, /forbidden/); }
    else assert.equal(await result, false);
    assert.equal(stops, 1);
  }
});
