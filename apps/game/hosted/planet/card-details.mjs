import {planetPromiseTerms} from '@mothership/presentation';

const seatNumber = seat => Number(seat.slice(5));

export function cardTrio(model) {
 const seats = model.privateArea?.knowledge?.insiderSeatIds;
 if (model.privateArea?.role?.name !== 'Insider' || seats?.length !== 3 ||
     new Set(seats).size !== 3 || seats.includes(model.ownSeatId)) return null;
 const trio = seats.map(seat => ({
  seat: seatNumber(seat),
  character: model.identities.find(person => person.seatId === seat)?.characterId ?? null,
 }));
 return trio.every(person => person.character !== null) ? trio.sort((a, b) => a.seat - b.seat) : null;
}

export function cardPromiseHistory(model) {
 const rows = [];
 for (const promise of model.privateArea?.promises ?? []) {
  const given = promise.giverSeatId === model.ownSeatId;
  if (!given && promise.recipientSeatId !== model.ownSeatId) continue;
  const partnerId = given ? promise.recipientSeatId : promise.giverSeatId;
  const seat = seatNumber(partnerId), identity = model.identities.find(person => person.seatId === partnerId);
  rows.push({
   id: promise.id,
   direction: given ? 'given' : 'received',
   partner: {seat, name: identity?.displayName || `Player ${seat}`, character: identity?.characterId ?? null},
   kind: promise.kind,
   terms: planetPromiseTerms(promise),
   offer: promise.offerStatus,
   status: promise.accepted ? promise.status : null,
   round: promise.round,
  });
 }
 // Offers enter the ledger in registration order, including offers made in the same round.
 return rows.reverse();
}

export function cardResourceDetails(model) {
 const {resources, abilities, promiseQuota} = model.privateArea ?? {};
 if (resources?.roundRoleActionAvailable === undefined || resources.movementAvailable === undefined) return null;
 const usage = (kind, spent, available) => ({
  kind, used: Number(spent), of: 1, period: 'round', available,
 });
 const lines = [
  {kind: 'weapons', count: resources.ordinaryWeapons},
  usage('role-action', resources.roleActionSpent, resources.roundRoleActionAvailable),
  usage('move', resources.movementSpent, resources.movementAvailable),
 ];
 if (abilities?.injectionsRemaining != null) {
  lines.push({kind: 'injections', count: abilities.injectionsRemaining});
 }
 if (promiseQuota) {
  lines.push({
   kind: 'promises', given: Number(promiseQuota.given), received: Number(promiseQuota.received), period: 'match',
  });
 }
 return lines;
}
