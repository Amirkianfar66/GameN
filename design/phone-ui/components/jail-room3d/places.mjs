// The Jail's measures and places, in the plate's own coordinates (metres: x across the room to the right as the plate
// is drawn, z from the open front to the back wall). No Three.js here: the entry, the view and the tests read these
// without loading the room.

/** The room: 5.4 m across, 5.4 m deep, 3.1 m high (the camera report's). */
export const JAIL_SIZE = Object.freeze({ W: 5.4, D: 5.4, H: 3.1 });
/** People are drawn larger than true scale, so that they read on a phone (the Lead, 10 December 2026: up to 1.5). */
export const JAIL_PEOPLE_SCALE = 1.3;
/**
 * The bench along the left wall: its front edge, its length, and its seat's height, raised to the seat of a person
 * drawn at JAIL_PEOPLE_SCALE, so the two on it sit on it.
 */
export const JAIL_BENCH = Object.freeze({ front: -2.18, from: 3.3, to: 5.1, seat: 0.6 });
/**
 * The places: the camera report's J1 to J4, and J5 at the bench's free end (the Lead, 10 December 2026: no cot; the
 * approved layout stays). Each has its floor point (x, z), its pose (the game's gestures; J5 on the bench as J1 is),
 * where its view looks (degrees in the floor's plane from +x toward the back wall: at the others across the cell) and,
 * on the bench, where the person sitting there is drawn (just in front of its edge).
 */
export const JAIL_PLACES = Object.freeze({
  J1: Object.freeze({ at: Object.freeze([-2.28, 4.15]), pose: 'benchHunched', look: 0, sits: Object.freeze([-2.1, 4.15]) }),
  J2: Object.freeze({ at: Object.freeze([-1.42, 4.98]), pose: 'doorBack', look: -3 }),
  J3: Object.freeze({ at: Object.freeze([2.38, 4.3]), pose: 'wallLean', look: 181 }),
  J4: Object.freeze({ at: Object.freeze([1.75, 4.9]), pose: 'floorSit', look: 184 }),
  J5: Object.freeze({ at: Object.freeze([-2.28, 3.5]), pose: 'benchHunched', look: 10, sits: Object.freeze([-2.09, 3.5]) }),
});
/**
 * The view from the room's open front, as the plate is drawn, for a phone with no place in the Jail: 1.6 m up, straight
 * in, 5 degrees down; 74 degrees across (the plate's 70, widened so that both on the bench are whole in it: the Lead,
 * 10 December 2026).
 */
export const JAIL_SET_VIEW = Object.freeze({ at: Object.freeze([0, 0]), eye: 1.6, look: 90, down: 5, across: 74 });
