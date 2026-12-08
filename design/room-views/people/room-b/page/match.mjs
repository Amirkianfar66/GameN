// "As in a match": when each visit to the capsule plays, by ship-life's own rules (design/ship-life/schedule.mjs,
// planRoom, as approved on 11 November; read, not changed):
//   - a person visits after their turn ends, in the order turns end; play never waits for a visit;
//   - one visitor at the capsule at a time: the next keeps working and sets off so as to arrive as the one before
//     leaves; a wait of more than WAIT.full makes the visit brief, and more than WAIT.skip drops it;
//   - when turn play ends (the round's last turn ends), every visit stops at once and that turn's visit never begins;
//   - nothing plays while the capsule's state is not known, or with reduced motion.
// The viewer is not drawn in their own view, but their visit still takes the capsule for its time.
// The turns here are a fixture (the game gives them in a match): three short rounds made so that each rule shows.
// Pure: no page, no clock of its own.
// Room B, all five views: nothing here is in the repository.
import {planWalk} from './people/room-b-views/walker.mjs';
import {planVisit} from './people/room-b-views/visit-plan.mjs';
import {ROOM_VIEWS, ROOM_B_CREW, SEATS} from './people/room-b-views/views.mjs';
import {VISITS} from './people/room-b-views/visits-data.mjs';
import {VIEW_NAMES} from './people/room-b-views/camera.mjs';

/** How long a visitor may wait for the capsule: up to full, the whole visit; up to skip, a brief one; past it, none (ship-life). */
export const WAIT = Object.freeze({full: 1500, skip: 6000});

const plans = new Map();
const walksOf = (view, id) => {
  const key = `${view}|${id}`;
  if (!plans.has(key)) plans.set(key, {view, id, plans: {there: planWalk(view, id, 'there'), back: planWalk(view, id, 'back')}});
  return plans.get(key);
};
const times = new Map();
/**
 * A visit's times in a view (ms from setting off): {ms, reachMs, atCapsule: [from, to], drawn}. drawn is false for
 * the viewer, whose own view lists no walk for them: their times are from a view that does.
 */
export function timesOf(view, id, kind) {
  const key = `${view}|${id}|${kind}`;
  if (!times.has(key)) {
    const where = VISITS.views[view].walks[id] ? view : VIEW_NAMES.find(v => VISITS.views[v].walks[id]);
    const station = where === view ? ROOM_VIEWS[view].stations?.[id] ?? null : null;
    const visit = planVisit(walksOf(where, id), station, kind);
    times.set(key, {ms: visit.ms, reachMs: visit.reachMs, atCapsule: visit.atCapsule, drawn: where === view});
  }
  return times.get(key);
}

/**
 * The visits of one round, in the order its turns end. turns: [{id, at (ms)}]. stops: [{at}]: turn play ending.
 * availability: 'stocked' | 'empty' | 'unknown'. reduced: reduced motion.
 * Returns {visits: [{id, start, kind, waited, end, atCapsule, cancelAt, drawn}], none: [{id, at, why}]}.
 */
export function planRound(view, turns, {availability = 'unknown', reduced = false, stops = []} = {}) {
  const visits = [], none = [];
  let free = -Infinity;
  for (const turn of [...turns].sort((a, b) => a.at - b.at)) {
    const why = reduced ? 'reduced motion: nothing plays' : availability === 'unknown' ? 'the capsule’s state is not known' : null;
    if (why) { none.push({id: turn.id, at: turn.at, why}); continue; }
    let kind = availability === 'empty' ? 'empty' : 'stocked';
    const reach = timesOf(view, turn.id, kind).reachMs, waited = Math.max(0, free - (turn.at + reach));
    if (waited > WAIT.skip) { none.push({id: turn.id, at: turn.at, why: `the capsule was in use for ${(waited / 1000).toFixed(1)} s more: over ${WAIT.skip / 1000} s, so no visit`}); continue; }
    if (waited > WAIT.full && kind === 'stocked') kind = 'brief';
    const start = turn.at + waited, t = timesOf(view, turn.id, kind), end = start + t.ms;
    const stop = stops.filter(s => s.at >= turn.at && s.at < end).sort((a, b) => a.at - b.at)[0];
    if (stop && stop.at <= start) { none.push({id: turn.id, at: turn.at, why: 'turn play ended before it began'}); continue; }
    visits.push({id: turn.id, turnAt: turn.at, start, kind, waited, end, atCapsule: [start + t.atCapsule[0], start + t.atCapsule[1]], cancelAt: stop ? stop.at : null, drawn: t.drawn});
    free = start + t.atCapsule[1];
  }
  return {visits, none};
}

