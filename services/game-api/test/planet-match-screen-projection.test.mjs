import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_BLACKOUT_ENGINE_PROFILE,PLANET_FOOD_TASK_ENGINE_PROFILE,PLANET_PHONE_ENGINE_PROFILE,PlanetSessionSnapshotSchema} from '@mothership/contracts';
import {planetWorldDriver} from '../../../packages/engine/test/planet-world-helper.mjs';
import {runNativeFoodWorkersThrough} from './planet-food-native-service-control.mjs';
import {adoptNativePlanetState,denied,ok,planetServiceHarness,startPlanetHarness} from './planet-service-helper.mjs';
import {navigationControl} from './planet-service-controls.mjs';
import {enterTimedPlanetBoarding} from './planet-timed-reading-helper.mjs';

const projection = 'match-screens-1';

function readMatchScreens(h, uid) {
  return h.invoke(uid, 'read', {matchId: h.matchId, projection});
}

async function assertLegacySnapshot(h, uid, extended) {
  const expected = structuredClone(extended);
  for (const view of [expected.publicView, expected.playerView]) {
    if (!view) continue;
    delete view.ballot.runoff;
    delete view.ballot.unavailableReasons;
    if (view.lastTally) delete view.lastTally.needed;
  }
  if (expected.playerView) {
    delete expected.playerView.officeNotes;
    if (expected.playerView.privateNavigation) delete expected.playerView.privateNavigation.next;
  }
  const actual = ok(await h.invoke(uid, 'read', {matchId: h.matchId}));
  assert.deepEqual(PlanetSessionSnapshotSchema.parse(actual), expected);
  assert.deepEqual(actual, expected);
}

