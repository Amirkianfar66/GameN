import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PlanetSessionSnapshotSchema, planetBoardingFilmRelease, planetCanPlayFilm, resolvePlanetReleaseCapabilities,
  PLANET_FOOD_TASK_PINS, PLANET_ROOM_DRAWING_ART_VERSION, PLANET_BOARDING_DUSK_ART_VERSION, PLANET_BOARDING_LAST_LIGHT_ART_VERSION,
} from '@mothership/contracts';
import { makeRoleReadingFixture } from './role-reading-fixture.mjs';

const hasFilm = snapshot => Object.hasOwn(snapshot, 'privateRoleFilm');
const ready = (peer, requestId) => peer.call({ operation: 'ready', requestId });

function success(response) {
  assert.equal(response.ok, true, response.error?.code);
  return response.result;
}

async function current(peer) {
  return PlanetSessionSnapshotSchema.parse(success(await peer.read()));
}

async function setupRoom(fixture, count, { seatedHost = true } = {}) {
  const hostUid = 'role-host-' + count;
  const creation = await fixture.post(hostUid, '/v1/request', {
    operation: 'create', requestId: 'role-room-' + count, playerCount: count,
    ...(seatedHost ? { hostPlayerName: 'Host' } : {}),
  });
  assert.equal(creation.status, 200);
  const room = success(creation.body);
  const host = await fixture.connect(hostUid, room);

  async function admit(uid, displayName, { display = false, approve = true } = {}) {
    const asked = await fixture.post(uid, '/v1/request', {
      operation: 'requestAdmission', requestId: 'ask-' + uid,
      kind: display ? 'display' : 'player', displayName, roomCode: room.roomCode,
    });
    assert.equal(asked.status, 200);
    if (approve) success(await host.call({
      operation: 'approveAdmission', requestId: 'approve-' + uid, admissionId: success(asked.body).admissionId,
    }));
    return fixture.connect(uid, room);
  }

  const insider = seatedHost ? host : await admit('insider-' + count, 'Crew One');
  const doctor = await admit('doctor-' + count, 'Crew Two');
  success(await host.call({ operation: 'setBots', count: 2, requestId: 'initial-bots' }));
  const undercover = await admit('undercover-' + count, 'Crew Five');
  const hacker = await admit('hacker-' + count, 'Crew Six');
  const players = [
    { peer: insider, role: 'Insider', seatId: 'seat-1', characterId: 'c9' },
    { peer: doctor, role: 'Doctor', seatId: 'seat-2', characterId: 'c8' },
    { peer: undercover, role: 'Undercover', seatId: 'seat-5', characterId: 'c6' },
    { peer: hacker, role: 'Hacker', seatId: 'seat-6', characterId: 'c2' },
  ];
  if (count > 7) {
    success(await host.call({ operation: 'setBots', count: 3, requestId: 'more-bots' }));
    const redDisabler = await admit('red-disabler-' + count, 'Crew Eight');
    players.push({ peer: redDisabler, role: 'Red Disabler', seatId: 'seat-8', characterId: 'c5' });
  }
  success(await host.call({ operation: 'setBots', count: count - players.length, requestId: 'fill-bots' }));
  const display = await admit('display-' + count, 'Table', { display: true });
  const pending = await admit('pending-' + count, 'Pending', { approve: false });

  const started = await host.call({ operation: 'beginSetup', requestId: 'choose' });
  success(started);
  const choosing = await host.view(view => view.status === 'choosing');
  assert.equal(choosing.setup.endsAt - started.serverTimeMs, choosing.setupFlowVersion === 3 ? 30_000 : 20_000);
  assert.equal(choosing.privateRole, null);
  assert.equal(hasFilm(choosing), false);
  for (const { peer, seatId, characterId } of players) {
    assert.equal((await current(peer)).selfSeatId, seatId);
    success(await peer.call({ operation: 'chooseCharacter', requestId: 'choose-' + seatId, characterId }));
  }
  await fixture.advance(room, choosing.setup.endsAt);
  const reading = await host.view(view => view.status === 'reading');
  const audiences = [...(seatedHost ? [] : [host]), display, pending];
  return { room, host, players, choosing, reading, audiences, display, pending };
}

