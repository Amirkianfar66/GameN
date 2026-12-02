// The guard against flicker (page/overlay.mjs guardTag), and sticky sides and one move not two (planTagSides), on
// lists alone: every run of the answer lasts at least the hold, nothing shows where the rule had no place, a tag is
// on a side only where that side has a place, no move of more than 100 px is followed by less than a second on that
// side, and the cases found on view A give the answers written here.
// Usage: node guard-test.mjs <page folder>
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const {guardTag, planTagSides, TAG_HOLD_MS} = await import(pathToFileURL(resolve(process.argv[2], 'overlay.mjs')).href);
const MS = 1000 / 12, NEED = 6;
const bits = text => [...text].map(c => c === '1');
const text = list => list.map(b => (b ? '1' : '0')).join('');
const runs = list => { const out = []; for (const b of list) { if (out.length && out[out.length - 1].on === b) out[out.length - 1].n += 1; else out.push({on: b, n: 1}); } return out; };
let failed = 0;
const expect = (name, got, want) => { if (got !== want) { failed += 1; console.log(`FAILED ${name}\n  got  ${got}\n  want ${want}`); } };

if (TAG_HOLD_MS !== 500) { failed += 1; console.log('FAILED: the hold is not 500 ms'); }
// Lyra on 390 x 653 at 200% text (drawings 8 to 85): on 1, off 4, on 1, off 3, on 60, off 8, on 1.
expect('Lyra 390 at 200%', text(guardTag(bits('1' + '0000' + '1' + '000' + '1'.repeat(60) + '0'.repeat(8) + '1'), MS)), '0'.repeat(9) + '1'.repeat(60) + '0'.repeat(9));
// Echo on 402 x 551 at 200% text (drawings 7 to 78): off 1, on 70, off 1.
expect('Echo 402 at 200%', text(guardTag(bits('0' + '1'.repeat(70) + '0'), MS)), '0'.repeat(6) + '1'.repeat(60) + '0'.repeat(6));
// Nothing to mend: all on; all off; a long gap.
expect('all on', text(guardTag(bits('1'.repeat(40)), MS)), '1'.repeat(40));
expect('all off', text(guardTag(bits('0'.repeat(40)), MS)), '0'.repeat(40));
expect('long gap', text(guardTag(bits('1'.repeat(13) + '0'.repeat(70) + '1'.repeat(13)), MS)), '1'.repeat(13) + '0'.repeat(70) + '1'.repeat(13));
// A short gap in the middle is made longer, forwards.
expect('short gap', text(guardTag(bits('1'.repeat(10) + '00' + '1'.repeat(20)), MS)), '1'.repeat(10) + '0'.repeat(6) + '1'.repeat(16));
// A short gap whose mending leaves too little after it: the rest stays hidden, and the end's run is long enough.
expect('short gap near the end', text(guardTag(bits('1'.repeat(10) + '00' + '1'.repeat(8)), MS)), '1'.repeat(10) + '0'.repeat(10));
// Six drawings is half a second: exactly long enough, on and off.
expect('exactly six', text(guardTag(bits('1'.repeat(6) + '0'.repeat(6) + '1'.repeat(6)), MS)), '1'.repeat(6) + '0'.repeat(6) + '1'.repeat(6));
expect('five on', text(guardTag(bits('0'.repeat(8) + '1'.repeat(5) + '0'.repeat(8)), MS)), '0'.repeat(21));

