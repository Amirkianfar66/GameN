import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate as flush} from 'node:timers/promises';
import {createFoodTaskController, createPlanetController, createPlanetSession} from '../dist/index.js';
import {PLANET_FOOD_TASK_PINS} from '@mothership/contracts';
import {planetView, rig} from './planet-support.mjs';
import {sessionScenario} from '../dev/planet/scenarios.mjs';
import {playerView, publicView} from '../../../tests/bootstrap/support/food-task-contract-fixture.mjs';

const memory = () => {
  let value = null;
  return {load: () => value, save: next => { value = next; }, clear: () => { value = null; }};
};

function setup(t, at = 1000) {
  const base = rig(planetView(), {now: at});
  const watches = [], requests = [], clocks = [], reconnects = [];
  const stores = {resume: memory(), requests: memory(), rolePrivacy: memory()};
  let answer = () => null;
  const connection = {mode: 'synthetic', currentUid: () => 'authorized-player', signIn: async () => 'authorized-player',
    matchDelivery: {
      watch(matchId, projection, signal, callbacks) { watches.push({matchId, projection, signal, ...callbacks}); },
      clock(matchId, signal) { return new Promise(resolve => clocks.push({matchId, signal, resolve, at: base.ports.clock.now()})); },
      reconnect(matchId) { reconnects.push(matchId); },
    },
    async request(request) { requests.push({request, watchStopped: watches.at(-1)?.signal.aborted}); return answer(request); },
    async phaseWait(request) { requests.push({request}); return null; },
  };
  const session = createPlanetSession(connection, base.ports, stores, 'match-screens-1');
  const show = (snapshot, revision = 1, stamp = base.ports.clock.now()) => watches.at(-1).view({snapshot, revision, serverTimeMs: stamp});
  const calibrate = async (server = base.ports.clock.now()) => {
    const newest = clocks.at(-1);
    newest.resolve({requestedAt: newest.at, receivedAt: base.ports.clock.now(), serverReceivedAtMs: server, serverTimeMs: server});
    await flush();
  };
  t.after(() => session.dispose());
  return {session, requests, watches, clocks, reconnects, connection, base, calibrate, show, stores,
    answer: next => { answer = next; }};
}

function foodSnapshot() {
  const versions = {...PLANET_FOOD_TASK_PINS, assetManifestVersion: 'design-0.10.0'};
  const own = playerView(9), food = publicView(9), player = planetView();
  for (const view of [own, food]) {
    view.versions = versions; view.round = 1; view.stock.publicationRound = 0; view.serverNowMs = 6000;
  }
  Object.assign(own.participantTask, {round: 1, ownReturnPlacement: {location: 'Room A', slotId: 'A1'}});
  Object.assign(player, {versions, matchId: own.matchId, round: 1, self: {...player.self, seatId: own.seatId},
    phase: {id: own.phaseId, kind: 'FOOD_SUPPLY', startedAt: 1000, endsAt: 33500}, activeSeatId: null,
    offers: [], navigation: {lastMovedRound: 0, arrivedAt: null}});
  Object.assign(player.board, {finalizedRound: 0, checkpoint: 'INITIAL'});
  const shared = structuredClone(player);
  for (const key of ['self', 'abilities', 'knowledge', 'offers', 'privateNavigation', 'hackFeedback', 'blackoutTargeting',
    'promises', 'promiseQuota', 'ownBallot', 'windows']) delete shared[key];
  shared.board.kind = 'FINALIZED';
  return {matchId: player.matchId, roomCode: 'G12345', versions, status: 'running', playerCount: 9, isHost: false,
    selfSeatId: own.seatId, admission: null, members: player.board.seats.map((s, i) => ({seatId: s.seatId, displayName: `Crew ${i + 1}`,
      characterId: `c${i + 1}`, controller: 'human', ready: true})), pendingAdmissions: [], setup: null, privateRole: null,
    publicView: shared, playerView: player, foodPublicView: food, foodPlayerView: own,
    foodStream: {version: 1, phaseId: own.phaseId, foodStepId: own.step.stepId}};
}

test('entry reconnect reopens the same saved push observation after a failure',async t=>{
 const r=setup(t),view=sessionScenario('board',{now:1000});
 r.stores.resume.save(JSON.stringify({protocolVersion:3,matchId:view.matchId,ownerUid:'authorized-player',join:null}));
 await r.session.start();
 assert.equal(r.session.getModel().status,null);
 const before=r.watches[0];
 before.status('denied');
 assert.equal(r.session.getModel().connection,'error');
 await r.session.reconnectEntry();
 assert.equal(r.session.getModel().connection,'connecting');
 assert.equal(before.signal.aborted,true);
 assert.equal(r.watches.length,2);
 assert.equal(r.watches[1].matchId,view.matchId);
 before.view({snapshot:view,revision:20,serverTimeMs:1000});
 assert.equal(r.session.getModel().status,null);
 r.watches[1].status('connected');r.show(view);
 assert.equal(r.session.getModel().status,null,'wait for a paired clock and the authorized snapshot');
 await r.calibrate();
 assert.equal(r.session.getModel().status,'running');
 assert.equal(r.session.getModel().selfSeatId,view.selfSeatId);
 assert.deepEqual(r.requests,[]);
});

