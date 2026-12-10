// Room A, views B to E: the page's own controls over the stage. It is view A's page (view-a-app.mjs) for the other
// views: the view comes from the address (?view=D), and the stage is stage-views.mjs.
// The room's picture is the image session's (an AI-generated picture) and the room's data the Rooms builder's; the
// people are drawn live by code; the bars and the room's controls stand where Frontend's stand and do nothing here.
// It is Room B's page (the accepted five-views page) cut down to one view: no match is played here, because Room A
// has no visits sheet yet, and the walks are the Motion builder's own paths.
// Nothing here is in the repository.
import {buildView} from './stage-views.mjs';
import {mountOverlay, TAG_HOLD_MS, TAG_REST_MS, TAG_LONG_MOVE, TAG_MOVE} from './overlay.mjs';
import {createDirector, DRAWING_MS} from './director.mjs';
import {runChecks} from './checks.mjs';
import {ROOM_A_CREW} from './people/room-a-views/views.mjs';

const $ = id => document.getElementById(id);
const stage = $('stage'), world = $('world'), ov = $('overlay');
const asked = new URLSearchParams(location.search);
const state = {view: asked.get('view') ?? 'D', phone: asked.get('phone') ?? '390x844', motion: 'live', pct: 100, unit: 'stocked', squares: false, own: true};
const reduce = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const held = () => state.motion !== 'live' || Boolean(reduce && reduce.matches);
const who = id => ({id, ...ROOM_A_CREW[id]});
const nameOf = id => ROOM_A_CREW[id].name;
/** The words on the room's own label and controls: stand-ins for Room A's, which are Frontend's and the Rooms builder's. */
const WORDS = Object.freeze({label: 'ROOM A', board: 'Other rooms on the Board', control: 'Windows · 1'});
const PARTS = {stop: 'stops work', rise: 'leaves the station', there: 'walks to the food unit', at: 'is at the food unit', back: 'walks back', settle: 'is back at the station'};
const doing = part => PARTS[part] ?? 'sets off';
/** A beat's name as Room B's visit has it, in Room A's words: the thing on the wall is the food unit. */
const beatOf = label => (label ? label.replace(/\bcapsule\b/g, 'food unit') : label);

let built = null, overlay = null, director = null, building = 0, step = null, checking = false;

// ---------- The stage ----------

function fit() {
  if (!built) return;
  const wrap = $('phone-wrap'), phone = $('phone'), W = built.P.W;
  phone.style.width = `${W}px`;
  // The room the frame has is its column's, once nothing holds the column to the size the last phone was shown at.
  // (Room B's page keeps the last size, so a wider phone chosen after a narrower one is shown a little small.)
  wrap.style.width = '';
  wrap.style.height = '';
  phone.style.transform = '';
  // The frame's own height: the stage, and the two stand-in bars where they show (a narrow screen leaves them out).
  const H = phone.offsetHeight, room = wrap.parentElement.clientWidth, k = Math.min(1, room / W);
  phone.style.transform = k < 1 ? `scale(${k})` : '';
  wrap.style.width = `${W * k}px`;
  wrap.style.height = `${H * k}px`;
}

/**
 * Who walks now, for the tags. hidden: the stage says the walker's feet are behind something nearer the camera.
 * n and visit: the drawing that shows and the whole visit ahead of time, for the tags' guard against flicker.
 */