function checkCard(snapshot, person, slots) {
  assert.equal(snapshot.status, 'reading');
  assert.equal(snapshot.members.length, slots);
  assert.equal(new Set(snapshot.members.map(member => member.characterId)).size, slots);
  assert.equal(snapshot.selfSeatId, person.seatId);
  assert.equal(snapshot.members.find(m => m.seatId === snapshot.selfSeatId).characterId, person.characterId);
  assert.equal(snapshot.privateRole.role, person.role);
  assert.equal(snapshot.playerView, null);
}

function checkFilm(snapshot, person) {
  const count = snapshot.playerCount;
  const lookup = new Map(snapshot.members.map(member => [member.seatId, member.characterId]));
  const seatIds = {
    Insider: snapshot.privateRole.knowledge.insiderSeatIds,
    Doctor: [],
    Undercover: count === 7 ? ['seat-6'] : ['seat-6', 'seat-8'],
    Hacker: count === 9 ? ['seat-5', 'seat-8'] : ['seat-5'],
    'Red Disabler': count === 9 ? ['seat-5', 'seat-6'] : ['seat-5'],
  }[person.role];
  const contacts = seatIds.map(seatId => ({ seatId, characterId: lookup.get(seatId) }));
  if (person.role === 'Insider') {
    contacts.sort((a, b) => a.characterId.localeCompare(b.characterId));
    assert.equal(contacts.length, 3);
    assert.ok(contacts.some(contact => contact.seatId === 'seat-2' && contact.characterId === 'c8'));
  }
  assert.deepEqual(snapshot.privateRoleFilm, { contacts });
}

function deniedFilm(snapshot) {
  assert.equal(snapshot.privateRole, null);
  assert.equal(hasFilm(snapshot), false);
}