// Every list of 14 drawings, and many longer ones made by a fixed rule: the answer never shows where the rule had no
// place; every run lasts at least six drawings, unless the walk is one run; and the same list gives the same answer.
let lists = 0;
const check = free => {
  const out = guardTag(free, MS);
  lists += 1;
  if (out.length !== free.length || out.some((b, i) => b && !free[i])) { failed += 1; console.log(`FAILED: shown with no place, ${text(free)} -> ${text(out)}`); return; }
  const r = runs(out);
  if (r.length > 1 && r.some(x => x.n < NEED)) { failed += 1; console.log(`FAILED: a short run, ${text(free)} -> ${text(out)}`); }
  if (text(guardTag(free, MS)) !== text(out) || text(guardTag(out, MS)) !== text(out)) { failed += 1; console.log(`FAILED: not settled, ${text(free)}`); }
};
for (let n = 0; n < 2 ** 14; n += 1) check(Array.from({length: 14}, (_, i) => Boolean((n >> i) & 1)));
let seed = 12345;
const next = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
for (let n = 0; n < 4000; n += 1) {
  const length = 20 + Math.floor(next() * 100), free = [];
  let on = next() < 0.5;
  while (free.length < length) { const run = 1 + Math.floor(next() * (next() < 0.5 ? 4 : 30)); for (let k = 0; k < run && free.length < length; k += 1) free.push(on); on = !on; }
  check(free);
}
// A slower drawing: at 250 ms a drawing, half a second is two drawings.
const slow = guardTag(bits('10111101'), 250);
if (runs(slow).length > 1 && runs(slow).some(x => x.n < 2)) { failed += 1; console.log(`FAILED: a short run at 250 ms, ${text(slow)}`); }

// ---- Sticky sides, and one move not two. A list here is one letter a drawing: a (the rule puts the tag above), b
// (below), - (no place). "both" marks, a drawing each, whether the side the rule did not choose has a place too (1) or
// not (0). The distances are made up to stand for a stage: a change of side moves the tag "change" px, a drawing on
// the same side 5 px; the station's own tag is "start" px from the walk's first tag and "end" px from its last, by
// the side that tag is on (none given: there is no station's tag).
const REST = 12, LONG = 100, MOVE = 30;
const sidesOf = t => [...t].map(c => (c === 'a' ? 'above' : c === 'b' ? 'below' : null));
const sideText = list => list.map(q => (q === 'above' ? 'a' : q === 'below' ? 'b' : '-')).join('');
const moveOf = ({start = null, end = null, change = 250} = {}) => (i, from, to) => (from === 'station' ? (start ? start[to] : null) : to === 'station' ? (end ? end[from] : null) : from === to ? 5 : change);
const plan = (ruleText, bothText = null, stage = null) => {
  const rule = sidesOf(ruleText), both = [...(bothText ?? '1'.repeat(rule.length))].map(c => c === '1');
  return sideText(planTagSides(rule, (i, side) => rule[i] === side || (rule[i] !== null && both[i]), MS, stage ? {move: moveOf(stage)} : {}).sides);
};
// Lyra on 430 x 741 at 200% text (drawings 8 to 85): above 6, below 1, above 64, below 1, above 6. Above is free in both.
expect('Lyra 430 at 200%', plan('a'.repeat(6) + 'b' + 'a'.repeat(64) + 'b' + 'a'.repeat(6)), 'a'.repeat(78));
// The same where the side it had is not free for that drawing: the tag hides, for half a second.
expect('a blink with nowhere to stay', plan('a'.repeat(10) + 'b' + 'a'.repeat(20), '1'.repeat(10) + '0' + '1'.repeat(20)), 'a'.repeat(10) + '-'.repeat(6) + 'a'.repeat(15));
// A change that lasts is taken, at its own moment.
expect('a change that lasts', plan('b'.repeat(15) + 'a'.repeat(66) + 'b'.repeat(15)), 'b'.repeat(15) + 'a'.repeat(66) + 'b'.repeat(15));
// A short first side with nothing before it to keep: the tag goes straight to the side it will have.
expect('a short start', plan('bbb' + 'a'.repeat(20)), 'a'.repeat(23));
expect('a short start, the other side not free', plan('bbb' + 'a'.repeat(20), '000' + '1'.repeat(20)), '-'.repeat(6) + 'a'.repeat(17));
// ... unless it goes on from the station's own tag, in the same place: Echo on 390 x 653 at 100% (below 3, above 66,
// below 3; the station's tag 0.2 px from the tag at the feet).
const atFeet = {start: {below: 0.2, above: 206}, end: {below: 0.2, above: 206}, change: 206};
expect('Echo 390 at 100%, from the station', plan('bbb' + 'a'.repeat(66) + 'bbb', null, atFeet), 'bbb' + 'a'.repeat(66) + 'bbb');
// Within 1 px, not within 30: 14 px from the station's tag is another place, and three drawings there are a blink.
expect('three drawings 14 px from the station', plan('bbb' + 'a'.repeat(66) + 'bbb', null, {start: {below: 14, above: 240}, end: {below: 14, above: 240}}), 'a'.repeat(72));
// A short last side keeps the side before it.
expect('a short end', plan('a'.repeat(20) + 'bb'), 'a'.repeat(22));
expect('a short end, the side before not free', plan('a'.repeat(20) + 'bb', '1'.repeat(20) + '00'), 'a'.repeat(16) + '-'.repeat(6));
// Six drawings is half a second: exactly long enough (with no distances known, no move is a long one).
expect('exactly six on a side', plan('a'.repeat(6) + 'b'.repeat(6) + 'a'.repeat(6)), 'a'.repeat(6) + 'b'.repeat(6) + 'a'.repeat(6));
expect('five on a side', plan('a'.repeat(8) + 'b'.repeat(5) + 'a'.repeat(8)), 'a'.repeat(21));
// With no place anywhere the answer is the on/off guard's own.
expect('the guard alone', plan('-' + 'a'.repeat(70) + '-'), '-'.repeat(6) + 'a'.repeat(60) + '-'.repeat(6));

