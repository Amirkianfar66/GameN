import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PlanetPlayerViewSchema, PlanetPublicViewSchema } from '@mothership/contracts';
import {
  decodePlanetGameState, encodePlanetGameState, projectPlanetPlayer, projectPlanetPublic,
} from '../dist/index.js';
import { planetWorldDriver } from './planet-world-helper.mjs';

const CAPTAIN = 'seat-7';
const OFFICER = 'seat-4';
const PATIENT = 'seat-1';
const DETAINEE = 'seat-2';
const BLOCKED = 'seat-5';

const own = (state, seatId) => projectPlanetPlayer(state, seatId, true);
const persisted = state => decodePlanetGameState(JSON.parse(JSON.stringify(encodePlanetGameState(state))));

function voteAll(driver, targetSeatId) {
  for (const id of driver.state.ballot.eligibleVoters) driver.command(id, { type: 'VOTE', targetSeatId });
  driver.deadline();
}

function electCaptain(driver) {
  driver.until(s => s.round === 2 && s.phase.kind === 'CAPTAIN_ELECTION');
  voteAll(driver, CAPTAIN);
  driver.deadline();
  assert.equal(driver.state.phase.kind, 'OFFICER_APPOINTMENT');
}

function assertOfficeNotes(driver, viewer, type, reasons) {
  const view = own(driver.state, viewer);
  assert.deepEqual(view.officeNotes, { type, reasons });
  const offered = view.offers.find(offer => offer.type === type).targetSeatIds;
  assert.equal(Object.keys(reasons).some(id => offered.includes(id)), false);
  const forged = { type, reasons: { ...reasons, [offered[0]]: 'OUT' } };
  assert.equal(PlanetPlayerViewSchema.safeParse({ ...view, officeNotes: forged }).success, false);
  assert.equal(Object.hasOwn(projectPlanetPlayer(driver.state, viewer), 'officeNotes'), false);
  const shared = projectPlanetPublic(driver.state, true);
  assert.equal(Object.hasOwn(shared, 'officeNotes'), false);
  assert.equal(PlanetPublicViewSchema.safeParse({ ...shared, officeNotes: view.officeNotes }).success, false);
  for (const id of driver.ids.filter(id => id !== viewer)) {
    const bystander = own(driver.state, id);
    assert.equal(Object.hasOwn(bystander, 'officeNotes'), false, id);
    assert.equal(PlanetPlayerViewSchema.safeParse({ ...bystander, officeNotes: view.officeNotes }).success, false, id);
  }
  assert.deepEqual(own(persisted(driver.state), viewer), view);
}

