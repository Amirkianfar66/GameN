// The views of Room A, all five: who looks, who is out of view, and the people at their stations as each view's
// camera sees them (camera reports version 2, the approved plan). View A is as views-a.mjs has it; views B to E
// are added here as each is built.
// A pose or prop comes only from the place or the character, never from a role.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.

import {ROOM_A_VIEWS as VIEW_A, ROOM_A_CREW, SEATS} from './views-a.mjs';
import {STATIONS_A} from './stations-a.mjs';
import {STATIONS_VIEWS} from './people-views.mjs';
import {MEASURED_A} from './measured-a.mjs';
import {MEASURED} from './measured.mjs';

export {ROOM_A_CREW, SEATS};

const measuredOf = (view, id) => MEASURED[view]?.[id] ?? MEASURED_A[view]?.[id] ?? null;
/** Held: a breath and a blink, no work motion (views B, C and E for now). */
const held = station => (station ? Object.freeze({...station, work: null}) : station);
const withMeasure = (view, stations) => Object.freeze(Object.fromEntries(Object.entries(stations).filter(([, s]) => s).map(([id, s]) => [id, Object.freeze({...s, measured: measuredOf(view, id)})])));

/**
 * Each view: viewer and outOfView (crew ids), and stations by crew id (what station.mjs draws, with spot, faces and
 * measured: the person's boxes in the held pose, offsets from the feet in drawing units).
 * paintedOnTop: the pieces whose painted layer stands a little past its plan solid, so a walker behind the whole of
 * one is hidden by the painted piece's own box.
 * capsule: where the view shows the food unit, or null where it is out of the picture. front: the middle of its hatch
 * on the deck plan (room metres). faces: the way a visitor stands at it.
 */
export const ROOM_A_VIEWS = Object.freeze({
  A: VIEW_A.A,
  D: Object.freeze({
    viewer: 'c4', outOfView: 'c8', accepted: false,
    paintedOnTop: Object.freeze(['hatch lid', 'toolbox']),
    stations: withMeasure('D', {c1: STATIONS_A.D.c1, c9: STATIONS_VIEWS.D.c9, c3: STATIONS_A.D.c3}),
    capsule: Object.freeze({piece: 'food capsule', front: Object.freeze([1.78, 1.05]), faces: 15}),
  }),
  // Views B, C and E: the people at their places, breathing and blinking (no work motion yet, and no visits).
  B: Object.freeze({
    viewer: 'c8', outOfView: 'c9', accepted: false, still: true,
    paintedOnTop: Object.freeze([]),
    stations: withMeasure('B', {c1: held(STATIONS_A.B.c1), c4: held(STATIONS_VIEWS.B.c4), c3: held(STATIONS_A.B.c3)}),
    capsule: null,
  }),
  C: Object.freeze({
    viewer: 'c9', outOfView: 'c3', accepted: false, still: true,
    paintedOnTop: Object.freeze([]),
    stations: withMeasure('C', {c1: held(STATIONS_A.C.c1), c8: held(STATIONS_VIEWS.C.c8), c4: held(STATIONS_VIEWS.C.c4)}),
    capsule: null,
  }),
  E: Object.freeze({
    viewer: 'c3', outOfView: 'c1', accepted: false, still: true,
    paintedOnTop: Object.freeze([]),
    stations: withMeasure('E', {c8: held(STATIONS_VIEWS.E.c8), c9: held(STATIONS_VIEWS.E.c9), c4: held(STATIONS_VIEWS.E.c4)}),
    capsule: null,
  }),
});
