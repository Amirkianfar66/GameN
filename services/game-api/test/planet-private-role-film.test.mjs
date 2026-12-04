import { PLANET_FOOD_TASK_ENGINE_PROFILE, PLANET_ROOM_DRAWING_ART_VERSION } from '@mothership/contracts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beginPlanetReading, currentPlanetJournal } from './planet-boarding-helper.mjs';
import { denied, ok, planetServiceHarness } from './planet-service-helper.mjs';

const filmRelease = {
  engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION,
};

async function privateFilmHarness() {
  const h = await planetServiceHarness({
    humans: 2, setupFlowVersion: 4, hostPlayerName: 'Pilot', ...filmRelease,
    creationIdentity: { roomCode: 'GROOM4', matchId: 'cf1-GROOM4-00000000000000000000000000000004' },
  });
  const session = await beginPlanetReading(h);
  const timers = h.store.export().flatMap(([key, job]) =>
    key.startsWith('deadline/') && job.phaseId === session.setup.id && job.status !== 'complete' ? [job] : []);
  assert.equal(timers.length, 2);
  const [start, end] = timers.sort((a, b) => a.endsAt - b.endsAt);
  return { h, session, start, end };
}

test('the private film boundary jobs survive reopen and publish each window edge once', async () => {
  const { h, session, start, end } = await privateFilmHarness();
  const [insider, doctor] = h.players;
  const before = await h.read(insider);
  assert.equal(before.setupFlowVersion, 4);
  assert.equal(before.privateRole.role, 'Insider');
  assert.equal(Object.hasOwn(before, 'privateRoleFilm'), false);
  assert.equal(start.endsAt, session.setup.startedAt + 10_000);
  assert.equal(end.endsAt, session.setup.startedAt + 30_000);
  h.reload({ setupFlowVersion: 3 });

  h.setTime(start.endsAt - 1);
  assert.deepEqual(await h.service.runDeadline(start), { status: 'too-early', retryAfterMs: 1 });
  h.setTime(start.endsAt);
  await h.service.runDeadline(start);
  assert.deepEqual(await h.service.runDeadline(start), { status: 'unchanged' });
  const during = await h.read(insider);
  assert.deepEqual(during.privateRole, before.privateRole);
  assert.deepEqual(during.privateRoleFilm.contacts.map(contact => contact.seatId).sort(),
    [...before.privateRole.knowledge.insiderSeatIds].sort());
  assert.deepEqual((await h.read(doctor)).privateRoleFilm, { contacts: [] });
  assert.equal((await h.current()).status, 'reading');
  denied(await h.operation(insider, 'ready', { matchId: h.matchId }), 'NOT_ALLOWED');

  h.setTime(end.endsAt);
  await h.service.runDeadline(end);
  assert.deepEqual(await h.service.runDeadline(end), { status: 'unchanged' });
  assert.deepEqual((await currentPlanetJournal(h)).filter(row => row.kind === 'ROLE_FILM_BOUNDARY')
    .map(row => [row.boundary, row.at]), [['START', start.endsAt], ['END', end.endsAt]]);
  assert.equal(Object.hasOwn(await h.read(insider), 'privateRoleFilm'), false);
  ok(await h.operation(insider, 'ready', { matchId: h.matchId }));
  ok(await h.operation(doctor, 'ready', { matchId: h.matchId }));
  const boarding = await h.read();
  assert.equal(boarding.status, 'boarding');
  assert.equal(boarding.setup.endsAt - boarding.setup.startedAt, 10_000);
});

test('a late film-start wake cannot reveal or restart an already expired film', async () => {
  const { h, start, end } = await privateFilmHarness();
  h.setTime(end.endsAt + 1);
  await h.service.runDeadline(start);
  await h.service.runDeadline(end);
  const view = await h.read(h.host);
  assert.equal(view.status, 'reading');
  assert.ok(view.privateRole);
  assert.equal(Object.hasOwn(view, 'privateRoleFilm'), false);
  assert.deepEqual((await currentPlanetJournal(h)).filter(row => row.kind === 'ROLE_FILM_BOUNDARY')
    .map(row => row.boundary), ['END']);
});

test('the private film creation pin requires a trusted routed identity', async () => {
  const historical = await planetServiceHarness({ setupFlowVersion: 3, ...filmRelease });
  historical.reload({ setupFlowVersion: 4 });
  denied(await historical.operation(historical.host, 'create', { playerCount: 7 }), 'NOT_ALLOWED');
  assert.equal((await historical.read()).setupFlowVersion, 3);
});
