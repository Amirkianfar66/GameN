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
  const outcome = promise.offerStatus === 'accepted' ? promise.status
   : promise.offerStatus === 'declined' ? 'Declined'
   : promise.offerStatus === 'expired' ? 'Expired' : 'Offered';
  rows.push({
   id: promise.id,
   direction: given ? 'given' : 'received',
   partner: {seat, name: identity?.displayName || `Player ${seat}`, character: identity?.characterId ?? null},
   terms: planetPromiseTerms(promise),
   outcome,
  });
 }
 return rows;
}

export function cardResourceDetails(model) {
 const {resources, abilities, promiseQuota} = model.privateArea ?? {};
 if (resources?.roundRoleActionAvailable === undefined || resources.movementAvailable === undefined) return null;
 const usage = (kind, spent, available) => ({
  kind, value: `${Number(spent)}/1 used`, period: 'This round',
  availability: available ? 'Available' : 'Not available now',
 });
 const lines = [
  {kind: 'weapons', value: String(resources.ordinaryWeapons), period: 'Held now', availability: null},
  usage('role-action', resources.roleActionSpent, resources.roundRoleActionAvailable),
  usage('move', resources.movementSpent, resources.movementAvailable),
 ];
 if (abilities?.injectionsRemaining != null) {
  lines.push({kind: 'injections', value: String(abilities.injectionsRemaining), period: 'Remaining now', availability: null});
 }
 if (promiseQuota) {
  lines.push({
   kind: 'promises', value: `Given ${Number(promiseQuota.given)}/1 · Received ${Number(promiseQuota.received)}/1`,
   period: 'This match', availability: null,
  });
 }
 return lines;
}
