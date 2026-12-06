import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLANET_FOOD_TASK_PINS } from '@mothership/contracts';
import { assertPlanetGameState, decodePlanetGameState, encodePlanetGameState, projectPlanetPlayer, projectPlanetPublic } from '../dist/index.js';
import { planetBaseCommand } from '../dist/planet-game/commands.js';
import { createPlanetOfferProbe } from '../dist/planet-game/offer-probe.js';
import { physicalPlanetCommand } from '../dist/planet-game/physical.js';
import { socialPlanetCommand } from '../dist/planet-game/social.js';
import { actorWorld, moveAcross, planetWorldDriver, worldSeat } from './planet-world-helper.mjs';

const own = (game, id) => projectPlanetPlayer(game.state, id, true);
const shared = game => projectPlanetPublic(game.state, true);
const offer = (game, id, type) => own(game, id).offers.find(row => row.type === type);
const targets = (game, id, type) => offer(game, id, type)?.targetSeatIds;
const turns = (game, id) => game.until(state => state.phase.kind === 'ORDINARY_TURN' && state.activeSeatId === id);
const foodGame = count => planetWorldDriver(count, {
  versions: { ...PLANET_FOOD_TASK_PINS, assetManifestVersion: 'planet-world-test-art' },
});
const roomA = ['seat-1', 'seat-2', 'seat-3', 'seat-5', 'seat-6'];
const slotsA = ['A1', 'A2', 'A3', 'A4', 'A5'];
const slotsB = ['B1', 'B2', 'B3', 'B4', 'B5'];
const roomB = game => game.ids.filter(id => !roomA.includes(id));
const slotsBAvailable = game => slotsB.slice(roomB(game).length);

function checkRecovered(game) {
  const saved = structuredClone(game.state);
  const resumed = { state: decodePlanetGameState(encodePlanetGameState(game.state)) };
  assert.deepEqual(shared(resumed), shared(game));
  for (const id of game.ids) assert.deepEqual(own(resumed, id), own(game, id), id);
  assert.deepEqual(game.state, saved);
  assert.deepEqual(resumed.state, saved);
}

