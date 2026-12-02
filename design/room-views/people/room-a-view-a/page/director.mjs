// The visits, played on a built view: one drawing every twelfth of a second, each person's own.
// The work stops at the station; the visitor leaves the station's pose and turns; walks the view's listed path; is
// away, or at the capsule, for as long as ship-life's beats take; walks back; settles into the pose again.
// While a visitor is out of the frame nothing of them is drawn or made. A drawing is made a little before it shows
// and dropped once it has: a visit holds a handful at a time, and one that is over holds none.
// A visit never advances the game: nothing here tells anyone anything but what to draw.
// Room B, all five views: nothing here is in the repository.
// (ROOM A, VIEW A: this is Room B's director, played on Room A's stage: page/stage-a.mjs. Two things are added: what a
// person keeps on them through a visit (station.carried: Mira's checklist at the belt) is put into the visit's
// drawings; and walkers() also gives the whole visit ahead of time, as the name tags' guard against flicker needs it
// (the Lead, 19 November 2026): where the walker stands in each drawing, read from the plan, with nothing drawn.)
import {DRAWING_MS, boxOf} from './people/room-b-views/walker.mjs';
import {planVisit} from './people/room-b-views/visit-plan.mjs';
import {carry} from './people/room-a-views/carried.mjs';

export {DRAWING_MS};
/** A cancelled visit puts its figure back at its place in this long: out where it stands, in at its place (ship-life). */
export const CANCEL_MS = 300;
const WALKING = new Set(['there', 'at', 'back']);
/** How many drawings are kept made ahead of the one that shows. */
const AHEAD = 6;

/**
 * built: a view (stage.mjs buildView). live(): whether the people at their stations are playing now (so one who
 * comes back plays again). onChange({type, id}): 'start', 'drawing', 'tags' (who has a station tag changed), 'end'.
 * own: true puts each walker on a layer of its own (will-change: transform).
 * Returns {start(id, kind), stepTo(id, kind, index), cancel(id), cancelAll(), at(ms), walkers(), visits, clock(),
 * suspend(), resume(), dispose()}.
 * walkers(): who walks now, [{id, box, feet, part, standing, n, visit}]. n is the visit's drawing that shows; visit
 * is the whole visit for the name tags, one item a drawing: {box, feet, hidden} where the walker has a tag of their
 * own (box null while they are out of the frame), null while their tag is their station's.
 */
