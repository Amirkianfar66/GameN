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
//      CHANGED on 30 November 2026, the order the rule mends in (the order is in planTagSides):
//        - a short run the tag can sit out on the side it had is mended before any run that has to hide. Before, a
//          change of side that would have held was hidden, because one drawing the other way came right after it.
//          The reason: the chip came back mid-walk. (Accepted by the Lead, 30 November 2026, 06:17 UTC.)
//        - a long move with no rest (rule 5) that can go straight to the other side goes before a short run has to
//          hide. Before, the short run beside such a move was hidden first, and the walker was in view with no tag.
//          The reason: a walker in view has a tag (rule 8). (The Motion builder's change, made with rule 8;
//          accepted by the Lead, 30 November 2026, 08:18 UTC.)
//   5. One move, not two (the Lead, 19 November 2026, 16:11 UTC): a move of more than TAG_LONG_MOVE px, whether the
//      tag passes between the station's own and the walker's or changes side, is followed by at least a second on
//      that side. If the plan would leave that side sooner, the tag goes straight to the side it takes next, if that
//      side has a place for those drawings; if neither side holds, it hides, under the same guard.
//   6. The Lead's rulings of 30 November 2026, made on Room A's view D, where the tags were counted against each
//      walker's own drawn pixels (they go into every view of the room):
//        (a) a person who stands up has the walker's tag from the rise's first drawing to the settle's last, in
//            place of the station's tag (the page's director says who is walking; the tags' box follows the head up);
//        (b) a station's tag hides while a walker's head is under it, under the same half-second guard, and comes
//            back as soon as the head is clear (the board's list is the text alternative). This is another person's
//            station tag: a walker's own station tag is still never held back at the walk's end;
//        (c) where the tag has no place under the feet (the feet are under the stage's foot, or nearer to it than a
//            tag may go), its first place is over the head, as it is when the feet are hidden;
//        (d) a tag at the feet is placed by the drawn feet: its top is the usual gap below the walker's lowest drawn
//            pixel in that drawing. The guard, the sticky sides and the one-move rule run on those places.
//      A walker comes with the lowest drawn pixel and the head's box of each drawing (walker.low, walker.head: the
//      page's director works them out from the drawing's skeleton).
//   7. The Lead's rulings of 30 November 2026, later that day (03:12 and 03:36 UTC), on view D's second review:
//        - the even move: a tag at the feet follows the feet's own point, its top the usual gap under the lowest
//          drawn pixel of the whole stride around the drawing, so it never steps from boot to boot and never comes
//          over a drawn pixel; the 30 px are counted from the stride's lowest pixel. A tag over the head has its
//          bottom the usual gap above the highest drawn pixel of the head over the stride. (The page's director
//          works both out: walker.low, and walker.box's top.)
//        - the frame's edge: a walker's tag shows only once the walker's feet are drawn on the stage
//          (walker.feetOn); until then, and after, the walker has the out-of-view chip. The two swap in the same
//          drawing. A tag at the feet goes by the part of the walker that is on the stage (walker.feetX). The view's
//          own out-of-view person has the chip in every drawing of a visit in which their tag does not show (so it
//          was ruled then; rule 8 ends it: the chip shows only out of the frame and at its edge). A chip's place
//          under "You" is its walker's for the whole visit, shown or not, so no plan changes when a chip does.
//          (The Motion builder's reading of that ruling for a tag over the head, accepted by the Lead in rule 9;
//          made on view A, where the person
//          out of view walks in close to the camera with the feet too low for a tag: a tag over the head goes by the
//          head. It has a place on that side only once half the head's width is between the stage's two sides
//          (walker.head). Until then, and after, the chip stays. Without this the tag stood beside the frame's edge
//          with no head under it, over whoever stands there.)
//        - a walker's tag may take the place of a station's tag while that tag is hidden for that walker; the
//          station's tag is back only when its place is clear of the walker's head, drawing and tag.
//        - (b), again: a station's tag hides when any pixel of a walker's face is under it, or 1% or more of the
//          walker's head, hair included (walker.face, walker.headRows, walker.headArea). Hair under the tag's edge
//          below 1% does not hide it.
//        - (e): a station's tag also hides while a walker's drawing lies under a tenth or more of the tag
//          (walker.rows: the drawing's outline as the view shows it; the deck's shadow does not count). The same
//          guard and the same cut as (b).
//   8. The Lead's ruling of 30 November 2026, 06:17 UTC, on view D's third review: a walker in view has a tag.
//        - "Out of view" shows only while the walker is out of the frame, or at the frame's edge: the feet not on
//          the stage yet (or, for a tag over the head, the head not on it). Next to those drawings the chip stays
//          while the guard still holds the tag back, so the two swap in the same drawing. It never shows in the
//          middle of a visit, not for the view's own out-of-view person either.
//        - The reach scales with the text's size: FAR px at 100%, twice that at 200% (the tags double too).
//        - Where every place of the walker's own is still taken, the walker's tag takes the place of the nearest
//          station tag (nearest to the walker's drawn figure; the first whose place it can take). That station tag
//          hides for it, under the guard, and is back as in 7: when its place is clear of the walker's head, drawing
//          and tag. A walker's name comes before a seated person's.
//        - If there is still no place, the walker has neither tag nor chip in that drawing: the checks report it.
//   9. The Lead's rulings of 30 November 2026, 08:18 UTC, on what was built with rule 8:
//        - accepted as built: a tag over the head goes by the head (7); a tag keeps its place while that place is
//          free (5, in planTagSides), where free is the rule's own test for a place: clear of the room's controls,
//          of every seated person's face and figure, of every station tag that shows and of the walker's own
//          drawing, within the reach, and on the stage above its foot limit; the chip in the drawings right beside
//          the frame's edge while the guard still holds the tag back, as part of the hand-over only (8); the order
//          the side rule mends in (4); and the bar for a move on one side, which grows with the text as the reach
//          does (TAG_MOVE at 100%).
//        - a place once taken stays taken. Once a walker's tag has taken a station tag's place (8), that tag
//          stays hidden while the walker's tag stands there, even when a place of the walker's own comes free. It
//          comes back when the walker's tag leaves: when it has moved more than TAKEN_LEAVE px from where it last
//          stood on that place, or has no place there any more. (Before, a head that bobbed a fifth of a px at the
//          food unit took the same place three times in one visit.)
import {layoutTags} from './tag-layout.mjs';