test('private Role reaches the phone only through the own-seat push and a paired clock', async t => {
  const r = setup(t), choosing = sessionScenario('choosing', {now: 1000});
  choosing.setupFlowVersion = 3;
  choosing.setup.endsAt = 1500;
  await r.session.start(choosing.matchId);
  assert.equal(r.watches[0].projection, 'match-screens-1');
  r.watches[0].status('connected');
  r.show(choosing);
  assert.equal(r.session.getModel().canChoose, false);
  await r.calibrate();
  assert.equal(r.session.getModel().canChoose, true);
  await r.base.advance(500);
  assert.equal(r.session.getModel().remainingMs, 0);
  assert.equal(r.session.getModel().ownRole, null);
  const reading = sessionScenario('reading');
  reading.setupFlowVersion = 3;
  reading.setup = {id: 'same-seat-reading', startedAt: 1500, roleFilmStartsAt: 21500, endsAt: 31500};
  r.show(reading, 2);
  assert.ok(r.session.getModel().ownRole);
  assert.equal(r.session.getModel().canReady, false);
  r.show(choosing, 1);
  assert.equal(r.session.getModel().status, 'reading');
  r.session.revealRole(false);
  r.watches[0].status('disconnected');
  assert.equal(r.session.getModel().ownRole, null);
  r.watches[0].status('connected');
  r.show(reading, 1); await r.calibrate();
  assert.equal(r.session.getModel().selfSeatId, reading.selfSeatId);
  assert.equal(r.session.getModel().ownRole, null);
  assert.deepEqual(r.requests, []);
});

function storyFeed(){
  const reading=sessionScenario('reading',{now:1000,count:9});
  reading.setupFlowVersion=4;
  reading.setup={id:'private-story-reading',startedAt:1000,roleFilmStartsAt:11000,endsAt:31000};
  reading.versions={...PLANET_FOOD_TASK_PINS,assetManifestVersion:'design-0.10.0'};
  reading.foodPublicView=null;
  reading.foodPlayerView=null;
  reading.privateRoleFilm={contacts:[{seatId:'seat-2',characterId:'c2'},{seatId:'seat-5',characterId:'c5'}]};
  return reading;
}

test('a flow 4 cast follows the same clock, same-seat reveal and reconnect gates as the private card', async t => {
  const r=setup(t,11000),reading=storyFeed();
  await r.session.start(reading.matchId);
  r.watches[0].status('connected');
  r.show(reading);
  assert.equal(r.session.getModel().ownRoleFilm,null);
  await r.calibrate();
  assert.deepEqual(r.session.getModel().ownRoleFilm,reading.privateRoleFilm);
  assert.equal(r.session.getModel().canReady,false);
  r.session.revealRole(false);
  assert.equal(r.session.getModel().ownRoleFilm,null);
  r.watches[0].status('disconnected');
  r.watches[0].status('connected');
  r.show(reading);
  await r.calibrate();
  assert.equal(r.session.getModel().ownRoleFilm,null);
  r.session.revealRole(true);
  assert.deepEqual(r.session.getModel().ownRoleFilm,reading.privateRoleFilm);
  const ready=structuredClone(reading);
  ready.members.find(member=>member.seatId===ready.selfSeatId).ready=true;
  ready.privateRole=null;
  delete ready.privateRoleFilm;
  r.show(ready,2);
  assert.equal(r.session.getModel().ownRoleFilm,null);
  assert.deepEqual(r.requests,[]);
});

test('an injected cast on an admitted shared display is rejected across the push boundary',async t=>{
  const r=setup(t,11000),reading=storyFeed(),cast=reading.privateRoleFilm;
  reading.selfSeatId=null;
  reading.privateRole=null;
  reading.admission={requestId:'display-admission',kind:'display',status:'admitted'};
  delete reading.privateRoleFilm;
  await r.session.start(reading.matchId);
  r.watches[0].status('connected');
  await r.calibrate();
  r.show(reading);
  assert.equal(r.session.getModel().status,'reading');
  assert.equal(r.session.getModel().ownRoleFilm,null);
  r.show({...reading,privateRoleFilm:cast},2);
  assert.equal(r.session.getModel().ownRoleFilm,null);
  assert.equal(r.watches[0].signal.aborted,true);
});

test('a cast stamped before its reading window closes the pushed audience gate',async t=>{
  const r=setup(t,10999),reading=storyFeed();
  await r.session.start(reading.matchId);
  r.watches[0].status('connected');
  await r.calibrate();
  r.show(reading);
  assert.equal(r.session.getModel().ownRoleFilm,null);
  assert.equal(r.watches[0].signal.aborted,true);
});

