// What the Private Room draws for one phone, worked out from that phone's view alone: which chair it sees from, and who
// sits across. No Three.js here, so it is checked without a browser (packages/design-tokens/test).
//
// The input is the private talk's pair, as its capsule is given it: { pair, self, lighting }, each talker { seat,
// character }. Any other key is refused by its name, without its value being read. The room is drawn only for the two
// talkers: for any other phone, or with no pair, nothing is drawn and nothing of the pair is kept.

export const PRIVATE_VIEW_KEYS = Object.freeze(['pair', 'self', 'lighting']);
export const PRIVATE_TALKER_KEYS = Object.freeze(['seat', 'character']);
const sameSeat = (a, b) => a !== null && a !== undefined && String(a) === String(b);
const seatNumber = seat => (typeof seat === 'number' ? seat : Number(String(seat).match(/\d+$/)?.[0] ?? NaN));

/** A view's input, checked: the pair in chair order (P1 the lower player number), this phone, the light. */
export function checkPrivateView(view) {
  for (const key of Object.keys(view ?? {})) if (!PRIVATE_VIEW_KEYS.includes(key)) throw new TypeError(`The Private Room's view has no ${key}`);
  const lighting = view?.lighting ?? 'lit';
  if (!['lit', 'dark'].includes(lighting)) throw new TypeError('Lighting is lit or dark');
  const pair = view?.pair ?? null;
  if (pair !== null && (!Array.isArray(pair) || pair.length !== 2)) throw new TypeError('The pair is the two talkers, or null');
  const people = pair?.map((p, i) => {
    for (const key of Object.keys(p)) if (!PRIVATE_TALKER_KEYS.includes(key)) throw new TypeError(`pair[${i}] has no ${key}`);
    return Object.freeze({ seat: p.seat, character: p.character });
  }).sort((a, b) => seatNumber(a.seat) - seatNumber(b.seat)) ?? null;
  const self = view?.self ?? null;
  // Anyone but the two talkers: nothing at all (the capsule's own rule).
  if (!people || !people.some(p => sameSeat(p.seat, self))) return Object.freeze({ pair: null, self: null, lighting });
  return Object.freeze({ pair: Object.freeze({ P1: people[0], P2: people[1] }), self, lighting });
}

/**
 * Who the Private Room draws for this phone. place: this talker's chair (P1 or P2), or null where nothing is drawn
 * (not a talker, or no pair). other: the talker across the table, in their chair, or null: in the Blackout no one is
 * drawn.
 */
export function privateCast(input) {
  const view = checkPrivateView(input);
  if (!view.pair) return Object.freeze({ place: null, lighting: view.lighting, other: null });
  const place = sameSeat(view.pair.P1.seat, view.self) ? 'P1' : 'P2', across = place === 'P1' ? 'P2' : 'P1';
  const other = view.lighting === 'dark' ? null : Object.freeze({ ...view.pair[across], place: across });
  return Object.freeze({ place, lighting: view.lighting, other });
}