const walkerTags = () => director.walkers().map(w => ({...w, ...who(w.id), hidden: Boolean(w.standing?.feetHidden)}));
/** A walker's name tag in the drawing that shows, in words, for the readout. */
function tagNow(id) {
  const m = overlay?.measure(), tag = m?.walkerTags.find(t => t.id === id);
  // A station's tag that is hidden because this walker's face, head or drawing is under it, or the half-second guard still holds it.
  const WHY = {face: 'this face is under it', head: 'this head is under it', drawing: 'this drawing is under it', tag: 'this walker’s name tag is in its place', guard: 'the half-second guard holds it'};
  const hides = (m?.tags ?? []).filter(t => t.hidden && t.under === id).map(t => ` · ${who(t.id).name}: name tag hidden while ${WHY[t.why] ?? 'this walker is under it'}`).join('');
  const chip = (m?.chips ?? []).some(c => c.id === id) ? ' · the out-of-view chip shows' : '';
  if (!tag) return chip + hides;
  if (tag.hidden) return (tag.held ? ' · name tag held back by the half-second guard' : !tag.feetOn ? ' · no name tag until the feet are drawn on the stage' : tag.why === 'the head is not on the stage' ? ' · no name tag over the head until the head is on the stage' : ` · no free place for the name tag within ${(30 * state.pct) / 100} px`) + chip + hides;
  const place = /^head/.test(tag.where) ? 'over the head' : /^feet/.test(tag.where) ? 'at the feet' : `at the nearest free place ${tag.side === 'below' ? 'below' : 'above'}`;
  const taken = tag.inPlaceOf.length ? `, in the place of ${tag.inPlaceOf.map(q => who(q).name).join(' and ')}'s hidden tag` : '';
  if (!tag.kept) return ` · name tag ${place}${taken}${hides}`;
  return (tag.kept === 'rest' ? ` · name tag kept ${place}${taken}: one long move, not two within a second` : ` · name tag kept ${place}${taken}: the other side would not hold half a second`) + hides;
}
function onChange(event) {
  if (!overlay) return;
  if (event.type === 'tags') overlay.rebuild();
  if (event.type !== 'start') overlay.update(walkerTags());
  if (event.type === 'start' || event.type === 'end') controls();
  say(event);
}

async function build() {
  const turn = (building += 1);
  step = null;
  if (director) director.dispose();
  if (overlay) overlay.dispose();
  if (built) built.dispose();
  director = overlay = built = null;
  $('loading').hidden = false;
  stage.dataset.motion = held() ? 'reduced' : 'on';
  const next = await buildView({view: state.view, phone: state.phone, stage, world});
  if (turn !== building) { next.dispose(); return; }
  next.stageEl = stage;
  built = next;
  fit();
  await built.ready;
  if (turn !== building) return;
  for (const person of Object.values(built.people)) {
    Object.assign(person, {num: ROOM_A_CREW[person.id].num, name: ROOM_A_CREW[person.id].name, walking: false});
    if (held()) person.handle.hold(); else person.handle.play();
  }
  overlay = mountOverlay({ov, stage, P: built.P, you: who(built.spec.viewer), away: who(built.spec.outOfView), people: Object.values(built.people), words: WORDS, drawingMs: DRAWING_MS});
  overlay.set({pct: state.pct, squares: state.squares});
  if (built.capsule) built.capsule.set({state: state.unit, open: 0, portion: false, wrapper: false});
  if (built.monitors) built.monitors.settle({live: !held()});
  director = createDirector({built, live: () => !held(), onChange, own: state.own});
  $('loading').hidden = true;
  pace();
  controls();
  say();
}

/** Motion, text size and the press areas change nothing that is built. */
function apply() {
  if (!built) return;
  stage.dataset.motion = held() ? 'reduced' : 'on';
  if (held()) { if (!step) director.cancelAll({atOnce: true}); }
  // Whoever is on a visit has stopped work, and stays so until they are back.
  for (const person of Object.values(built.people)) { if (held() || director.visits.has(person.id)) person.handle.hold(); else person.handle.play(); }
  overlay.set({pct: state.pct, squares: state.squares});
  overlay.update(walkerTags());
  if (built.capsule) built.capsule.set({state: state.unit});
  if (built.monitors) built.monitors.settle({live: !held()});
  controls();
  say();
}

// ---------- Visits, one at a time ----------

