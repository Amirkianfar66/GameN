// Room A groundwork: the page's live stage. One neutral stage at a time: a person, a view and a stage size are chosen,
// and the person is shown at work, getting up and coming back, or away (what the station keeps).
// The stage takes no input of its own and nothing here advances anything. Nothing here is in the repository.

import {mountGround, PHONES, SEEN_IN} from './ground-stage.mjs';

const NAMES = {c3: 'Lyra', c1: 'Vega'};
const SIZES = {'390x844': '390 × 653', '402x742': '402 × 551', '430x932': '430 × 741'};
const PARTS = {stop: 'The work stops', rise: 'Getting up', there: 'Walking to the capsule’s standing place (provisional path)', at: 'At the standing place (nothing is played there yet)', back: 'Walking back', settle: 'Settling'};
const $ = id => document.getElementById(id);
const data = JSON.parse($('ground-data').textContent);
const rowOf = (id, view, phone) => data.rows.find(r => r.id === id && r.view === view && r.phone === phone);

const state = {id: 'c3', view: 'A', phone: '390x844', work: true, away: false, guides: false, tags: true, reduced: false, visiting: false};
let stage = null;

const live = $('live'), host = $('host'), fit = $('fit');
const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const still = () => state.reduced || Boolean(reduce && reduce.matches);

function scale() {
  if (!stage) return;
  // On a narrow screen the stage's column has no box of its own (display: contents), so the room is the live box's.
  const w = stage.el.offsetWidth, h = stage.el.offsetHeight, room = fit.parentElement.clientWidth || live.clientWidth, k = Math.min(1, room / w);
  host.style.transform = `scale(${k})`;
  fit.style.width = `${Math.round(w * k)}px`;
  fit.style.height = `${Math.round(h * k)}px`;
}

function caption(extra = '') {
  const r = rowOf(state.id, state.view, state.phone), f = r.figure, e = f.edges;
  const cut = Object.entries(e).filter(([, v]) => v < 0).map(([k, v]) => `${k === 'foot' ? 'the bottom' : `the ${k}`} edge by ${Math.abs(v)} px`);
  $('now').textContent = `${NAMES[state.id]} · view ${state.view} · ${SIZES[state.phone]}${extra ? ` · ${extra}` : ''}`;
  const a = Math.abs(r.seenDeg), from = a > 172 ? 'from straight behind' : `${a > 100 ? 'from behind, ' : ''}from ${NAMES[state.id]}’s ${r.seenDeg > 0 ? 'right' : 'left'}`;
  $('detail').textContent = `Seen ${a}° round, ${from}, ${r.depthM.toFixed(2)} m from the camera. At the station the drawing is ${f.acrossM.toFixed(2)} m across and ${cut.length ? `passes ${cut.join(' and ')}` : `inside the frame (left ${e.left}, right ${e.right}, top ${e.top}, bottom ${e.foot} px to spare)`}.`;
}

function press() {
  for (const b of document.querySelectorAll('[data-person]')) b.setAttribute('aria-pressed', String(b.dataset.person === state.id));
  for (const b of document.querySelectorAll('[data-view]')) { b.hidden = !SEEN_IN[state.id].includes(b.dataset.view); b.setAttribute('aria-pressed', String(b.dataset.view === state.view)); }
  for (const b of document.querySelectorAll('[data-phone]')) b.setAttribute('aria-pressed', String(b.dataset.phone === state.phone));
  $('work').setAttribute('aria-pressed', String(state.work && !state.away));
  $('work').textContent = state.work ? 'At work' : 'Held still';
  $('away').setAttribute('aria-pressed', String(state.away));
  $('visit').disabled = state.visiting || still();
  $('work').disabled = state.visiting || state.away || still();
  $('away').disabled = state.visiting;
  $('visit-hint').hidden = !still();
}

function show() {
  if (!stage) return;
  stage.guides(state.guides);
  stage.tags(state.tags);
  if (state.away) { stage.showAway(); caption('away: what the station keeps'); }
  else { stage.showHome(); if (state.work && !still()) stage.play(); else stage.hold(); caption(state.work && !still() ? 'at work' : 'held still'); }
  press();
}

