import {resolvePlanetReleaseCapabilities} from '@mothership/contracts';
import {FOOD_CLOSURE_KEYS,FOOD_VIEW_KEYS} from '../../../../design/phone-ui/components/food/food-input.mjs';

const pick = (source, keys) => Object.fromEntries(keys.map(key => [key, source[key]]));

export function usesCanonicalFood(versions) {
 return resolvePlanetReleaseCapabilities(versions)?.foodSurface === 'food-0.1.0';
}

/** Project the drawing's allowlist from the admitted seat's controller and the ordinary board. */
export function foodComponentInput(model, ordinary, {identities, boardMode, bars, clock, reducedMotion, pressKey}) {
 const view = model.view;
 if (!model.visible || !view) return {status:'concealed'};
 const f = model.feedback, receipt = f?.receipt;
 const request = receipt?.status === 'accepted' && receipt.result.kind === 'REQUEST' ? receipt.result : null;
 const closure = receipt?.status === 'rejected' ? receipt.requestClosure : null;
 return {
  status:model.fresh ? 'live' : 'stale',
  view:pick(view, FOOD_VIEW_KEYS),
  can:{ask:model.canAsk, answer:model.canAnswer, withdraw:model.canWithdraw, hold:model.canHold,
   panelRelease:model.canPanelRelease, panelLock:model.canPanelLock, key:model.canKey},
  sending:{pendingCount:model.pendingCount, physicalHolding:model.physicalHolding, needsContactOff:model.needsContactOff,
   feedback:f ? {key:pressKey(f.commandId), name:f.name, status:f.status, recovered:f.recovered,
    request:request ? pick(request, ['requestId','state']) : null,
    closure:closure ? pick(closure, FOOD_CLOSURE_KEYS) : null} : null},
  clock:model.clock.status === 'synced' ? clock : null,
  people:identities.map(({seatId,displayName,characterId}) => ({seatId, name:displayName, character:characterId})),
  board:{seats:ordinary?.board?.seats.map(({seatId,location}) => ({seatId,location})) ?? [],
   activeSeatId:ordinary?.activeSeatId ?? null,
   phase:ordinary?.phase ? pick(ordinary.phase, ['kind','remainingMs']) : null},
  viewer:{promiseOfferCount:ordinary?.ownSeatId === view.seatId ? ordinary.promiseOfferCount ?? 0 : 0},
  navigation:{openPanel:ordinary?.panel ?? null, boardMode},
  bars, reducedMotion,
 };
}

export function foodNoticeInput(model, top) {
 const {food} = model;
 return {status:model.concealed ? 'concealed' : model.connection === 'live' ? 'live' : 'stale',
  step:food?.step ? {kind:food.step.kind} : null, stock:food ? {doses:food.stock.doses} : null, bars:{top}};
}