test('real Worker 7/8/9-player sockets expose only the own authorized film during the 20-second interval',
  { timeout: 45_000 }, async t => {
  const fixture = await makeRoleReadingFixture(t);

  async function journey(count) {
    const { room, host, players, reading, audiences, display, pending } = await setupRoom(fixture, count, { seatedHost: count !== 9 });
    const { startedAt, roleFilmStartsAt, endsAt } = reading.setup;
    assert.equal(reading.setupFlowVersion, 4);
    assert.equal(roleFilmStartsAt - startedAt, 10_000);
    assert.equal(endsAt - roleFilmStartsAt, 20_000);
    assert.equal(endsAt - startedAt, 30_000);
    assert.equal((await fixture.access(null, room.matchId)).status, 401);
    assert.equal((await fixture.access('role-host-' + count, room.matchId, { attest: false })).status, 403);
    assert.equal((await fixture.access('outsider-' + count, room.matchId)).status, 403);
    for (const audience of audiences) deniedFilm(await current(audience));

    for (const person of players) {
      const own = await current(person.peer);
      checkCard(own, person, count);
      assert.equal(hasFilm(own), false);
      assert.equal((await ready(person.peer, 'ready-on-card')).error.code, 'NOT_ALLOWED');
    }
    await fixture.advance(room, roleFilmStartsAt - 1);
    assert.equal(hasFilm(await current(players[0].peer)), false);
    await fixture.advance(room, roleFilmStartsAt);
    for (const person of players) {
      const film = await person.peer.view(view => hasFilm(view));
      checkCard(film, person, count);
      checkFilm(film, person);
    }
    for (const audience of audiences) deniedFilm(await current(audience));

    await fixture.advance(room, startedAt + 20_000);
    for (const person of players) checkFilm(await current(person.peer), person);
    if (count === 8) {
      const person = players.find(p => p.role === 'Hacker');
      const originalPeer = person.peer;
      const viewed = await current(originalPeer);
      const recovery = success(await host.call({
        operation: 'issueRecovery', requestId: 'recover-hacker', seatId: person.seatId,
      }));
      const restoredUid = 'hacker-replacement';
      const restored = await fixture.post(restoredUid, '/v1/request', {
        operation: 'redeemRecovery', requestId: 'consume-recovery', matchId: room.matchId, recoveryCode: recovery.recoveryCode,
      });
      assert.equal(restored.status, 200);
      assert.equal(success(restored.body).seatId, person.seatId);
      assert.equal(await originalPeer.closed, 4003);
      assert.equal((await fixture.access('hacker-8', room.matchId)).status, 403);
      person.peer = await fixture.connect(restoredUid, room);
      const resumed = await person.peer.view(view => hasFilm(view));
      assert.deepEqual(resumed.privateRole, viewed.privateRole);
      assert.deepEqual(resumed.privateRoleFilm, viewed.privateRoleFilm);
      for (const other of players.filter(p => p !== person)) checkFilm(await current(other.peer), other);
    }

    await fixture.advance(room, endsAt - 1);
    checkFilm(await current(players[0].peer), players[0]);
    assert.equal((await ready(players[0].peer, 'ready-in-film')).error.code, 'NOT_ALLOWED');
    const filmPushCounts = players.map(person => person.peer.receivedViews.filter(hasFilm).length);
    await fixture.advance(room, endsAt);
    for (const [index, person] of players.entries()) {
      // The socket has received a post-film snapshot without an explicit request.
      const pushed = await person.peer.view(view => view.status === 'reading' && !hasFilm(view)
        && person.peer.receivedViews.lastIndexOf(view) > person.peer.receivedViews.findLastIndex(hasFilm));
      assert.equal(filmPushCounts[index] > 0, true);
      checkCard(pushed, person, count);
      assert.equal(hasFilm(await current(person.peer)), false);
    }
    for (const audience of audiences) {
      deniedFilm(await current(audience));
      assert.ok(audience.receivedViews.every(view => view.privateRole === null && !hasFilm(view)));
    }
    success(await ready(players[0].peer, 'ready-at-cutoff'));
    const confirmed = await players[0].peer.view(view => view.members.find(m => m.seatId === players[0].seatId)?.ready);
    assert.equal(confirmed.status, 'reading');
    assert.equal(hasFilm(confirmed), false);
    for (const person of players.slice(1)) success(await ready(person.peer, 'ready-at-cutoff'));
    const boarding = await host.view(view => view.status === 'boarding');
    deniedFilm(boarding);
    assert.equal(boarding.versions.assetManifestVersion, PLANET_BOARDING_LAST_LIGHT_ART_VERSION);
    assert.equal(planetBoardingFilmRelease(boarding.versions, boarding.setupFlowVersion), 'boarding-at-last-light-1.0.0');
    assert.equal(boarding.setup.endsAt - boarding.setup.startedAt, 10_000);
    const cast = view => view.members.map(({seatId, characterId}) => ({seatId, characterId}));
    assert.equal(cast(boarding)[0].characterId, 'c9');
    for (const peer of [display, ...players.map(p => p.peer)]) {
      const observed = await current(peer);
      assert.deepEqual(observed.setup, boarding.setup);
      assert.deepEqual(cast(observed), cast(boarding));
      deniedFilm(observed);
    }
    assert.deepEqual((await current(pending)).members, []);
    await fixture.advance(room, boarding.setup.endsAt - 1);
    assert.equal((await current(display)).status, 'boarding');
    await fixture.advance(room, boarding.setup.endsAt);
    const running = await display.view(view => view.status === 'running');
    assert.equal(running.publicView.round, 1);
  }
  const results = await Promise.allSettled([7, 8, 9].map(journey));
  for (const result of results) if (result.status === 'rejected') throw result.reason;
});

