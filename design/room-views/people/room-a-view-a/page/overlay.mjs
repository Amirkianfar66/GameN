// What lies over the stage: the room's label and controls as the accepted room page has them (they are the Rooms
// builder's and Frontend's; here they only stand where they stand, so the tags keep clear of them), a name tag at
// each person's feet, laid out by the accepted tag rules (tag-layout.mjs, unchanged), a chip for whoever is out of
// view, and the press areas.
// A walker's tag follows them at their feet under the same rules, and their press area is their figure's box. When
// they leave the frame they have a chip like the out-of-view person's, until they come back.
// Room B, all five views: nothing here is in the repository.
//
// ROOM A COPY. Two things differ from Room B's file.
//   1. The words on the room's own label and controls are passed in (words: {label, board, control}), where Room B's
//      file has its own written in. And the layout's numbers are given out (OVERLAY_RULES), unchanged.
//   2. A walker's tag follows the Lead's ruling of 19 November 2026 (14:59 UTC), made on Room A's view A, where a
//      visitor at the food unit has the feet behind the hatch's lid and inside Lyra's box:
//        - a tag stays with its own person: no place for it may be more than FAR px from the walker's own drawn box;
//        - its first place is at the feet, with the same small nudge a standing person's tag has; where the feet are
//          hidden behind something nearer (walker.hidden: the stage says so), its first place is over the head
//          instead, centred, with the usual gap;
//        - then the accepted place (the nearest free one, above or below), no farther than FAR px;
//        - if none is free the tag is not shown in that drawing, and comes back in the first drawing where one is:
//          it cuts straight, with no fade, and is never cut short or made smaller;
//        - the room's controls count as taken: a tag never sits on the label, "You", the Board chip, the Windows
//          control or a chip of someone out of view.
//      The same rule later goes into the room scene's own overlay rule for standing people (the Lead).
//   3. The guard against flicker (the Lead, 19 November 2026, 15:15 UTC): a walker's tag that hides stays hidden for
//      at least half a second, and one that comes back stays for at least half a second. Hiding is always safe: a
//      short run is only ever mended by hiding more, never by keeping a tag where it has no place. A visit's
//      drawings are all known when it starts, so the whole walk's tag is planned ahead (guardTag, below): the same
//      drawing always has the same answer, whether the visit plays or is stepped through.
//   4. Sticky sides (the Lead, 19 November 2026, 15:51 UTC): a walker's tag changes side (at the feet, or over the
//      head) only when the new place will hold for half a second. Until then it keeps the place it has, if that
//      place is still free and within FAR px; if not, it hides, under the same guard. The side changes are planned
//      with the rest of the walk (planTagSides, below). A side that goes on from the station's own tag, in the same
//      place (within 1 px), counts as held from before the walk.
//   5. One move, not two (the Lead, 19 November 2026, 16:11 UTC): a move of more than TAG_LONG_MOVE px, whether the
//      tag passes between the station's own and the walker's or changes side, is followed by at least a second on
//      that side. If the plan would leave that side sooner, the tag goes straight to the side it takes next, if that
//      side has a place for those drawings; if neither side holds, it hides, under the same guard.
import {layoutTags} from './tag-layout.mjs';

const px = n => `${+(+n).toFixed(2)}px`;
/** The accepted layout's numbers as the room page passes them (px): the panel's inset, the space between tags, the lift above the feet, the floor above the stage's foot. */
const PAD = 4, GAP = 2, LIFT = 2, FOOT_CLEAR = 34;
export const OVERLAY_RULES = Object.freeze({pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR});
/** The most a tag at a station is nudged from its place at the feet before the accepted layout's own place stands (px). */
export const NUDGE = 6;
/** The farthest a walker's tag may be from the walker's own drawn box (px): past that it is not shown. */
export const FAR = 30;
/** The guard against flicker: the least time a walker's tag stays hidden once it hides, and stays once it is back (ms). */
export const TAG_HOLD_MS = 500;
/** A move of more than this (px) is a long one: the tag then stays on that side for at least TAG_REST_MS. */
export const TAG_LONG_MOVE = 100;
export const TAG_REST_MS = 1000;
/**
 * A move worth the name (px): on one side a tag never moves more than this beside its person from one drawing to the
 * next, and where the tag passes between the station's own and the walker's within this, it has not moved.
 */