const px = n => `${+(+n).toFixed(2)}px`;
/** The accepted layout's numbers as the room page passes them (px): the panel's inset, the space between tags, the lift above the feet, the floor above the stage's foot. */
const PAD = 4, GAP = 2, LIFT = 2, FOOT_CLEAR = 34;
export const OVERLAY_RULES = Object.freeze({pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR});
/** The most a tag at a station is nudged from its place at the feet before the accepted layout's own place stands (px). */
export const NUDGE = 6;
/** The farthest a walker's tag may be from the walker's own drawn box (px): past that it is not shown. */
export const FAR = 30;
/** FAR is the reach at 100% text. It scales with the text's size (the Lead, 30 November 2026): 60 px at 200%. */
export const reachAt = pct => (FAR * pct) / 100;
/** A walker's tag has left a station tag's place that it took when it has moved more than this (px) from where it last stood on it: a nudge. */
export const TAKEN_LEAVE = NUDGE;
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
/** (e) A station's tag hides while this share of it, or more, has a walker's drawing under it. */
export const TAG_COVER = 0.1;
/** (b) A station's tag hides when this share of a walker's head, or more, is under it (or any pixel of the face). */
export const HEAD_COVER = 0.01;
/**
 * What the page knows of a drawing is rows measured from pixels, each rounded out; the tags are placed to a fraction
 * of a px. A row is taken this much wider to each side (px), and half of it higher and lower, so that the page never
 * counts less under a tag than is drawn there.
 */
const EDGE = 1;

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
 * heldOutside: the tag is on before the list's first drawing and after its last (a station's own tag, over someone
 * else's visit): a run with the tag on at either end of the list has then been held all along, and is never short.
 */
