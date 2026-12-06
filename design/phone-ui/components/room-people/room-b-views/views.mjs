// The views of Room B: who looks, who is out of view, and the people at their stations as each view's camera sees
// them, with where each stands in the room and which way they face (so a walk can leave from the station's pose and
// come back to it). Mira's view (A) keeps the accepted module's three as they are; Atlas's view (D) has its own.
// Juno's view (B) has its own too, and shows the food capsule; Vega's view (E) has its own; Lyra's view (C) has its
// own, and shows the food capsule on Atlas's bench.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

import {PEOPLE} from '../room-b-people/poses.mjs';
import {STATIONS_D} from './stations-d.mjs';
import {REPORT_D} from './people-d.mjs';
import {MEASURED_D} from './measured-d.mjs';
import {STATIONS_B, REPORT_B} from './stations-b.mjs';
import {MEASURED_B} from './measured-b.mjs';
import {STATIONS_E, REPORT_E} from './stations-e.mjs';
import {MEASURED_E} from './measured-e.mjs';
import {STATIONS_C, REPORT_C} from './stations-c.mjs';
import {MEASURED_C} from './measured-c.mjs';

/** The crew of Room B by place, with the number each has on a tag. */
export const ROOM_B_CREW = Object.freeze({
  c8: Object.freeze({place: 'A', name: 'Mira', num: 1}),
  c7: Object.freeze({place: 'B', name: 'Juno', num: 2}),
  c3: Object.freeze({place: 'C', name: 'Lyra', num: 3}),
  c4: Object.freeze({place: 'D', name: 'Atlas', num: 4}),
  c1: Object.freeze({place: 'E', name: 'Vega', num: 5}),
});
/** The order turns end in: by the tags' numbers. */
export const SEATS = Object.freeze(['c8', 'c7', 'c3', 'c4', 'c1']);

/** Camera report v4 (Mira's view): where the accepted three stand and face. */
const REPORT_A = Object.freeze({
  c1: Object.freeze({spot: [0.74, 1.33], faces: 241.1}),
  c3: Object.freeze({spot: [1.28, -0.1], faces: 90}),
  c7: Object.freeze({spot: [0.6, -1.68], faces: 70}),
});

const at = (station, report, extra = {}) => Object.freeze({...station, spot: report.spot, faces: report.faces, ...extra});

/**
 * Each view: viewer and outOfView (crew ids), accepted (true: the people are the accepted module's own, mounted with
 * its own call), and stations by crew id: what station.mjs draws, plus spot, faces, seated, and measured (the person's
 * boxes in the held pose, from the drawing: offsets from the feet in drawing units). seatPiece: the piece of furniture
 * the person sits on, by its name in the room's geometry file: their own seat is behind them, and never hides them.
 * staysHide: what stays stands between the person and the camera, so it hides the person's own walker there.
 * paintedOnTop (a view's): the pieces whose painted layer has things standing on them, above the piece's own solid.
 * stays: the parts of the station's drawing that stay where they are while the person is away (the Lead, 18
 * November: Juno's laptop stays on the cart). The page draws them in the person's place; the accepted module is as it was.
 * capsule: where a view shows the food capsule (null or absent: it is out of the frame, and a visitor is simply away).
 */