export const TAG_MOVE = 30;
/** The station's own tag and the walker's are in the same place within this (px): the side has been held all along. */
const SAME = 1;

/**
 * The guard, on one walk. free: for each drawing of the walk, in order, whether the rule alone has a place for the
 * tag. drawingMs: how long a drawing shows. Returns, for each drawing, whether the tag shows.
 *   - It never shows where the rule has no place.
 *   - A run of drawings with the tag on that is shorter than holdMs is not shown at all: the tag stays hidden over it.
 *     (Before a walk and after it the person's tag is their station's, somewhere else: a walker's tag on for a moment
 *     at either end of a walk is a blink too.)
 *   - A run with the tag off that is shorter than holdMs is made longer: the tag comes back later. Only where the run
 *     ends with the walk, so that it cannot be made longer that way without holding back the station's own tag, the
 *     tag goes earlier instead.
 * Every step hides more and none shows more, so it ends; and the same list always gives the same answer.
 */
export function guardTag(free, drawingMs, holdMs = TAG_HOLD_MS) {
  const need = Math.max(1, Math.ceil(holdMs / drawingMs - 1e-6)), shown = free.map(Boolean), n = shown.length;
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < n && !changed;) {
      let j = i;
      while (j + 1 < n && shown[j + 1] === shown[i]) j += 1;
      if (j - i + 1 < need && !(i === 0 && j === n - 1)) {
        if (shown[i]) { for (let k = i; k <= j; k += 1) shown[k] = false; changed = true; }
        else if (j < n - 1) { for (let k = j + 1; k < Math.min(n, i + need); k += 1) shown[k] = false; changed = true; }
        else { for (let k = Math.max(0, j - need + 1); k < i; k += 1) shown[k] = false; changed = true; }
      }
      i = j + 1;
    }
  }
  return shown;
}

/**
 * A walk's tag, side by side: sticky sides, one move not two, and the guard on and off. All of it only ever keeps a
 * tag where it has a place, or hides it.
 * rule: for each drawing of the walk, in order, the side of its person the rule alone puts the tag on ('above',
 * 'below'), or null where the rule has no place. has(i, side): whether drawing i has a place for the tag on that side
 * (the side's own first place, its nudge, or the nearest free place on that side, within reach); it is asked only
 * where the rule has a place. move(i, from, to): how far the tag moves on the stage (px) between drawing i - 1 on
 * side from and drawing i on side to; from is 'station' for i = 0 (the station's own tag, before the walk) and to is
 * 'station' for i = the walk's length (after it); null where there is no tag to move from or to. With no move given,
 * nothing is known of the station's tag or of distances.
 * Returns {sides, why}: for each drawing the side the tag is on, or null where it is not shown; and why it is not
 * where the rule alone has it ('hold': the other side would not hold holdMs; 'rest': a long move would not have its
 * restMs there; 'guard': not shown though the rule has a place), or null.
 *   - The tag is never shown where the rule has no place, and on a side only where that side has a place.
 *   - Sticky sides: a side held for less than holdMs is not taken. The tag keeps the side it had before, if that side
 *     has a place in each of those drawings. Where the short run starts a stretch (nothing before it to keep), the
 *     tag goes straight to the side it will have after. Failing both, the tag is not shown in those drawings.
 *     A side that goes on from the station's own tag, or into it, in the same place, has been held all along.
 *   - One move, not two: a run entered by a move of more than TAG_LONG_MOVE px (from the station's tag, or by a
 *     change of side) lasts at least restMs, or goes on into the station's own tag with no move (TAG_MOVE px or
 *     less). Otherwise the tag goes straight to the other side for those drawings, if that side has a place in each
 *     and the tag then has its rest there; if not, it is not shown in them.
 *   - Then the guard on and off (guardTag), which only hides; and round again until nothing changes.
 */