export function guardTag(free, drawingMs, holdMs = TAG_HOLD_MS, {heldOutside = false} = {}) {
  const need = Math.max(1, Math.ceil(holdMs / drawingMs - 1e-6)), shown = free.map(Boolean), n = shown.length;
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < n && !changed;) {
      let j = i;
      while (j + 1 < n && shown[j + 1] === shown[i]) j += 1;
      if (j - i + 1 < need && !(i === 0 && j === n - 1) && !(heldOutside && shown[i] && (i === 0 || j === n - 1))) {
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
 *     (Short runs that can be sat out on a side are mended before any that has to hide: a change of side that holds
 *     for half a second once the short runs after it are sat out is a change that holds. And a long move with no
 *     rest that can go straight to the other side goes before a short run has to hide: the short run beside it is
 *     then often part of a long stay. The order is in the function.)
 *     A side that goes on from the station's own tag, or into it, in the same place, has been held all along.
 *   - One move, not two: a run entered by a move of more than TAG_LONG_MOVE px (from the station's tag, or by a
 *     change of side) lasts at least restMs, or goes on into the station's own tag with no move (TAG_MOVE px or
 *     less). Otherwise the tag goes straight to the other side for those drawings, if that side has a place in each
 *     and the tag then has its rest there; if not, it is not shown in them. (Where the tag is on that other side
 *     already and the side has a place in the first of those drawings only, the tag keeps its place while it is
 *     free and is not shown from the first drawing where it is not: so a walker who leaves by the frame's edge
 *     keeps the tag over the head until the head is off the stage.)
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
    const short = run => run.side !== null && run.to - run.from + 1 < need && runs.length > 1
      && !(run.from === 0 && same(px(0, 'station', run.side))) && !(run.to === n - 1 && same(px(n, run.side, 'station')));
    const every = (run, side) => { for (let i = run.from; i <= run.to; i += 1) if (!has(i, side)) return false; return true; };
    // What is mended, one run a turn, in this order (each only where the ones before find nothing):
    //   1. a short run the tag can sit out on the side it had before (one drawing the other way in the middle of a
    //      long stay does not break the stay);
    //   2. a short run at a stretch's start that can go straight to the side after;
    //   3. a long move with no rest that can go straight to the other side, or keep its place there for a while;
    //   4. a short run that has to hide;
    //   5. a long move with no rest that has to hide.
    // So a tag is not hidden for a change of side that would have held (1 before 4), nor for a short run beside a
    // long move that is itself about to go: once that move has gone to the other side, the short run next to it is
    // often no short run at all (3 before 4).
    const shorts = runs.map((run, q) => q).filter(q => short(runs[q])), rests = runs.map((run, q) => q).filter(q => restless(runs[q], sides));
    const sits = q => q > 0 && runs[q - 1].side !== null && every(runs[q], runs[q - 1].side);
    const starts = q => (q === 0 || runs[q - 1].side === null) && q < runs.length - 1 && runs[q + 1].side !== null && every(runs[q], runs[q + 1].side);
    /** Where a long move with no rest goes: {to, kept}. to: the other side, or null where it can only hide; kept: the first drawing of the run that is not shown. */
    const rested = q => {
      const run = runs[q], before = q > 0 ? runs[q - 1].side : null, o = other(run.side);
      if (every(run, o)) {
        // Straight to the other side: only if the tag then has its rest there.
        const tried = sides.slice();
        for (let i = run.from; i <= run.to; i += 1) tried[i] = o;
        return restless(runsOf(tried).find(r => r.from <= run.from && r.to >= run.to), tried) ? {to: null, kept: run.from} : {to: o, kept: run.to + 1};
      }
      // The tag is on the other side already and that side has no place in every drawing of the run: it keeps its
      // place while that place is free, and is not shown from the first drawing where it is not (no move at all).
      let kept = run.from;
      if (before === o) while (kept <= run.to && has(kept, o)) kept += 1;
      return {to: kept > run.from ? o : null, kept};
    };
    let k = -1, mend = null;
    const sat = shorts.find(sits), started = sat === undefined ? shorts.find(starts) : undefined, gone = sat === undefined && started === undefined ? rests.find(q => rested(q).to !== null) : undefined;
    if (sat !== undefined) { k = sat; mend = {to: runs[k - 1].side, kept: runs[k].to + 1}; }
    else if (started !== undefined) { k = started; mend = {to: runs[k + 1].side, kept: runs[k].to + 1}; }
    else if (gone !== undefined) { k = gone; mend = rested(k); reason = 'rest'; }
    else if (shorts.length) { k = shorts[0]; mend = {to: null, kept: runs[k].from}; }
    else if (rests.length) { k = rests[0]; mend = rested(k); reason = 'rest'; }
    if (k >= 0) {
      const run = runs[k];
      for (let i = run.from; i <= run.to; i += 1) { sides[i] = i < mend.kept ? mend.to : null; set[i] = reason; }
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
/** A walker's head as boxes: its outline's rows where they are given, or its one box; none for a walker out of the frame. */
const headOf = w => (w && w.box ? (w.headRows ?? (w.head ? [w.head] : [])) : []);
/** How much of a box rows lie under (px, squared), each row taken gx wider to each side and gy higher and lower. */
export const coverOf = (rows, box, gx = 0, gy = 0) => {
  let area = 0;
  for (const r of rows) { const w = Math.min(box[2], r[2] + gx) - Math.max(box[0], r[0] - gx), h = Math.min(box[3], r[3] + gy) - Math.max(box[1], r[1] - gy); if (w > 0 && h > 0) area += w * h; }
  return area;
};
/**
 * (b) and (e): what of a walker is under a station's tag (box), in one drawing. s: the walker as the tags have them
 * ({box, head, headRows, face, headArea, rows, low}), or nothing. Returns 'face' (a pixel of the face is under the
 * tag), 'head' (1% or more of the head is, hair included), 'drawing' (the walker's drawing lies under a tenth or
 * more of the tag), or null.
 * A walker given without a face has any of the head count, as before these rulings; one given without rows (not
 * even null) has no rule for the drawing; rows null (the view has no measure of that drawing) has the tags' own box.
 */
export function underOf(s, box) {
  if (!s || !s.box) return null;
  const head = headOf(s);
  if (!s.face) { if (head.some(r => hit(r, box))) return 'head'; }
  else {
    if (s.face.some(r => hit([r[0] - EDGE / 2, r[1] - EDGE / 2, r[2] + EDGE / 2, r[3] + EDGE / 2], box))) return 'face';
    if (s.headArea > 0 && coverOf(head, box, EDGE / 2, 0) >= HEAD_COVER * s.headArea) return 'head';
  }
  if (s.rows === undefined) return null;
  const rows = s.rows ?? [[s.box[0], s.box[1], s.box[2], s.low ?? s.box[3]]];
  return coverOf(rows, box, EDGE, EDGE / 2) >= TAG_COVER * (box[2] - box[0]) * (box[3] - box[1]) ? 'drawing' : null;
}
const asBox = ([x0, y0, x1, y1]) => ({left: x0, top: y0, width: x1 - x0, height: y1 - y0});

/**
 * ov: the overlay element over the stage. stage: the stage element. P: the phone's scene ({W, SH}). you, away: the
 * viewer and the person out of view ({id, num, name}). people: [{id, num, name, boxes(), walking}] with a station
 * in this view; one who is walking has no tag at the station.
 * Returns {set({pct, squares}), rebuild(), update(walkers), measure(), dispose()}. walkers: [{id, num, name, box,
 * feet, low, head, headRows, face, headArea, rows, feetOn, feetX, hidden, n, visit}] with box the walker's figure on
 * the stage ([left, top, right, bottom]: its top is the head's highest drawn pixel over the stride) or null when
 * they are out of the frame; low: the lowest drawn pixel of the stride around the drawing (y on the stage); head: the
 * head's box, and headRows its outline as rows of boxes, top to bottom; face: the face's rows; headArea: the drawn
 * head's area; rows: the whole drawing's outline as rows of boxes (null: not measured); feetOn: the walker's feet
 * are drawn on the stage (false at the frame's edge: no tag yet); feetX: at the frame's edge, how far the feet that
 * are on the stage reach, left to right; hidden: the walker's feet are behind something nearer the camera. For the
 * guard: visit, the whole visit ahead of time, one item a drawing (as above, or null while the person's tag is
 * their station's), and n, the drawing that shows now. A walker given without them has no guard. (A walker given
 * without low or head is taken as before the rulings of 30 November: the feet's point, and the top of the box.)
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
    const tagEls = present.map(p => { const e = el('tag', tagHtml(p.num, p.name)); e.dataset.rbStationTag = p.id; return e; });
    const tagsIn = present.map((p, i) => { const r = rectOf(tagEls[i]); return {seat: p.id, at: {x: p.b.feet[0], bottom: p.b.figure[3] + 3 + 2}, width: r[2] - r[0], height: r[3] - r[1], self: false}; });
    stations = {chrome, present, faces, figures, tagEls, tagsIn, youBox: rectOf(youEl)};
    place();
  }

  /**
   * The chips' places under "You", one under another, by their numbers: the view's own out-of-view person, and each
   * walker who may be out of view in some drawing of the visit. A place is its person's for the whole visit, and
   * counts as taken whether its chip shows or not: place() settles which show, once the tags are placed.
   */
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
      boxes.push({id: who.id, el: chip, shown: true, chip: r, press: [r[0], mid - tall / 2, r[2], mid + tall / 2]});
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
  /**
   * Whether a walker's head is on the stage, for a tag over it: half its box's width, or more, between the stage's
   * two sides. (A walker with no head given is taken as on it.)
   */
  const headIn = w => !w.head || Math.min(P.W, w.head[2]) - Math.max(0, w.head[0]) >= (w.head[2] - w.head[0]) / 2 - 1e-9;
  /** How far a walker's tag may be from the walker's own drawn box, px, at the text's size as it is now. */
  const reach = () => reachAt(state.pct);

  function seat(w, {width, height}, around, only = null) {
    const R = {pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR};
    // The walker's own drawing, as something in their own tag's way: the tags' box, down to the lowest drawn pixel.
    // (Where the feet are hidden behind something nearer, nothing of the walker shows below the feet's point, and
    // the box ends there, as it did before the rulings of 30 November.)
    // (The even move: low is the lowest drawn pixel of the stride around the drawing, and the box's top the head's
    // highest, so the tag follows the feet's own point, or the head, and not each boot or each bob.)
    const low = w.low ?? w.feet[1] + 3;
    const body = onStage([w.box[0], w.box[1], w.box[2], w.hidden ? Math.min(low, w.feet[1]) : low]);
    // The tag is centred on the feet's own point. At the frame's edge it goes by the part of the walker that is on
    // the stage: the point is kept within the reach of the feet that are on it.
    const point = w.feetX ? Math.max(w.feetX[0], Math.min(w.feetX[1], w.feet[0])) : Math.max(0, Math.min(P.W, w.feet[0]));
    const left = Math.max(R.pad, Math.min(P.W - R.pad - width, point - width / 2));
    const lo = R.pad, hi = Math.max(R.pad, P.SH - R.pad - height);
    //   At the feet (d): the tag's top is the usual gap below the lowest drawn pixel. A walker close to the camera
    // has their feet under the stage's foot, or nearer to it than a tag may go (the layout's floor: footClear above
    // the stage's foot, and whole on the stage). The tag then has no place under the feet (c): its first place is
    // over the head, as it is when the feet are hidden.
    const under = low + R.gap, feetFit = under >= lo - 1e-9 && under <= Math.min(hi, P.SH - R.footClear) + 1e-9, feetAt = feetFit ? under : null;
    if (only === 'below' && !feetFit) return {place: null, feetAt, body};
    // Over the head: centred on the walker, the usual gap above the top of their box.
    const headAt = body[1] - R.gap - height;
    const first = (only ? only === 'above' : w.hidden || !feetFit) ? {where: 'head', top: headAt, own: body} : {where: 'feet', top: feetAt, own: body};
    // Which side of its person a place is on: by the tag's middle against the middle of the person's box.
    const sideOf = y => (y + height / 2 > (body[1] + body[3]) / 2 ? 'below' : 'above');
    // (The walker's own drawing keeps the usual gap from its tag at every place, as it does at the first: the tag is
    // never nearer than that to a drawn pixel of its own person.)
    const taken = [...around.still.map(q => ({box: q, g: 0})), {box: first.own, g: R.gap}, ...around.tags.map(t => ({box: t.box, g: R.gap}))];
    const free = (x, y) => x >= R.pad - 1e-9 && y >= R.pad - 1e-9 && x + width <= P.W - R.pad + 1e-9 && y + height <= P.SH - R.pad + 1e-9
      && taken.every(o => !(x < o.box[2] + o.g && o.box[0] < x + width + o.g && y < o.box[3] + o.g && o.box[1] < y + height + o.g));
    // How far a place is from the walker's own drawn box (0 where they touch or overlap).
    const far = (x, y) => Math.hypot(Math.max(body[0] - (x + width), x - body[2], 0), Math.max(body[1] - (y + height), y - body[3], 0));
    let at = null;
    if (free(left, first.top) && far(left, first.top) <= reach() + 1e-9) at = {x: left, y: first.top, where: first.where};
    if (!at) {
      // The same small nudge a standing person's tag has: the smallest move, to any side, that clears what is in the way.
      const moves = taken.filter(o => left < o.box[2] + o.g && o.box[0] < left + width + o.g && first.top < o.box[3] + o.g && o.box[1] < first.top + height + o.g)
        .flatMap(o => [[0, o.box[3] + o.g - first.top], [0, o.box[1] - o.g - height - first.top], [o.box[0] - o.g - width - left, 0], [o.box[2] + o.g - left, 0]])
        .filter(([dx, dy]) => Math.hypot(dx, dy) <= NUDGE && free(left + dx, first.top + dy) && far(left + dx, first.top + dy) <= reach() + 1e-9).sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
      if (moves.length) at = {x: left + moves[0][0], y: first.top + moves[0][1], where: `${first.where}, nudged`};
    }
    if (!at) {
      // The accepted place: the nearest free one above or below, in the tag's own column, and no farther than the reach.
      const column = taken.filter(o => left < o.box[2] + o.g && o.box[0] < left + width + o.g);
      const places = column.flatMap(o => [o.box[1] - o.g - height, o.box[3] + o.g]).filter(c => c >= lo - 1e-9 && c <= hi + 1e-9 && free(left, c) && far(left, c) <= reach() + 1e-9 && (!only || sideOf(c) === only));
      if (places.length) at = {x: left, y: places.reduce((best, c) => (Math.abs(c - first.top) < Math.abs(best - first.top) ? c : best)), where: 'the accepted place'};
    }
    if (at && only && sideOf(at.y) !== only) at = null;
    // At the frame's edge a tag over the head goes by the head: no place on that side until the head is on the stage.
    if (at && sideOf(at.y) === 'above' && !headIn(w)) at = null;
    return {place: at ? {...at, side: sideOf(at.y), far: far(at.x, at.y)} : null, feetAt, body};
  }

  /**
   * The plan for a walker's whole visit. It rests on the people at their stations and the room's controls as they
   * are now, and is made again when any of them changes (the text's size, who is at a station).
   * w: the walker, with the whole visit. size: the walker's tag. around: {still: boxes in its way}. tags: the
   * station tags as they are laid out ([{id, box}]).
   *   under, hidden: for each station tag, in the order given, drawing by drawing: what of the walker is under it
   *     (underOf: 'face', 'head', 'drawing'; or 'tag', the walker's own tag; or null), and whether the tag is hidden once the half-second guard has
   *     been over it (every drawing with something under it, and as many more as keep the tag from being off, or
   *     back on, for under half a second; the tag is on before the visit and after it).
   *   free, sides, shown, why, at, ruledAt, ruled, anchored: the walker's own tag. For each drawing, whether the rule
   *     has a place for it (free), the side of its person it is on once sticky sides, the one-move rule and the
   *     guard have been over it (sides: 'above', 'below', or null where it is not shown), and whether it shows
   *     (shown); all null where the person's tag is their station's. Each unbroken run of walking drawings is one
   *     walk. A station's tag that is hidden for this walker in a drawing is not in the walker's own tag's way in
   *     that drawing: the walker's tag may take its place. And the station's tag is back only in a drawing where
   *     its place is clear of the walker's tag too (under: 'tag' while it is not).
   *   took: for each drawing, the id of the station tag whose place the walker's tag took for want of any other
   *     (rule 8), or null. That tag hides for it from that drawing, under the guard, and stays hidden while the
   *     walker's tag stands there (rule 9).
   *   chip: for each drawing, whether the walker has the out-of-view chip in it (rule 8): where the tag does not
   *     show and the walker is out of the frame, or at the frame's edge (the feet not on the stage; or no place
   *     and the head not on it); and in the drawings right beside those in which the guard still holds the tag
   *     back. Never in the middle of a visit, whoever the walker is.
   */
  function planOf(w, size, around, tags) {
    if (!Array.isArray(w.visit) || !Number.isInteger(w.n)) return null;
    const station = stationTagOf.get(w.id) ?? null;
    const sig = JSON.stringify([size, state.pct, around.still, tags.map(t => [t.id, t.box]), station]);
    let plan = plans.get(w.id);
    if (!plan || plan.visit !== w.visit || plan.sig !== sig) {
      const frame = [0, 0, P.W, P.SH], n = w.visit.length;
      // (b), (e): what of the walker is under each station's tag, and the tag's hides under the guard.
      const under = tags.map(t => w.visit.map(s => underOf(s, t.box)));
      const guarded = () => under.map(u => (u.some(Boolean) ? guardTag(u.map(q => !q), drawingMs, TAG_HOLD_MS, {heldOutside: true}).map(on => !on) : u.map(() => false)));
      let hidden = guarded();
      const seatable = i => { const q = w.visit[i]; return Boolean(q && q.box && hit(q.box, frame) && q.feetOn !== false); };
      // The rule's place for the walker's tag in a drawing, with every station tag that shows in it in the way but one.
      // (Remembered by the drawing and by which station tags are out of the way: the plan asks for the same place often.)
      const seated = new Map();
      const seatAt = (i, but = -1) => {
        const key = `${i}|${tags.map((_, j) => (j === but || hidden[j][i] ? 1 : 0)).join('')}`;
        if (!seated.has(key)) seated.set(key, seat(w.visit[i], size, {still: around.still, tags: tags.filter((_, j) => j !== but && !hidden[j][i])}).place);
        return seated.get(key);
      };
      const meets = (t, q) => t.box[0] < q.x + size.width + GAP && q.x < t.box[2] + GAP && t.box[1] < q.y + size.height + GAP && q.y < t.box[3] + GAP;
      // How far a station's tag is from the walker's drawn figure in a drawing (0 where they meet).
      const off = (i, t) => { const b = onStage(w.visit[i].box); return Math.hypot(Math.max(b[0] - t.box[2], t.box[0] - b[2], 0), Math.max(b[1] - t.box[3], t.box[1] - b[3], 0)); };
      // The station tag whose place the walker's tag took in a drawing for want of any other (its id), for whoever checks.
      const took = w.visit.map(() => null);
      // Where the walker's tag last stood on the place of station tag k, in the run of drawings that tag has been
      // hidden for up to drawing i; null where the walker's tag did not take that place in the run (rule 9).
      const stoodOn = (k, i) => {
        let last = null, taken = false;
        for (let m = i; m >= 0 && hidden[k][m]; m -= 1) {
          if (took[m] === tags[k].id) taken = true;
          if (last === null && seatable(m)) { const q = seatAt(m, k); if (q && (took[m] === tags[k].id || meets(tags[k], q))) last = q; }
        }
        return taken ? last : null;
      };
      for (let turn = 0; turn < 2 * (tags.length + 1) * n + 8; turn += 1) {
        let changed = false;
        // A station's tag is back only when its place is clear of the walker's tag too. In the drawing a hidden tag
        // would come back in: if the walker's own tag, placed by the rule with that place still free, would be on it,
        // the station's tag stays hidden for that drawing (under: 'tag'); and so on, until the walker's tag has gone.
        tags.forEach((t, k) => {
          for (let i = 1; i < n; i += 1) {
            if (hidden[k][i] || !hidden[k][i - 1] || !seatable(i)) continue;
            const q = seatAt(i, k);
            if (!q) continue;
            if (meets(t, q)) { under[k][i] = 'tag'; changed = true; continue; }
            // A place once taken stays taken (rule 9): the station's tag is back only when the walker's tag has left.
            const stood = stoodOn(k, i - 1);
            if (stood && Math.hypot(q.x - stood.x, q.y - stood.y) <= TAKEN_LEAVE + 1e-9) { under[k][i] = 'tag'; changed = true; }
          }
        });
        if (changed) { hidden = guarded(); continue; }
        // A walker in view has a tag (rule 8). Where every place of the walker's own is taken, the tag takes the
        // place of the nearest station tag: that tag hides for it (under: 'tag'), under the guard. One drawing at a
        // time, the earliest first: the guard's half second often frees the drawings next to it.
        for (let i = 0; i < n && !changed; i += 1) {
          if (!seatable(i) || seatAt(i)) continue;
          const order = tags.map((t, k) => k).filter(k => !hidden[k][i]).sort((a, b) => off(i, tags[a]) - off(i, tags[b]));
          const k = order.find(j => seatAt(i, j));
          if (k !== undefined) { under[k][i] = 'tag'; took[i] = tags[k].id; changed = true; }
        }
        if (!changed) break;
        hidden = guarded();
      }
      // What is in the walker's own tag's way in a drawing: every station tag that shows in it.
      const inWay = new Map();
      const aroundAt = i => { if (!inWay.has(i)) inWay.set(i, {still: around.still, tags: tags.filter((_, k) => !hidden[k][i])}); return inWay.get(i); };
      // The rule has a place only for a walker in the frame whose feet are drawn on the stage (the frame's edge).
      const seats = w.visit.map((s, i) => (s ? (s.box && hit(s.box, frame) && s.feetOn !== false ? seat(s, size, aroundAt(i)).place : null) : undefined));
      const free = seats.map(q => (q === undefined ? null : Boolean(q))), sides = free.map(() => null), anchored = [];
      // A place on a side: the rule's own where the rule is on that side, or that side's own.
      const others = new Map();
      const on = (i, side) => {
        if (seats[i] && seats[i].side === side) return seats[i];
        const key = `${i}|${side}`;
        if (!others.has(key)) others.set(key, seat(w.visit[i], size, aroundAt(i), side).place);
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
          // (A walk now runs from the rise's first drawing to the settle's last: it starts from the station's own tag and ends at it.)
          if (side === 'station') return station && (k === 0 || k === length) ? [station[0], station[1]] : null;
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
      const shown = free.map((f, i) => (f === null ? null : sides[i] !== null));
      // The chip, where the tag does not show (rule 8): out of the frame; at the frame's edge (the feet not on the
      // stage, or no place and the head not on it); and, running on from those drawings with nothing between, while
      // the guard holds back a tag the rule has a place for. Never in the middle of a visit.
      const out = i => { const q = w.visit[i]; return Boolean(q) && !(q.box && hit(q.box, frame)); };
      const edge = i => { const q = w.visit[i]; return Boolean(q) && (out(i) || q.feetOn === false || (!seats[i] && !headIn(q))); };
      const held = i => Boolean(w.visit[i]) && Boolean(seats[i]) && !shown[i];
      const chip = w.visit.map((s, i) => {
        if (!s || shown[i]) return false;
        if (edge(i)) return true;
        if (!held(i)) return false;
        let a = i, b = i;
        while (a > 0 && held(a - 1)) a -= 1;
        while (b < n - 1 && held(b + 1)) b += 1;
        return (a > 0 && edge(a - 1)) || (b < n - 1 && edge(b + 1));
      });
      plan = {visit: w.visit, sig, free, sides, why, at, ruledAt, station, shown, ruled: seats.map(q => (q === undefined ? null : q ? q.side : null)), anchored, under, hidden, chip, took, tagIds: tags.map(t => t.id)};
      plans.set(w.id, plan);
    }
    return plan;
  }

  /** Lays everything out for the walkers there are now. */
  function place() {
    const {chrome, present, faces, figures, tagEls, tagsIn} = stations;
    for (const e of ov.querySelectorAll('.tag.walker')) e.remove();
    const frame = [0, 0, P.W, P.SH];
    const inFrame = walkersNow.filter(w => w.box && hit(w.box, frame));
    // Out of view: the view's own (unless it is they who walk), and each walker who is out of the frame in some
    // drawing of the visit, or at its edge; by their numbers. Each has a place for the whole visit.
    const mayChip = w => Boolean(away && away.id === w.id) || !inFrame.includes(w) || (Array.isArray(w.visit) && w.visit.some(s => s && !(s.box && hit(s.box, frame))));
    const slots = [...(away && !walkersNow.some(w => w.id === away.id) ? [away] : []), ...walkersNow.filter(mayChip)].sort((a, b) => a.num - b.num);
    const chipBoxes = chips(slots);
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
    // Every walker's tag is made, to know its size; it shows only where it is placed, below.
    const walkerEls = new Map(walkersNow.map(w => { const e = el('tag walker', tagHtml(w.num, w.name)); e.dataset.rbTag = w.id; return [w.id, e]; }));
    const sizes = new Map([...walkerEls].map(([id, e]) => { const r = rectOf(e); e.style.display = 'none'; return [id, {width: r[2] - r[0], height: r[3] - r[1]}]; }));
    // The plans: each walker's whole visit, against the people at their stations and the room's controls.
    const standing = [...fixed, ...faces, ...figures];
    for (const id of [...plans.keys()]) if (!walkersNow.some(w => w.id === id)) plans.delete(id);
    const planBy = new Map(walkersNow.map(w => [w.id, planOf(w, sizes.get(w.id), {still: standing}, tags)]));
    // (b), (e) A station's tag hides while a walker's face, head or drawing is under it, under the guard: it cuts
    // straight, with no fade.
    const under = new Map(), hidePlans = [];
    for (const w of walkersNow) {
      const plan = planBy.get(w.id);
      tags.forEach((tag, k) => {
        const why = plan ? (plan.hidden[k][w.n] ? (plan.under[k][w.n] ?? 'guard') : null) : underOf(w, tag.box);
        if (why && !under.has(tag.id)) under.set(tag.id, {by: w.id, why});
        if (plan && plan.under[k].some(Boolean)) hidePlans.push({walker: w.id, tag: tag.id, n: w.n, under: plan.under[k].map(Boolean), why: plan.under[k], hidden: plan.hidden[k]});
      });
    }
    for (const tag of tags) {
      tag.hidden = under.has(tag.id);
      tag.under = under.get(tag.id)?.by ?? null;
      tag.why = under.get(tag.id)?.why ?? null;
      tagEls[tag.i].style.display = tag.hidden ? 'none' : '';
      tagEls[tag.i].style.left = px(tag.box[0]);
      tagEls[tag.i].style.top = px(tag.box[1]);
      stationTagOf.set(tag.id, tag.box.slice());
    }
    // Then whoever walks: the Lead's ruling of 19 November (see the head of this file). The same numbers and the same
    // keep-clear boxes as for the people at their stations: the controls, the chips, every face and every figure,
    // the walker's own among them, and the tags already placed.
    const heads = inFrame.flatMap(w => { if (w.head) return headOf(w); const u = (w.box[2] - w.box[0]) / 80, x = (w.box[0] + w.box[2]) / 2; return [[x - 30 * u, w.box[1], x + 30 * u, w.box[1] + 64 * u]]; });
    const boxes = inFrame.map(w => onStage([w.box[0], w.box[1], w.box[2], w.hidden ? w.feet[1] : (w.low ?? w.feet[1])]));
    const walkerTags = [], guards = [];
    inFrame.forEach((w, i) => {
      const size = sizes.get(w.id), e = walkerEls.get(w.id), plan = planBy.get(w.id);
      // A station's tag that is hidden for this walker is not in this walker's tag's way: its place may be taken.
      const given = tags.filter(t => t.hidden && t.under === w.id);
      const live = {still: [...standing, ...boxes.filter((_, j) => j !== i)], tags: [...tags.filter(t => !given.includes(t)), ...walkerTags.filter(t => !t.hidden)]};
      // At the frame's edge the walker has no tag until their feet are drawn on the stage: the chip stays.
      const {place: ruled, feetAt} = w.feetOn === false ? {place: null, feetAt: null} : seat(w, size, live);
      // The plan: the whole walk's tag was planned against the people at their stations. A drawing the plan keeps
      // the tag out of shows no tag, though the rule has a place for it there (the guard). A drawing the plan keeps
      // the tag on its side in has the tag in that side's place, though the rule would move it (sticky sides).
      const side = plan ? plan.sides[w.n] : ruled ? ruled.side : null;
      const at = !ruled || side === null ? null : ruled.side === side ? ruled : seat(w, size, live, side).place;
      const held = Boolean(ruled && side === null), kept = at && at !== ruled ? (plan.why[w.n] ?? 'hold') : null;
      if (plan) guards.push({id: w.id, n: w.n, free: plan.free, shown: plan.shown, sides: plan.sides, why: plan.why, at: plan.at, ruledAt: plan.ruledAt, station: plan.station, ruled: plan.ruled, anchored: plan.anchored, chip: plan.chip, took: plan.took, differs: inFrame.length === 1 && (plan.free[w.n] !== Boolean(ruled) || (side !== null && !at))});
      // What the checks read beside the tag: the drawing's own lowest pixel and its head's own top (the tag goes by
      // the stride's), and whether the walker's feet are drawn on the stage.
      const own = {low: w.low ?? null, lowOwn: w.lowOwn ?? w.low ?? null, headTop: w.box[1], headOwn: w.headOwn ?? (w.head ? w.head[1] : null), feetOn: w.feetOn !== false, headOn: headIn(w), feetHidden: Boolean(w.hidden), feetLow: feetAt === null};
      if (at) {
        e.style.display = '';
        e.style.left = px(at.x);
        e.style.top = px(at.y);
        const box = [at.x, at.y, at.x + size.width, at.y + size.height];
        walkerTags.push({id: w.id, box, where: at.where, side: at.side, kept, why: null, far: at.far, moved: feetAt === null ? null : at.y - feetAt, hidden: false, held: false, inPlaceOf: given.filter(t => t.box[0] < box[2] + GAP && box[0] < t.box[2] + GAP && t.box[1] < box[3] + GAP && box[1] < t.box[3] + GAP).map(t => t.id), ...own});
      } else {
        // No place within reach, the guard holds it back, or the feet are not on the stage yet: the tag is not
        // shown in this drawing. It cuts straight: there is no fade.
        // (The head is not on the stage: the walker is at the frame's edge, with no place for the tag yet.)
        walkerTags.push({id: w.id, box: null, where: 'not shown', side: null, kept: false, why: held ? 'the guard' : w.feetOn === false ? 'the feet are not on the stage' : !own.headOn ? 'the head is not on the stage' : 'no place', far: null, moved: null, hidden: true, held, inPlaceOf: [], ...own});
      }
    });
    // The chips: a walker has the chip exactly where the plan gives one and the tag does not show, so the two swap
    // in the same drawing. (With no plan: while the walker is out of the frame.)
    for (const c of chipBoxes) {
      const w = walkersNow.find(q => q.id === c.id);
      if (w) {
        const tag = walkerTags.find(t => t.id === w.id), plan = planBy.get(w.id);
        c.shown = !(tag && !tag.hidden) && (plan ? plan.chip[w.n] : !inFrame.includes(w));
      }
      c.el.style.display = c.shown ? '' : 'none';
    }
    const shownChips = chipBoxes.filter(c => c.shown);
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
      ...shownChips.map(c => ({id: c.id, chip: true, box: c.press})),
    ];
    if (state.squares) for (const q of press) { const s = el('press', ''); Object.assign(s.style, {left: px(q.box[0]), top: px(q.box[1]), width: px(q.box[2] - q.box[0]), height: px(q.box[3] - q.box[1])}); }
    // What the checks ask: every tag whole on the stage, apart from every other, off every face and control.
    // (A station's tag hides while a walker's face, head or drawing is under it; a walker's own tag keeps off every head.)
    const shownTags = tags.filter(t => !t.hidden), shownWalkers = walkerTags.filter(t => !t.hidden), all = [...shownTags, ...shownWalkers], issues = [];
    for (const t of shownTags) for (const w of inFrame) { const why = underOf(w, t.box); if (why) issues.push(`${t.id}: tag over a walker's ${why}`); }
    for (const t of all) {
      if (t.box[0] < 0 || t.box[1] < 0 || t.box[2] > P.W || t.box[3] > P.SH) issues.push(`${t.id}: tag past the stage`);
      // (A walker's tag over the walker's own head touches the top of that head's box by the usual gap only.)
      for (const f of (shownWalkers.includes(t) ? [...faces, ...heads] : faces)) if (hit(t.box, f)) issues.push(`${t.id}: tag on a face`);
      if (shownWalkers.includes(t) && t.far > reach() + 1e-6) issues.push(`${t.id}: tag more than ${reach()} px from its person`);
      if (shownWalkers.includes(t) && !t.feetOn) issues.push(`${t.id}: tag before the feet are on the stage`);
      if (shownWalkers.includes(t) && t.side === 'above' && !t.headOn) issues.push(`${t.id}: tag over the head before the head is on the stage`);
      for (const [name, b] of chrome) if (hit(t.box, b)) issues.push(`${t.id}: tag on the ${name}`);
      for (const c of chipBoxes) if (hit(t.box, c.chip)) issues.push(`${t.id}: tag on a chip`);
    }
    for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) if (hit(all[i].box, all[j].box)) issues.push(`${all[i].id}/${all[j].id}: tags touch`);
    for (const c of shownChips) if (c.chip[0] < 0 || c.chip[2] > P.W || c.chip[3] > P.SH) issues.push(`${c.id}: chip past the stage`);
    for (let i = 0; i < chipBoxes.length; i += 1) for (let j = i + 1; j < chipBoxes.length; j += 1) if (hit(chipBoxes[i].chip, chipBoxes[j].chip)) issues.push('chips touch');
    for (const c of shownChips) if (shownWalkers.some(t => t.id === c.id)) issues.push(`${c.id}: a chip and a tag at once`);
    for (const g of guards) if (g.differs) issues.push(`${g.id}: the tag's plan and its drawing differ`);
    if (!laid.inside) issues.push('a tag does not fit inside');
    if (!laid.apart) issues.push('tags touch (the rules)');
    for (const q of press) if (q.box[2] - q.box[0] < 43.99 || q.box[3] - q.box[1] < 43.99) issues.push(`${q.id}: press area under 44 px`);
    last = {pct: state.pct, tags, walkerTags, guards, hides: hidePlans, chips: shownChips.map(c => ({id: c.id, chip: c.chip, press: c.press})), slots: chipBoxes.map(c => ({id: c.id, shown: c.shown, chip: c.chip})), press, issues};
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
