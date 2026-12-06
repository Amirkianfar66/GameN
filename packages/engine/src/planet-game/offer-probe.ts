import type { PlanetCommand, SeatId } from '@mothership/contracts';
import { copyPlanet } from './model.js';
import type { PlanetGameState } from './model.js';

type OfferCommand = (state: PlanetGameState, seatId: SeatId, command: PlanetCommand, commandId: string, now: number) => boolean;

/** One seat's synchronous offer calculation. Only handlers that refuse before making any writes may be probed. */
export function createPlanetOfferProbe(state: PlanetGameState, seatId: SeatId) {
  let scratch: PlanetGameState | undefined;
  return (apply: OfferCommand, command: PlanetCommand, commandId = 'offer'): boolean => {
    const draft = scratch ?? copyPlanet(state);
    // Drop ownership before the call. Success and exceptions can both leave writes in the draft.
    scratch = undefined;
    if (apply(draft, seatId, command, commandId, state.evaluatedAt)) return true;
    scratch = draft;
    return false;
  };
}
