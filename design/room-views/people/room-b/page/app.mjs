// Room B, all five views: the page's own controls over the stage. The views are built one at a time.
// The room's picture and furniture layers are the Rooms builder's (AI-generated pictures); the people are drawn
// live by code; the bars and the room's controls stand where Frontend's stand and do nothing here.
// Nothing here is in the repository.
import {buildView} from './stage.mjs';
import {mountOverlay} from './overlay.mjs';
import {createDirector} from './director.mjs';
import {roundsFor, planRound, timesOf, nameOf, WAIT} from './match.mjs';
import {runChecks} from './checks.mjs';
import {ROOM_B_CREW, ROOM_VIEWS} from './people/room-b-views/views.mjs';

/** The views built on this page so far. */
export const BUILT = Object.freeze(['A', 'B', 'C', 'D', 'E']);
const $ = id => document.getElementById(id);
const stage = $('stage'), world = $('world'), ov = $('overlay');
const state = {view: 'A', phone: '390x844', motion: 'live', pct: 100, capsule: 'stocked', match: false, squares: false, own: true, sky: 'clock'};
const reduce = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const held = () => state.motion !== 'live' || Boolean(reduce && reduce.matches);
const who = id => ({id, ...ROOM_B_CREW[id]});
/** Under the capsule's switch: what the state does in a view that does not show the capsule, and in one that does. */
const CAPSULE_HINT = {
  out: 'This view never shows the capsule. Its state decides what a visit is: a whole one, a look into an empty one, or none at all.',
  in: 'The capsule is in this view: its light shows the state, and the state decides what a visit is: a whole one, a look into an empty one, or none at all.',
};
const PARTS = {stop: 'stops work', rise: 'leaves the station', there: 'walks to the capsule', at: 'is at the capsule, out of the frame', back: 'walks back', settle: 'is back at the station'};
/** What a visitor is doing, in words: at a capsule the view shows, the beat's own name is added beside it. */
const doing = part => (part === 'at' && built && built.capsule ? 'is at the capsule' : PARTS[part] ?? 'sets off');

let built = null, overlay = null, director = null, building = 0, step = null, match = null, checking = false;

// ---------- The stage ----------

function fit() {
  if (!built) return;
  const wrap = $('phone-wrap'), phone = $('phone'), W = built.P.W;
  phone.style.width = `${W}px`;
  // The frame's own height: the stage, and the two stand-in bars where they show (a narrow screen leaves them out).
  const H = phone.offsetHeight, room = wrap.parentElement.clientWidth, k = Math.min(1, room / W);
  phone.style.transform = k < 1 ? `scale(${k})` : '';
  wrap.style.width = `${W * k}px`;
  wrap.style.height = `${H * k}px`;
}

/**
 * The skylight's sky: on the ship's one clock while the page is live, and still when it is held (the voyage's start,
 * with the home world at rest); or held at a chosen moment of the voyage, for looking.
 */
function settleSky() {
  if (!built) return;
  // The wall screen's diagram turns while the page is live, and is still when it is held.
  if (built.screen) built.screen.settle({live: !held()});
  if (!built.sky) return;
  const chosen = state.sky !== 'clock';
  built.sky.settle({live: !held() && !chosen, ...(chosen ? {at: Number(state.sky)} : {})});
}
/** The moments the sky can be held at, for the view that is built: what crosses this skylight, and when. */
function skyChoices() {
  const group = $('sky-group'), sel = $('sky-at');
  group.hidden = !(built && built.sky);
  if (!built || !built.sky) return;
  const key = `${state.view}|${state.phone}`;
  if (sel.dataset.for !== key) {
    sel.dataset.for = key;
    sel.textContent = '';
    const add = (value, text) => { const o = document.createElement('option'); o.value = String(value); o.textContent = text; sel.append(o); };
    add('clock', 'On the ship’s clock');
    for (const m of built.sky.moments) add(m.at, `Held at ${m.at} s: ${m.what}`);
    if (![...sel.options].some(o => o.value === String(state.sky))) state.sky = 'clock';
  }
  sel.value = String(state.sky);
}

const walkerTags = () => director.walkers().map(w => ({...who(w.id), box: w.box, feet: w.feet}));
function onChange(event) {
  if (!overlay) return;
  if (event.type === 'tags') overlay.rebuild();
  if (event.type !== 'start') overlay.update(walkerTags());
  if (event.type === 'start' || event.type === 'end') controls();
  say(event);
}