const kindNow = () => (state.unit === 'empty' ? 'empty' : 'stocked');
/** Why no visit may play now, or null. */
function refusal() {
  if (reduce && reduce.matches && state.motion === 'live') return 'Your system asks for reduced motion, so the page is held: nobody walks, and no visit plays.';
  if (held()) return 'Held: nobody walks, and no visit plays. Everyone is at their station in the held pose.';
  if (state.unit === 'unknown') return 'The food unit’s state is not known: no visit plays at all.';
  return null;
}
/**
 * On a phone the buttons lie under the stage, so a visit could start with the stage partly or wholly out of sight and
 * play unseen. The stage is brought into sight first, and then() is called when it has come to rest (at once if the
 * stage was whole in sight). A stage taller than the screen is shown by its foot, where the people are.
 */
function intoSight(then) {
  const wrap = $('phone-wrap'), f = wrap.getBoundingClientRect(), high = window.innerHeight || document.documentElement.clientHeight;
  if (f.top >= -1 && f.bottom <= high + 1) { then(); return; }
  wrap.scrollIntoView({block: f.height > high || f.top >= 0 ? 'end' : 'start', behavior: 'smooth'});
  const since = performance.now();
  let last = f.top, moved = false, same = 0;
  const wait = () => {
    const top = wrap.getBoundingClientRect().top, waited = performance.now() - since;
    if (Math.abs(top - last) >= 0.5) { moved = true; same = 0; } else same += 1;
    last = top;
    if ((moved && same >= 3) || (!moved && waited > 250) || waited > 1500) then(); else requestAnimationFrame(wait);
  };
  requestAnimationFrame(wait);
}
let starting = false;
function visit(id, {seen = true} = {}) {
  if (!director || refusal() || step || checking || starting || director.visits.size) return false;
  if (!seen) return Boolean(director.start(id, kindNow()));
  const mine = director;
  starting = true;
  controls();
  intoSight(() => {
    starting = false;
    if (director === mine && !refusal() && !step && !checking && !director.visits.size) director.start(id, kindNow());
    controls();
  });
  return true;
}

// ---------- Looking at one drawing ----------

function stepTo(id, index) {
  if (!director || checking) return;
  if (!step || step.id !== id) { director.cancelAll({atOnce: true}); step = {id, index: 0, count: 1}; }
  const at = director.stepTo(id, kindNow(), index);
  if (!at) { step = null; return; }
  step = {id, index: at.index, count: at.count, part: at.part, entry: at.entry};
  controls();
  say();
}
function stepOut() {
  if (!step) return;
  director.cancel(step.id, {atOnce: true});
  step = null;
  apply();
}

// ---------- The controls ----------

function pressed(group, value) { for (const b of document.querySelectorAll(`[data-set="${group}"] button`)) b.setAttribute('aria-pressed', String(b.dataset.value === String(value))); }
function controls() {
  for (const key of ['phone', 'motion', 'pct', 'unit']) pressed(key, state[key]);
  $('squares').checked = state.squares;
  const ids = built ? Object.keys(built.walks).sort((a, b) => ROOM_A_CREW[a].num - ROOM_A_CREW[b].num) : [];
  const busy = Boolean(director && director.visits.size), why = refusal();
  const visits = $('visits');
  if (visits.dataset.for !== ids.join()) {
    visits.dataset.for = ids.join();
    visits.textContent = '';
    for (const id of ids) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.visit = id;
      b.innerHTML = `<span class="n">${ROOM_A_CREW[id].num}</span>${ROOM_A_CREW[id].name}`;
      b.addEventListener('click', () => visit(id));
      visits.append(b);
    }
    const sel = $('step-who');
    sel.textContent = '';
    for (const id of ids) { const o = document.createElement('option'); o.value = id; o.textContent = `${ROOM_A_CREW[id].num} ${ROOM_A_CREW[id].name}`; sel.append(o); }
  }
  for (const b of visits.querySelectorAll('button')) {
    b.disabled = Boolean(why) || busy || starting || Boolean(step) || checking;
    b.setAttribute('aria-pressed', String(Boolean(director && director.visits.has(b.dataset.visit) && !step)));
  }
  $('step-box').classList.toggle('on', Boolean(step));
  const range = $('step-at');
  range.max = String(step ? step.count - 1 : 0);
  range.value = String(step ? step.index : 0);
  range.disabled = !step;
  $('step-prev').disabled = !step || step.index <= 0;
  $('step-next').disabled = !step || step.index >= step.count - 1;
  $('step-out').disabled = !step;
  $('step-in').disabled = Boolean(step) || checking || busy || starting;
  $('checks-run').disabled = checking || !built;
}