test('match-screen READ follows seat recovery and preserves ballot and office audiences', async () => {
  const driver = planetWorldDriver(7);
  driver.until(s => s.phase.kind === 'JAIL_VOTE');
  const h = await planetServiceHarness({humans: 7});
  const pending = h.nextId();
  await h.admission(pending, 'player', 'Pending');
  ok(await h.approve(await h.admission(h.display, 'display', 'Table')));
  await adoptNativePlanetState(h, driver.state);

  for (const voter of h.players.slice(0, 4)) {
    assert.equal(ok((await h.command(voter, {type: 'VOTE', targetSeatId: 'seat-1'})).response).receipt.status, 'accepted');
  }
  const original = ok(await readMatchScreens(h, h.players[0]));
  const other = ok(await readMatchScreens(h, h.players[5]));
  const table = ok(await readMatchScreens(h, h.display));
  assert.deepEqual(original.playerView.ownBallot, {phaseId: driver.state.phase.id, targetSeatId: 'seat-1'});
  assert.equal(other.playerView.ownBallot, null);
  assert.equal(table.playerView, null);
  assert.equal(Object.hasOwn(table.publicView, 'ownBallot'), false);
  assert.deepEqual(table.publicView.ballot, original.publicView.ballot);
  assert.equal(table.publicView.ballot.runoff, false);
  assert.deepEqual(table.publicView.ballot.unavailableReasons, {});
  await assertLegacySnapshot(h, h.players[0], original);

  const recovering = h.nextId();
  const token = ok(await h.operation(h.host, 'issueRecovery', {matchId: h.matchId, seatId: 'seat-1'}));
  ok(await h.operation(recovering, 'redeemRecovery', {matchId: h.matchId, recoveryCode: token.recoveryCode}));
  h.reload();
  const restored = ok(await readMatchScreens(h, recovering));
  assert.equal(restored.selfSeatId, 'seat-1');
  assert.deepEqual(restored.playerView, original.playerView);
  await assertLegacySnapshot(h, recovering, restored);
  denied(await readMatchScreens(h, h.players[0]));
  denied(await readMatchScreens(h, h.nextId()));
  denied(await readMatchScreens(h, ''), 'UNAUTHENTICATED');
  const pendingView = ok(await readMatchScreens(h, pending));
  assert.equal(pendingView.publicView, null);
  assert.equal(pendingView.playerView, null);
  denied(await h.invoke(recovering, 'read', {matchId: h.matchId, projection: 'unknown'}), 'INVALID_REQUEST');

  await h.deadline();
  const jailResult = ok(await readMatchScreens(h, h.display));
  assert.equal(jailResult.publicView.lastTally.outcome, 'PLAYER_JAILED');
  assert.equal(jailResult.publicView.lastTally.needed, 4);
  assert.equal(jailResult.publicView.lastTally.eligibleVoterCount, 7);
  await assertLegacySnapshot(h, h.display, jailResult);

  for (let steps = 0; (await h.current()).state.phase.kind !== 'CAPTAIN_ELECTION'; steps++) {
    assert.ok(steps < 8, 'The first Jail result reaches the first election');
    await h.deadline();
  }
  const election = ok(await readMatchScreens(h, h.display));
  assert.equal(election.publicView.ballot.runoff, false);
  assert.deepEqual(election.publicView.ballot.unavailableReasons, {'seat-1': 'NOT_AVAILABLE_NOW'});
  assert.equal(ok((await h.command(h.players[1], {type: 'VOTE', targetSeatId: 'seat-2'})).response).receipt.status, 'accepted');
  assert.equal(ok((await h.command(h.players[2], {type: 'VOTE', targetSeatId: 'seat-3'})).response).receipt.status, 'accepted');
  await h.deadline();
  const tied = ok(await readMatchScreens(h, h.display));
  assert.equal(tied.publicView.lastTally.outcome, 'RUNOFF_REQUIRED');
  assert.equal(Object.hasOwn(tied.publicView.lastTally, 'needed'), false);
  await h.deadline();
  const runoff = ok(await readMatchScreens(h, h.display));
  assert.equal(runoff.publicView.ballot.runoff, true);
  assert.deepEqual(runoff.publicView.ballot.eligibleTargets, ['seat-2', 'seat-3']);
  assert.equal(runoff.publicView.ballot.unavailableReasons['seat-4'], 'NOT_IN_RUNOFF');
  assert.equal(Object.hasOwn(runoff.publicView.ballot.unavailableReasons, 'seat-2'), false);
  await assertLegacySnapshot(h, h.display, runoff);

  assert.equal(ok((await h.command(h.players[1], {type: 'VOTE', targetSeatId: 'seat-2'})).response).receipt.status, 'accepted');
  await h.deadline();
  await h.deadline();
  const captain = ok(await readMatchScreens(h, h.players[1]));
  assert.equal(captain.playerView.phase.kind, 'OFFICER_APPOINTMENT');
  assert.deepEqual(captain.playerView.officeNotes, {type: 'APPOINT_OFFICER', reasons: {'seat-1': 'IN_JAIL', 'seat-2': 'YOUR_SEAT'}});
  assert.equal(Object.hasOwn(captain.publicView, 'officeNotes'), false);
  assert.equal(Object.hasOwn(ok(await readMatchScreens(h, h.players[2])).playerView, 'officeNotes'), false);
  await assertLegacySnapshot(h, h.players[1], captain);
});

test('match-screen READ adds the committed destination to the existing office-only route', async () => {
  const h = await planetServiceHarness({humans: 7});
  ok(await h.approve(await h.admission(h.display, 'display', 'Table')));
  await adoptNativePlanetState(h, navigationControl(7).state);
  const captain = h.players[6];
  const officer = h.players[3];
  const bystander = h.players[2];
  const before = ok(await readMatchScreens(h, captain));
  assert.equal(before.playerView.privateNavigation.direction, null);
  assert.equal(before.playerView.privateNavigation.next, null);
  assert.equal(before.playerView.privateNavigation.tieChoice, false);
  assert.equal(ok(await readMatchScreens(h, officer)).playerView.privateNavigation.tieChoice, true);
  assert.equal(ok((await h.command(officer, {type: 'CHOOSE_NAV_DIRECTION', direction: 'Red'})).response).receipt.status, 'accepted');
  h.reload();
  assert.deepEqual(ok(await readMatchScreens(h, captain)), before);
  await h.deadline();
  const confirmed = ok(await readMatchScreens(h, captain));
  assert.equal(confirmed.playerView.phase.kind, 'NAV_CAPTAIN_CONFIRM');
  assert.equal(confirmed.playerView.privateNavigation.direction, 'Red');
  assert.equal(confirmed.playerView.privateNavigation.next, 'R1');
  assert.equal(ok(await readMatchScreens(h, bystander)).playerView.privateNavigation, null);
  assert.equal(Object.hasOwn(ok(await readMatchScreens(h, h.display)).publicView.navigation, 'next'), false);
  await assertLegacySnapshot(h, captain, confirmed);
});

