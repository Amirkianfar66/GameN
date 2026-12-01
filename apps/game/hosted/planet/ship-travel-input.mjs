import {planetHasPrivateFeedback} from '@mothership/presentation';
import {movedBar} from '../../../../design/phone-ui/components/phone-shell/phase-bars.mjs';

const NAVIGATION_WINDOW_MS = 15_000;

/** Only the current public phase can open travel. During reconnect or concealment keep its existing frame. */
export function shipTravelView(previous, model, status) {
  const {phase, round, offices, ownSeatId, surface} = model;
  const sameWindow = !phase || (phase.kind === 'NAV_SETTING' && previous?.window.id === phase.id);
  const prior = previous?.matchId === model.matchId && sameWindow ? previous : null;
  if (status !== 'live') return prior;

  const officePhone = surface === 'player' && ownSeatId != null &&
    (ownSeatId === offices?.captainSeatId || ownSeatId === offices?.officerSeatId);
  if (!planetHasPrivateFeedback(model.versions) || officePhone || model.dark || model.result ||
      !Number.isSafeInteger(round) || round < 2 || phase?.kind !== 'NAV_SETTING' ||
      !Number.isFinite(phase.startedAt) || !Number.isFinite(phase.endsAt) ||
      phase.endsAt - phase.startedAt !== NAVIGATION_WINDOW_MS) {
    return null;
  }
  if (!prior && phase.trusted && phase.nowMs >= phase.endsAt) return null;
  const moved = model.navigation?.lastMovedRound === round || prior?.state === 'moved';
  return {
    matchId: model.matchId, round,
    window: {id: phase.id, startedAt: phase.startedAt, endsAt: phase.endsAt},
    state: moved ? 'moved' : 'setting',
  };
}

export function shipTravelBar(travel, bar, status) {
  if (status !== 'live') return bar;
  if (travel.state === 'moved') {
    return movedBar({round: travel.round, promises: bar?.promises, menu: bar?.menu});
  }
  return bar?.timer ? {...bar, timer: {...bar.timer, urgentAtMs: -1}} : bar;
}