for (const count of [7, 8, 9]) {
  test(`${count}: appointment and block notes use the actual offer and authorized seat facts`, () => {
    const driver = planetWorldDriver(count);
    driver.until(s => s.phase.kind === 'ORDINARY_TURN' && s.activeSeatId === 'seat-3');
    driver.command('seat-3', { type: 'REQUEST_BLACKOUT' });
    driver.until(s => s.phase.kind === 'JAIL_VOTE');
    voteAll(driver, DETAINEE);
    driver.until(s => s.phase.kind === 'BLACKOUT');
    driver.deadline({ now: driver.state.phase.startedAt + 5_000 });
    driver.command('seat-3', {
      type: 'SELECT_BLACKOUT_SLOT', windowId: driver.state.phase.id, slotId: 'A1',
    });

    electCaptain(driver);
    assertOfficeNotes(driver, CAPTAIN, 'APPOINT_OFFICER', {
      [CAPTAIN]: 'YOUR_SEAT', [PATIENT]: 'IN_HOSPITAL', [DETAINEE]: 'IN_JAIL',
    });
    driver.command(CAPTAIN, { type: 'APPOINT_OFFICER', targetSeatId: OFFICER });
    assert.equal(driver.state.phase.kind, 'PRE_TURN');
    assertOfficeNotes(driver, OFFICER, 'BLOCK_MOVE', {});
    assert.ok(own(driver.state, OFFICER).offers.find(offer => offer.type === 'BLOCK_MOVE')
      .targetSeatIds.includes(PATIENT), 'Living Hospital seats remain eligible for a movement block');
    assert.ok(own(driver.state, OFFICER).offers.find(offer => offer.type === 'BLOCK_MOVE')
      .targetSeatIds.includes(DETAINEE), 'Living Jail seats remain eligible for a movement block');
    driver.command(OFFICER, { type: 'BLOCK_MOVE', targetSeatId: BLOCKED });
    assert.equal(Object.hasOwn(own(driver.state, OFFICER), 'officeNotes'), false, 'Spent block has no offer or notes');

    driver.until(s => s.round === 3 && s.phase.kind === 'PRE_TURN');
    assertOfficeNotes(driver, OFFICER, 'BLOCK_MOVE', { [BLOCKED]: 'BLOCKED_LAST_ROUND', [PATIENT]: 'OUT' });
    driver.replay();
  });

  test(`${count}: navigation destination appears only to offices after neutral setting closes`, () => {
    const driver = planetWorldDriver(count);
    driver.until(s => s.phase.kind === 'JAIL_VOTE');
    voteAll(driver, PATIENT);
    electCaptain(driver);
    driver.command(CAPTAIN, { type: 'APPOINT_OFFICER', targetSeatId: OFFICER });
    driver.until(s => s.phase.kind === 'JAIL_VOTE');
    voteAll(driver, count === 8 ? null : DETAINEE);
    driver.until(s => s.phase.kind === 'NAV_SETTING');
    const playerViews = () => driver.ids.map(id => own(driver.state, id));
    const captainBefore = own(driver.state, CAPTAIN);
    const publicBefore = projectPlanetPublic(driver.state, true);
    const officerBefore = own(driver.state, OFFICER);
    assert.equal(officerBefore.privateNavigation.tieChoice, true);
    assert.equal(officerBefore.privateNavigation.next, null);
    const earlyNext = { ...officerBefore.privateNavigation, next: 'R1' };
    assert.equal(PlanetPlayerViewSchema.safeParse({ ...officerBefore, privateNavigation: earlyNext }).success, false);
    assert.equal(captainBefore.privateNavigation.next, null);
    driver.command(OFFICER, { type: 'CHOOSE_NAV_DIRECTION', direction: 'Red' });
    assert.deepEqual(projectPlanetPublic(driver.state, true), publicBefore);
    assert.deepEqual(own(driver.state, CAPTAIN), captainBefore);
    assert.equal(own(driver.state, OFFICER).privateNavigation.next, null);
    assert.equal(own(persisted(driver.state), OFFICER).privateNavigation.next, null);

    driver.deadline();
    assert.equal(driver.state.phase.kind, 'NAV_CAPTAIN_CONFIRM');
    for (const view of playerViews()) {
      const id = view.self.seatId;
      if (id === CAPTAIN || id === OFFICER) assert.equal(view.privateNavigation.next, 'R1');
      else {
        assert.equal(view.privateNavigation, null);
        const privateNavigation = own(driver.state, CAPTAIN).privateNavigation;
        assert.equal(PlanetPlayerViewSchema.safeParse({ ...view, privateNavigation }).success, false, id);
      }
    }
    assert.equal(Object.hasOwn(projectPlanetPublic(driver.state, true).navigation, 'next'), false);
    assert.equal(Object.hasOwn(projectPlanetPlayer(driver.state, CAPTAIN).privateNavigation, 'next'), false);
    assert.deepEqual(own(persisted(driver.state), CAPTAIN), own(driver.state, CAPTAIN));

    driver.command(CAPTAIN, { type: 'CONFIRM_NAVIGATION' });
    assert.equal(driver.state.phase.kind, 'NAV_OFFICER_CONFIRM');
    assert.equal(own(driver.state, OFFICER).privateNavigation.next, 'R1');
    driver.command(OFFICER, { type: 'CONFIRM_NAVIGATION' });
    assert.equal(driver.state.navigation.position, 'R1');
    assert.equal(own(driver.state, CAPTAIN).privateNavigation.next, null);
    assert.equal(own(driver.state, OFFICER).privateNavigation.next, null);
    driver.replay();
  });
}
