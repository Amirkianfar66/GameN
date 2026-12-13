// The partner across the table, seated and facing you: the room people's own seated pose (Room A's Vega at the
// workstation, room-people/room-a-views/stations-a.mjs, hands forward at a desk's edge) drawn by Room B's rig, which
// turns a pose held in three dimensions to any angle (room-people/room-b-people/turn.mjs), at a three-quarter angle,
// with the character's own approved face (the traced head, its 'front' view). Nothing here is newly drawn: the pose,
// the rig, the suit and the head are the room people's and the game's. Only the head is changed from Vega's (her back
// view, as the workstation is seen from behind) to the approved face, and the chair is left out (the room has its own).
//
// Looking at you, the face is Motion & Cinematics' 'at-you' view of the same approved face, its pupils moved to the
// middle of the eyes (../faces-at-you/at-you.mjs, approved by the owner on 13 December 2026), drawn through the rig with
// the head's view 'front' and the view's art. Echo, whose eyes are behind the visor, keeps the approved face.

import { STATIONS_A } from '../room-people/room-a-views/stations-a.mjs';
import { makeView, drawTurned, UNITS_PER_METRE } from '../room-people/room-b-people/turn.mjs';
import { TURNED_HEADS } from '../room-people/room-b-people/heads.mjs';
import { ink, crew } from '../room-people/room-b-people/lib.mjs';
import { FRAME } from '../../../../apps/game/hosted/scene-drawing/body.mjs';
import { HEADS } from '../../../../apps/game/hosted/crew-drawing/head.mjs';
import { atYouArtRef } from '../faces-at-you/at-you.mjs';

/** The seated pose (Room A's, view B's: the pose itself does not change with the view). */
const POSE = STATIONS_A.B.c1.pose;
/** Far to near, as a three-quarter front view sees a seated person: the legs, the far arm, the body, the near arm, the head. */
const ORDER = Object.freeze(['legF', 'legN', 'armF', 'neck', 'torso', 'belt', 'armN', 'head']);
/** The angle the partner is seen at: their front turned 35 degrees, toward the picture's left (mirror for the right). */
export const SEATED_ANGLE = 35;
/** The pose's measures in metres at true size: its hips (the seat) and its wrists (where the hands rest on a table). */
export const SEATED_MEASURES = Object.freeze({
  seat: POSE.pelvis[1] / UNITS_PER_METRE,
  hands: Math.max(POSE.wR[1], POSE.wL[1]) / UNITS_PER_METRE,
  reach: Math.max(POSE.wR[2], POSE.wL[2]) / UNITS_PER_METRE,
});

/**
 * The drawing, as an SVG in the figures' frame (the game's FRAME.box, which figures.mjs rasterizes), w x h texels: a
 * character seated, seen from `angle` round their front, with the approved face ('front') or eyes down ('down'), the
 * head tipped by `tilt` degrees (forward as it grows). With atYou, the 'front' face looks at you (Motion's 'at-you'
 * view); a face with no eyes to move (Echo's) stays as it is.
 */
export function seatedFacingSvg(character, { angle = SEATED_ANGLE, head = 'front', tilt = 2, atYou = false, prefix = 'st', width, height } = {}) {
  const c = crew.CREW[character];
  if (!c) throw new Error(`No figure for ${character}`);
  if (!['front', 'down'].includes(head)) throw new Error('The seated partner shows the approved face or eyes down');
  const pose = { ...POSE, head: { kind: 'traced', view: head, tilt }, order: ORDER };
  delete pose.footR; delete pose.footL;
  const cv = ink.inkCanvas(prefix.replace(/[^a-z0-9-]/gi, ''));
  const art = atYou && head === 'front' && HEADS[character]?.eyes?.length ? atYouArtRef(cv, character) : null;
  drawTurned(cv, c, pose, makeView(angle), { heads: TURNED_HEADS, art });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FRAME.box.join(' ')}" width="${width}" height="${height}"><defs>${cv.defs()}</defs>${cv.layer('body')}</svg>`;
}