for (const count of [7, 8, 9]) {
  test(`${count}: ordered Food-version offers and private state survive Hack, Blackhole, Blackout and voting`, () => {
    const game = foodGame(count);
    assert.equal(game.state.phase.kind, 'FOOD_SUPPLY');
    for (const id of game.ids) assert.deepEqual(own(game, id).offers, []);
    assert.equal(game.command('seat-1', { type: 'PASS_TURN' }, { accepted: false }).receipt.code, 'PHASE_CLOSED');

    turns(game, 'seat-1');
    const opening = own(game, 'seat-1');
    assert.deepEqual(opening.offers.map(row => row.type), ['PASS_TURN', 'REQUEST_HACK', 'MOVE', 'SHOW_WINDOW']);
    assert.deepEqual(opening.offers[1].targetSeatIds, roomA.slice(1));
    assert.deepEqual(opening.offers[2].slotIds, slotsBAvailable(game));
    assert.deepEqual(opening.offers[3].windowIds, ['A_B']);
    assert.deepEqual(opening.knowledge.insiderSeatIds, ['seat-2', 'seat-5', 'seat-7']);
    assert.equal(Object.hasOwn(shared(game), 'offers'), false);
    for (const id of game.ids.slice(1)) assert.deepEqual(own(game, id).knowledge.insiderSeatIds, []);

    game.command('seat-1', { type: 'REQUEST_HACK', targetSeatId: 'seat-2' });
    game.command('seat-1', { type: 'PASS_TURN' });
    assert.deepEqual(offer(game, 'seat-2', 'DECLARE_HACK_SIDE').declaredSides, ['Blue']);
    for (const id of game.ids.filter(id => id !== 'seat-2')) assert.equal(offer(game, id, 'DECLARE_HACK_SIDE'), undefined);
    game.command('seat-2', { type: 'DECLARE_HACK_SIDE', declaredSide: 'Red' }, { accepted: false });
    game.command('seat-2', { type: 'DECLARE_HACK_SIDE', declaredSide: 'Blue' });
    game.deadline();
    const promise = { type: 'OFFER_PROMISE', recipientSeatId: 'seat-2', kind: 'MEET_A', targetSeatId: null };
    assert.deepEqual(targets(game, 'seat-1', 'OFFER_PROMISE'), ['seat-2']);
    assert.deepEqual(offer(game, 'seat-1', 'OFFER_PROMISE').promiseTargetSeatIds, game.ids);
    const offered = game.command('seat-1', promise).receipt.commandId;
    const responseTypes = () => own(game, 'seat-2').offers.map(row => row.type)
      .filter(type => type === 'ACCEPT_PROMISE' || type === 'DECLINE_PROMISE');
    assert.deepEqual(responseTypes(), ['ACCEPT_PROMISE', 'DECLINE_PROMISE']);
    game.command('seat-2', { type: 'DECLINE_PROMISE', promiseId: offered });
    assert.deepEqual(responseTypes(), []);
    const replacement = game.command('seat-1', promise).receipt.commandId;
    game.command('seat-2', { type: 'ACCEPT_PROMISE', promiseId: replacement });
    assert.equal(offer(game, 'seat-1', 'OFFER_PROMISE'), undefined);
    assert.deepEqual(own(game, 'seat-3').promises, []);
    assert.equal(own(game, 'seat-3').hackFeedback, null);
    assert.equal(Object.hasOwn(shared(game), 'promises'), false);
    checkRecovered(game);

    for (const [id, type, expected] of [
      ['seat-2', 'RESCUE', roomA],
      ['seat-3', 'REQUEST_BLACKOUT', ['seat-3']],
      ['seat-4', 'SUPPLY', undefined],
      ['seat-5', 'PROTECT', roomA],
      ['seat-6', 'SCAN', roomA],
      ['seat-7', 'ACTIVATE_CLONE', ['seat-7']],
      ['seat-8', 'REQUEST_BLACKOUT', ['seat-8']],
      ['seat-9', 'ENGINEER_SUPPRESS', ['seat-9']],
    ]) {
      if (!game.ids.includes(id)) continue;
      turns(game, id);
      assert.deepEqual(targets(game, id, type), expected, `${id}/${type}`);
    }

    game.until(state => state.round === 2 && state.phase.kind === 'CAPTAIN_ELECTION');
    for (const id of game.ids) {
      assert.deepEqual(targets(game, id, 'VOTE'), game.ids);
      game.command(id, { type: 'VOTE', targetSeatId: 'seat-6' });
    }
    game.deadline();
    game.deadline();
    assert.deepEqual(targets(game, 'seat-6', 'APPOINT_OFFICER'), game.ids.filter(id => id !== 'seat-6'));
    game.command('seat-6', { type: 'APPOINT_OFFICER', targetSeatId: 'seat-7' });
    game.until(state => state.phase.kind === 'PRE_TURN');
    assert.deepEqual(targets(game, 'seat-7', 'ACTIVATE_BLACKHOLE'), ['seat-7']);
    assert.deepEqual(targets(game, 'seat-7', 'BLOCK_MOVE'), game.ids);
    assert.equal(offer(game, 'seat-6', 'ACTIVATE_BLACKHOLE'), undefined);
    game.command('seat-7', { type: 'ACTIVATE_BLACKHOLE' });

    turns(game, 'seat-2');
    const original = game.state.currentWorldId;
    const preForkPublic = shared(game);
    const doctorBranch = moveAcross(game, 'seat-2');
    assert.notEqual(doctorBranch, original);
    assert.equal(offer(game, 'seat-2', 'MOVE'), undefined);
    assert.deepEqual(targets(game, 'seat-2', 'RESCUE'), ['seat-2', ...roomB(game)]);
    assert.equal(worldSeat(actorWorld(game, 'seat-3'), 'seat-2').location, 'Room A');
    assert.deepEqual(shared(game), preForkPublic);

    turns(game, 'seat-3');
    game.command('seat-3', { type: 'REQUEST_BLACKOUT' });
    const retainedBranch = moveAcross(game, 'seat-5');
    assert.notEqual(retainedBranch, doctorBranch);
    assert.deepEqual(Object.keys(game.state.worlds), [original, doctorBranch, retainedBranch]);
    checkRecovered(game);
    game.until(state => state.phase.kind === 'BLACKHOLE_PRESENTATION');
    assert.deepEqual(Object.keys(game.state.worlds), [retainedBranch]);
    assert.equal(offer(game, 'seat-3', 'SELECT_BLACKOUT_SLOT'), undefined);
    game.deadline();
    assert.equal(game.state.phase.kind, 'BLACKOUT');
    assert.equal(offer(game, 'seat-3', 'SELECT_BLACKOUT_SLOT'), undefined);
    game.deadline({ now: game.state.phase.startedAt + 5_000 });
    assert.deepEqual(offer(game, 'seat-3', 'SELECT_BLACKOUT_SLOT').slotIds, slotsA);
    for (const id of game.ids.filter(id => id !== 'seat-3')) assert.equal(offer(game, id, 'SELECT_BLACKOUT_SLOT'), undefined);
    game.command('seat-3', { type: 'SELECT_BLACKOUT_SLOT', windowId: game.state.phase.id, slotId: 'B1' }, { accepted: false });
    assert.deepEqual(offer(game, 'seat-3', 'SELECT_BLACKOUT_SLOT').slotIds, slotsA);
    game.command('seat-3', { type: 'SELECT_BLACKOUT_SLOT', windowId: game.state.phase.id, slotId: 'A1' });
    assert.equal(offer(game, 'seat-3', 'SELECT_BLACKOUT_SLOT'), undefined);

    game.deadline();
    assert.equal(game.state.phase.kind, 'JAIL_VOTE');
    assert.deepEqual(targets(game, 'seat-1', 'VOTE'), game.ids);
    const publicBallot = shared(game);
    const bystander = own(game, 'seat-2');
    game.command('seat-1', { type: 'VOTE', targetSeatId: 'seat-3' });
    assert.deepEqual(own(game, 'seat-1').ownBallot, { phaseId: game.state.phase.id, targetSeatId: 'seat-3' });
    assert.equal(offer(game, 'seat-1', 'VOTE'), undefined);
    assert.deepEqual(own(game, 'seat-2'), bystander);
    assert.deepEqual(shared(game), publicBallot);
    assert.equal(game.command('seat-1', { type: 'VOTE', targetSeatId: null }, { accepted: false }).receipt.code, 'NOT_ALLOWED');
    checkRecovered(game);
    game.replay();
  });

  test(`${count}: historical Supply probes include every valid ordered target without spending the role action`, () => {
    const game = planetWorldDriver(count);
    game.until(state => state.round === 3 && state.phase.kind === 'ORDINARY_TURN' && state.activeSeatId === 'seat-4');
    const before = structuredClone(game.state);
    const supplier = own(game, 'seat-4');
    assert.equal(supplier.offers[0].type, 'SUPPLY');
    assert.deepEqual(supplier.offers[0].targetSeatIds, roomB(game));
    assert.equal(offer(game, 'seat-3', 'SUPPLY'), undefined);
    assert.deepEqual(game.state, before);
    game.command('seat-4', { type: 'SUPPLY', targetSeatIds: [roomB(game)[0], 'seat-1'] }, { accepted: false });
    assert.deepEqual(own(game, 'seat-4'), supplier);
    game.command('seat-4', { type: 'SUPPLY', targetSeatIds: roomB(game).slice(0, 2) });
    assert.equal(offer(game, 'seat-4', 'SUPPLY'), undefined);
    assert.equal(own(game, 'seat-4').self.roleActionSpent, true);
  });
}

