// The views of Room A: who looks, who is out of view, and the people at their stations as each view's camera sees
// them (camera reports version 2, the approved plan). Vega's view (A) is the first: Mira, Echo and Lyra are in it,
// Atlas is out of view, and the food unit is on the east wall.
// A pose or prop comes only from the place or the character, never from a role.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

import {STATIONS_A} from './stations-a.mjs';
import {STATIONS_A_VIEW} from './people-a.mjs';
import {MEASURED_A} from './measured-a.mjs';

/** The crew of Room A by place, with the number each has on a tag. */
export const ROOM_A_CREW = Object.freeze({
  c1: Object.freeze({place: 'A', name: 'Vega', num: 1}),
  c8: Object.freeze({place: 'B', name: 'Mira', num: 2}),
  c9: Object.freeze({place: 'C', name: 'Echo', num: 3}),
  c4: Object.freeze({place: 'D', name: 'Atlas', num: 4}),
  c3: Object.freeze({place: 'E', name: 'Lyra', num: 5}),
});
/** The order turns end in: by the tags' numbers. */
export const SEATS = Object.freeze(['c1', 'c8', 'c9', 'c4', 'c3']);

const withMeasure = (view, stations) => Object.freeze(Object.fromEntries(Object.entries(stations).filter(([, s]) => s).map(([id, s]) => [id, Object.freeze({...s, measured: MEASURED_A[view]?.[id] ?? null})])));

/**
 * Each view: viewer and outOfView (crew ids), and stations by crew id (what station.mjs draws, with spot, faces and
 * measured: the person's boxes in the held pose, offsets from the feet in drawing units).
 * paintedOnTop: the pieces whose painted layer stands a little past its plan solid, so a walker behind the whole of
 * one is hidden by the painted piece's own box.
 * capsule: where the view shows the food unit. front: the middle of its hatch on the deck plan (room metres).
 * faces: the way a visitor stands at it (the plan: side-on to the wall, the unit at the right hand); where a view
 * gives none, the visitor turns to the unit, as in Room B.
 */
export const ROOM_A_VIEWS = Object.freeze({
  A: Object.freeze({
    viewer: 'c1', outOfView: 'c4', accepted: false,
    paintedOnTop: Object.freeze(['hatch lid', 'toolbox']),
    stations: withMeasure('A', {c9: STATIONS_A_VIEW.c9, c8: STATIONS_A_VIEW.c8, c3: STATIONS_A.A.c3}),
    capsule: Object.freeze({piece: 'food capsule', front: Object.freeze([1.78, 1.05]), faces: 15}),
  }),
});