test('a saved flow-3 reading remains flow 3 through real socket recovery with flow-4 creation',
  { timeout: 30_000 }, async t => {
  const fixture = await makeRoleReadingFixture(t, 'flow3');
  const { room, players, reading } = await setupRoom(fixture, 7);
  assert.equal(reading.setupFlowVersion, 3);
  assert.equal(reading.setup.roleFilmStartsAt - reading.setup.startedAt, 20_000);
  assert.equal(reading.setup.endsAt - reading.setup.roleFilmStartsAt, 10_000);
  const before = await current(players[0].peer);
  assert.equal(hasFilm(before), false);
  await fixture.restart();
  const recovered = await fixture.connect('role-host-7', room);
  const after = await recovered.view(view => view.status === 'reading');
  assert.deepEqual(after, before);
  await fixture.advance(room, after.setup.roleFilmStartsAt);
  assert.equal(hasFilm(await current(recovered)), false);
  assert.equal((await ready(recovered, 'legacy-early')).error.code, 'NOT_ALLOWED');
  await fixture.advance(room, after.setup.endsAt);
  success(await ready(recovered, 'legacy-at-cutoff'));
  const historical = await current(recovered);
  assert.equal(historical.setupFlowVersion, 3);
  assert.equal(hasFilm(historical), false);
  const next = await fixture.post('role-host-7', '/v1/request', {
    operation: 'create', requestId: 'after-upgrade', playerCount: 7, hostPlayerName: 'Host',
  });
  assert.equal(next.status, 200);
  const fresh = await fixture.connect('role-host-7', success(next.body));
  assert.equal((await current(fresh)).setupFlowVersion, 4);
});

for (const [profile, savedArt, savedFilm] of [
  ['oldBoarding', PLANET_ROOM_DRAWING_ART_VERSION, null],
  ['dusk', PLANET_BOARDING_DUSK_ART_VERSION, 'boarding-at-dusk-1.0.0'],
  ['current', PLANET_BOARDING_LAST_LIGHT_ART_VERSION, 'boarding-at-last-light-1.0.0'],
]) {
  test(`reopening a ${savedArt} room preserves boarding and fresh staging rooms select Last Light`,
    { timeout: 30_000 }, async t => {
    const fixture = await makeRoleReadingFixture(t, profile);
    const {room, reading, players, host} = await setupRoom(fixture, 7);
    await fixture.advance(room, reading.setup.endsAt);
    for (const person of players) success(await ready(person.peer, 'ready-original'));
    const before = await host.view(view => view.status === 'boarding');
    assert.equal(before.versions.assetManifestVersion, savedArt);
    assert.equal(planetBoardingFilmRelease(before.versions, before.setupFlowVersion), savedFilm);
    await fixture.restart();
    const after = await current(await fixture.connect('role-host-7', room));
    assert.deepEqual(after, before);
    const created = await fixture.post('role-host-7', '/v1/request', {
      operation: 'create', requestId: 'fresh-boarding', playerCount: 7, hostPlayerName: 'Host',
    });
    const next = await current(await fixture.connect('role-host-7', success(created.body)));
    assert.equal(next.versions.assetManifestVersion, PLANET_BOARDING_LAST_LIGHT_ART_VERSION);
    assert.equal(planetBoardingFilmRelease(next.versions, next.setupFlowVersion), 'boarding-at-last-light-1.0.0');
    assert.equal(PlanetSessionSnapshotSchema.safeParse({...next, setupFlowVersion:3}).success, false);
  });
}