async function build() {
  const turn = (building += 1);
  stopMatch();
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
    Object.assign(person, {num: ROOM_B_CREW[person.id].num, name: ROOM_B_CREW[person.id].name, walking: false});
    if (held()) person.handle.hold(); else person.handle.play();
  }
  overlay = mountOverlay({ov, stage, P: built.P, you: who(built.spec.viewer), away: who(built.spec.outOfView), people: Object.values(built.people)});
  overlay.set({pct: state.pct, squares: state.squares});
  if (built.capsule) built.capsule.set({state: state.capsule, open: 0, portion: false, wrapper: false});
  skyChoices();
  settleSky();
  director = createDirector({built, live: () => !held(), onChange, own: state.own});
  $('loading').hidden = true;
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
  if (built.capsule) built.capsule.set({state: state.capsule});
  skyChoices();
  settleSky();
  if (match) restartRound();
  controls();
  say();
}

// ---------- Visits, one at a time ----------

const kindNow = () => (state.capsule === 'empty' ? 'empty' : 'stocked');
/** Why no visit may play now, or null. */
function refusal() {
  if (reduce && reduce.matches && state.motion === 'live') return 'Your system asks for reduced motion, so the page is held: nobody walks, and no visit plays.';
  if (held()) return 'Held: nobody walks, and no visit plays. Everyone is at their station in the held pose.';
  if (state.capsule === 'unknown') return 'The capsule’s state is not known: no visit plays at all.';
  return null;
}
function visit(id) {
  if (!director || refusal() || step || match || checking || director.visits.size) return false;
  return Boolean(director.start(id, kindNow()));
}

// ---------- As in a match ----------

const clockText = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
function log(text, strong = false) {
  const list = $('log'), item = document.createElement('li');
  item.innerHTML = `<span class="t">${clockText(match ? match.clock : 0)}</span> ${strong ? `<strong>${text}</strong>` : text}`;
  list.append(item);
  while (list.children.length > 9) list.firstChild.remove();
  list.scrollTop = list.scrollHeight;
}
function nextRound() {
  const rounds = roundsFor(state.view, state.capsule === 'unknown' ? 'stocked' : state.capsule);
  match.index = (match.index + 1) % rounds.length;
  match.round = rounds[match.index];
  match.plan = planRound(state.view, match.round.turns, {availability: state.capsule, reduced: held(), stops: match.round.stops});
  match.from = match.clock;
  match.done = new Set();
  match.rounds += 1;
  log(`Round ${match.rounds}: ${match.round.name.toLowerCase()}. ${match.round.about}`, true);
}
function restartRound() {
  director.cancelAll({atOnce: held()});
  match.index -= 1;
  match.rounds -= 1;
  nextRound();
}
function matchTick(now) {
  if (!match) return;
  match.raf = requestAnimationFrame(matchTick);
  if (match.last !== null) match.clock += Math.min(250, now - match.last);
  match.last = now;
  const t = match.clock - match.from, {round, plan, done} = match, once = key => (done.has(key) ? false : (done.add(key), true));
  const lastId = round.turns[round.turns.length - 1].id, viewer = built.spec.viewer;
  for (const turn of round.turns) {
    if (t < turn.at || !once(`turn ${turn.id}`)) continue;
    const name = nameOf(turn.id), v = plan.visits.find(q => q.id === turn.id), none = plan.none.find(q => q.id === turn.id);
    if (turn.id === lastId) { log(`${name}’s turn ends, the round’s last: turn play is over. Every visit stops, and ${name}’s never begins.`); continue; }
    if (none) log(`${name}’s turn ends. No visit: ${none.why}.`);
    else if (!v) log(`${name}’s turn ends.`);
    else if (v.waited > 0) log(`${name}’s turn ends. The capsule is in use: ${name} keeps working for ${(v.waited / 1000).toFixed(1)} s${v.waited > WAIT.full ? ', and the visit will be brief' : ''}.`);
    else log(`${name}’s turn ends.`);
  }
  for (const v of plan.visits) {
    if (t >= v.start && once(`start ${v.id}`)) {
      const what = v.kind === 'brief' ? 'a brief visit' : v.kind === 'empty' ? 'a visit to the empty capsule' : 'a whole visit';
      if (v.id === viewer) log(`${nameOf(v.id)} (you, in this view) sets off: ${what}. Your own view does not draw you; the capsule is in use for the others.`);
      else { director.start(v.id, v.kind); log(`${nameOf(v.id)} sets off: ${what}.`); }
    }
    if (v.cancelAt !== null && t >= v.cancelAt && once(`stop ${v.id}`)) director.cancel(v.id);
  }
  if (t >= round.length) nextRound();
}
function startMatch() {
  if (match || !director) return;
  if (step) stepOut();
  director.cancelAll({atOnce: true});
  $('log').textContent = '';
  match = {index: -1, rounds: 0, clock: 0, last: null, raf: 0};
  state.match = true;
  nextRound();
  match.raf = requestAnimationFrame(matchTick);
}
function stopMatch() {
  if (!match) return;
  cancelAnimationFrame(match.raf);
  match = null;
  state.match = false;
  if (director) director.cancelAll({atOnce: held()});
}