test('Food service applies the requested projection on ordered and fast reads', async () => {
  const h = await planetServiceHarness({humans: 7, setupFlowVersion: 3, engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE});
  ok(await h.approve(await h.admission(h.display, 'display', 'Table')));
  const {session: boarding} = await enterTimedPlanetBoarding(h);
  h.setTime(boarding.setup.endsAt);
  assert.equal((await h.service.runDeadline(await h.currentJob())).status, 'advanced');

  for (let steps = 0; ; steps++) {
    const session = await h.current();
    const endsAt = session.foodService.scheduler.endsAt;
    if (session.state.phase.kind === 'BLACKOUT' && session.state.blackoutPreviewComplete) {
      h.setTime(endsAt);
      break;
    }
    assert.ok(steps < 12, 'Native Food opening reaches the dark Blackout window');
    await runNativeFoodWorkersThrough(h, endsAt);
  }

  const ingress = () => h.store.export().filter(([key]) => key.startsWith('foodIngress/'));
  const before = ingress().length;
  const ordered = ok(await readMatchScreens(h, h.display));
  assert.equal(ingress().length, before + 1, 'The due Blackout boundary needs an ordered read');
  assert.equal(ordered.publicView.phase.kind, 'JAIL_VOTE');
  assert.equal(ordered.publicView.ballot.runoff, false);
  assert.deepEqual(ordered.publicView.ballot.unavailableReasons, {});
  assert.equal(ordered.playerView, null);
  assert.equal(ordered.foodPlayerView, null);

  const fast = ok(await readMatchScreens(h, h.players[0]));
  assert.equal(ingress().length, before + 1, 'A read of the settled boundary uses the fast path');
  assert.deepEqual(fast.publicView, ordered.publicView);
  assert.deepEqual(fast.playerView.ballot, ordered.publicView.ballot);
  assert.equal(fast.playerView.self.seatId, fast.foodPlayerView.seatId);
  await assertLegacySnapshot(h, h.players[0], fast);
});