function say() {
  if (!built) return;
  const line = $('now'), detail = $('detail'), why = refusal();
  let text, more = '';
  if (step) {
    const e = step.entry, name = nameOf(step.id);
    text = `Looking at one drawing: ${name}, ${step.index + 1} of ${step.count}.`;
    const beat = beatOf(director.visits.get(step.id)?.label), behind = director.visits.get(step.id)?.standing?.behind ?? [];
    more = `${name} ${doing(step.part)}${beat ? ` · ${beat}` : ''}${e ? ` · seen from ${Math.round(e.seen)}° · ${e.drawnDepth.toFixed(2)} m from the camera` : step.part === 'stop' ? '' : ' · out of the frame: nothing is drawn'}${behind.length ? ` · behind ${behind.join(' and ')}` : ''}${tagNow(step.id)}`;
  } else if (why) text = why;
  else if (director.visits.size) {
    const v = [...director.visits.values()][0];
    text = `${nameOf(v.id)} ${doing(v.part)}.`;
    more = `Drawing ${v.frame + 1} of ${v.visit.frames.length}${v.label ? ` · ${beatOf(v.label)}` : ''}${v.standing?.behind?.length ? ` · behind ${v.standing.behind.join(' and ')}` : ''}${tagNow(v.id)}`;
  } else text = 'Everyone is at their station. Play a visit.';
  if (line.textContent !== text) line.textContent = text;
  if (detail.textContent !== more) detail.textContent = more;
}

function change(key, value) {
  if (state[key] === value || checking) return;
  state[key] = value;
  if (key === 'phone') build();
  else {
    if (key === 'unit' && !step && director) { if (state.unit === 'unknown') director.cancelAll(); }
    apply();
  }
}

for (const group of document.querySelectorAll('[data-set]')) {
  const key = group.dataset.set;
  for (const b of group.querySelectorAll('button')) b.addEventListener('click', () => change(key, key === 'pct' ? Number(b.dataset.value) : b.dataset.value));
}
$('squares').addEventListener('change', e => { state.squares = e.target.checked; apply(); });
$('step-in').addEventListener('click', () => stepTo($('step-who').value, 0));
$('step-who').addEventListener('change', e => { if (step) stepTo(e.target.value, 0); });
$('step-prev').addEventListener('click', () => step && stepTo(step.id, step.index - 1));
$('step-next').addEventListener('click', () => step && stepTo(step.id, step.index + 1));
$('step-at').addEventListener('input', e => step && stepTo(step.id, Number(e.target.value)));
$('step-out').addEventListener('click', () => { stepOut(); controls(); say(); });
if (reduce) reduce.addEventListener('change', apply);
addEventListener('resize', fit);

// Nothing runs while the page is hidden or the stage is out of sight.
let seen = true, visible = !document.hidden;
function pace() {
  if (!built) return;
  const on = seen && visible;
  for (const person of Object.values(built.people)) { if (on) person.handle.resume(); else person.handle.suspend(); }
  if (director) { if (on) director.resume(); else director.suspend(); }
}
document.addEventListener('visibilitychange', () => { visible = !document.hidden; pace(); });
if ('IntersectionObserver' in window) new IntersectionObserver(entries => { seen = entries[entries.length - 1].isIntersecting; pace(); }).observe($('phone-wrap'));

// ---------- The checks, on the page ----------