function mount() {
  if (stage) stage.dispose();
  state.visiting = false;
  if (!SEEN_IN[state.id].includes(state.view)) state.view = SEEN_IN[state.id][0];
  stage = mountGround(host, {view: state.view, id: state.id, phone: state.phone});
  scale();
  show();
  pace();
}

/**
 * On a phone the buttons lie under the stage, so a visit could start with the stage partly or wholly out of sight and
 * play unseen. The stage is brought into sight first, and then() is called when it has come to rest (at once if the
 * stage was whole in sight). A stage taller than the screen is shown by its foot, where the people are.
 */
function intoSight(then) {
  const f = fit.getBoundingClientRect(), high = window.innerHeight || document.documentElement.clientHeight;
  if (f.top >= -1 && f.bottom <= high + 1) { then(); return; }
  fit.scrollIntoView({block: f.height > high || f.top >= 0 ? 'end' : 'start', behavior: 'smooth'});
  const since = performance.now();
  let last = f.top, moved = false, same = 0;
  const wait = () => {
    const top = fit.getBoundingClientRect().top, waited = performance.now() - since;
    if (Math.abs(top - last) >= 0.5) { moved = true; same = 0; } else same += 1;
    last = top;
    if ((moved && same >= 3) || (!moved && waited > 250) || waited > 1500) then(); else requestAnimationFrame(wait);
  };
  requestAnimationFrame(wait);
}

for (const b of document.querySelectorAll('[data-person]')) b.addEventListener('click', () => { state.id = b.dataset.person; state.away = false; mount(); });
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => { state.view = b.dataset.view; state.away = false; mount(); });
for (const b of document.querySelectorAll('[data-phone]')) b.addEventListener('click', () => { state.phone = b.dataset.phone; if (state.visiting) { mount(); return; } stage.setPhone(state.phone); scale(); show(); });
$('work').addEventListener('click', () => { state.work = !state.work; show(); });
$('away').addEventListener('click', () => { state.away = !state.away; show(); });
$('guides').addEventListener('change', e => { state.guides = e.target.checked; stage.guides(state.guides); });
$('tags').addEventListener('change', e => { state.tags = e.target.checked; stage.tags(state.tags); });
$('reduced').addEventListener('change', e => {
  state.reduced = e.target.checked;
  if (state.reduced) live.setAttribute('data-motion', 'reduced'); else live.removeAttribute('data-motion');
  if (state.visiting) { state.visiting = false; stage.showHome(); }
  show();
});
$('visit').addEventListener('click', () => {
  if (state.visiting || still()) return;
  const wasAway = state.away;
  state.away = false;
  state.visiting = true;
  press();
  if (wasAway) { stage.showHome(); stage.hold(); caption('held still'); }
  const mine = stage;
  intoSight(() => {
    if (stage !== mine || !state.visiting) return;   // the person, the view or the motion setting was changed meanwhile
    const total = stage.frames.length;
    const started = stage.visit({
      onFrame(i, frame) { caption(`${PARTS[frame.part] ?? frame.part} · drawing ${i + 1} of ${total}`); },
      onEnd() { state.visiting = false; show(); },
    });
    if (!started) { state.visiting = false; show(); }
  });
});
if (reduce) reduce.addEventListener?.('change', () => { if (state.visiting) { state.visiting = false; stage.showHome(); } show(); });

// Nothing runs while the page is hidden or the stage is out of sight.
let seen = true, visible = !document.hidden;
const pace = () => { if (!stage) return; if (seen && visible) stage.resume(); else stage.suspend(); };
document.addEventListener('visibilitychange', () => { visible = !document.hidden; pace(); });
if ('IntersectionObserver' in window) new IntersectionObserver(entries => { seen = entries[entries.length - 1].isIntersecting; pace(); }).observe(fit);
window.addEventListener('resize', scale);

mount();
// For the checks: the page's own state.
window.groundPage = {get stage() { return stage; }, state, PHONES};