export function createDirector({built, live = () => true, onChange = () => {}, manual = false, own = true}) {
  const visits = new Map();
  let clock = 0, last = null, raf = 0, suspended = false, disposed = false;

  function open(id, kind, from) {
    const w = built.walker(id), person = built.people[id] ?? null, station = person ? built.spec.stations[id] : null;
    for (const el of [w.figure, w.shadow]) el.style.willChange = own ? 'transform' : '';
    const visit = planVisit(w, station, kind, built.capsule ? built.capsule.spec : null);
    if (station?.carried) for (const f of visit.frames) carry(f.entry, station.carried);
    const v = {id, kind, w, person, visit, from, frame: -1, part: null, entry: null, standing: null, fading: null, stepped: false, times: new Map()};
    // The moment each drawing first shows at, so its eyes are as the crew's blink has them then.
    visit.frames.forEach((f, i) => { if (f.entry && !v.times.has(f.entry)) v.times.set(f.entry, i * DRAWING_MS); });
    visits.set(id, v);
    if (person) person.handle.hold();   // the work stops
    return v;
  }

  /** Starts a visit now. Returns the visit's plan, or null when that person has no walk in this view or is already on one. */
  function start(id, kind = 'stocked', {at = clock} = {}) {
    if (disposed || visits.has(id) || !built.walks[id]) return null;
    const v = open(id, kind, at);
    onChange({type: 'start', id});
    wake();
    return v.visit;
  }

  /** The visit as the name tags need it ahead of time (see walkers()): made once, from the plan alone. */
  function tagsAhead(v) {
    v.ahead ??= v.visit.frames.map(f => {
      if (v.person && !WALKING.has(f.part)) return null;
      if (!f.entry || !f.entry.inFrame) return {box: null, feet: null, hidden: false};
      const placed = v.w.placeOf(f.entry);
      return {box: boxOf(placed), feet: placed.feet, hidden: Boolean(built.where && built.where(v.w, f.entry).feetHidden)};
    });
    return v.ahead;
  }

  // Whose visit the capsule is showing: it is shut again when that visitor leaves it, or stops.
  let capsuleBy = null;
  function capsuleFor(v, f) {
    if (!built.capsule) return;
    if (f && f.part === 'at' && f.capsule) { capsuleBy = v.id; built.capsule.set(f.capsule); }
    else if (capsuleBy === v.id) { capsuleBy = null; built.capsule.set({open: 0, portion: false, wrapper: false}); }
  }

  function show(v, index) {
    const f = v.visit.frames[index], was = v.part;
    v.frame = index;
    v.part = f.part;
    v.label = f.label ?? null;
    capsuleFor(v, f);
    if (v.person) {
      // The station's own figure shows only while the work stops; then the walker's layer has the person.
      const atStation = !f.entry;
      if (v.person.gone === atStation) v.person.away(!atStation);
      const walking = WALKING.has(f.part);
      if (v.person.walking !== walking) { v.person.walking = walking; onChange({type: 'tags', id: v.id}); }
    } else if (was === null) onChange({type: 'tags', id: v.id});
    if (f.entry && f.entry.inFrame) {
      v.w.show(f.entry, v.times.get(f.entry));
      v.standing = built.stand(v.w, f.entry);
      v.entry = f.entry;
    } else {
      if (v.entry) v.w.hide();
      v.entry = null;
      v.standing = null;
    }
    onChange({type: 'drawing', id: v.id});
  }

  /**
   * Keeps a few drawings made ahead of the one that shows (one is made at a time, in a turn of the page's own), and
   * drops those that have been shown: a visit holds the drawing on the stage and the next AHEAD, and no more.
   */
  function ready(v) {
    const frames = v.visit.frames, soon = [];
    for (let i = Math.max(0, v.frame); i < frames.length && soon.length <= AHEAD; i += 1) { const e = frames[i].entry; if (e && e.inFrame && !soon.includes(e)) soon.push(e); }
    v.w.keepOnly(soon);
    v.w.prepare(soon, 3, e => v.times.get(e));
  }

  function finish(v, how = 'done') {
    capsuleFor(v, null);
    v.w.hide();
    v.w.forget();
    for (const el of [v.w.figure, v.w.shadow]) { el.style.opacity = ''; el.style.willChange = ''; }
    if (v.person) {
      for (const el of [v.person.handle.figure, v.person.handle.shadow, v.person.handle.front]) if (el) el.style.opacity = '';
      v.person.away(false);
      v.person.walking = false;
      if (live()) v.person.handle.play();
    }
    visits.delete(v.id);
    onChange({type: 'tags', id: v.id});
    onChange({type: 'end', id: v.id, how});
  }

  function advance() {
    for (const v of [...visits.values()]) {
      if (v.fading) {
        // Out where it stands, in at its place: half the time each.
        const t = (clock - v.fading.from) / CANCEL_MS;
        if (t >= 1) { finish(v, 'cancelled'); continue; }
        const out = Math.max(0, 1 - t * 2), back = Math.max(0, t * 2 - 1);
        for (const el of [v.w.figure, v.w.shadow]) el.style.opacity = out.toFixed(2);
        // The capsule is shut again by the time the visitor is half gone.
        if (t >= 0.5) capsuleFor(v, null);
        if (v.person) {
          if (t >= 0.5 && v.person.gone) {
            v.w.hide();
            v.person.away(false);
            // What stayed at the station stays whole while its person fades back in over it.
            if (v.person.kept) v.person.kept.style.display = 'block';
            v.person.walking = false;
            onChange({type: 'tags', id: v.id});
          }
          for (const el of [v.person.handle.figure, v.person.handle.shadow, v.person.handle.front]) if (el) el.style.opacity = v.person.gone ? '' : back.toFixed(2);
        }
        continue;
      }
      if (v.stepped) continue;
      const index = Math.floor((clock - v.from) / DRAWING_MS);
      if (index >= v.visit.frames.length) { finish(v); continue; }
      if (index >= 0 && index !== v.frame) show(v, index);
      ready(v);
    }
  }

  function step(now) {
    raf = 0;
    if (disposed) return;
    // A long gap (the page in the background) does not throw a visit forward.
    if (last !== null) clock += Math.min(250, now - last);
    last = now;
    advance();
    if (visits.size && !suspended) raf = requestAnimationFrame(step);
    else last = null;
  }
  function wake() { if (!manual && !raf && !suspended && visits.size) raf = requestAnimationFrame(step); }

  /** Stops a visit: the figure is back at its place in CANCEL_MS, or at once when nothing may move. */
  function cancel(id, {atOnce = false} = {}) {
    const v = visits.get(id);
    if (!v) return;
    if (atOnce || manual || v.stepped) { finish(v, 'cancelled'); return; }
    if (!v.fading) v.fading = {from: clock};
    wake();
  }

  return {
    start, cancel, visits,
    cancelAll(options) { for (const id of [...visits.keys()]) cancel(id, options); },
    /**
     * For looking at one drawing: puts a person on drawing index of a visit and leaves them there, with no clock.
     * Returns {index, count, part, entry} or null. Step out with cancel(id, {atOnce: true}).
     */
    stepTo(id, kind, index) {
      if (disposed || !built.walks[id]) return null;
      let v = visits.get(id);
      if (v && (!v.stepped || v.kind !== kind)) { finish(v, 'cancelled'); v = null; }
      if (!v) { v = open(id, kind, clock); v.stepped = true; onChange({type: 'start', id}); }
      const count = v.visit.frames.length, k = Math.max(0, Math.min(count - 1, index));
      show(v, k);
      v.w.keepOnly(v.entry ? [v.entry] : []);
      return {index: k, count, part: v.part, entry: v.entry};
    },
    /** Sets the clock by hand (ms) and draws that moment: for the checks, which play the same moments every time. */
    at(ms) { clock = ms; advance(); },
    clock: () => clock,
    /** Who is walking now, for the tags: [{id, box, feet}], box null while they are out of the frame. */
    walkers() {
      const out = [];
      for (const v of visits.values()) {
        if (v.person ? !v.person.walking : v.part === null) continue;
        const placed = v.entry ? v.w.placed : null;
        out.push({id: v.id, box: placed ? boxOf(placed) : null, feet: placed ? placed.feet : null, part: v.part, standing: v.standing, n: v.frame, visit: tagsAhead(v)});
      }
      return out;
    },
    suspend() { suspended = true; if (raf) cancelAnimationFrame(raf); raf = 0; last = null; },
    resume() { suspended = false; wake(); },
    dispose() { disposed = true; if (raf) cancelAnimationFrame(raf); for (const v of [...visits.values()]) finish(v, 'cancelled'); },
  };
}