const fmt = n => (n < 0.005 ? '0' : n.toFixed(2));
async function checks({pcts = [100, 200]} = {}) {
  if (checking || !built) return null;
  if (step) stepOut();
  director.cancelAll({atOnce: true});
  checking = true;
  controls();
  const out = $('checks-out'), keep = state.pct;
  out.textContent = 'Checking: every drawing of every visit is put up once…';
  let result = null;
  try {
    result = await runChecks({built, overlay, director, pcts, kind: kindNow(), setPct: pct => { state.pct = pct; overlay.set({pct}); }, tick: (done, of) => { out.textContent = `Checking: ${done} of ${of} visits stepped through…`; }});
    // The guard against flicker, from each visit's own plan: the shortest run of drawings with a walker's tag on,
    // and off; and any run under half a second (a walk that is one run has nothing to mend).
    const need = Math.ceil(TAG_HOLD_MS / DRAWING_MS - 1e-6);
    result.guard = {};
    for (const pct of pcts) {
      state.pct = pct;
      overlay.set({pct});
      const g = result.guard[pct] = {on: null, off: null, short: []};
      for (const id of Object.keys(built.walks)) {
        const count = director.stepTo(id, kindNow(), 0).count;
        let plan = null;
        for (let i = 0; i < count && !plan; i += 1) { director.stepTo(id, kindNow(), i); plan = overlay.measure().guards.find(q => q.id === id) ?? null; }
        director.cancel(id, {atOnce: true});
        if (!plan) continue;
        const runs = [];
        plan.shown.forEach((on, i) => { if (on === null) return; const last = runs[runs.length - 1]; if (last && last.on === on && last.to === i) last.to = i + 1; else runs.push({on, from: i + 1, to: i + 1}); });
        for (const run of runs) {
          const n = run.to - run.from + 1, key = run.on ? 'on' : 'off';
          if (g[key] === null || n < g[key]) g[key] = n;
          if (n < need && runs.length > 1) g.short.push(`${run.on ? 'on' : 'off'} for only ${n} drawings (${nameOf(id)}, ${run.from} to ${run.to})`);
        }
        // Sticky sides: the shortest time on one side. A side that goes on from the station's own tag, or into it,
        // has been held since before the walk.
        const sides = [];
        plan.sides.forEach((side, i) => { if (plan.free[i] === null) return; const last = sides[sides.length - 1]; if (last && last.side === side && last.to === i) last.to = i + 1; else sides.push({side, from: i + 1, to: i + 1}); });
        const fromStation = q => plan.anchored.some(a => (a.start && q.from === a.from + 1) || (a.end && q.to === a.to + 1));
        for (const q of sides) {
          if (q.side === null || fromStation(q)) continue;
          const n = q.to - q.from + 1;
          if (g.side === undefined || n < g.side) g.side = n;
          if (n < need && sides.length > 1) g.short.push(`${q.side === 'below' ? 'at the feet' : 'over the head'} for only ${n} drawings (${nameOf(id)}, ${q.from} to ${q.to})`);
        }
        // One move, not two: after a move of more than TAG_LONG_MOVE px (from the station's own tag, or a change of
        // side) the tag stays on that side a second, or goes on into the station's own tag with no move.
        const rest = Math.ceil(TAG_REST_MS / DRAWING_MS - 1e-6), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        for (const a of plan.anchored) {
          const first = a.from, last = a.to;
          for (const q of sides) {
            if (q.side === null || q.from - 1 < first || q.to - 1 > last) continue;
            // (A walk runs from the rise's first drawing to the settle's last: it starts from the station's own tag and ends at it.)
            const p = q.from - 1, into = p === first ? (plan.station ? far(plan.at[p], plan.station) : null) : plan.at[p - 1] ? far(plan.at[p], plan.at[p - 1]) : null;
            if (into === null || !(into > TAG_LONG_MOVE)) continue;
            const n = q.to - q.from + 1, carried = q.to - 1 === last && plan.station && far(plan.at[last], plan.station) <= TAG_MOVE;
            g.long = (g.long ?? 0) + 1;
            if (!carried && (g.rest === undefined || n < g.rest)) g.rest = n;
            if (n < rest && !carried) g.short.push(`on one side for only ${n} drawings after a move of ${Math.round(into)} px (${nameOf(id)}, from ${q.from})`);
          }
        }
      }
      if (g.short.length) result.ok = false;
    }
  } finally {
    state.pct = keep;
    checking = false;
    apply();
  }
  const rows = result.people.map(p => `<tr><td>${p.name}</td><td class="n">${p.frames}</td><td class="n">${p.shown}</td><td class="n">${fmt(p.feet.slideX)} / ${fmt(p.feet.slideY)}</td><td class="n">${fmt(p.ends)}</td><td class="n">${p.joins === null ? 'no station here' : fmt(p.joins)}</td><td>${Object.entries(p.behind).map(([name, n]) => `${name} in ${n}`).join(', ') || 'nothing'}</td></tr>`).join('');
  const tagRows = Object.entries(result.tags).map(([pct, t]) => { const list = Object.entries(t.issues); return `<tr><td>${pct}% text</td><td class="n">${t.drawings}</td><td>${list.length ? list.map(([issue, where]) => `${issue} (${where[0]})`).join('; ') : 'none: every tag whole, apart, and off every face, control and chip'}</td></tr>`; }).join('');
  out.innerHTML = `<p><strong>${result.ok ? 'All within the brief' : 'Not all within the brief'}</strong> on ${state.phone.replace('x', ' × ')}: a planted foot moves at most ${fmt(result.worst.slideX)} px across and ${fmt(result.worst.slideY)} px down in a drawing (the brief: under 2).</p>`
    + `<div class="scroll"><table><thead><tr><th>Visitor</th><th>Drawings in a visit</th><th>In the frame</th><th>Planted foot, most px a drawing (across / down)</th><th>Walk’s ends off the listed points, px</th><th>Leaving and coming back off the station’s feet, px</th><th>Behind (drawings)</th></tr></thead><tbody>${rows}</tbody></table></div>`
    + `<div class="scroll"><table><thead><tr><th>Name tags</th><th>Drawings checked</th><th>Found</th></tr></thead><tbody>${tagRows}</tbody></table></div>`
    + `<p>The guard against flicker: a walker’s tag stays on, and stays off, for at least half a second, which is ${Math.ceil(TAG_HOLD_MS / DRAWING_MS - 1e-6)} drawings. ${Object.entries(result.guard).map(([pct, g]) => `At ${pct}% text ${g.short.length ? `<strong>a run is too short: ${g.short.join('; ')}</strong>` : g.off === null ? 'no walker’s tag is ever off' : g.on === null ? 'no walker’s tag is ever on' : `the shortest run on is ${g.on} drawings and the shortest off is ${g.off}`}${g.short.length || g.side === undefined ? '' : `; the shortest time on one side of its person is ${g.side} drawings`}${g.short.length || !g.long ? '' : `; ${g.long} long ${g.long === 1 ? 'move' : 'moves'} (over ${TAG_LONG_MOVE} px)${g.rest === undefined ? ', each going on into the station’s own tag' : `, the shortest stay after one ${g.rest} drawings`}`}.`).join(' ')} After a long move the tag stays on that side for at least a second, which is ${Math.ceil(TAG_REST_MS / DRAWING_MS - 1e-6)} drawings.</p>`;
  return result;
}
$('checks-run').addEventListener('click', () => { checks(); });

// ---------- For the checks: the page's own state ----------

let ready;
globalThis.roomA = {
  state, checks,
  get built() { return built; },
  get director() { return director; },
  get overlay() { return overlay; },
  get step() { return step; },
  /** Sets the page's state and waits until it shows. */
  async set(patch = {}) {
    const rebuild = (patch.phone && patch.phone !== state.phone) || (patch.view && patch.view !== state.view);
    Object.assign(state, patch);
    if (rebuild) await build(); else apply();
    return {...state};
  },
  visit, stepTo, stepOut,
  /** For the cost measure: a director with no clock of its own, and the whole stage drawn at a moment (ms). */
  manual({own = true} = {}) {
    director.dispose();
    state.own = own;
    director = createDirector({built, live: () => false, onChange, manual: true, own});
    for (const person of Object.values(built.people)) person.handle.hold();
    return true;
  },
  moment(t) {
    for (const person of Object.values(built.people)) if (!person.gone) person.handle.at(t);
    director.at(t);
  },
  get ready() { return ready; },
};
ready = build();
