import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PlanetPublicViewSchema } from '@mothership/contracts';
import { projectPlanetPlayer, projectPlanetPublic } from '../dist/index.js';
import { projectPlanetTallyDetails } from '../dist/planet-game/match-screen-vote.js';
import { planetWorldDriver } from './planet-world-helper.mjs';

test('Jail thresholds use the recorded electorate and omit a threshold if nobody could vote', () => {
  const empty = { kind: 'JAIL_VOTE', phaseId: 'closed', counts: {}, eligibleVoterCount: 0,
    selectedSeatId: null, tiedSeatIds: [], outcome: 'NO_JAIL_SELECTION' };
  assert.deepEqual(projectPlanetTallyDetails(empty), {});
  assert.deepEqual(projectPlanetTallyDetails({ ...empty, eligibleVoterCount: 5 }), { needed: 3 });
});

for (const count of [7, 8, 9]) {
  test(`${count}: match-screen Jail results publish the closure threshold and zero counts without ballot choices`, () => {
    const game = planetWorldDriver(count);
    game.until(state => state.phase.kind === 'JAIL_VOTE');
    const ballotPhase = game.state.phase.id;
    const before = projectPlanetPublic(game.state, true);
    assert.deepEqual(before.ballot, {
      eligibleVoters: game.ids, eligibleTargets: game.ids, runoff: false, unavailableReasons: {},
    });
    assert.equal(PlanetPublicViewSchema.safeParse({ ...before, ballot: { ...before.ballot, runoff: true } }).success, false);
    const needed = count === 9 ? 5 : 4;
    const voters = game.ids.slice(0, needed);
    for (const actor of voters) game.command(actor, { type: 'VOTE', targetSeatId: 'seat-7' });
    assert.deepEqual(projectPlanetPublic(game.state, true), before);
    assert.deepEqual(projectPlanetPlayer(game.state, 'seat-1', true).ownBallot,
      { phaseId: ballotPhase, targetSeatId: 'seat-7' });
    assert.equal(projectPlanetPlayer(game.state, game.ids[needed], true).ownBallot, null);

    game.deadline();
    assert.equal(game.state.phase.kind, 'VOTE_RESULT');
    const result = projectPlanetPublic(game.state, true);
    const historical = projectPlanetPublic(game.state);
    assert.deepEqual(result.lastTally, { ...historical.lastTally, needed });
    assert.equal(PlanetPublicViewSchema.safeParse({ ...result, lastTally: { ...result.lastTally, needed: needed - 1 } }).success, false);
    assert.deepEqual(historical.lastTally, game.state.lastTally);
    assert.equal(result.lastTally.outcome, 'PLAYER_JAILED');
    assert.equal(result.lastTally.counts['seat-7'], needed);
    assert.equal(result.lastTally.counts['seat-1'], 0);
    assert.deepEqual(Object.keys(result.lastTally.counts), game.ids);
    assert.deepEqual(result.ballot, historical.ballot);
    assert.equal(projectPlanetPlayer(game.state, 'seat-1', true).ownBallot, null);

    const restored = JSON.parse(JSON.stringify(game.state));
    assert.deepEqual(projectPlanetPublic(restored, true), result);
    game.until(state => state.round === 2 && state.phase.kind === 'JAIL_VOTE');
    const nextView = projectPlanetPublic(game.state, true);
    const nextBallot = nextView.ballot;
    assert.ok(nextBallot.eligibleVoters.includes('seat-7'));
    assert.ok(!nextBallot.eligibleTargets.includes('seat-7'));
    assert.deepEqual(nextBallot.unavailableReasons, { 'seat-7': 'NOT_AVAILABLE_NOW' });
    assert.equal(PlanetPublicViewSchema.safeParse({ ...nextView, ballot: {
      ...nextBallot, unavailableReasons: { 'seat-7': 'OUT' },
    } }).success, false);
    game.replay();
  });

  test(`${count}: match-screen runoff metadata follows the live Captain ballot only`, () => {
    const game = planetWorldDriver(count);
    game.until(state => state.phase.kind === 'CAPTAIN_ELECTION');
    const first = projectPlanetPublic(game.state, true);
    assert.equal(first.ballot.runoff, false);
    assert.equal(Object.hasOwn(projectPlanetPublic(game.state).ballot, 'runoff'), false);

    game.command('seat-1', { type: 'VOTE', targetSeatId: 'seat-2' });
    game.command('seat-2', { type: 'VOTE', targetSeatId: 'seat-3' });
    game.deadline();
    const result = projectPlanetPublic(game.state, true);
    assert.equal(result.lastTally.outcome, 'RUNOFF_REQUIRED');
    assert.equal(Object.hasOwn(result.lastTally, 'needed'), false);
    assert.equal(Object.hasOwn(result.ballot, 'runoff'), false);
    game.deadline();
    const next = projectPlanetPublic(game.state, true);
    const tied = ['seat-2', 'seat-3'];
    assert.deepEqual(next.ballot.eligibleTargets, tied);
    assert.deepEqual(next.lastTally.tiedSeatIds, tied);
    assert.equal(next.ballot.runoff, true);
    assert.deepEqual(next.ballot.unavailableReasons,
      Object.fromEntries(game.ids.filter(id => !tied.includes(id)).map(id => [id, 'NOT_IN_RUNOFF'])));
    assert.deepEqual(projectPlanetPlayer(game.state, 'seat-1', true).ballot, next.ballot);
    assert.equal(PlanetPublicViewSchema.safeParse({ ...next, ballot: {
      ...next.ballot, unavailableReasons: { 'seat-2': 'NOT_IN_RUNOFF' },
    } }).success, false);
  });
}
