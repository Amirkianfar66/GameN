// The match fixture of a view as a record for the page: each round's turns and what the rules make of them.
// Usage: node match-record.mjs <view> <record json>
import {writeFileSync} from 'node:fs';
import {roundsFor, planRound, timesOf, nameOf, WAIT} from '../page/match.mjs';
import {SEATS, ROOM_VIEWS} from '../module/room-b-views/views.mjs';

const [view, record] = process.argv.slice(2);
const out = {view, viewer: nameOf(ROOM_VIEWS[view].viewer), wait: WAIT, times: {}, rounds: []};
for (const id of SEATS) out.times[nameOf(id)] = Object.fromEntries(['stocked', 'brief', 'empty'].map(kind => { const t = timesOf(view, id, kind); return [kind, {reach: t.reachMs, at: t.atCapsule[1] - t.atCapsule[0], whole: t.ms, drawn: t.drawn}]; }));
for (const round of roundsFor(view, 'stocked')) {
  const {visits, none} = planRound(view, round.turns, {availability: 'stocked', stops: round.stops});
  out.rounds.push({name: round.name, about: round.about, length: round.length, turns: round.turns.map(t => ({who: nameOf(t.id), at: t.at})),
    visits: visits.map(v => ({who: nameOf(v.id), kind: v.kind, waited: Math.round(v.waited), start: Math.round(v.start), atCapsule: v.atCapsule.map(Math.round), end: Math.round(v.end), cancelAt: v.cancelAt, drawn: v.drawn})),
    none: none.map(n => ({who: nameOf(n.id), why: n.why}))});
}
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(`${out.rounds.length} rounds`);
