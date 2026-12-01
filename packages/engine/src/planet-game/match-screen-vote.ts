import type { PlanetPublicView, PlanetTally } from '@mothership/contracts';
import { jailVoteThreshold } from '../full-game/votes.js';
import { seatIds } from './model.js';
import type { PlanetGameState } from './model.js';

export function projectPlanetBallotDetails(state: PlanetGameState):
  Pick<PlanetPublicView['ballot'], 'runoff' | 'unavailableReasons'> {
  const ballot = state.ballot;
  if (!ballot || state.phase.kind !== ballot.kind) return {};

  const runoff = ballot.kind === 'CAPTAIN_ELECTION' && ballot.runoff;
  const candidateIds = new Set(ballot.eligibleTargets);
  const reason = runoff ? 'NOT_IN_RUNOFF' : 'NOT_AVAILABLE_NOW';
  return {
    runoff,
    unavailableReasons: Object.fromEntries(seatIds(state)
      .filter(id => !candidateIds.has(id))
      .map(id => [id, reason])),
  };
}

export function projectPlanetTallyDetails(tally: PlanetTally): { needed?: number } {
  if (tally.kind !== 'JAIL_VOTE') return {};
  const needed = jailVoteThreshold(tally.eligibleVoterCount);
  return needed === undefined ? {} : { needed };
}