export function planTagSides(rule, has, drawingMs, {move = null, holdMs = TAG_HOLD_MS, restMs = TAG_REST_MS} = {}) {
  const need = Math.max(1, Math.ceil(holdMs / drawingMs - 1e-6)), rest = Math.max(1, Math.ceil(restMs / drawingMs - 1e-6)), n = rule.length;
  const sides = rule.map(s => s ?? null), set = rule.map(() => null);
  const other = side => (side === 'above' ? 'below' : 'above');
  const px = (i, from, to) => (move ? move(i, from, to) : null);
  const runsOf = list => { const runs = []; list.forEach((side, i) => { const last = runs[runs.length - 1]; if (last && last.side === side) last.to = i; else runs.push({side, from: i, to: i}); }); return runs; };
  const same = d => d !== null && d <= SAME;
  // A run of one side entered by a long move, and left before its rest is over.
  const restless = (run, list) => {
    if (run.side === null || run.to - run.from + 1 >= rest) return false;
    const into = run.from === 0 ? px(0, 'station', run.side) : list[run.from - 1] !== null ? px(run.from, list[run.from - 1], run.side) : null;
    if (into === null || !(into > TAG_LONG_MOVE)) return false;
    if (run.to < n - 1) return true;
    const out = px(n, run.side, 'station');
    return out !== null && out > TAG_MOVE;
  };
  for (let turn = 0; turn < 16 * n + 32; turn += 1) {
    const runs = runsOf(sides);
    let reason = 'hold';
    let k = runs.findIndex(run => run.side !== null && run.to - run.from + 1 < need && runs.length > 1
      && !(run.from === 0 && same(px(0, 'station', run.side))) && !(run.to === n - 1 && same(px(n, run.side, 'station'))));
    if (k < 0) { k = runs.findIndex(run => restless(run, sides)); reason = 'rest'; }
    if (k >= 0) {
      const run = runs[k], before = k > 0 ? runs[k - 1].side : null, after = k < runs.length - 1 ? runs[k + 1].side : null;
      const all = side => { for (let i = run.from; i <= run.to; i += 1) if (!has(i, side)) return false; return true; };
      let to = null;
      if (reason === 'hold') to = before !== null ? (all(before) ? before : null) : after !== null && all(after) ? after : null;
      else if (all(other(run.side))) {
        // Straight to the other side: only if the tag then has its rest there.
        const tried = sides.slice();
        for (let i = run.from; i <= run.to; i += 1) tried[i] = other(run.side);
        if (!restless(runsOf(tried).find(q => q.from <= run.from && q.to >= run.to), tried)) to = other(run.side);
      }
      for (let i = run.from; i <= run.to; i += 1) { sides[i] = to; set[i] = reason; }
      continue;
    }
    const shown = guardTag(sides.map(side => side !== null), drawingMs, holdMs);
    let changed = false;
    for (let i = 0; i < n; i += 1) if (!shown[i] && sides[i] !== null) { sides[i] = null; changed = true; }
    if (!changed) return {sides, why: sides.map((side, i) => (side === null ? (rule[i] ? 'guard' : null) : side !== rule[i] ? set[i] : null))};
  }
  throw new Error('The tag\'s sides did not settle');
}
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const asBox = ([x0, y0, x1, y1]) => ({left: x0, top: y0, width: x1 - x0, height: y1 - y0});

/**
 * ov: the overlay element over the stage. stage: the stage element. P: the phone's scene ({W, SH}). you, away: the
 * viewer and the person out of view ({id, num, name}). people: [{id, num, name, boxes(), walking}] with a station
 * in this view; one who is walking has no tag at the station.
 * Returns {set({pct, squares}), rebuild(), update(walkers), measure(), dispose()}. walkers: [{id, num, name, box,
 * feet, hidden, n, visit}] with box the walker's figure on the stage ([left, top, right, bottom]) or null when they
 * are out of the frame; hidden: the walker's feet are behind something nearer the camera. For the guard: visit, the
 * whole visit ahead of time, one item a drawing ({box, feet, hidden} as above, or null while the person's tag is
 * their station's), and n, the drawing that shows now. A walker given without them has no guard.
 * drawingMs: how long one drawing of a visit shows.
 */