test('the receiving ordinary play controller and terminal display consume a pushed view without a read', async t => {
  const r = setup(t), before = sessionScenario('board', {now: 1000});
  const other = before.members.find(member => member.seatId !== before.selfSeatId).seatId;
  before.playerView.activeSeatId = before.publicView.activeSeatId = other;
  const pass = before.playerView.offers.find(offer => offer.type === 'PASS_TURN');
  before.playerView.offers = before.playerView.offers.filter(offer => offer !== pass);
  await r.session.start(before.matchId);
  r.watches[0].status('connected'); await r.calibrate(); r.show(before);
  const game = createPlanetController(r.session.gameTransport('player'), r.base.ports, {matchId: before.matchId, surface: 'player'});
  t.after(() => game.dispose());
  await game.start();
  assert.equal(game.getModel().canPass, false);
  const next = structuredClone(before);
  next.playerView.offers.push(pass);
  for (const view of [next.publicView, next.playerView]) {
    view.viewRevision++; view.phase.id = 'next-ordinary-turn'; view.activeSeatId = next.selfSeatId;
  }
  r.show(next, 2);
  assert.equal(game.getModel().canPass, true);
  const finished = sessionScenario('finished', {now: 1000});
  finished.publicView.viewRevision = finished.playerView.viewRevision = 3;
  r.show(finished, 3);
  assert.equal(game.getModel().phase.kind, 'FINISHED');
  assert.equal(r.session.getModel().canReturnToLobby, true);
  assert.equal(r.session.returnToLobby(), true);
  assert.equal(r.watches[0].signal.aborted, true);
  assert.deepEqual(r.requests, []);
});

test('an admitted display never receives the player projection, and a mixed push closes the gate', async t => {
  const r = setup(t), display = sessionScenario('display', {now: 1000});
  await r.session.start(display.matchId);
  r.watches[0].status('connected'); await r.calibrate(); r.show(display);
  const transport = r.session.gameTransport('display'), views = [], errors = [];
  await transport.authenticate();
  transport.listen({matchId: display.matchId, seatId: null}, {snapshot: value => views.push(value), error: kind => errors.push(kind)});
  assert.equal(views.length, 1);
  const mixed = {...display, playerView: sessionScenario('board').playerView};
  r.show(mixed, 2);
  assert.equal(r.session.getModel().connection, 'error');
  assert.equal(views.length, 1);
  assert.ok(errors.includes('authorization'));
  assert.equal(r.watches[0].signal.aborted, true);
});

test('only an explicitly historical match uses ordinary reads after route resolution', async t => {
  const r = setup(t), old = sessionScenario('board', {now: 1000});
  r.answer(() => ({ok: true, serverTimeMs: 1000, result: old}));
  await r.session.start(old.matchId);
  await r.session.refresh();
  assert.deepEqual(r.requests, []);
  r.watches[0].status('firebase');
  await flush();
  assert.equal(r.requests[0].request.operation, 'read');
  assert.equal(r.session.getModel().status, 'running');
  assert.equal(r.clocks.length, 0);
});

test('causal Food UP enters the ready socket before foreground concealment cancels that scope', async t => {
  const r = setup(t, 6000), initial = foodSnapshot();
  await r.session.start(initial.matchId);
  r.watches[0].status('connected'); await r.calibrate(); r.show(initial);
  const transport = r.session.foodTransport();
  assert.equal(transport.hasScopedFoodDelivery(), true);
  const game = r.session.gameTransport('player');
  const food = createFoodTaskController(transport, {...r.base.ports, recovery: memory()},
    {binding: {uid: r.connection.currentUid(), matchId: initial.matchId, seatId: initial.selfSeatId}, readClock: game.readClock});
  const stop = game.listen({matchId: initial.matchId, seatId: initial.selfSeatId}, {
    snapshot(packet) {
      const own = packet.food.playerView;
      food.observe(own, {matchId: own.matchId, versions: own.versions, phaseId: own.phaseId, round: own.round, serverNowMs: packet.food.serverTimeMs});
    },
    error(kind) {food.disconnect(kind);},
  });
  t.after(() => {stop(); food.dispose();});
  r.answer(() => new Promise(() => {}));
  assert.equal(food.holdDown(), true);
  await flush();
  food.setVisible(false);
  r.session.setVisible(false);
  assert.equal(r.watches[0].signal.aborted, true);
  assert.deepEqual(r.requests.map(row => [row.request.request.command.input.edge, row.watchStopped]), [['DOWN', false], ['UP', false]]);
  const [down, up] = r.requests.map(row => row.request.request);
  assert.equal(down.command.input.gestureSequence, up.command.input.gestureSequence);
  assert.equal(down.command.controlSessionId, up.command.controlSessionId);
  r.session.setVisible(true);
  assert.equal(r.watches.length, 2);
  await flush();
  assert.equal(r.requests.length, 2);
});
