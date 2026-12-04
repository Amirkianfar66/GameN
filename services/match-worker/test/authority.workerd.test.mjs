import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { test } from 'node:test';
import { makeMatchFixture } from './workerd-fixture.mjs';

const host = 'workerd-host';
const outsider = 'workerd-outsider';
const create = Object.freeze({ operation: 'create', requestId: 'original-room', playerCount: 7, hostPlayerName: 'Host' });

function success(response) {
  assert.equal(response.ok, true, response.error?.code);
  return response.result;
}

test('the SQLite object serializes duplicate creates and rolls back a failed write and its receipt', { timeout: 25_000 }, async t => {
  const fixture = await makeMatchFixture(t);
  const copies = await Promise.all(Array.from({ length: 8 }, () => fixture.request(host, create)));
  const { matchId, roomCode } = success(copies[0]);
  assert.deepEqual({ matchId, roomCode }, fixture.createRoute);
  assert.ok(copies.every(copy => copy.ok));
  for (const copy of copies) assert.deepEqual(copy, copies[0]);
  assert.equal((await fixture.storage()).observedSessionChanges, 1);
  assert.deepEqual((await fixture.request(host, { ...create, playerCount: 8 })).error, { code: 'REQUEST_ID_CONFLICT' });
  assert.equal((await fixture.request(outsider, { ...create, requestId: 'another-room' })).ok, false);
  assert.deepEqual((await fixture.request(host, create, {
    matchId: 'cf1-HBCD82-00000000000000000000000000000001', roomCode: 'HBCD82',
  })).error, { code: 'NOT_ALLOWED' });
  assert.deepEqual((await fixture.request(host, create, null)).error, { code: 'INVALID_REQUEST' });
  assert.equal(await fixture.snapshot(outsider), null);
  const wrongCode = await fixture.request(outsider, {
    operation: 'requestAdmission', requestId: 'wrong-code', roomCode: 'HBCD82', kind: 'player', displayName: 'Candidate',
  });
  assert.deepEqual(wrongCode.error, { code: 'NOT_FOUND' });

  const fill = { operation: 'setBots', matchId, count: 6, requestId: 'fill' };
  const lobby = await fixture.snapshot(host);
  assert.equal(lobby.members.length, 1);
  const previous = await fixture.storage();
  assert.deepEqual(await fixture.faultRequest(host, fill), { failed: true, injected: true });
  assert.deepEqual(await fixture.snapshot(host), lobby);
  assert.equal((await fixture.storage()).observedCommits, previous.observedCommits);
  await fixture.restart();
  assert.deepEqual(await fixture.snapshot(host), lobby);
  // A changed retry of the same request ID must be accepted when nothing committed.
  success(await fixture.request(host, { ...fill, count: 5 }));
  assert.equal((await fixture.snapshot(host)).members.length, 6);
  assert.deepEqual(await fixture.request(host, create), copies[0]);
});

test('a saved alarm wakes a cold workerd object, advances setup once and cannot deal twice', { timeout: 25_000 }, async t => {
  const fixture = await makeMatchFixture(t);
  const { matchId } = success(await fixture.request(host, create));
  success(await fixture.request(host, { operation: 'setBots', matchId, count: 6, requestId: 'fill' }));
  success(await fixture.request(host, { operation: 'beginSetup', matchId, requestId: 'begin' }));
  const choosing = await fixture.snapshot(host);
  assert.equal(choosing.status, 'choosing');
  assert.equal((await fixture.storage()).scheduledAt, choosing.setup.endsAt);
  // Keep the game clock deterministic and let workerd deliver the real storage alarm.
  await fixture.deliverPlatformAlarm(choosing.setup.endsAt, 1500);
  await fixture.restart();

  let reading;
  const stop = Date.now() + 10_000;
  while (Date.now() < stop) {
    if ((await fixture.storage()).platformAlarms > 0) {
      reading = await fixture.snapshot(host);
      break;
    }
    await sleep(50);
  }
  assert.ok(reading, 'the persisted SQLite alarm must be delivered by workerd');
  assert.equal(reading.status, 'reading');
  assert.equal(reading.setup.startedAt, choosing.setup.endsAt);
  assert.ok(reading.privateRole);
  assert.equal((await fixture.advance(choosing.setup.endsAt)).advanced, 0);
  assert.deepEqual(await fixture.snapshot(host), reading);
});

test('a lost acknowledgement after a real Pass leaves exactly its original receipt and effect after restart', { timeout: 30_000 }, async t => {
  const fixture = await makeMatchFixture(t);
  const { matchId } = success(await fixture.request(host, create));
  const issue = async (operation, properties = {}) => success(await fixture.request(host, { operation, requestId: operation, matchId, ...properties }));
  await issue('setBots', { count: 6 });
  await issue('beginSetup');
  let view = await fixture.snapshot(host);
  await fixture.advance(view.setup.endsAt);
  view = await fixture.snapshot(host);
  await fixture.advance(view.setup.endsAt);
  await issue('ready');
  view = await fixture.snapshot(host);
  await fixture.advance(view.setup.endsAt);
  for (let steps = 0; steps < 25; steps++) {
    view = await fixture.snapshot(host);
    if (view.publicView?.phase.kind === 'ORDINARY_TURN' && view.publicView.activeSeatId === view.selfSeatId) break;
    assert.ok(view.publicView?.phase.endsAt, 'the current phase has a deadline');
    await fixture.advance(view.publicView.phase.endsAt);
  }
  assert.equal(view.publicView.phase.kind, 'ORDINARY_TURN');
  assert.equal(view.publicView.activeSeatId, view.selfSeatId);
  const original = {
    operation: 'command',
    request: {
      protocolVersion: 3, matchId, phaseId: view.publicView.phase.id, commandId: 'dedup-pass',
      command: { type: 'PASS_TURN' },
    },
  };
  const discarded = await fixture.loseReply(host, original);
  assert.equal(discarded.status, 503);
  assert.equal(await discarded.text(), '');
  await fixture.restart();
  const after = await fixture.snapshot(host);
  assert.notEqual(after.publicView.phase.id, view.publicView.phase.id);
  const { receipt } = success(await fixture.request(host, { operation: 'receipt', matchId, commandId: 'dedup-pass' }));
  assert.equal(receipt.status, 'accepted');
  const retries = await Promise.all([fixture.request(host, original), fixture.request(host, original)]);
  assert.deepEqual(retries[0], retries[1]);
  assert.deepEqual(success(retries[0]).receipt, receipt);
  const changed = { ...original, request: { ...original.request, phaseId: after.publicView.phase.id } };
  assert.deepEqual((await fixture.request(host, changed)).error, { code: 'COMMAND_ID_CONFLICT' });
  assert.deepEqual(await fixture.snapshot(host), after);
  const denied = await fixture.request(outsider, { operation: 'receipt', matchId, commandId: 'dedup-pass' });
  assert.equal(denied.ok, false);
});