test('an opted-in abort preserves current audiences, public publication and seat recovery', async () => {
  const h = await planetServiceHarness({humans: 7, engineProfile: PLANET_BLACKOUT_ENGINE_PROFILE});
  const pending = h.nextId();
  await h.admission(pending, 'player', 'Pending');
  ok(await h.approve(await h.admission(h.display, 'display', 'Table')));
  await startPlanetHarness(h);
  await h.deadline();

  const lostUid = h.players[0];
  const beforeMove = await h.read(lostUid);
  const own = beforeMove.playerView.board.seats.find(seat => seat.seatId === 'seat-1');
  const slotId = beforeMove.playerView.offers.find(offer => offer.type === 'MOVE').slotIds[0];
  const destination = slotId.startsWith('A') ? 'Room A' : 'Room B';
  const move = ok((await h.command(lostUid, {type: 'MOVE', destination, slotId})).response);
  assert.equal(move.receipt.status, 'accepted');
  const previous = await h.read(h.display);
  assert.equal(previous.publicView.board.seats.find(seat => seat.seatId === own.seatId).slotId, own.slotId);
  assert.notEqual(slotId, own.slotId);

  const issued = ok(await h.operation(h.host, 'issueRecovery', {matchId: h.matchId, seatId: 'seat-1'}));
  ok(await h.operation(h.host, 'abort', {matchId: h.matchId}));
  const oldSeat = ok(await readMatchScreens(h, lostUid));
  assert.equal(oldSeat.status, 'aborted');
  assert.equal(oldSeat.publicView.phase.kind, 'ABORTED');
  assert.equal(oldSeat.publicView.phase.endsAt, null);
  assert.deepEqual(oldSeat.publicView.result, {winner: null, reason: 'ABORTED', alienCoWinner: false});
  assert.deepEqual(oldSeat.publicView.board, previous.publicView.board);
  assert.deepEqual(oldSeat.publicView.events, previous.publicView.events);
  assert.equal(oldSeat.publicView.endReveal, null);
  assert.equal(oldSeat.playerView.self.seatId, 'seat-1');
  assert.equal(oldSeat.playerView.board.seats.find(seat => seat.seatId === own.seatId).slotId, slotId);
  assert.equal(oldSeat.playerView.endReveal, null);
  assert.deepEqual(oldSeat.playerView.offers, []);
  assert.equal(oldSeat.playerView.ownBallot, null);
  for (const uid of [h.host, h.display]) {
    const table = ok(await readMatchScreens(h, uid));
    assert.deepEqual(table.publicView, oldSeat.publicView);
    assert.equal(table.playerView, null);
  }

  const recoveredUid = h.nextId();
  ok(await h.operation(recoveredUid, 'redeemRecovery', {matchId: h.matchId, recoveryCode: issued.recoveryCode}));
  h.reload();
  const recovered = ok(await readMatchScreens(h, recoveredUid));
  assert.deepEqual(recovered.publicView, oldSeat.publicView);
  assert.deepEqual(recovered.playerView, oldSeat.playerView);
  denied(await readMatchScreens(h, lostUid));
  denied(await readMatchScreens(h, h.nextId()));
  const pendingSnapshot = ok(await readMatchScreens(h, pending));
  assert.equal(pendingSnapshot.admission.status, 'closed');
  assert.equal(pendingSnapshot.publicView, null);
  assert.equal(pendingSnapshot.playerView, null);
  const legacy = await h.read(recoveredUid);
  assert.equal(legacy.status, 'aborted');
  assert.equal(legacy.publicView, null);
  assert.equal(legacy.playerView, null);
});

for (const [engineVersion, engineProfile] of [
  ['planet-game-1.1.0', undefined],
  ['planet-game-1.2.0', PLANET_PHONE_ENGINE_PROFILE],
]) test(`${engineVersion}: opted-in abort keeps the session-only historical response`, async () => {
  const h = await startPlanetHarness(await planetServiceHarness({humans: 7, engineProfile}));
  ok(await h.operation(h.host, 'abort', {matchId: h.matchId}));
  const native = await h.current();
  assert.equal(native.state.versions.engineVersion, engineVersion);
  assert.equal(native.state.phase.kind, 'ABORTED');
  const snapshot = ok(await readMatchScreens(h, h.players[0]));
  assert.equal(snapshot.status, 'aborted');
  assert.equal(snapshot.publicView, null);
  assert.equal(snapshot.playerView, null);
});

test('an opted-in setup abort never publishes the prepared deal', async () => {
  const h = await planetServiceHarness({engineProfile: PLANET_BLACKOUT_ENGINE_PROFILE});
  ok(await h.operation(h.host, 'beginSetup', {matchId: h.matchId}));
  await h.deadline();
  const prepared = await h.current();
  assert.equal(prepared.status, 'reading');
  assert.ok(prepared.preparedState);
  assert.equal(prepared.state, null);
  ok(await h.operation(h.host, 'abort', {matchId: h.matchId}));
  h.reload();
  const snapshot = ok(await readMatchScreens(h, h.players[0]));
  assert.equal(snapshot.status, 'aborted');
  assert.equal(snapshot.privateRole, null);
  assert.equal(snapshot.publicView, null);
  assert.equal(snapshot.playerView, null);
});
