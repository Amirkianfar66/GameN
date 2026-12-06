// The guard against flicker (page/overlay.mjs guardTag), and sticky sides and one move not two (planTagSides), on
// lists alone: every run of the answer lasts at least the hold, nothing shows where the rule had no place, a tag is
// on a side only where that side has a place, no move of more than 100 px is followed by less than a second on that
// side, and the cases found on view A give the answers written here. And the same guard on a station's tag while a
// walker's head is under it (the ruling of 30 November 2026): never on with a head under it, never off for under half
// a second, never back on for under half a second between two hides.
// And the rulings of 30 November 2026, later that day, on numbers alone: the even move (page/director.mjs evenTags:
// a tag's low is never above the drawing's own lowest pixel, is level through a steady walk, and is the standing
// feet's own within half a second of a stop; the head's the same way up); and what of a walker is under a station's
// tag (page/overlay.mjs underOf: any of the face, 1% of the head, a tenth of the tag).
// Usage: node guard-test.mjs <page folder>
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const {guardTag, planTagSides, TAG_HOLD_MS, coverOf, underOf, TAG_COVER, HEAD_COVER} = await import(pathToFileURL(resolve(process.argv[2], 'overlay.mjs')).href);
const {evenTags, TAG_STRIDE, TAG_EASE} = await import(pathToFileURL(resolve(process.argv[2], 'director.mjs')).href);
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
// ---- A station's tag over someone else's visit (the Lead, 30 November 2026): it hides while the walker's head is
// under it, under the same guard; before the visit and after it the tag is on, so a run with the tag on at either
// end of the list has been held all along (heldOutside). Here 1 is "the head is clear", 0 "the head is under it".
const held = list => text(guardTag(bits(list), MS, TAG_HOLD_MS, {heldOutside: true}));
// Vega passes under Lyra's tag on 402 x 551: eight drawings under it, then clear.
expect('a pass of eight', held('1'.repeat(11) + '0'.repeat(8) + '1'.repeat(30)), '1'.repeat(11) + '0'.repeat(8) + '1'.repeat(30));
// Two drawings under it: the tag stays off for half a second, and comes back.
expect('a brush of two', held('1'.repeat(10) + '00' + '1'.repeat(20)), '1'.repeat(10) + '0'.repeat(6) + '1'.repeat(16));
// The same near the visit's end: the tag is back for the two drawings that are left, and stays on after the visit.
expect('a brush near the end', held('1'.repeat(10) + '00' + '1'.repeat(6)), '1'.repeat(10) + '0'.repeat(6) + '11');
// A walker's own tag would not come back for two drawings (it has no tag after the walk): the same list, not held outside.
expect('the same list for a walker', text(guardTag(bits('1'.repeat(10) + '00' + '1'.repeat(6)), MS)), '1'.repeat(10) + '0'.repeat(8));
// Under it in the visit's last drawing only: it cannot stay off longer, so it goes earlier.
expect('under it at the very end', held('1'.repeat(20) + '0'), '1'.repeat(15) + '0'.repeat(6));
// Under it in the visit's first drawing only.
expect('under it at the very start', held('0' + '1'.repeat(20)), '0'.repeat(6) + '1'.repeat(15));
// A short time on at the start is not a blink: the tag was on before the visit.
expect('three on, then under', held('111' + '00' + '1'.repeat(20)), '111' + '0'.repeat(6) + '1'.repeat(16));
// Twice under it with three drawings clear between: one hide, not two.
expect('twice with a short gap', held('1'.repeat(8) + '00' + '111' + '00' + '1'.repeat(15)), '1'.repeat(8) + '0'.repeat(7) + '1'.repeat(15));
// Twice under it, the second time just after the tag would be back: the tag does not come back for under half a second.
expect('back for too short a time', held('1'.repeat(8) + '0'.repeat(6) + '111' + '00' + '1'.repeat(15)), '1'.repeat(8) + '0'.repeat(11) + '1'.repeat(15));
let heldLists = 0;
const checkHeld = clear => {
  const out = guardTag(clear, MS, TAG_HOLD_MS, {heldOutside: true});
  heldLists += 1;
  if (out.length !== clear.length || out.some((on, i) => on && !clear[i])) { failed += 1; console.log(`FAILED: a station's tag on with a head under it, ${text(clear)} -> ${text(out)}`); return; }
  const r = runs(out);
  // Off for under half a second; or back on for under half a second between two hides. A run with the tag on at either end is held outside.
  if (r.length > 1 && r.some((x, k) => x.n < NEED && (!x.on || (k > 0 && k < r.length - 1)))) { failed += 1; console.log(`FAILED: a station's tag off, or back on, for a short time, ${text(clear)} -> ${text(out)}`); }
  if (text(guardTag(out, MS, TAG_HOLD_MS, {heldOutside: true})) !== text(out)) { failed += 1; console.log(`FAILED: a station's tag not settled, ${text(clear)}`); }
};
for (let n = 0; n < 2 ** 14; n += 1) checkHeld(Array.from({length: 14}, (_, i) => Boolean((n >> i) & 1)));
{
  let s2 = 2468;
  const rnd = () => { s2 = (s2 * 1103515245 + 12345) % 2147483648; return s2 / 2147483648; };
  for (let n = 0; n < 4000; n += 1) {
    const length = 20 + Math.floor(rnd() * 100), clear = [];
    let on = rnd() < 0.7;
    while (clear.length < length) { const run = 1 + Math.floor(rnd() * (on ? 40 : 9)); for (let k = 0; k < run && clear.length < length; k += 1) clear.push(on); on = !on; }
    checkHeld(clear);
  }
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
// The same where the side it is on stays free for the first drawings only (a walker leaving by the frame's edge:
// the head goes off the stage a drawing before the feet do): the tag keeps its place while it is free, then hides.
expect('a long change, then no place, somewhere to stay at first', plan('a'.repeat(20) + 'b'.repeat(6) + '-'.repeat(10), '1'.repeat(20) + '111110' + '1'.repeat(10), {change: 250}), 'a'.repeat(25) + '-'.repeat(11));
// ... be it for one drawing more.
expect('a long change, then no place, one drawing more to stay', plan('-'.repeat(8) + 'a'.repeat(6) + 'b'.repeat(6) + '-'.repeat(10), '1'.repeat(14) + '100000' + '1'.repeat(10), {change: 250}), '-'.repeat(8) + 'a'.repeat(7) + '-'.repeat(15));
// A short run with nowhere to sit out, beside a long move that is itself about to go to the other side (a walker's
// feet go out of sight for three drawings, close to the camera: Atlas on 430 x 741 at 100% text). The long move goes
// first, and the short run is then part of a long stay: the tag is not hidden at all.
expect('a short run beside a long move with no rest', plan('b'.repeat(6) + 'aaa' + 'b'.repeat(6) + 'a'.repeat(30), '1'.repeat(6) + '000' + '1'.repeat(36), {change: 250}), 'b'.repeat(6) + 'a'.repeat(39));
// ... and where the stay beside it cannot go to the other side, the short run still hides, as ever: for half a
// second, which leaves the stay after it too short to show.
expect('a short run beside a long move that cannot go', plan('b'.repeat(6) + 'aaa' + 'b'.repeat(6) + 'a'.repeat(30), '1'.repeat(6) + '000' + '0'.repeat(6) + '1'.repeat(30), {change: 250}), 'b'.repeat(6) + '-'.repeat(9) + 'a'.repeat(30));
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
// ---- The even move ----
let evens = 0;
{
  const W = 400, near = (a, b, by = 1e-9) => Math.abs(a - b) <= by;
  /** A walker's drawings from lists: lowU and headTopU per drawing, the feet's point and the scale; boots a little either side of the point. */
  const walk = (lows, tops, {unit = () => 1, x = () => 200, rising = () => false, gap = () => false} = {}) => lows.map((lowU, i) => (gap(i) ? {box: null} : {
    box: [x(i) - 40 * unit(i), 0, x(i) + 40 * unit(i), 300], feet: [x(i), 300], unit: unit(i), lowU, headTopU: tops[i], rising: rising(i),
    boots: [{x: x(i) - 10 * unit(i), left: x(i) - 30 * unit(i), right: x(i) - 2 * unit(i), lowU: lowU - 3}, {x: x(i) + 10 * unit(i), left: x(i) + 2 * unit(i), right: x(i) + 30 * unit(i), lowU}],
  }));
  if (TAG_STRIDE < 3) { failed += 1; console.log('FAILED: the stride is under three drawings each way: it does not hold a walk\'s cycle of six'); }
  if (TAG_STRIDE + TAG_EASE > 6) { failed += 1; console.log('FAILED: a tag would take more than half a second to settle when its walker stops'); }
  // A steady walk (a cycle of six), then a stop: the tag is level through the walk, at the cycle's lowest pixel, and
  // at the standing feet's own pixel from five drawings after the stop.
  {
    const cycle = [6, 9, 12, 9, 6, 8], bob = [-220, -223, -225, -223, -220, -222];
    const lows = [...Array.from({length: 30}, (_, i) => cycle[i % 6]), ...Array(20).fill(5)], tops = [...Array.from({length: 30}, (_, i) => bob[i % 6]), ...Array(20).fill(-221)];
    const items = evenTags(walk(lows, tops), W);
    evens += 1;
    for (let i = 5; i < 25; i += 1) { if (!near(items[i].low, 312)) { failed += 1; console.log(`FAILED: steady walk, drawing ${i}: the tag's low is ${items[i].low}, not level at 312`); break; } if (!near(items[i].headTop, 75)) { failed += 1; console.log(`FAILED: steady walk, drawing ${i}: the head's top is ${items[i].headTop}, not level at 75`); break; } }
    for (let i = 30 + TAG_STRIDE + TAG_EASE; i < 50; i += 1) if (!near(items[i].low, 305) || !near(items[i].headTop, 79)) { failed += 1; console.log(`FAILED: after the stop, drawing ${i}: low ${items[i].low} (want 305), head ${items[i].headTop} (want 79)`); break; }
    for (const s of items) if (s.low < s.lowOwn - 1e-9 || s.headTop > s.headOwn + 1e-9 || s.box[1] > s.headOwn + 1e-9) { failed += 1; console.log('FAILED: steady walk: a tag would come over a drawn pixel'); break; }
    if (items.some(s => !s.feetOn || s.feetX !== null)) { failed += 1; console.log('FAILED: steady walk: the feet are on the stage, and not at its edge'); }
  }
  // Getting up: the head's top is the drawing's own while the person rises, so the tag follows the head up.
  {
    const tops = [-150, -170, -190, -210, -222, -222, -224, -222, -220, -222, -222, -224], items = evenTags(walk(tops.map(() => 6), tops, {rising: i => i < 4}), W);
    evens += 1;
    for (let i = 0; i < 4; i += 1) if (!near(items[i].headTop, items[i].headOwn)) { failed += 1; console.log(`FAILED: rising, drawing ${i}: the head's top is not the drawing's own`); }
    for (let i = 4; i < tops.length; i += 1) if (items[i].headTop > items[i].headOwn + 1e-9) { failed += 1; console.log(`FAILED: after rising, drawing ${i}: the tag would come over the head`); }
  }
  // The frame's edge: a walker comes in by the right side. No feet on the stage until an ankle is; then only the boot
  // that is on it counts, and its reach is kept to the stage.
  {
    const xs = [460, 440, 420, 405, 395, 380, 360, 340], items = evenTags(walk(xs.map(() => 8), xs.map(() => -220), {x: i => xs[i]}), W);
    evens += 1;
    const on = items.map(s => s.feetOn);
    if (on.join() !== [false, false, false, true, true, true, true, true].join()) { failed += 1; console.log(`FAILED: the frame's edge: feet on the stage ${on.join()}`); }
    if (!items[3].feetX || items[3].feetX[1] > W || items[3].feetX[0] < 0 || items[3].feetX[0] > 395) { failed += 1; console.log(`FAILED: the frame's edge: the feet's reach ${JSON.stringify(items[3].feetX)}`); }
    if (items[7].feetX !== null) { failed += 1; console.log('FAILED: well inside the frame the tag goes by the feet\'s own point'); }
    // With one boot on the stage the low is that boot's own (the other, lower, is past the side).
    if (!near(items[3].lowOwn, 300 + 5)) { failed += 1; console.log(`FAILED: the frame's edge: the low is ${items[3].lowOwn}, not the boot's that is on the stage (305)`); }
  }
  // Many walks made by a fixed rule, with stops, gaps out of the frame, rises and a changing size: never over a drawn
  // pixel; and the tag's low moves, against the feet's own point, no more in a drawing than the stride's range allows.
  for (let n = 0; n < 4000; n += 1) {
    const length = 20 + Math.floor(next() * 80), lows = [], tops = [], units = [], gaps = [], rises = [];
    let u = 0.5 + next();
    for (let i = 0; i < length; i += 1) { lows.push(3 + next() * 10); tops.push(-225 + next() * 8); u *= 0.98 + next() * 0.04; units.push(u); gaps.push(next() < 0.03); rises.push(i < 4 && next() < 0.5); }
    const items = evenTags(walk(lows, tops, {unit: i => units[i], gap: i => gaps[i], rising: i => rises[i]}), W);
    evens += 1;
    let bad = null;
    items.forEach((s, i) => {
      if (!s.box) return;
      if (s.low < s.lowOwn - 1e-9) bad = `drawing ${i}: low ${s.low} above its own ${s.lowOwn}`;
      if (s.headTop > s.headOwn + 1e-9) bad = `drawing ${i}: head ${s.headTop} below its own ${s.headOwn}`;
      const before = items[i - 1];
      // In drawing units the mean over 2 * TAG_EASE + 1 drawings changes by at most the range over that many, in one drawing.
      if (before && before.box && Math.abs((s.low - s.feet[1]) / s.unit - (before.low - before.feet[1]) / before.unit) > 10 / (2 * TAG_EASE + 1) + 10 / (TAG_EASE + 1) + 1e-9) bad = `drawing ${i}: the low steps ${Math.abs((s.low - s.feet[1]) / s.unit - (before.low - before.feet[1]) / before.unit)} units`;
    });
    if (bad) { failed += 1; console.log(`FAILED: an even move, ${bad}`); break; }
  }
}
// ---- What of a walker is under a station's tag ----
let unders = 0;
{
  if (TAG_COVER !== 0.1 || HEAD_COVER !== 0.01) { failed += 1; console.log('FAILED: the shares are not a tenth of the tag and 1% of the head'); }
  const tag = [100, 100, 160, 118];
  expect('cover: none', String(coverOf([[0, 0, 50, 50]], tag)), '0');
  expect('cover: all of it', String(coverOf([[90, 90, 170, 130]], tag)), String(60 * 18));
  expect('cover: two rows', String(coverOf([[100, 100, 110, 109], [100, 109, 120, 118]], tag)), String(10 * 9 + 20 * 9));
  // A head beside the tag: 40 by 50, area 1500 (drawn), in rows 2 high; its face the lower right part.
  const headAt = (x, y) => { const rows = [], face = []; for (let k = 0; k < 25; k += 1) { rows.push([x, y + 2 * k, x + 40, y + 2 * k + 2]); if (k >= 10) face.push([x + 15, y + 2 * k, x + 40, y + 2 * k + 2]); } return {box: [x - 20, y, x + 60, y + 240], head: [x, y, x + 40, y + 50], headRows: rows, face, headArea: 1500, rows: [[x, y, x + 40, y + 240]], low: y + 240}; };
  const cases = [
    // Clear of the tag altogether.
    ['clear', headAt(200, 200), null],
    // Hair under the tag's edge, under 1% of the head (40 wide by 0.2 deep, with half a px each side: 8.2 of 1500), no face: the tag stays.
    ['a sliver of hair', {...headAt(110, 117.8), rows: []}, null],
    // 1% of the head or more, hair only: hides.
    ['1% of the head', {...headAt(110, 117.4), rows: []}, 'head'],
    // A pixel of the face under the tag, though under 1% of the head: hides. (The tag's right part is over the face's first rows from the side.)
    ['the face', {...headAt(84.6, 80), rows: []}, 'face'],
    // The walker's drawing under a tenth of the tag (the head is well above it): hides. Under a tenth: it stays.
    ['a tenth of the tag', {...headAt(300, 0), rows: [[100, 100, 106, 118]]}, 'drawing'],
    ['under a tenth of the tag', {...headAt(300, 0), rows: [[100, 100, 103, 118]]}, null],
    // No measure of the drawing: the tags' own box stands for it.
    ['no outline', {...headAt(300, 0), box: [120, 60, 200, 300], rows: null, low: 300}, 'drawing'],
    // A walker as the tags had them before these rulings: any of the head hides, and there is no rule for the drawing.
    ['as before: any of the head', {box: [90, 110, 170, 350], head: [110, 117.8, 150, 168], headRows: [[110, 117.8, 150, 168]]}, 'head'],
    ['as before: no head under it', {box: [90, 110, 170, 350], head: [110, 130, 150, 180], headRows: [[110, 130, 150, 180]]}, null],
    ['out of the frame', {box: null}, null],
  ];
  for (const [name, s, want] of cases) { unders += 1; expect(`under: ${name}`, String(underOf(s, tag)), String(want)); }
}
console.log(failed ? `${failed} FAILED` : `the even move holds on ${evens} walks and the named cases; what is under a station's tag, on ${unders} named cases; the guard holds on ${lists} lists and the named cases; a station's tag under a walker's head, on ${heldLists} lists and the named cases; sticky sides and one move not two hold on ${walks} lists and the named cases`);
process.exit(failed ? 1 : 0);