test('painted Rooms and 3D Food stay pinned when the Worker creation selector changes',
  { timeout: 45_000 }, async t => {
    const fixture = await makeRoleReadingFixture(t, 'flow3');

    async function recordLobby(uid, playerCount, assetManifestVersion, setupFlowVersion) {
      const request = { operation: 'create', requestId: 'original-' + uid, playerCount, hostPlayerName: 'Host' };
      const created = await fixture.post(uid, '/v1/request', request);
      assert.equal(created.status, 200);
      const room = success(created.body);
      const view = await current(await fixture.connect(uid, room));
      assert.equal(view.status, 'lobby');
      assert.deepEqual(view.versions, { ...PLANET_FOOD_TASK_PINS, assetManifestVersion });
      assert.equal(view.setupFlowVersion, setupFlowVersion);
      const capabilities = resolvePlanetReleaseCapabilities(view.versions);
      assert.equal(capabilities?.roomDrawing, 'room-drawing-1.0.0');
      assert.notEqual(capabilities?.foodSurface, 'food-0.2.0');
      return { uid, request, room, view };
    }

    const old = await recordLobby('older-host', 7, PLANET_ROOM_DRAWING_ART_VERSION, 3);
    await fixture.restart('current');
    const currentSaved = await recordLobby('current-host', 8, PLANET_BOARDING_LAST_LIGHT_ART_VERSION, 4);
    await fixture.restart('paintedRooms');
    for (const { uid, request, room, view } of [old, currentSaved]) {
      const reused = await fixture.post(uid, '/v1/request', request);
      assert.equal(reused.status, 200);
      assert.deepEqual(success(reused.body), room);
      assert.deepEqual(await current(await fixture.connect(uid, room)), view);
    }

    const { room, host, players, choosing, reading, audiences, display } = await setupRoom(fixture, 9, { seatedHost: false });
    const versions = { ...PLANET_FOOD_TASK_PINS, assetManifestVersion: 'design-0.10.3' };
    assert.deepEqual(choosing.versions, versions);
    assert.equal(choosing.setupFlowVersion, 4);
    assert.deepEqual(reading.versions, versions);
    assert.equal(reading.setupFlowVersion, 4);
    const capabilities = resolvePlanetReleaseCapabilities(reading.versions);
    assert.equal(capabilities?.roomDrawing, 'room-views-1.1.0');
    assert.equal(capabilities?.foodSurface, 'food-0.2.0');
    assert.equal(planetCanPlayFilm(reading.versions, reading.setupFlowVersion, 'role'), true);
    assert.equal(reading.setup.startedAt, choosing.setup.endsAt);
    assert.equal(reading.setup.roleFilmStartsAt - reading.setup.startedAt, 10_000);
    assert.equal(reading.setup.endsAt - reading.setup.roleFilmStartsAt, 20_000);
    await fixture.advance(room, reading.setup.roleFilmStartsAt);
    for (const person of players) checkFilm(await current(person.peer), person);
    for (const audience of audiences) deniedFilm(await current(audience));

    await fixture.advance(room, reading.setup.endsAt);
    for (const person of players) success(await ready(person.peer, 'ready-painted'));
    const boarding = await host.view(view => view.status === 'boarding');
    assert.deepEqual(boarding.versions, versions);
    assert.equal(planetBoardingFilmRelease(boarding.versions, boarding.setupFlowVersion), 'boarding-at-last-light-1.0.0');
    assert.equal(boarding.setup.endsAt - boarding.setup.startedAt, 10_000);
    deniedFilm(boarding);
    const shown = await current(display);
    assert.deepEqual(shown.setup, boarding.setup);
    assert.deepEqual(shown.members, boarding.members);
    deniedFilm(shown);

    await fixture.restart('current');
    const replay = await fixture.post('role-host-9', '/v1/request', {
      operation: 'create', requestId: 'role-room-9', playerCount: 9,
    });
    assert.equal(replay.status, 200);
    assert.deepEqual(success(replay.body), room);
    const resumed = await fixture.connect('role-host-9', room);
    assert.deepEqual(await current(resumed), boarding);
    await fixture.advance(room, boarding.setup.endsAt);
    const playing = await resumed.view(view => view.status === 'running');
    assert.deepEqual(playing.versions, versions);
    assert.equal(playing.publicView.phase.kind, 'FOOD_SUPPLY');
    assert.deepEqual(playing.foodPublicView.versions, versions);
    assert.equal(playing.foodPlayerView, null, 'the seatless host receives no private Food view');
    const seated = await current(await fixture.connect('insider-9', room));
    assert.equal(seated.selfSeatId, 'seat-1');
    assert.deepEqual(seated.foodPlayerView.versions, versions);
    await recordLobby('host-after-rollback', 7, PLANET_BOARDING_LAST_LIGHT_ART_VERSION, 4);
  });
