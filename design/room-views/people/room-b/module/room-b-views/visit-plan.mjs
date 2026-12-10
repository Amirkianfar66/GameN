// A visit to the food capsule in a view, as a list of frames, one for each drawing (a twelfth of a second): the work
// stops, the visitor leaves the station's pose and turns, walks the view's listed path, is at the capsule for as
// long as ship-life's beats take, walks back and settles into the pose again.
// The beats' lengths and the three kinds (stocked, brief, empty) are ship-life's, approved on 11 November; a visit
// never advances the game, and with no capsule state known none plays.
// Where a view does not show the capsule (the eating spot is out of its frame), the visitor is simply away for that
// time. Where it does, the beats at the capsule are drawn by the visit's own module.
// Room B, all five views: nothing here is in the repository.

import {BEATS as AT_CAPSULE} from '../room-b-visit/visit.mjs';
import {DRAWING_MS, planRise} from './walker.mjs';
import {planAtCapsule} from './at-capsule.mjs';

/** Ship-life's beats round the walk (ms): the work stops; arriving at the capsule. */
export const BEATS = Object.freeze({...AT_CAPSULE, stop: 220, arrive: 300});
export const KINDS = Object.freeze(['stocked', 'brief', 'empty']);
/**
 * A walk longer than this is "a long walk": one bite, not two. Ship-life's own limit is 300 units of its old stage,
 * which has no metres; that is about three quarters of this room's width, taken here as 2.5 m (for the Lead to settle).
 */
export const LONG_WALK_M = 2.5;

/** How long a visitor is at the capsule, ms: from arriving to turning away, by ship-life's beats. */
export function atCapsuleMs(kind, {longWalk = false} = {}) {
  const B = BEATS;
  if (kind === 'empty') return B.arrive + B.grip + B.open + B.peek + B.look + 3 * B.shake + B.breathe + B.sigh + B.closeGrip + B.close + B.down;
  if (kind === 'brief') return B.arrive + B.grip + B.open + B.reachIn + B.take + B.closeGrip + B.close + B.toChest + B.turn + B.bite + 0.35 * B.chew;
  const bites = longWalk ? 1 : 2;
  return B.arrive + B.grip + B.open + B.reachIn + B.take + B.toChest + B.turn + bites * (B.bite + B.chew) + B.turn + B.put + B.closeGrip + B.close + B.down;
}

/**
 * A visit's frames. walker: a mounted walker (walker.mjs) of the view. station: the view's station for that person
 * (views.mjs), or null for someone who has none in this view (they start and end out of the frame).
 * capsule: where the view shows the capsule ({front, hatch}: at-capsule.mjs), or null where it is out of the frame.
 * Returns {id, kind, frames, ms, atCapsule: [from, to] (ms), reachMs}: frames are [{part, entry}]; part is 'stop'
 * (the station's own figure, held), 'rise', 'there', 'at', 'back' or 'settle'; entry is the drawing to show, or null
 * while the station's own figure is the one seen. Where the view shows the capsule, a frame at it also has capsule
 * ({open, portion, wrapper}: what the capsule shows then) and label (the beat's name).
 */
export function planVisit(walker, station, kind, capsule = null) {
  if (!KINDS.includes(kind)) throw new Error(`A visit is ${KINDS.join(', ')}, not ${kind}`);
  const {there, back} = walker.plans, frames = [];
  const push = (part, entry) => frames.push({part, entry});
  for (let i = 0; i < Math.round(BEATS.stop / DRAWING_MS); i += 1) push('stop', null);
  if (station) for (const entry of planRise(walker.view, walker.id, station, there, 'start')) push('rise', entry);
  for (const entry of there.drawings) push('there', entry);
  const longWalk = there.length > LONG_WALK_M, reach = frames.length, stay = Math.round(atCapsuleMs(kind, {longWalk}) / DRAWING_MS);
  const spot = there.drawings[there.drawings.length - 1];
  if (capsule) for (const f of planAtCapsule({view: walker.view, id: walker.id, plans: walker.plans, kind, stay, capsule, bites: longWalk ? 1 : 2})) frames.push({part: 'at', entry: f.entry, capsule: f.capsule, label: f.label});
  else for (let i = 0; i < stay; i += 1) push('at', spot);
  for (const entry of back.drawings) push('back', entry);
  if (station) for (const entry of planRise(walker.view, walker.id, station, back, 'end')) push('settle', entry);
  return {id: walker.id, kind, frames, ms: frames.length * DRAWING_MS, reachMs: reach * DRAWING_MS, atCapsule: [reach * DRAWING_MS, (reach + stay) * DRAWING_MS]};
}

/** Every drawing a visit needs, in the order it shows them, each once: to make ahead. */
export const entriesOf = visit => [...new Set(visit.frames.map(f => f.entry).filter(Boolean))];
