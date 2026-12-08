// The checks of the Lead's brief, measured on the page itself, from what it draws:
//   - a planted foot does not move from one drawing to the next (under 2 px a drawing on both axes): read from where
//     the dark under each foot is on the stage;
//   - every walk starts and ends exactly on its listed points, and a person leaves their station and comes back to it
//     with no jump: the walk's first and last drawing against the station's feet;
//   - the name tags are whole on the stage and apart, off every face, control and chip, through every drawing of
//     every visit, at the text size asked;
//   - what hides a walker (the furniture nearer than their drawn feet), drawing by drawing.
// Every drawing of every visit of the view is put up once, as it shows in play.
// Room B, all five views: nothing here is in the repository.

const r2 = n => Math.round(n * 100) / 100;

/**
 * built, overlay, director: the page's own. pcts: the text sizes to check the tags at. kind: the visit to step.
 * tick(done, of): called now and then, so the page can show how far the checks are.
 * Returns {view, phone, people: [{id, name, frames, shown, feet, ends, joins, behind, under}], tags: {pct: {drawings,
 * issues}}, worst: {slideX, slideY, end, join}, ok}.
 */
export async function runChecks({built, overlay, director, setPct, pcts = [100, 200], kind = 'stocked', tick = () => {}}) {
  const stage = built.stageEl, scale = () => stage.offsetWidth / stage.getBoundingClientRect().width;
  const centre = el => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = scale(); return [(r.left + r.width / 2 - s.left) * k, (r.top + r.height / 2 - s.top) * k]; };
  const pause = () => new Promise(resolve => requestAnimationFrame(resolve));
  const ids = Object.keys(built.walks), people = [], tags = {};
  const total = ids.length * pcts.length;
  let done = 0;
  for (const [n, pct] of pcts.entries()) {
    setPct(pct);
    tags[pct] = {drawings: 0, issues: {}};
    const note = (where, issue) => { tags[pct].issues[issue] ??= []; if (tags[pct].issues[issue].length < 4) tags[pct].issues[issue].push(where); };
    // At the stations, before anyone walks.
    for (const issue of overlay.measure().issues) note('at the stations', issue);
    tags[pct].drawings += 1;
    for (const id of ids) {
      const w = built.walker(id), person = built.people[id] ?? null;
      const first = director.stepTo(id, kind, 0), count = first.count;
      const row = {id, name: built.crew[id].name, frames: count, shown: 0, feet: {pairs: 0, slideX: 0, slideY: 0}, ends: null, joins: null, behind: {}, under: {}};
      let before = null;
      for (let i = 0; i < count; i += 1) {
        const at = director.stepTo(id, kind, i), entry = at.entry;
        for (const issue of overlay.measure().issues) note(`${row.name}, drawing ${i + 1} of ${count} (${at.part})`, issue);
        tags[pct].drawings += 1;
        if (n === 0 && entry) {
          row.shown += 1;
          const marks = {R: w.shadow.querySelector('[data-rb-contact="R"]'), L: w.shadow.querySelector('[data-rb-contact="L"]')};
          const now = {entry, part: at.part, R: centre(marks.R), L: centre(marks.L)};
          // The foot this drawing stands on was put where it stood in the drawing before.
          if (before && before.part === at.part && entry.kind === 'walk' && entry.support) {
            const side = entry.support, dx = Math.abs(now[side][0] - before[side][0]), dy = Math.abs(now[side][1] - before[side][1]);
            row.feet.pairs += 1;
            if (dx > row.feet.slideX) { row.feet.slideX = dx; row.feet.atX = `${at.part} ${i + 1}`; }
            if (dy > row.feet.slideY) { row.feet.slideY = dy; row.feet.atY = `${at.part} ${i + 1}`; }
          }
          before = now;
          const standing = director.visits.get(id)?.standing;
          for (const name of standing?.behind ?? []) row.behind[name] = (row.behind[name] ?? 0) + 1;
          if (standing?.under) row.under[standing.under] = (row.under[standing.under] ?? 0) + 1;
        } else if (!entry) before = null;
        if (i % 12 === 11) await pause();
      }
      if (n === 0) {
        // The walk's ends against the listed points, and against the station's own feet (stage px).
        const off = (plan, k) => { const d = plan.drawings[k], f = built.cam.stage(built.phone).f; return Math.hypot((d.at.nx - d.true.nx) * f, (d.at.ny - d.true.ny) * f); };
        const {there, back} = w.plans;
        row.ends = r2(Math.max(off(there, 0), off(there, there.drawings.length - 1), off(back, 0), off(back, back.drawings.length - 1)));
        if (person) {
          const leave = w.placeOf(there.drawings[0]).feet, arrive = w.placeOf(back.drawings[back.drawings.length - 1]).feet, slot = person.slot.feet;
          row.joins = r2(Math.max(Math.hypot(leave[0] - slot[0], leave[1] - slot[1]), Math.hypot(arrive[0] - slot[0], arrive[1] - slot[1])));
        }
        row.feet.slideX = r2(row.feet.slideX);
        row.feet.slideY = r2(row.feet.slideY);
        people.push(row);
      }
      director.cancel(id, {atOnce: true});
      done += 1;
      tick(done, total);
      await pause();
    }
  }
  const worst = {
    slideX: Math.max(0, ...people.map(p => p.feet.slideX)), slideY: Math.max(0, ...people.map(p => p.feet.slideY)),
    end: Math.max(0, ...people.map(p => p.ends ?? 0)), join: Math.max(0, ...people.map(p => p.joins ?? 0)),
  };
  const tagIssues = Object.values(tags).reduce((sum, t) => sum + Object.keys(t.issues).length, 0);
  return {view: built.view, phone: built.phone, kind, people, tags, worst, ok: worst.slideX < 2 && worst.slideY < 2 && worst.end < 0.5 && worst.join < 2 && tagIssues === 0};
}
