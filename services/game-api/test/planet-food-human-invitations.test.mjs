import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PLANET_FOOD_TASK_ENGINE_PROFILE, PLANET_ROOM_DRAWING_ART_VERSION} from '@mothership/contracts';
import {planetServiceHarness, ok} from './planet-service-helper.mjs';
import {enterTimedPlanetBoarding} from './planet-timed-reading-helper.mjs';

async function submit(h, player, view, command) {
  const request = {
    schemaVersion: 1, protocolVersion: 3, matchId: h.matchId, round: view.round,
    phaseId: view.phaseId, foodStepId: view.step.stepId, commandId: h.nextId(), command,
  };
  const receipt = ok(await h.invoke(player, 'foodCommand', {request})).receipt;
  assert.equal(receipt.status, 'accepted', JSON.stringify(receipt));
  return receipt;
}

for (const partner of ['human', 'bot']) {
  test(`two phones get the invitation window and can choose a ${partner} partner`, async () => {
    const h = await planetServiceHarness({count: 7, humans: 2, hostPlayerName: 'Host', setupFlowVersion: 3,
      engineProfile: PLANET_FOOD_TASK_ENGINE_PROFILE, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION});
    const {session: boarding} = await enterTimedPlanetBoarding(h);
    h.setTime(boarding.setup.endsAt);
    await h.service.runDeadline(await h.currentJob());
    const [host, guest] = h.players;
    const hostSeat = (await h.read(host)).selfSeatId;
    const guestSeat = (await h.read(guest)).selfSeatId;
    const botSeat = (await h.current()).members.find(member => member.controller === 'bot').seatId;
    for (const delay of [0, 1000, 2500]) {
      h.setTime(h.now() + delay);
      assert.equal((await h.service.runBots(h.matchId)).accepted, 0);
      const current = await h.current();
      assert.equal(current.state.food.step.invitation, null);
      assert.deepEqual(current.foodService.botWakes, {});
    }

    const chosen = partner === 'human' ? guestSeat : botSeat;
    const view = (await h.read(host)).foodPlayerView;
    assert.ok(view.offers.find(offer => offer.type === 'TASK_ASK').partnerSeatIds.includes(chosen));
    await submit(h, host, view, {type: 'TASK_ASK', partnerSeatId: chosen});
    await h.service.runBots(h.matchId);
    if (partner === 'human') {
      const invited = (await h.read(guest)).foodPlayerView;
      assert.equal(invited.invitation.volunteerSeatId, hostSeat);
      const answer = invited.offers.find(offer => offer.type === 'TASK_ANSWER');
      await submit(h, guest, invited, {type: 'TASK_ANSWER', answer: 'JOIN', requestId: answer.requestId,
        requestRevision: answer.requestRevision});
      assert.ok((await h.read(guest)).foodPlayerView.participantTask);
    }
    const task = (await h.read(host)).foodPlayerView.participantTask;
    assert.deepEqual(new Set(task.participantSeatIds), new Set([hostSeat, chosen]));
  });
}