function assertRefusalPreservesDraft(handler, state, id, command, commandId = 'refused-offer') {
  const draft = structuredClone(state);
  assert.equal(handler(draft, id, command, commandId, draft.evaluatedAt), false, command.type);
  assert.deepEqual(draft, state, `${command.type} refusal must preserve the reusable draft`);
}

test('base, physical and social offer handlers make no writes on substantive refusals', () => {
  const game = foodGame(7);
  turns(game, 'seat-1');
  const refuseBase = (id, command) => assertRefusalPreservesDraft(planetBaseCommand, game.state, id, command);
  const refuseSocial = (id, command, commandId) => assertRefusalPreservesDraft(socialPlanetCommand, game.state, id, command, commandId);
  refuseBase('seat-1', { type: 'MOVE', destination: 'Room A', slotId: 'A2' });
  refuseBase('seat-1', { type: 'MOVE', destination: 'Command Room', slotId: 'C1' });
  refuseBase('seat-1', { type: 'REQUEST_HACK', targetSeatId: 'seat-4' });

  const drawing = { strokes: [{ color: '#123ABC', width: 3, points: [[0, 0], [1, 1]] }] };
  const show = { type: 'SHOW_WINDOW', windowId: 'A_B', drawing };
  refuseSocial('seat-1', { ...show, drawing: { strokes: [] } });
  refuseSocial('seat-3', show);
  const shown = game.command('seat-1', show).receipt.commandId;
  refuseSocial('seat-1', show, shown);

  game.command('seat-1', { type: 'REQUEST_HACK', targetSeatId: 'seat-2' });
  game.command('seat-1', { type: 'PASS_TURN' });
  refuseBase('seat-2', { type: 'DECLARE_HACK_SIDE', declaredSide: 'Red' });
  game.command('seat-2', { type: 'DECLARE_HACK_SIDE', declaredSide: 'Blue' });
  game.deadline();
  const promise = { type: 'OFFER_PROMISE', recipientSeatId: 'seat-2', kind: 'MEET_A', targetSeatId: null };
  refuseSocial('seat-1', { ...promise, recipientSeatId: 'seat-3' });
  refuseSocial('seat-1', { ...promise, kind: 'JAIL_VOTE' });
  const first = game.command('seat-1', promise).receipt.commandId;
  const waiting = game.command('seat-1', { ...promise, kind: 'MEET_B' }).receipt.commandId;
  game.command('seat-2', { type: 'ACCEPT_PROMISE', promiseId: first });
  refuseSocial('seat-2', { type: 'ACCEPT_PROMISE', promiseId: waiting });
  refuseSocial('seat-1', promise);

  turns(game, 'seat-2');
  // Valid Hospital control with no stock. Both numbers must fail before recording an attempt.
  const emptyPanel = structuredClone(game.state);
  const depleted = actorWorld({ state: emptyPanel }, 'seat-4');
  depleted.injectionsRemaining = 0;
  Object.assign(worldSeat(depleted, 'seat-4'), { health: 'Injured', location: 'Hospital', slotId: 'H1',
    rescueDueAfterRound: 2, medical: { admittedRound: 1, rescueDueAfterRound: 2, rescueOpportunity: 'NEXT_NORMAL_ROUND' } });
  assertPlanetGameState(emptyPanel);
  for (const doctorSeatId of ['seat-2', 'seat-3']) {
    assertRefusalPreservesDraft(physicalPlanetCommand, emptyPanel, 'seat-4', { type: 'PANEL_CODE', doctorSeatId });
  }
  turns(game, 'seat-5');
  game.command('seat-5', { type: 'PROTECT', targetSeatId: 'seat-5' });
  assertRefusalPreservesDraft(physicalPlanetCommand, game.state, 'seat-5', { type: 'PROTECT', targetSeatId: 'seat-1' });

  game.until(state => state.phase.kind === 'JAIL_VOTE');
  game.command('seat-1', { type: 'VOTE', targetSeatId: 'seat-2' });
  refuseBase('seat-1', { type: 'VOTE', targetSeatId: null });
});