export function mountOverlay({ov, stage, P, you, away, people, drawingMs = 1000 / 12, words = {label: 'ROOM B', board: 'Other rooms on the Board', control: 'Windows · 2'}}) {
  const state = {pct: 100, squares: false};
  const plans = new Map(), stationTagOf = new Map();
  let stations = null, last = null, walkersNow = [];
  const rectOf = e => { const r = e.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = stage.offsetWidth / s.width; return [(r.left - s.left) * k, (r.top - s.top) * k, (r.right - s.left) * k, (r.bottom - s.top) * k]; };
  const el = (cls, html, parent = ov) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };
  const tagHtml = (num, name, out = false) => `<span class="n">${num}</span><span class="t">${name}${out ? ' · out of view' : ''}</span>`;
  const trimmed = (box, obstacles) => {
    let out = box.slice();
    const area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
    for (const o of obstacles) {
      if (!hit(out, o)) continue;
      const cuts = [[out[0], out[1], o[0], out[3]], [o[2], out[1], out[2], out[3]], [out[0], out[1], out[2], o[1]], [out[0], o[3], out[2], out[3]]].filter(c => c[2] - c[0] >= 44 && c[3] - c[1] >= 44);
      if (cuts.length) out = cuts.reduce((m, c) => (area(c) > area(m) ? c : m));
    }
    return out;
  };
  const onStage = b => [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(P.W, b[2]), Math.min(P.SH, b[3])];

  /** The fixed part: the room's own controls, the people at their stations, their tags and press areas. */
  function build() {
    ov.textContent = '';
    ov.style.setProperty('--k', state.pct / 100);
    const label = el('label', words.label), youEl = el('you', `You: ${you.num} ${you.name}`), board = el('chip', words.board), control = el('control', words.control);
    const chrome = [['label', rectOf(label)], ['You', rectOf(youEl)], ['Board chip', rectOf(board)], ['Windows control', rectOf(control)]];
    const present = people.filter(p => !p.walking).map(p => ({id: p.id, num: p.num, name: p.name, b: p.boxes()}));
    const faces = present.map(p => p.b.face ?? p.b.head).filter(Boolean), figures = present.map(p => p.b.figure);
    const tagEls = present.map(p => el('tag', tagHtml(p.num, p.name)));
    const tagsIn = present.map((p, i) => { const r = rectOf(tagEls[i]); return {seat: p.id, at: {x: p.b.feet[0], bottom: p.b.figure[3] + 3 + 2}, width: r[2] - r[0], height: r[3] - r[1], self: false}; });
    stations = {chrome, present, faces, figures, tagEls, tagsIn, youBox: rectOf(youEl)};
    place();
  }

  /** The chips of everyone out of view, under "You", one under another: the view's own, then walkers out of the frame. */
  function chips(out) {
    for (const e of ov.querySelectorAll('.tag.ooc, .press')) e.remove();
    let top = stations.youBox[3] + 10;
    const boxes = [];
    for (const who of out) {
      const chip = el('tag ooc', tagHtml(who.num, who.name, true));
      chip.dataset.rbChip = who.id;
      chip.style.left = 'auto';
      chip.style.right = '6px';
      chip.style.top = px(top);
      const r = rectOf(chip), tall = Math.max(44, r[3] - r[1]), mid = (r[1] + r[3]) / 2;
      boxes.push({id: who.id, chip: r, press: [r[0], mid - tall / 2, r[2], mid + tall / 2]});
      top = r[3] + 8;
    }
    return boxes;
  }

  /**
   * A walker's tag by the rule alone (the Lead's ruling, at the head of this file), for a walker standing so.
   * w: {box, feet, hidden}. size: the tag's own {width, height}. around: what is in its way, {still: boxes, with no
   * gap; tags: placed tags ({box}), with the usual gap}.
   * only: 'above' or 'below' keeps the tag on that side of its person (sticky sides): that side's own first place
   * (over the head; at the feet), its nudge, then the nearest free place on that side.
   * Returns {place: {x, y, where, side, far} or null when no place within reach is free, feetAt, body}.
   */
  function seat(w, {width, height}, around, only = null) {
    const R = {pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR};
    //   A walker close to the camera has their feet under the frame's foot. The layout's first rule then holds the
    // tag footClear above the frame's foot, over the walker's own legs: so a walker's own figure, as something in
    // their own tag's way, ends where their tag at the feet wants to be.
    const body = onStage([w.box[0], w.box[1], w.box[2], w.feet[1]]);
    const left = Math.max(R.pad, Math.min(P.W - R.pad - width, Math.max(0, Math.min(P.W, w.feet[0])) - width / 2));
    const lo = R.pad, hi = Math.max(R.pad, P.SH - R.pad - height);
    const feetAt = Math.max(lo, Math.min(hi, P.SH - R.footClear, Math.min(P.SH, w.feet[1]) + 3));
    // Over the head: centred on the walker, the usual gap above the top of their box.
    const headAt = body[1] - R.gap - height;
    const first = (only ? only === 'above' : w.hidden) ? {where: 'head', top: headAt, own: body} : {where: 'feet', top: feetAt, own: [body[0], body[1], body[2], Math.min(body[3], feetAt)]};
    // Which side of its person a place is on: by the tag's middle against the middle of the person's box.
    const sideOf = y => (y + height / 2 > (body[1] + body[3]) / 2 ? 'below' : 'above');
    const taken = [...[...around.still, first.own].map(q => ({box: q, g: 0})), ...around.tags.map(t => ({box: t.box, g: R.gap}))];
    const free = (x, y) => x >= R.pad - 1e-9 && y >= R.pad - 1e-9 && x + width <= P.W - R.pad + 1e-9 && y + height <= P.SH - R.pad + 1e-9
      && taken.every(o => !(x < o.box[2] + o.g && o.box[0] < x + width + o.g && y < o.box[3] + o.g && o.box[1] < y + height + o.g));
    // How far a place is from the walker's own drawn box (0 where they touch or overlap).
    const far = (x, y) => Math.hypot(Math.max(body[0] - (x + width), x - body[2], 0), Math.max(body[1] - (y + height), y - body[3], 0));
    let at = null;
    if (free(left, first.top) && far(left, first.top) <= FAR + 1e-9) at = {x: left, y: first.top, where: first.where};
    if (!at) {
      // The same small nudge a standing person's tag has: the smallest move, to any side, that clears what is in the way.
      const moves = taken.filter(o => left < o.box[2] + o.g && o.box[0] < left + width + o.g && first.top < o.box[3] + o.g && o.box[1] < first.top + height + o.g)
        .flatMap(o => [[0, o.box[3] + o.g - first.top], [0, o.box[1] - o.g - height - first.top], [o.box[0] - o.g - width - left, 0], [o.box[2] + o.g - left, 0]])
        .filter(([dx, dy]) => Math.hypot(dx, dy) <= NUDGE && free(left + dx, first.top + dy) && far(left + dx, first.top + dy) <= FAR + 1e-9).sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
      if (moves.length) at = {x: left + moves[0][0], y: first.top + moves[0][1], where: `${first.where}, nudged`};
    }
    if (!at) {
      // The accepted place: the nearest free one above or below, in the tag's own column, and no farther than FAR.
      const column = taken.filter(o => left < o.box[2] + o.g && o.box[0] < left + width + o.g);
      const places = column.flatMap(o => [o.box[1] - o.g - height, o.box[3] + o.g]).filter(c => c >= lo - 1e-9 && c <= hi + 1e-9 && free(left, c) && far(left, c) <= FAR + 1e-9 && (!only || sideOf(c) === only));
      if (places.length) at = {x: left, y: places.reduce((best, c) => (Math.abs(c - first.top) < Math.abs(best - first.top) ? c : best)), where: 'the accepted place'};
    }
    if (at && only && sideOf(at.y) !== only) at = null;
    return {place: at ? {...at, side: sideOf(at.y), far: far(at.x, at.y)} : null, feetAt, body};
  }

  /**
   * The plan for a walker's whole visit: for each drawing, whether the rule has a place for the tag (free), the side
   * of its person the tag is on once sticky sides and the guard have been over it (sides: 'above', 'below', or null
   * where it is not shown), and whether it shows (shown); all null where the person's tag is their station's.
   * It rests on the people at their stations and the room's controls as they are now, and is made again when any of
   * them changes (the text's size, who is at a station). Each unbroken run of walking drawings is one walk.
   */
  function planOf(w, size, around) {
    if (!Array.isArray(w.visit) || !Number.isInteger(w.n)) return null;
    const station = stationTagOf.get(w.id) ?? null;
    const sig = JSON.stringify([size, around.still, around.tags.map(t => t.box), station]);
    let plan = plans.get(w.id);
    if (!plan || plan.visit !== w.visit || plan.sig !== sig) {
      const frame = [0, 0, P.W, P.SH], n = w.visit.length;
      const seats = w.visit.map(s => (s ? (s.box && hit(s.box, frame) ? seat(s, size, around).place : null) : undefined));
      const free = seats.map(q => (q === undefined ? null : Boolean(q))), sides = free.map(() => null), anchored = [];
      // A place on a side: the rule's own where the rule is on that side, or that side's own.
      const others = new Map();
      const on = (i, side) => {
        if (seats[i] && seats[i].side === side) return seats[i];
        const key = `${i}|${side}`;
        if (!others.has(key)) others.set(key, seat(w.visit[i], size, around, side).place);
        return others.get(key);
      };
      // How far the tag moves between two drawings of a walk, or between the station's own tag and the walk's
      // first or last (where the walk starts from the station, and ends at it, and the station's tag is known).
      const why = free.map(() => null);
      for (let i = 0; i < n;) {
        if (free[i] === null) { i += 1; continue; }
        let j = i;
        while (j + 1 < n && free[j + 1] !== null) j += 1;
        const from = i, to = j, length = to - from + 1;
        const point = (k, side) => {
          if (side === 'station') return station && ((k === 0 && from > 0) || (k === length && to < n - 1)) ? [station[0], station[1]] : null;
          const q = on(from + k, side);
          return q ? [q.x, q.y] : null;
        };
        const move = (k, a, b) => { const p = point(a === 'station' ? k : k - 1, a), q = point(k, b); return p && q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : null; };
        const out = planTagSides(seats.slice(from, to + 1).map(q => (q ? q.side : null)), (k, side) => Boolean(on(from + k, side)), drawingMs, {move});
        for (let k = from; k <= to; k += 1) { sides[k] = out.sides[k - from]; why[k] = out.why[k - from]; }
        const first = out.sides[0], last = out.sides[length - 1];
        anchored.push({from, to, start: first !== null && move(0, 'station', first) !== null && move(0, 'station', first) <= SAME, end: last !== null && move(length, last, 'station') !== null && move(length, last, 'station') <= SAME});
        i = j + 1;
      }
      // Where the tag is in each drawing (its top left corner), for whoever checks the plan.
      const at = sides.map((side, i) => { const q = side ? on(i, side) : null; return q ? [q.x, q.y] : null; });
      // And where the rule alone would have it, to say what the plan changed.
      const ruledAt = seats.map(q => (q ? [q.x, q.y] : null));
      plan = {visit: w.visit, sig, free, sides, why, at, ruledAt, station, shown: free.map((f, i) => (f === null ? null : sides[i] !== null)), ruled: seats.map(q => (q === undefined ? null : q ? q.side : null)), anchored};
      plans.set(w.id, plan);
    }
    return plan;
  }

  /** Lays everything out for the walkers there are now. */
  function place() {
    const {chrome, present, faces, figures, tagEls, tagsIn} = stations;
    for (const e of ov.querySelectorAll('.tag.walker')) e.remove();
    const inFrame = walkersNow.filter(w => w.box && hit(w.box, [0, 0, P.W, P.SH]));
    // Out of view: the view's own (unless it is they who walk), and whoever walks out of the frame; by their numbers.
    const out = [...(away && !walkersNow.some(w => w.id === away.id) ? [away] : []), ...walkersNow.filter(w => !inFrame.includes(w))].sort((a, b) => a.num - b.num);
    const chipBoxes = chips(out);
    const fixed = [...chrome.map(([, b]) => b), ...chipBoxes.map(c => c.press)];
    // The people at their stations first, by the accepted rules: clear of the controls, of every face and figure.
    const laid = layoutTags({panel: {width: P.W, height: P.SH}, pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR, keepClear: [...fixed, ...faces, ...figures].map(asBox), tags: tagsIn});
    const tags = laid.places.map(pl => { const i = present.findIndex(p => p.id === pl.seat), t = tagsIn[i]; return {id: pl.seat, i, box: [pl.left, pl.top, pl.left + t.width, pl.top + t.height], nudged: null}; });
    // The page's own rule, from the Lead's review of view D (18 November): a tag belongs at the feet. Where the
    // accepted layout moved one away from its place at the feet, it is first nudged the smallest distance, to any
    // side, that clears what is in its way; only when no nudge of NUDGE px or less does that, the accepted layout's
    // own place stands. (At 200% text a tag at the feet often cannot fit, and the accepted place stays.)
    for (const tag of tags) {
      const t = tagsIn[tag.i], w = t.width, h = t.height;
      const left = Math.max(PAD, Math.min(P.W - PAD - w, t.at.x - w / 2)), top = Math.max(PAD, Math.min(P.SH - PAD - h, P.SH - FOOT_CLEAR, t.at.bottom - LIFT));
      if (Math.abs(tag.box[0] - left) < 0.01 && Math.abs(tag.box[1] - top) < 0.01) continue;
      const inWay = [...[...fixed, ...faces, ...figures].map(q => ({box: q, g: 0})), ...tags.filter(q => q !== tag).map(q => ({box: q.box, g: GAP}))];
      const free = (x, y) => x >= PAD - 1e-9 && y >= PAD - 1e-9 && x + w <= P.W - PAD + 1e-9 && y + h <= P.SH - PAD + 1e-9
        && inWay.every(o => !(x < o.box[2] + o.g && o.box[0] < x + w + o.g && y < o.box[3] + o.g && o.box[1] < y + h + o.g));
      // One move along one side clears one thing in the way: down past it, up over it, left of it or right of it.
      const moves = inWay.filter(o => left < o.box[2] + o.g && o.box[0] < left + w + o.g && top < o.box[3] + o.g && o.box[1] < top + h + o.g)
        .flatMap(o => [[0, o.box[3] + o.g - top], [0, o.box[1] - o.g - h - top], [o.box[0] - o.g - w - left, 0], [o.box[2] + o.g - left, 0]])
        .filter(([dx, dy]) => Math.hypot(dx, dy) <= NUDGE && free(left + dx, top + dy)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
      if (moves.length) { const [dx, dy] = moves[0]; tag.box = [left + dx, top + dy, left + dx + w, top + dy + h]; tag.nudged = [dx, dy]; }
    }
    for (const tag of tags) { tagEls[tag.i].style.left = px(tag.box[0]); tagEls[tag.i].style.top = px(tag.box[1]); stationTagOf.set(tag.id, tag.box.slice()); }
    // Then whoever walks: the Lead's ruling of 19 November (see the head of this file). The same numbers and the same
    // keep-clear boxes as for the people at their stations: the controls, the chips, every face and every figure,
    // the walker's own among them, and the tags already placed.
    const heads = inFrame.map(w => { const u = (w.box[2] - w.box[0]) / 80, x = (w.box[0] + w.box[2]) / 2; return [x - 30 * u, w.box[1], x + 30 * u, w.box[1] + 64 * u]; });
    const boxes = inFrame.map(w => onStage([w.box[0], w.box[1], w.box[2], w.feet[1]]));
    const walkerEls = inFrame.map(w => { const e = el('tag walker', tagHtml(w.num, w.name)); e.dataset.rbTag = w.id; return e; });
    const walkerTags = [], guards = [];
    for (const id of [...plans.keys()]) if (!walkersNow.some(w => w.id === id)) plans.delete(id);
    inFrame.forEach((w, i) => {
      const r = rectOf(walkerEls[i]), size = {width: r[2] - r[0], height: r[3] - r[1]};
      const standing = [...fixed, ...faces, ...figures];
      const live = {still: [...standing, ...boxes.filter((_, j) => j !== i)], tags: [...tags, ...walkerTags.filter(t => !t.hidden)]};
      const {place: ruled, feetAt} = seat(w, size, live);
      // The plan: the whole walk's tag was planned against the people at their stations. A drawing the plan keeps
      // the tag out of shows no tag, though the rule has a place for it there (the guard). A drawing the plan keeps
      // the tag on its side in has the tag in that side's place, though the rule would move it (sticky sides).
      const plan = planOf(w, size, {still: standing, tags}), side = plan ? plan.sides[w.n] : ruled ? ruled.side : null;
      const at = !ruled || side === null ? null : ruled.side === side ? ruled : seat(w, size, live, side).place;
      const held = Boolean(ruled && side === null), kept = at && at !== ruled ? (plan.why[w.n] ?? 'hold') : null;
      if (plan) guards.push({id: w.id, n: w.n, free: plan.free, shown: plan.shown, sides: plan.sides, why: plan.why, at: plan.at, ruledAt: plan.ruledAt, station: plan.station, ruled: plan.ruled, anchored: plan.anchored, differs: inFrame.length === 1 && (plan.free[w.n] !== Boolean(ruled) || (side !== null && !at))});
      if (at) {
        walkerEls[i].style.display = '';
        walkerEls[i].style.left = px(at.x);
        walkerEls[i].style.top = px(at.y);
        walkerTags.push({id: w.id, box: [at.x, at.y, at.x + size.width, at.y + size.height], where: at.where, side: at.side, kept, why: null, far: at.far, moved: at.y - feetAt, hidden: false, held: false, feetHidden: Boolean(w.hidden)});
      } else {
        // No place within reach, or the guard holds it back: the tag is not shown in this drawing. It cuts straight:
        // there is no fade.
        walkerEls[i].style.display = 'none';
        walkerTags.push({id: w.id, box: null, where: 'not shown', side: null, kept: false, why: held ? 'the guard' : 'no place', far: null, moved: null, hidden: true, held, feetHidden: Boolean(w.hidden)});
      }
    });
    // Press areas: a person's drawn figure, on the stage, clear of the room's controls, at least 44 by 44.
    // (Of a walker at the frame's edge only a sliver may show: their press area is then let in to 44 px.)
    const atLeast = box => {
      const out = box.slice();
      for (const [a, b, size] of [[0, 2, P.W], [1, 3, P.SH]]) {
        if (out[b] - out[a] >= 44) continue;
        const mid = Math.max(22, Math.min(size - 22, (out[a] + out[b]) / 2));
        out[a] = mid - 22;
        out[b] = mid + 22;
      }
      return out;
    };
    const press = [
      ...present.map(p => ({id: p.id, box: trimmed(onStage(p.b.figure), fixed)})),
      ...inFrame.map(w => ({id: w.id, walker: true, box: trimmed(atLeast(onStage(w.box)), fixed)})),
      ...chipBoxes.map(c => ({id: c.id, chip: true, box: c.press})),
    ];
    if (state.squares) for (const q of press) { const s = el('press', ''); Object.assign(s.style, {left: px(q.box[0]), top: px(q.box[1]), width: px(q.box[2] - q.box[0]), height: px(q.box[3] - q.box[1])}); }
    // What the checks ask: every tag whole on the stage, apart from every other, off every face and control.
    // (A station's tag stays where it is while a walker passes under it; a walker's own tag keeps off every head.)
    const shownWalkers = walkerTags.filter(t => !t.hidden), all = [...tags, ...shownWalkers], issues = [];
    for (const t of all) {
      if (t.box[0] < 0 || t.box[1] < 0 || t.box[2] > P.W || t.box[3] > P.SH) issues.push(`${t.id}: tag past the stage`);
      // (A walker's tag over the walker's own head touches the top of that head's box by the usual gap only.)
      for (const f of (shownWalkers.includes(t) ? [...faces, ...heads] : faces)) if (hit(t.box, f)) issues.push(`${t.id}: tag on a face`);
      if (shownWalkers.includes(t) && t.far > FAR + 1e-6) issues.push(`${t.id}: tag more than ${FAR} px from its person`);
      for (const [name, b] of chrome) if (hit(t.box, b)) issues.push(`${t.id}: tag on the ${name}`);
      for (const c of chipBoxes) if (hit(t.box, c.chip)) issues.push(`${t.id}: tag on a chip`);
    }
    for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) if (hit(all[i].box, all[j].box)) issues.push(`${all[i].id}/${all[j].id}: tags touch`);
    for (const c of chipBoxes) if (c.chip[0] < 0 || c.chip[2] > P.W || c.chip[3] > P.SH) issues.push(`${c.id}: chip past the stage`);
    for (let i = 0; i < chipBoxes.length; i += 1) for (let j = i + 1; j < chipBoxes.length; j += 1) if (hit(chipBoxes[i].chip, chipBoxes[j].chip)) issues.push('chips touch');
    for (const g of guards) if (g.differs) issues.push(`${g.id}: the tag's plan and its drawing differ`);
    if (!laid.inside) issues.push('a tag does not fit inside');
    if (!laid.apart) issues.push('tags touch (the rules)');
    for (const q of press) if (q.box[2] - q.box[0] < 43.99 || q.box[3] - q.box[1] < 43.99) issues.push(`${q.id}: press area under 44 px`);
    last = {pct: state.pct, tags, walkerTags, guards, chips: chipBoxes, press, issues};
  }

  build();
  return {
    set(patch) { Object.assign(state, patch); build(); },
    /** The people at their stations changed (someone left or came back): build the fixed part again. */
    rebuild: build,
    update(walkers) { walkersNow = walkers; place(); },
    measure: () => last,
    dispose() { ov.textContent = ''; plans.clear(); stationTagOf.clear(); },
  };
}