export const ROOM_VIEWS = Object.freeze({
  A: Object.freeze({
    viewer: 'c8', outOfView: 'c4', accepted: true,
    stations: Object.freeze({c1: at(PEOPLE.c1, REPORT_A.c1), c3: at(PEOPLE.c3, REPORT_A.c3), c7: at(PEOPLE.c7, REPORT_A.c7, {seated: true, seatPiece: 'stool', stays: Object.freeze(['laptop'])})}),
  }),
  B: Object.freeze({
    viewer: 'c7', outOfView: 'c3', accepted: false,
    stations: Object.freeze({c8: at(STATIONS_B.c8, REPORT_B.c8, {measured: MEASURED_B.c8}), c4: at(STATIONS_B.c4, REPORT_B.c4, {measured: MEASURED_B.c4}), c1: at(STATIONS_B.c1, REPORT_B.c1, {measured: MEASURED_B.c1})}),
    /**
     * The food capsule, which this view shows. front: the middle of its hatch on the deck plan (camera report B,
     * version 2, unit K1: room metres). The painted glass, which the light goes on, is in the room's own data
     * (scene.json capsule.painting.glass: the Rooms builder's measure of the capsule's layer).
     */
    capsule: Object.freeze({piece: 'food capsule', front: Object.freeze([-1.433, 0.591])}),
  }),
  C: Object.freeze({
    viewer: 'c3', outOfView: 'c1', accepted: false,
    // The wall window, at the picture's left edge: its clock runs ahead of the skylight's, as in Vega's view, by the
    // least whole number of seconds for which nothing the ship passes is ever in both openings at once in this view:
    // 55 s here, where the skylight shows wider and the teal world takes 54.2 s to leave the one glass and wholly
    // enter the other (skylight.mjs clearOfEachOther; the sky check holds the number to it).
    window: Object.freeze({ahead: 55}),
    // The room paints glassware on the cart's top, which rises above the cart's own solid: a walker behind the whole
    // cart is hidden by all the room paints of it.
    paintedOnTop: Object.freeze(['laptop cart']),
    stations: Object.freeze({
      c8: at(STATIONS_C.c8, REPORT_C.c8, {measured: MEASURED_C.c8}),
      // Juno sits on the stool behind the cart, and the laptop stays on the cart while Juno is away: its lid shows.
      // The laptop stands between Juno and the camera, so it hides Juno's own figure as Juno gets up and sits down.
      c7: at(STATIONS_C.c7, REPORT_C.c7, {measured: MEASURED_C.c7, seated: true, seatPiece: 'stool', stays: Object.freeze(['lid']), staysHide: true}),
      c4: at(STATIONS_C.c4, REPORT_C.c4, {measured: MEASURED_C.c4}),
    }),
    /**
     * The food capsule, which this view shows on Atlas's bench. front: the middle of its hatch on the deck plan
     * (camera report C, version 2, unit K1: room metres). The painted glass is in the room's own data.
     */
    capsule: Object.freeze({piece: 'food capsule', front: Object.freeze([-1.433, 0.241])}),
  }),
  D: Object.freeze({
    viewer: 'c4', outOfView: 'c7', accepted: false,
    stations: Object.freeze({c8: at(STATIONS_D.c8, REPORT_D.c8, {measured: MEASURED_D.c8}), c3: at(STATIONS_D.c3, REPORT_D.c3, {measured: MEASURED_D.c3}), c1: at(STATIONS_D.c1, REPORT_D.c1, {measured: MEASURED_D.c1})}),
  }),
  E: Object.freeze({
    viewer: 'c1', outOfView: 'c8', accepted: false,
    // The wall window: its clock runs 54 s ahead of the skylight's, so it shows each passer 54 s before the skylight
    // does. That is the least whole number of seconds for which nothing the ship passes is ever in both openings at
    // once, on either phone: the slowest and widest passer, the teal world, takes 53.3 s to leave the one glass and
    // wholly enter the other (skylight.mjs clearOfEachOther; the sky check holds the number to it).
    window: Object.freeze({ahead: 54}),
    stations: Object.freeze({
      // Juno sits on the stool, and the laptop (its deck and its lid) stays on the cart while Juno is away.
      c7: at(STATIONS_E.c7, REPORT_E.c7, {measured: MEASURED_E.c7, seated: true, seatPiece: 'stool', stays: Object.freeze(['laptop', 'lid'])}),
      c4: at(STATIONS_E.c4, REPORT_E.c4, {measured: MEASURED_E.c4}),
      c3: at(STATIONS_E.c3, REPORT_E.c3, {measured: MEASURED_E.c3}),
    }),
  }),
});