// One move, not two. Lyra on 402 x 551 at 100% text (drawings 8 to 85): below 8, above 63, below 7; the station's own
// tag is 226 px from the tag at the feet and 60 px from the tag over the head.
const lyra402 = {start: {below: 226, above: 60}, end: {below: 226, above: 60}, change: 250};
expect('Lyra 402 at 100%', plan('b'.repeat(8) + 'a'.repeat(63) + 'b'.repeat(7), null, lyra402), 'a'.repeat(78));
// Lyra on 390 x 653 at 100%: the same sides, but the station's tag is 14 px from the tag at the feet. No long move
// at the start; at the end the tag goes on into the station's tag with no move. Nothing changes.
const lyra390 = {start: {below: 14.1, above: 240}, end: {below: 14.1, above: 240}, change: 246};
expect('Lyra 390 at 100%', plan('b'.repeat(8) + 'a'.repeat(63) + 'b'.repeat(7), null, lyra390), 'b'.repeat(8) + 'a'.repeat(63) + 'b'.repeat(7));
// Twelve drawings is a second: exactly long enough.
expect('exactly twelve after a long move', plan('b'.repeat(12) + 'a'.repeat(30), null, lyra402), 'b'.repeat(12) + 'a'.repeat(30));
expect('eleven after a long move', plan('b'.repeat(11) + 'a'.repeat(30), null, lyra402), 'a'.repeat(41));
// A change of side followed by eight drawings and then no place: the tag stays where it was, if it can; else it hides.
expect('a long change, then no place', plan('a'.repeat(20) + 'b'.repeat(8) + '-'.repeat(20), null, {change: 250}), 'a'.repeat(28) + '-'.repeat(20));
expect('a long change, then no place, nowhere to stay', plan('a'.repeat(20) + 'b'.repeat(8) + '-'.repeat(20), '1'.repeat(20) + '0'.repeat(8) + '1'.repeat(20), {change: 250}), 'a'.repeat(20) + '-'.repeat(28));
// From the station a long way to either side, and no place soon after: neither side holds, so the tag hides.
expect('neither side holds', plan('b'.repeat(8) + '-'.repeat(30), null, {start: {below: 226, above: 300}, end: null}), '-'.repeat(38));
// A change of side of under 100 px is not a long move: half a second on a side is enough.
expect('a short change of side', plan('a'.repeat(20) + 'b'.repeat(8) + 'a'.repeat(20), null, {change: 80}), 'a'.repeat(20) + 'b'.repeat(8) + 'a'.repeat(20));
expect('a long change of side, eight drawings', plan('a'.repeat(20) + 'b'.repeat(8) + 'a'.repeat(20), null, {change: 250}), 'a'.repeat(48));

