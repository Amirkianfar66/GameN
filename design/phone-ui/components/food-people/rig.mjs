// What the Food Task's people take from room people (design/phone-ui/components/room-people, 0.2.0): the nine
// characters' figures, suits and approved heads as the crew-drawing draws them, the three-dimensional rig and its
// light. Imported as it is, read only: nothing of room people is copied or changed, so the Food Task's people are the
// same nine as Rooms A and B.

export {crew, ink, figure, head as headDrawing, motion as crewMotion, body} from '../room-people/room-b-people/lib.mjs';
export {skeleton, drawTurned, headPlace, UNITS_PER_METRE} from '../room-people/room-b-people/turn.mjs';
export {TURNED_HEADS} from '../room-people/room-b-people/heads.mjs';
export {litCanvas, lightFrom, lampOf, ROOM_B_LIGHT} from '../room-people/room-b-people/lit.mjs';
export {STAND, BONES, reach3} from '../room-people/room-b-visit/stand.mjs';

import {body} from '../room-people/room-b-people/lib.mjs';
/** The rig's figure frame: the feet's floor point at the anchor (62, 233), a standing figure 239.7 units tall. */
export const FRAME = body.FRAME;