test('probe reuses a refused draft and starts fresh after a successful physical registration', () => {
  const game = foodGame(7);
  turns(game, 'seat-2');
  const before = structuredClone(game.state);
  const probe = createPlanetOfferProbe(game.state, 'seat-2');
  const drafts = [];
  const rescue = (draft, ...args) => {
    drafts.push(draft);
    return physicalPlanetCommand(draft, ...args);
  };
  assert.equal(probe(rescue, { type: 'RESCUE', targetSeatId: 'seat-4' }), false);
  assert.deepEqual(drafts[0], before, 'Out of range refusal preserves the entire draft');
  assert.equal(probe(rescue, { type: 'RESCUE', targetSeatId: 'seat-1' }), true);
  assert.equal(drafts[0], drafts[1], 'A refusal leaves the draft reusable');
  assert.equal(actorWorld({ state: drafts[1] }, 'seat-2').injectionsRemaining, 1);
  assert.equal(probe(rescue, { type: 'RESCUE', targetSeatId: 'seat-2' }), true);
  assert.notEqual(drafts[1], drafts[2], 'A registered Rescue cannot carry its spend into another target probe');
  assert.deepEqual(game.state, before);
});

test('probe discards partial Blackout writes when the handler throws', () => {
  const game = foodGame(7);
  turns(game, 'seat-3');
  game.command('seat-3', { type: 'REQUEST_BLACKOUT' });
  game.until(state => state.phase.kind === 'BLACKOUT');
  game.deadline({ now: game.state.phase.startedAt + 5_000 });
  // Deliberately malformed internal control. A valid saved batch always has its admitted request.
  const invalid = structuredClone(game.state);
  actorWorld({ state: invalid }, 'seat-3').actions = [];
  const before = structuredClone(invalid);
  const probe = createPlanetOfferProbe(invalid, 'seat-3');
  const command = { type: 'SELECT_BLACKOUT_SLOT', windowId: invalid.phase.id, slotId: 'A1' };
  let thrownDraft;
  assert.throws(() => probe((draft, ...args) => {
    thrownDraft = draft;
    return planetBaseCommand(draft, ...args);
  }, command), /Missing admitted Blackout request/);
  assert.equal(thrownDraft.blackoutBatch.attempts[0].selection, 'SELECTED');
  assert.equal(probe(draft => {
    assert.notEqual(draft, thrownDraft);
    assert.deepEqual(draft, before);
    return false;
  }, command), false);
  assert.deepEqual(invalid, before);
});