/**
 * The fixture: three rounds for a view, each made from the visits' own lengths so that its rule shows. The seat that
 * begins changes with the round, so the round's last turn (whose visit never begins) is a different person's.
 * Returns [{name, about, turns: [{id, at}], stops: [{at}], length}].
 */
export function roundsFor(view, availability = 'stocked') {
  const kind = availability === 'empty' ? 'empty' : 'stocked';
  const order = n => SEATS.map((_, i) => SEATS[(i + n) % SEATS.length]);
  // The viewer is not drawn in their own view: they begin the second round (their unseen visit is what the next
  // one waits for) and end the third (the last turn's visit never begins), so every rule shows on people who are drawn.
  const viewer = SEATS.indexOf(ROOM_VIEWS[view].viewer);
  const plan = turns => planRound(view, turns, {availability: availability === 'unknown' ? 'stocked' : availability});
  const reach = id => timesOf(view, id, kind).reachMs;
  const rounds = [];
  // 1. One after another: each turn ends a little after the visitor before is back at their place.
  {
    const ids = order(0), turns = [{id: ids[0], at: 1000}];
    for (const id of ids.slice(1)) { const made = plan(turns).visits; turns.push({id, at: Math.max(...made.map(v => v.end)) + 1200}); }
    rounds.push({name: 'One after another', about: 'Each turn ends after the visitor before is back: every visit is whole.', turns});
  }
  // 2. Close together: the second waits a second (a whole visit), the third waits longer (a brief one), and the
  //    fourth's turn ends at once after (the wait would be over six seconds where the lengths allow: no visit).
  {
    const ids = order(viewer), turns = [{id: ids[0], at: 1000}];
    const free = () => Math.max(...plan(turns).visits.map(v => v.atCapsule[1]));
    turns.push({id: ids[1], at: Math.max(turns[0].at + 300, free() - reach(ids[1]) - 1000)});
    turns.push({id: ids[2], at: Math.max(turns[1].at + 300, free() - reach(ids[2]) - 5000)});
    turns.push({id: ids[3], at: turns[2].at + 300});
    const back = Math.max(...plan(turns).visits.map(v => v.end));
    turns.push({id: ids[4], at: back + 1500});
    rounds.push({name: 'Close together', about: 'Turns end one on another: a visitor waits for the capsule, a longer wait makes the visit brief, and a wait of over six seconds drops it.', turns});
  }
  // 3. The round ends early: each visitor arrives as the one before leaves (they pass in the room), and the last
  //    turn ends while the fourth is still walking: everything stops.
  {
    const ids = order(viewer + 1), turns = [{id: ids[0], at: 1000}];
    for (const id of ids.slice(1, 4)) { const free = Math.max(...plan(turns).visits.map(v => v.atCapsule[1])); turns.push({id, at: Math.max(turns[turns.length - 1].at + 300, free - reach(id) + 100)}); }
    const fourth = plan(turns).visits.find(v => v.id === ids[3]);
    turns.push({id: ids[4], at: fourth ? fourth.start + 0.6 * reach(ids[3]) : turns[3].at + 2000});
    rounds.push({name: 'The round ends early', about: 'Each visitor arrives as the one before leaves, and they pass in the room. The last turn ends while one is still walking: every visit stops.', turns});
  }
  for (const round of rounds) {
    round.turns = round.turns.map(t => ({id: t.id, at: Math.round(t.at)}));
    const lastAt = round.turns[round.turns.length - 1].at;
    round.stops = [{at: lastAt}];
    round.length = lastAt + 2500;
  }
  return rounds;
}

/** A name for the page's log. */
export const nameOf = id => ROOM_B_CREW[id].name;