// ---------- One drawing at a time ----------

function stepTo(id, index) {
  if (!director || checking) return;
  if (match) stopMatch();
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
  for (const key of ['view', 'phone', 'motion', 'pct', 'capsule']) pressed(key, state[key]);
  $('squares').checked = state.squares;
  $('capsule-hint').textContent = CAPSULE_HINT[built && built.spec.capsule ? 'in' : 'out'];
  const ids = built ? Object.keys(built.walks).sort((a, b) => ROOM_B_CREW[a].num - ROOM_B_CREW[b].num) : [];
  const busy = Boolean(director && director.visits.size), why = refusal();
  const visits = $('visits');
  if (visits.dataset.for !== `${state.view}`) {
    visits.dataset.for = state.view;
    visits.textContent = '';
    for (const id of ids) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.visit = id;
      b.innerHTML = `<span class="n">${ROOM_B_CREW[id].num}</span>${ROOM_B_CREW[id].name}`;
      b.addEventListener('click', () => visit(id));
      visits.append(b);
    }
    const sel = $('step-who');
    sel.textContent = '';
    for (const id of ids) { const o = document.createElement('option'); o.value = id; o.textContent = `${ROOM_B_CREW[id].num} ${ROOM_B_CREW[id].name}`; sel.append(o); }
  }
  for (const b of visits.querySelectorAll('button')) {
    b.disabled = Boolean(why) || busy || Boolean(step) || Boolean(match) || checking;
    b.setAttribute('aria-pressed', String(Boolean(director && director.visits.has(b.dataset.visit) && !step)));
  }
  const m = $('match');
  m.setAttribute('aria-pressed', String(Boolean(match)));
  m.textContent = match ? 'Stop the match' : 'As in a match';
  m.disabled = checking || Boolean(step);
  $('match-box').hidden = !match;
  $('step-box').classList.toggle('on', Boolean(step));
  const range = $('step-at');
  range.max = String(step ? step.count - 1 : 0);
  range.value = String(step ? step.index : 0);
  range.disabled = !step;
  $('step-prev').disabled = !step || step.index <= 0;
  $('step-next').disabled = !step || step.index >= step.count - 1;
  $('step-out').disabled = !step;
  $('step-in').disabled = Boolean(step) || checking;
  $('checks-run').disabled = checking || !built;
}

function say(event) {
  if (!built) return;
  const line = $('now'), detail = $('detail'), why = refusal();
  let text, more = '';
  if (step) {
    const e = step.entry, name = nameOf(step.id);
    text = `Looking at one drawing: ${name}, ${step.index + 1} of ${step.count}.`;
    const beat = director.visits.get(step.id)?.label;
    more = `${name} ${doing(step.part)}${beat ? ` · ${beat}` : ''}${e ? ` · seen from ${Math.round(e.seen)}° · ${e.drawnDepth.toFixed(2)} m from the camera` : step.part === 'stop' ? '' : ' · out of the frame: nothing is drawn'}`;
  } else if (match) {
    text = why ?? 'A match is playing: the visits follow the turns.';
    more = [...director.visits.values()].map(v => `${nameOf(v.id)} ${doing(v.part)}`).join(' · ');
  } else if (why) text = why;
  else if (director.visits.size) {
    const v = [...director.visits.values()][0];
    text = `${nameOf(v.id)} ${doing(v.part)}.`;
    more = `Drawing ${v.frame + 1} of ${v.visit.frames.length}${v.label ? ` · ${v.label}` : ''}${v.standing?.behind?.length ? ` · behind ${v.standing.behind.join(' and ')}` : ''}`;
  } else text = 'Everyone is at their station. Play a visit, or start a match.';
  // The line that is read out changes only when what happens changes; the count beside it is not read out.
  if (line.textContent !== text) line.textContent = text;
  if (detail.textContent !== more) detail.textContent = more;
}

function change(key, value) {
  if (state[key] === value || checking) return;
  if (key === 'view' && !BUILT.includes(value)) return;
  state[key] = value;
  if (key === 'view' || key === 'phone') build();
  else {
    if (key === 'capsule' && !step && director) { if (state.capsule === 'unknown') director.cancelAll(); }
    apply();
  }
}