test('probe discards partial Captain Release writes when there is no return slot', () => {
  const game = planetWorldDriver(7);
  game.until(state => state.phase.kind === 'JAIL_VOTE');
  for (const id of game.ids.slice(0, 4)) game.command(id, { type: 'VOTE', targetSeatId: 'seat-4' });
  game.until(state => state.phase.kind === 'CAPTAIN_ELECTION');
  for (const id of game.ids) game.command(id, { type: 'VOTE', targetSeatId: 'seat-6' });
  turns(game, 'seat-6');

  const invalid = structuredClone(game.state);
  const world = actorWorld({ state: invalid }, 'seat-6');
  assert.equal(world.captainSeatId, 'seat-6');
  assert.equal(worldSeat(world, 'seat-4').jailed, true);
  // Artificial fillers create impossible capacity to exercise the handler's post-write throw.
  for (const slotId of [...slotsA, ...slotsB]) {
    if (!world.seats.some(seat => seat.slotId === slotId)) {
      world.seats.push({ ...structuredClone(worldSeat(world, 'seat-1')),
        seatId: `filler-${slotId}`, slotId, location: slotId.startsWith('A') ? 'Room A' : 'Room B' });
    }
  }
  const before = structuredClone(invalid);
  const command = { type: 'CAPTAIN_RELEASE' };
  const probe = createPlanetOfferProbe(invalid, 'seat-6');
  let thrownDraft;
  assert.throws(() => probe((draft, ...args) => {
    thrownDraft = draft;
    return physicalPlanetCommand(draft, ...args);
  }, command), /No ordinary return place/);
  const failedWorld = actorWorld({ state: thrownDraft }, 'seat-6');
  assert.equal(failedWorld.releaseUsed, true);
  assert.equal(worldSeat(failedWorld, 'seat-4').jailed, false);
  assert.equal(probe(draft => {
    assert.notEqual(draft, thrownDraft);
    assert.deepEqual(draft, before);
    return false;
  }, command), false);
  assert.deepEqual(invalid, before);
});
