// The Private Room's measures and places, in the plate's own coordinates (metres: x across the room to the right as
// the plate is drawn, z from the open front to the back wall). No Three.js here.

/** The room: 3.4 m across, 4.4 m deep, 2.7 m high (the camera report's). */
export const PRIVATE_SIZE = Object.freeze({ W: 3.4, D: 4.4, H: 2.7 });
/** People are drawn larger than true scale, as in the Jail and the Food room. */
export const PRIVATE_PEOPLE_SCALE = 1.15;
/** The chairs: P1 the left, facing right (the lower player number), P2 the right, facing left; the table between. */
export const PRIVATE_PLACES = Object.freeze({
  P1: Object.freeze({ at: Object.freeze([-0.75, 2.5]), facing: 1, mirror: true }),
  P2: Object.freeze({ at: Object.freeze([0.75, 2.5]), facing: -1, mirror: false }),
});
/** The round table between the chairs: its centre, radius and top's height. */
export const PRIVATE_TABLE = Object.freeze({ at: Object.freeze([0, 2.5]), radius: 0.48, top: 0.74 });
/** The pendant lamp (the camera report's light). */
export const PRIVATE_LAMP = Object.freeze([0, 2.19, 3.0]);
