// The Jail in 3D: Designer's runtime component (design/phone-ui/components/jail-room3d).
//
// One phone's view of the Jail, painted as the Food room is, from that player's own place at eye level. The people in
// it are the game's own crew figures in the prisoner's banded suit, each at their place in that place's pose.
//
//   const room = await createJailRoom3d({ canvas, versions, reducedMotion, onLost });
//   await room.update({ people, self, lighting });   // this phone's public view of the Jail
//   room.render({ width, height, dpr });             // draws only when something changed; returns whether it drew
//   room.setReducedMotion(reduced);
//   room.dispose();                                  // frees the GPU's memory; the canvas is left empty
//
// What it reads: who is in the Jail and their public characters and health, each with their place (people: { seat,
// character, slot, health }, as the room scene is given them), which of them is this phone (self), and whether the room
// is lit or in Blackout (lighting: 'lit' | 'dark'). In the Blackout it draws no one: the dark view withholds who is
// there. It reads no role, team, offer or anything private, and it sends nothing. It decides nothing.
//
// It draws into the given 2D canvas with its own WebGL renderer. Without WebGL it rejects with NoWebGLError before
// Three.js is loaded, and the app keeps its 2D room; a lost context calls onLost. Three.js and the room (scene.mjs) load
// only once WebGL is known to be there. It draws a frame only when the view, its size or its light changes, so it costs
// nothing while it shows the same thing and nothing while the page is hidden.

import { assertCanPaint, NoWebGLError } from '../room3d-kit/support.mjs';
import { JAIL_PLACES, JAIL_SET_VIEW, JAIL_SIZE, JAIL_BENCH, JAIL_PEOPLE_SCALE } from './places.mjs';
import { checkJailView, jailCast, JAIL_VIEW_KEYS, JAIL_PERSON_KEYS } from './view.mjs';

export const JAIL_ROOM3D_VERSION = 'jail-room3d-0.3.0';
export { JAIL_PLACES, JAIL_SET_VIEW, JAIL_SIZE, JAIL_BENCH, JAIL_PEOPLE_SCALE, checkJailView, jailCast, JAIL_VIEW_KEYS, JAIL_PERSON_KEYS, NoWebGLError };

/** The Jail for one phone. Rejects with NoWebGLError where there is no WebGL (the app keeps its 2D room). */
export async function createJailRoom3d(options = {}) {
  assertCanPaint(options.canvas);
  const { createJailScene } = await import('./scene.mjs');
  return createJailScene(options);
}
