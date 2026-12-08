// What lies over the stage: the room's label and controls as the accepted room page has them (they are the Rooms
// builder's and Frontend's; here they only stand where they stand, so the tags keep clear of them), a name tag at
// each person's feet, laid out by the accepted tag rules (tag-layout.mjs, unchanged), a chip for whoever is out of
// view, and the press areas.
// A walker's tag follows them at their feet under the same rules, and their press area is their figure's box. When
// they leave the frame they have a chip like the out-of-view person's, until they come back.
// Room B, all five views: nothing here is in the repository.
//
// ROOM A GROUNDWORK COPY. One thing differs from Room B's file: the words on the room's own label and controls are
// passed in (words: {label, board, control}), where Room B's file has its own written in. And the layout's numbers
// are given out (OVERLAY_RULES), unchanged.
import {layoutTags} from './tag-layout.mjs';

const px = n => `${+(+n).toFixed(2)}px`;
/** The accepted layout's numbers as the room page passes them (px): the panel's inset, the space between tags, the lift above the feet, the floor above the stage's foot. */
const PAD = 4, GAP = 2, LIFT = 2, FOOT_CLEAR = 34;
export const OVERLAY_RULES = Object.freeze({pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR});
/** The most a tag at a station is nudged from its place at the feet before the accepted layout's own place stands (px). */
export const NUDGE = 6;
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const asBox = ([x0, y0, x1, y1]) => ({left: x0, top: y0, width: x1 - x0, height: y1 - y0});

/**
 * ov: the overlay element over the stage. stage: the stage element. P: the phone's scene ({W, SH}). you, away: the
 * viewer and the person out of view ({id, num, name}). people: [{id, num, name, boxes(), walking}] with a station
 * in this view; one who is walking has no tag at the station.
 * Returns {set({pct, squares}), rebuild(), update(walkers), measure(), dispose()}. walkers: [{id, num, name, box,
 * feet}] with box the walker's figure on the stage ([left, top, right, bottom]) or null when they are out of the
 * frame.
 */
export function mountOverlay({ov, stage, P, you, away, people, words = {label: 'ROOM B', board: 'Other rooms on the Board', control: 'Windows · 2'}}) {
  const state = {pct: 100, squares: false};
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
    for (const tag of tags) { tagEls[tag.i].style.left = px(tag.box[0]); tagEls[tag.i].style.top = px(tag.box[1]); }
    // Then whoever walks. The same numbers and the same keep-clear boxes (the controls, the chips, every face and
    // every figure, the walker's own among them, and the tags already placed), with one difference from the layout
    // for the people at their stations: where the place at the feet is taken, a walker's tag goes to the nearest
    // free place, above or below. (The accepted layout tries above first, which for a figure is over its head: a
    // tag that follows someone would leap from their feet to their head and back.)
    //   A walker close to the camera has their feet under the frame's foot. The layout's first rule then holds the
    // tag footClear above the frame's foot, over the walker's own legs: so a walker's own figure, as something in
    // their own tag's way, ends where their tag wants to be.
    const heads = inFrame.map(w => { const u = (w.box[2] - w.box[0]) / 80, x = (w.box[0] + w.box[2]) / 2; return [x - 30 * u, w.box[1], x + 30 * u, w.box[1] + 64 * u]; });
    const boxes = inFrame.map(w => onStage([w.box[0], w.box[1], w.box[2], w.feet[1]]));
    const R = {pad: PAD, gap: GAP, lift: LIFT, footClear: FOOT_CLEAR};
    const walkerEls = inFrame.map(w => { const e = el('tag walker', tagHtml(w.num, w.name)); e.dataset.rbTag = w.id; return e; });
    const walkerTags = [];
    let fits = true;
    inFrame.forEach((w, i) => {
      const r = rectOf(walkerEls[i]), width = r[2] - r[0], height = r[3] - r[1];
      const left = Math.max(R.pad, Math.min(P.W - R.pad - width, Math.max(0, Math.min(P.W, w.feet[0])) - width / 2));
      const lo = R.pad, hi = Math.max(R.pad, P.SH - R.pad - height);
      const want = Math.max(lo, Math.min(hi, P.SH - R.footClear, Math.min(P.SH, w.feet[1]) + 3));
      const own = [boxes[i][0], boxes[i][1], boxes[i][2], Math.min(boxes[i][3], want)];
      const inWay = [...[...fixed, ...faces, ...figures, ...boxes.filter((_, j) => j !== i), own].map(q => ({box: q, g: 0})), ...[...tags, ...walkerTags].map(t => ({box: t.box, g: R.gap}))]
        .filter(o => left < o.box[2] + R.gap && o.box[0] < left + width + R.gap);
      const free = top => inWay.every(o => !(left < o.box[2] + o.g && o.box[0] < left + width + o.g && top < o.box[3] + o.g && o.box[1] < top + height + o.g));
      let top = want;
      if (!free(top)) {
        const places = inWay.flatMap(o => [o.box[1] - o.g - height, o.box[3] + o.g]).filter(c => c >= lo - 1e-9 && c <= hi + 1e-9 && free(c));
        if (places.length) top = places.reduce((best, c) => (Math.abs(c - want) < Math.abs(best - want) ? c : best));
        else fits = false;
      }
      walkerEls[i].style.left = px(left);
      walkerEls[i].style.top = px(top);
      walkerTags.push({id: w.id, box: [left, top, left + width, top + height], moved: top - want});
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
    const all = [...tags, ...walkerTags], issues = [];
    for (const t of all) {
      if (t.box[0] < 0 || t.box[1] < 0 || t.box[2] > P.W || t.box[3] > P.SH) issues.push(`${t.id}: tag past the stage`);
      for (const f of (walkerTags.includes(t) ? [...faces, ...heads] : faces)) if (hit(t.box, f)) issues.push(`${t.id}: tag on a face`);
      for (const [name, b] of chrome) if (hit(t.box, b)) issues.push(`${t.id}: tag on the ${name}`);
      for (const c of chipBoxes) if (hit(t.box, c.chip)) issues.push(`${t.id}: tag on a chip`);
    }
    for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) if (hit(all[i].box, all[j].box)) issues.push(`${all[i].id}/${all[j].id}: tags touch`);
    for (const c of chipBoxes) if (c.chip[0] < 0 || c.chip[2] > P.W || c.chip[3] > P.SH) issues.push(`${c.id}: chip past the stage`);
    for (let i = 0; i < chipBoxes.length; i += 1) for (let j = i + 1; j < chipBoxes.length; j += 1) if (hit(chipBoxes[i].chip, chipBoxes[j].chip)) issues.push('chips touch');
    if (!laid.inside) issues.push('a tag does not fit inside');
    if (!laid.apart) issues.push('tags touch (the rules)');
    if (!fits) issues.push('a walker’s tag has no free place');
    for (const q of press) if (q.box[2] - q.box[0] < 43.99 || q.box[3] - q.box[1] < 43.99) issues.push(`${q.id}: press area under 44 px`);
    last = {pct: state.pct, tags, walkerTags, chips: chipBoxes, press, issues};
  }

  build();
  return {
    set(patch) { Object.assign(state, patch); build(); },
    /** The people at their stations changed (someone left or came back): build the fixed part again. */
    rebuild: build,
    update(walkers) { walkersNow = walkers; place(); },
    measure: () => last,
    dispose() { ov.textContent = ''; },
  };
}
