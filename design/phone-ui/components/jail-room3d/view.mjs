// What the Jail draws for one phone, worked out from that phone's public view alone: which place it sees from, and who
// is drawn where. No Three.js here, so it is checked without a browser (packages/design-tokens/test).
//
// The input is what the room scene is given for the Jail: { people, self, lighting }, each person { seat, character,
// slot, health }. Any other key is refused by its name, without its value being read. Nothing else is read.

import { INJURED } from '../../../../apps/game/hosted/scene-drawing/gestures.mjs';
import { JAIL_PLACES } from './places.mjs';

export const JAIL_VIEW_KEYS = Object.freeze(['people', 'self', 'lighting']);
export const JAIL_PERSON_KEYS = Object.freeze(['seat', 'character', 'slot', 'health']);
const sameSeat = (a, b) => a !== null && a !== undefined && String(a) === String(b);

/** A view's input, checked: only the keys it knows, and of each person only their public facts. */
export function checkJailView(view) {
  for (const key of Object.keys(view ?? {})) if (!JAIL_VIEW_KEYS.includes(key)) throw new TypeError(`The Jail's view has no ${key}`);
  const lighting = view?.lighting ?? 'lit';
  if (!['lit', 'dark'].includes(lighting)) throw new TypeError('Lighting is lit or dark');
  const people = (view?.people ?? []).map((p, i) => {
    for (const key of Object.keys(p)) if (!JAIL_PERSON_KEYS.includes(key)) throw new TypeError(`people[${i}] has no ${key}`);
    return Object.freeze({ seat: p.seat, character: p.character, slot: p.slot ?? null, health: p.health ?? 'Healthy' });
  });
  return Object.freeze({ people: Object.freeze(people), self: view?.self ?? null, lighting });
}

/**
 * Who the Jail draws for this phone, and from where. place: this phone's own place (J1 to J5), or 'set' (the open
 * front) where it has none. drawn: everyone else at a place, lit, but anyone eliminated; someone injured in their
 * place's pose, injured. In the Blackout, no one: the dark view withholds who is there.
 */
export function jailCast(input) {
  const view = checkJailView(input);
  const self = view.people.find(p => sameSeat(p.seat, view.self));
  const place = self && JAIL_PLACES[self.slot] ? self.slot : 'set';
  if (view.lighting === 'dark') return Object.freeze({ place, lighting: view.lighting, drawn: Object.freeze([]) });
  const drawn = view.people
    .filter(p => !sameSeat(p.seat, view.self) && JAIL_PLACES[p.slot] && p.health !== 'Eliminated')
    .map(p => Object.freeze({ seat: p.seat, character: p.character, slot: p.slot, gesture: p.health === 'Injured' ? `${JAIL_PLACES[p.slot].pose}${INJURED}` : JAIL_PLACES[p.slot].pose }));
  return Object.freeze({ place, lighting: view.lighting, drawn: Object.freeze(drawn) });
}