for (const group of document.querySelectorAll('[data-set]')) {
  const key = group.dataset.set;
  for (const b of group.querySelectorAll('button')) b.addEventListener('click', () => change(key, key === 'pct' ? Number(b.dataset.value) : b.dataset.value));
}
$('squares').addEventListener('change', e => { state.squares = e.target.checked; apply(); });
$('sky-at').addEventListener('change', e => { state.sky = e.target.value; settleSky(); });
$('match').addEventListener('click', () => { if (match) stopMatch(); else startMatch(); controls(); say(); });
$('step-in').addEventListener('click', () => stepTo($('step-who').value, 0));
$('step-who').addEventListener('change', e => { if (step) stepTo(e.target.value, 0); });
$('step-prev').addEventListener('click', () => step && stepTo(step.id, step.index - 1));
$('step-next').addEventListener('click', () => step && stepTo(step.id, step.index + 1));
$('step-at').addEventListener('input', e => step && stepTo(step.id, Number(e.target.value)));
$('step-out').addEventListener('click', () => { stepOut(); controls(); say(); });
if (reduce) reduce.addEventListener('change', apply);
addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => {
  if (!built) return;
  // Out of sight, nothing runs: the people's own clocks and the visits wait.
  for (const person of Object.values(built.people)) { if (document.hidden) person.handle.suspend(); else person.handle.resume(); }
  if (document.hidden) director.suspend(); else director.resume();
  if (match) match.last = null;
});

// ---------- The checks ----------

const fmt = n => (n < 0.005 ? '0' : n.toFixed(2));
async function checks({pcts = [100, 200]} = {}) {
  if (checking || !built) return null;
  if (match) stopMatch();
  if (step) stepOut();
  director.cancelAll({atOnce: true});
  checking = true;
  controls();
  const out = $('checks-out'), keep = state.pct, wasHeld = state.motion;
  out.textContent = 'Checking: every drawing of every visit is put up once…';
  let result = null;
  try {
    result = await runChecks({built, overlay, director, pcts, kind: kindNow(), setPct: pct => { state.pct = pct; overlay.set({pct}); }, tick: (done, of) => { out.textContent = `Checking: ${done} of ${of} visits stepped through…`; }});
  } finally {
    state.pct = keep;
    state.motion = wasHeld;
    checking = false;
    apply();
  }
  const rows = result.people.map(p => `<tr><td>${p.name}</td><td class="n">${p.frames}</td><td class="n">${p.shown}</td><td class="n">${fmt(p.feet.slideX)} / ${fmt(p.feet.slideY)}</td><td class="n">${fmt(p.ends)}</td><td class="n">${p.joins === null ? 'no station here' : fmt(p.joins)}</td><td>${Object.entries(p.behind).map(([name, n]) => `${name} in ${n}`).join(', ') || 'nothing'}</td></tr>`).join('');
  const tagRows = Object.entries(result.tags).map(([pct, t]) => { const list = Object.entries(t.issues); return `<tr><td>${pct}% text</td><td class="n">${t.drawings}</td><td>${list.length ? list.map(([issue, where]) => `${issue} (${where[0]})`).join('; ') : 'none: every tag whole, apart, and off every face, control and chip'}</td></tr>`; }).join('');
  out.innerHTML = `<p><strong>${result.ok ? 'All within the brief' : 'Not all within the brief'}</strong> on ${state.phone.replace('x', ' × ')}, view ${state.view}: a planted foot moves at most ${fmt(result.worst.slideX)} px across and ${fmt(result.worst.slideY)} px down in a drawing (the brief: under 2).</p>`
    + `<div class="scroll mid"><table><thead><tr><th>Visitor</th><th>Drawings in a visit</th><th>In the frame</th><th>Planted foot, most px a drawing (across / down)</th><th>Walk’s ends off the listed points, px</th><th>Leaving and coming back off the station’s feet, px</th><th>Behind (drawings)</th></tr></thead><tbody>${rows}</tbody></table></div>`
    + `<div class="scroll mid"><table><thead><tr><th>Name tags</th><th>Drawings checked</th><th>Found</th></tr></thead><tbody>${tagRows}</tbody></table></div>`;
  return result;
}
$('checks-run').addEventListener('click', () => { checks(); });

// ---------- For the check tools ----------

let ready;
globalThis.roomB = {
  state, BUILT, checks,
  get built() { return built; },
  get director() { return director; },
  get overlay() { return overlay; },
  get step() { return step; },
  get match() { return match; },
  /** Sets the page's state and waits until it shows. */
  async set(patch = {}) {
    const rebuild = (patch.view && patch.view !== state.view) || (patch.phone && patch.phone !== state.phone);
    Object.assign(state, patch);
    if (rebuild) await build(); else apply();
    return {...state};
  },
  visit, stepTo, stepOut, startMatch, stopMatch, timesOf,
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
  /** For the cost measure: the sky runs on from a moment of the voyage (s), so every row sees the same sky. */
  skyFrom(seconds) { if (built.sky) built.sky.settle({from: seconds}); return Boolean(built.sky); },
  get ready() { return ready; },
};
ready = build();
