import type { PlanetOffer, PlanetPlayerView, PlanetRoutePosition, SeatId } from '@mothership/contracts';
import type { PlanetGameState, PlanetWorld } from './model.js';
import { nextPlanetPosition } from './navigation.js';

/** Project the pending move after its direction is committed. */
export function projectPlanetNavigationNext(state: PlanetGameState): PlanetRoutePosition | null {
  const { position, direction, lastMovedRound } = state.navigation;
  if ((state.phase.kind !== 'NAV_CAPTAIN_CONFIRM' && state.phase.kind !== 'NAV_OFFICER_CONFIRM')
    || state.result !== null || direction === null || lastMovedRound >= state.round
    || position === 'Blue Planet' || position === 'Red Planet') return null;
  return nextPlanetPosition(position, direction);
}

type OfficeNotes = NonNullable<PlanetPlayerView['officeNotes']>;

/** Explain unavailable choices using the seat facts already shown on this office holder's board. */
export function projectPlanetOfficeNotes(
  state: PlanetGameState, world: PlanetWorld, viewer: SeatId, offers: readonly PlanetOffer[],
): PlanetPlayerView['officeNotes'] {
  const type = state.phase.kind === 'OFFICER_APPOINTMENT' && viewer === world.captainSeatId ? 'APPOINT_OFFICER'
    : state.phase.kind === 'PRE_TURN' && viewer === world.officerSeatId ? 'BLOCK_MOVE' : null;
  const offer = offers.find(candidate => candidate.type === type);
  if (!type || !offer) return undefined;

  const reasons: OfficeNotes['reasons'] = {};
  for (const seat of world.seats) {
    const id = seat.seatId;
    if (offer.targetSeatIds.includes(id)) continue;
    if (seat.health === 'Eliminated') reasons[id] = 'OUT';
    else if (type === 'BLOCK_MOVE') {
      if (id === state.global.lastBlockedSeatId) reasons[id] = 'BLOCKED_LAST_ROUND';
    } else {
      if (id === viewer) reasons[id] = 'YOUR_SEAT';
      else if (seat.location === 'Hospital') reasons[id] = 'IN_HOSPITAL';
      else if (seat.jailed || seat.location === 'Jail') reasons[id] = 'IN_JAIL';
      else if (seat.health === 'Injured') reasons[id] = 'INJURED';
    }
  }
  return { type, reasons };
}