// Many lists made by a fixed rule, with the other side free or not, and a stage's distances, by the same rule.
let walks = 0;
const checkSides = (rule, both, stage) => {
  const has = (i, side) => rule[i] === side || (rule[i] !== null && both[i]), move = stage ? moveOf(stage) : null;
  const out = planTagSides(rule, has, MS, move ? {move} : {}).sides, n = out.length, said = `${sideText(rule)} / ${both.map(b => (b ? 1 : 0)).join('')} / ${JSON.stringify(stage)} -> ${sideText(out)}`;
  walks += 1;
  if (n !== rule.length) { failed += 1; console.log(`FAILED: the length, ${said}`); return; }
  if (out.some((q, i) => q !== null && (rule[i] === null || !has(i, q)))) { failed += 1; console.log(`FAILED: a tag where it has no place, ${said}`); return; }
  const r = [];
  out.forEach((q, i) => { if (r.length && r[r.length - 1].side === q) r[r.length - 1].to = i; else r.push({side: q, from: i, to: i}); });
  const d = (i, from, to) => (move ? move(i, from, to) : null), same = v => v !== null && v !== undefined && v <= 1;
  // No run under half a second, but a side that goes on from the station's own tag, or into it, in the same place.
  const short = r.filter(x => x.to - x.from + 1 < NEED && r.length > 1 && !(x.side !== null && x.from === 0 && same(d(0, 'station', x.side))) && !(x.side !== null && x.to === n - 1 && same(d(n, x.side, 'station'))));
  if (short.length) { failed += 1; console.log(`FAILED: a short run, ${said}`); }
  // No move over 100 px followed by less than a second on that side.
  for (const x of r) {
    if (x.side === null || x.to - x.from + 1 >= REST) continue;
    const into = x.from === 0 ? d(0, 'station', x.side) : out[x.from - 1] !== null ? d(x.from, out[x.from - 1], x.side) : null;
    if (into === null || into === undefined || !(into > LONG)) continue;
    const leaves = x.to < n - 1 ? true : (v => v !== null && v !== undefined && v > MOVE)(d(n, x.side, 'station'));
    if (leaves) { failed += 1; console.log(`FAILED: a long move and no rest, ${said}`); break; }
  }
  if (sideText(planTagSides(rule, has, MS, move ? {move} : {}).sides) !== sideText(out)) { failed += 1; console.log(`FAILED: not the same twice, ${said}`); }
};
const pick = list => list[Math.floor(next() * list.length)];
for (let n = 0; n < 16000; n += 1) {
  const length = 12 + Math.floor(next() * 100), rule = [], both = [];
  let now = ['above', 'below', null][Math.floor(next() * 3)];
  while (rule.length < length) {
    const run = 1 + Math.floor(next() * (next() < 0.5 ? 4 : 30)), free = next();
    for (let k = 0; k < run && rule.length < length; k += 1) { rule.push(now); both.push(free < 0.4 ? true : free < 0.7 ? false : next() < 0.5); }
    const others = ['above', 'below', null].filter(q => q !== now);
    now = others[Math.floor(next() * 2)];
  }
  const ends = () => (next() < 0.2 ? null : {below: pick([0.3, 14, 60, 226]), above: pick([0.6, 20, 97, 240])});
  checkSides(rule, both, next() < 0.15 ? null : {start: ends(), end: ends(), change: pick([80, 206, 250])});
}
// Every list of 9 drawings over the three letters, the other side always free, and never free; with no distances
// known, and with the station's tag a long way from either side.
for (let n = 0; n < 3 ** 9; n += 1) {
  const rule = Array.from({length: 9}, (_, i) => ['above', 'below', null][Math.floor(n / 3 ** i) % 3]);
  for (const free of [true, false]) for (const stage of [null, {start: {below: 226, above: 60}, end: {below: 226, above: 60}, change: 250}]) checkSides(rule, rule.map(() => free), stage);
}
console.log(failed ? `${failed} FAILED` : `the guard holds on ${lists} lists and the named cases; sticky sides and one move not two hold on ${walks} lists and the named cases`);
process.exit(failed ? 1 : 0);
