import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_FOOD_TASK_PINS, PLANET_ROOM_DRAWING_ART_VERSION} from '@mothership/contracts';
import {makePlanetScenario} from '../dev/planet/scenarios.mjs';
import {createPlanetMotion} from '../hosted/planet/motion.mjs';
import {shellBar} from '../hosted/planet/shell-input.mjs';
import {shipTravelBar,shipTravelView} from '../hosted/planet/ship-travel-input.mjs';

const versions = tuple => makePlanetScenario('board', {tuple}).versions;
const phase = {kind: 'NAV_SETTING', id: 'public-course', startedAt: 1000, endsAt: 16000};
const model = {
  versions: versions('blackout'), matchId: 'test-match', surface: 'player', ownSeatId: 'seat-6',
  offices: {captainSeatId: 'seat-1', officerSeatId: 'seat-2'}, round: 2, phase, dark: false, result: null,
  navigation: {lastMovedRound: 1, arrivedAt: null},
};

test('a public 15-second window opens the same neutral film for each P28 audience and tuple', () => {
  const tuples = ['current', 'phone', 'blackout'].map(versions);
  tuples.push({...PLANET_FOOD_TASK_PINS, assetManifestVersion: 'design-0.9.0'});
  tuples.push({...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION});
  const expected = {
    matchId: model.matchId, round: 2, state: 'setting',
    window: {id: phase.id, startedAt: 1000, endsAt: 16000},
  };
  for (const version of tuples) {
    for (const audience of [
      {surface: 'player', ownSeatId: 'seat-6', privateArea: null},
      {surface: 'player', ownSeatId: 'seat-7', privateArea: {navigation: {direction: 'Red', tieChoice: true}}},
      {surface: 'display', ownSeatId: null},
    ]) {
      assert.deepEqual(shipTravelView(null, {...model, ...audience, versions: version}, 'live'), expected);
    }
  }
});

test('both office seats keep their own surface, including when there is no authorized offer', () => {
  for (const ownSeatId of ['seat-1', 'seat-2']) {
    assert.equal(shipTravelView(null, {...model, ownSeatId}, 'live'), null);
  }
  assert.ok(shipTravelView(null, {...model, offices: null}, 'live'));
});

test('an authorized office sheet opened by the navigation phase gets the private bar', () => {
  const scoped = {...model, connection:'live', panel:'board', phase:{...phase, trusted:true, remainingMs:6000}};
  for (const [ownSeatId,label] of [['seat-1','Captain'],['seat-2','Officer']]) {
    const privateNav = {...scoped, ownSeatId, privateArea:{navigation:{position:'B2'}}};
    const bar = shellBar(privateNav);
    assert.equal(bar.sub,`${label} · private`);
    assert.equal(bar.timer.urgentAtMs, undefined);
  }
  const shared = shellBar({...scoped, surface:'display', ownSeatId:null});
  assert.equal(shared.sub, 'The offices are setting it');
  assert.equal(shared.timer.urgentAtMs, -1);
});

test('historical rulesets, Round 1 and a noncanonical interval retain the match surface', () => {
  for (const patch of [
    {versions: versions('original')}, {versions: versions('sync')},
    {round: 1}, {phase: {...phase, endsAt: 15999}}, {phase: {...phase, endsAt: null}},
    {dark: true},
  ]) {
    assert.equal(shipTravelView(null, {...model, ...patch}, 'live'), null);
  }
});

test('reconnect and concealment retain only an already displayed window for the same match', () => {
  const displayed = shipTravelView(null, model, 'live');
  const withheld = {matchId: model.matchId, phase: null, versions: null, navigation: null};
  for (const status of ['stale', 'concealed']) {
    assert.equal(shipTravelView(displayed, withheld, status), displayed);
    assert.equal(shipTravelView(null, withheld, status), null);
    assert.equal(shipTravelView(displayed, {...withheld, matchId: 'different-match'}, status), null);
  }
  const next = {...model, phase: {...phase, kind: 'FOOD_SUPPLY', id: 'food-phase'}};
  assert.equal(shipTravelView(displayed, next, 'concealed'), null);
  assert.deepEqual(shipTravelView(displayed, model, 'live'), displayed);
});

test('move confirmation gives the current film its still and never reopens an earlier trip', () => {
  const displayed = shipTravelView(null, model, 'live');
  const elapsed = {...model, phase: {...phase, trusted: true, expired: true, nowMs: phase.endsAt}};
  assert.equal(shipTravelView(displayed, elapsed, 'live').state, 'setting');
  assert.equal(shipTravelView(null, elapsed, 'live'), null);
  const moved = shipTravelView(displayed, {...model, navigation: {lastMovedRound: 2}}, 'live');
  assert.equal(moved.state, 'moved');
  assert.equal(shipTravelView(moved, model, 'live').state, 'moved');
  const next = {...model, round: 3, navigation: {lastMovedRound: 2}};
  for (const kind of ['NAV_CAPTAIN_CONFIRM', 'NAV_OFFICER_CONFIRM', 'PRE_TURN', 'FOOD_SUPPLY', 'CAPTAIN_ELECTION', 'FINISHED', 'ABORTED']) {
    const after = {...next, phase: {...phase, kind, id: 'next-phase'}};
    assert.equal(shipTravelView(moved, after, 'live'), null, kind);
    assert.equal(shipTravelView(null, after, 'live'), null, kind);
  }
});

test('the public navigation clock remains neutral and the moved bar drops its timer', () => {
  const bar = {kind: 'phase', timer: {remainingMs: 2000}, menu: {open: false}};
  const setting = shipTravelView(null, model, 'live');
  assert.deepEqual(shipTravelBar(setting, bar, 'live').timer, {remainingMs: 2000, urgentAtMs: -1});
  assert.equal(shipTravelBar(setting, bar, 'stale'), bar);
  const moved = shipTravelBar({...setting, state: 'moved'}, bar, 'live');
  assert.equal(moved.title, 'The ship moved');
  assert.equal(moved.sub, 'Round 2 complete');
  assert.equal(Object.hasOwn(moved, 'timer'), false);
});

test('a movement occurrence cannot start another P28 transit but retains the legacy and Round 1 cues', () => {
  const nowMs = 16000;
  for (const [version, round, expected] of [
    [versions('blackout'), 2, []],
    [versions('blackout'), 1, ['transit']],
    [versions('sync'), 2, ['transit']],
  ]) {
    const director = createPlanetMotion({now: () => 0, transitDurationMs: 2400});
    const nextPhase = {kind: 'PRE_TURN', id: 'next-turn', trusted: true, expired: false};
    const occurrence = {
      id: 'move-confirmed', round, phaseId: nextPhase.id, viewRevision: 2, publishedAt: nowMs,
      expiresAt: nowMs + 30000, audience: {kind: 'public'}, kind: 'MOVEMENT_COMPLETED',
      seatIds: [], actorSeatId: null, location: null, slotId: null, clinicalAnchor: null,
    };
    const previous = {...model, versions: version, round, connection: 'live', phase: {...phase, trusted: true},
      revision: 1, presentation: {nowMs: nowMs - 100, events: []}};
    const next = {...previous, phase: nextPhase, revision: 2, presentation: {nowMs, events: [occurrence]}};
    director.update(previous);
    assert.deepEqual(director.update(next).special.map(effect => effect.kind), expected);
    director.dispose();
  }
});
