// The Private Room in 3D: Designer's runtime component (design/phone-ui/components/private-room3d).
//
// The private talk's room, painted as the Food room is, seen by one of the two talkers from their own chair at seated
// eye height, across the round table to the other. The other talker is the game's own crew figure, seated and facing
// you at a three-quarter angle, hands on the table: the room people's seated pose drawn by their rig with the
// character's own approved face, looking at you with Motion & Cinematics' faces (room3d-kit/seated.mjs; the owner,
// 13 December 2026).
//
//   const room = await createPrivateRoom3d({ canvas, versions, reducedMotion, onLost, seed });
//   await room.update({ pair, self, lighting });     // pair: the two talkers { seat, character }, from the public talk
//   room.render({ width, height, dpr });             // draws only when something changed; returns whether it drew
//   room.setReducedMotion(reduced);               // reduced: the partner holds still, looking at you
//   room.dispose();
//
// Where it draws: only on the two talkers' phones, where the private talk's capsule is drawn today. For anyone else, or
// with no pair, it draws nothing and holds nothing of the pair. What it reads: the two talkers' seats and public
// characters, which of them this phone is, and whether the ship is lit or in Blackout. In the Blackout it draws no one.
// It reads no side, claim, role or team, and it sends nothing. It decides nothing.
//
// The partner is alive (the owner, 11 December 2026): at irregular moments, every few seconds, they turn away to the
// side or down to the table and back to you, looking at you most of the time (motion.mjs). The room wakes itself to
// draw a turn's frames, and draws nothing while the partner holds a look, while the page is hidden, with reduced motion
// or in the Blackout. The motion is local to the phone: a seed chosen there, and the time. It reads nothing else.
//
// Without WebGL it rejects with NoWebGLError before Three.js is loaded, and the app keeps its 2D capsule; a lost context
// calls onLost. Three.js and the room (scene.mjs) load only once WebGL is known to be there. It draws a frame only when
// the view, its size or its light changes.

import { assertCanPaint, NoWebGLError } from '../room3d-kit/support.mjs';
import { PRIVATE_PLACES, PRIVATE_SIZE, PRIVATE_TABLE, PRIVATE_LAMP, PRIVATE_PEOPLE_SCALE } from './places.mjs';
import { checkPrivateView, privateCast, PRIVATE_VIEW_KEYS, PRIVATE_TALKER_KEYS } from './view.mjs';
import { partnerMotion, partnerMoves, PARTNER_FRAMES, PARTNER_TURNS, PARTNER_TIMING } from './motion.mjs';

export const PRIVATE_ROOM3D_VERSION = 'private-room3d-0.5.0';
export { PRIVATE_PLACES, PRIVATE_SIZE, PRIVATE_TABLE, PRIVATE_LAMP, PRIVATE_PEOPLE_SCALE, checkPrivateView, privateCast, PRIVATE_VIEW_KEYS, PRIVATE_TALKER_KEYS, NoWebGLError };
export { partnerMotion, partnerMoves, PARTNER_FRAMES, PARTNER_TURNS, PARTNER_TIMING };

/** The Private Room for one talker's phone. Rejects with NoWebGLError where there is no WebGL (the app keeps its 2D capsule). */
export async function createPrivateRoom3d(options = {}) {
  assertCanPaint(options.canvas);
  const { createPrivateScene } = await import('./scene.mjs');
  return createPrivateScene(options);
}
