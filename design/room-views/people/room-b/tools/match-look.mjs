// The match fixture of a view in numbers: each round's turns and what the rules make of them.
// Usage: node match-look.mjs <view> [availability]
import {roundsFor, planRound, timesOf, nameOf} from '../page/match.mjs';
import {SEATS} from '../module/room-b-views/views.mjs';

const [view = 'D', availability = 'stocked'] = process.argv.slice(2);
const s = ms => (ms / 1000).toFixed(2);
for (const id of SEATS) for (const kind of ['stocked', 'brief', 'empty']) { const t = timesOf(view, id, kind); console.log(`${nameOf(id).padEnd(6)} ${kind.padEnd(8)} reach ${s(t.reachMs)} s, at the capsule ${s(t.atCapsule[1] - t.atCapsule[0])} s, whole ${s(t.ms)} s${t.drawn ? '' : '  (not drawn in this view)'}`); }
for (const round of roundsFor(view, availability)) {
  console.log(`\n${round.name} (${s(round.length)} s): turns end ${round.turns.map(t => `${nameOf(t.id)} ${s(t.at)}`).join(', ')}`);
  const {visits, none} = planRound(view, round.turns, {availability, stops: round.stops});
  for (const v of visits) console.log(`  ${nameOf(v.id).padEnd(6)} ${v.kind.padEnd(8)} waits ${s(v.waited)}, sets off ${s(v.start)}, at the capsule ${s(v.atCapsule[0])} to ${s(v.atCapsule[1])}, back ${s(v.end)}${v.cancelAt != null ? `, STOPPED at ${s(v.cancelAt)}` : ''}${v.drawn ? '' : ' (not drawn)'}`);
  for (const n of none) console.log(`  ${nameOf(n.id).padEnd(6)} no visit: ${n.why}`);
}
