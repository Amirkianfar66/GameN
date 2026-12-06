// mothership:dev-only
//
// The room scene's lifecycle probe (index.html?single=1&probe=1): the runtime component itself
// (../room-scene.mjs, unchanged), mounted on the phone pack's synthetic fixtures with a clock the probe
// moves, and driven through the updates the game makes (Frontend's model sends one every 250 ms). It
// checks, in the real DOM with the real CSS animations and the real focus, the four things Frontend's
// review of 03029b34 asked for (#261):
//   held      a Blackout window keeps the frame and every press square through a resize, lit and dark
//   private   layout() and the scene show no one in the dark or concealed; offers and the control are
//             dropped when concealed and when the viewer changes; nothing is left after dispose()
//   time      a still voyage stays still whatever the clock does, an update that rebuilds the pictures
//             included, and goes back on the clock when it runs
//   focus     the control, the positions and the press squares are kept across updates, and the focus
//             with them; it moves to the scene only when its offer ends, and onFocusReturn says which
//   films     (0.4.0, for the game's films) a stand-in keeps its tag and press square without its
//             figure; the recoil moves one figure, not its tag; the films container interleaves with
//             the scene by z-index, hides while concealed and is gone after dispose()
//   tags      (0.5.0, #222 item 34) the name tags whole and apart at the game's Large and Largest text,
//             at both phone sizes, inside the scene and clear of the room's name and its control; at
//             the standard text, where none meet, each where the pack puts it
//   overlays  (0.6.0) under the shell's overlays, offered people and positions step clear, on their own
//             place, and back when they go; the frame stays, held in a Blackout window too; the tags
//             keep clear; a square no step can clear is reported covered
//   blocked   (0.6.0, sheet 21) the Officer's block: a paper pill over its person's tag, clear of the
//             tags, the room's name and control and the overlays; none in the dark or once concealed;
//             (0.6.1) in a crowded room at the Largest text, under a choice's bar and the chip, at each
//             phone, still 8 px over its own tag
//   people    (0.7.1) each place's slots are body, front and floor, the floor under every band; whatever is
//             drawn in a slot is gone once the room goes dark or is concealed (the scene empties them itself)
//   painted   (0.7.0) Room B's painted view from the player's place: plate, sky, bands and slots in order,
//             tags only for the places it shows; the view held through a Blackout window; the set view
// With the device's Reduce motion (the check emulates it), it checks that setting instead.
// design/tools/room-scene-check.mjs runs it under the production headers and records each result.
// Desktop Chromium: not a phone, not Safari, not a screen reader.

import { mountRoomScene } from '../room-scene.mjs';
import { PAINTED_RELEASE, PAINTED_ROOMS } from '../painted.mjs';
import { SKY_EPOCH } from '../ambient.mjs';
import { paintedExtent } from '../framing.mjs';
import { slotsOf } from '../../../../../apps/game/hosted/board-v2-drawing/slots-four.mjs';

const frames = n => new Promise(done => { const step = k => (k ? requestAnimationFrame(() => step(k - 1)) : done()); step(n); });
const settled = () => new Promise(done => setTimeout(done, 0));
const near = (a, b, within) => Number.isFinite(a) && Math.abs(a - b) <= within;

/** Every ambient animation of a scene: its time and whether it runs. */
function voyage(scene) {
  const all = [...scene.element.querySelectorAll('svg.amb')].flatMap(svg => svg.getAnimations({ subtree: true }));
  const times = all.map(a => Number(a.currentTime));
  return { count: all.length, time: times[0], same: times.every(t => t === times[0]), paused: all.every(a => a.playState === 'paused'),
    running: all.every(a => a.playState === 'running') };
}
/**
 * Waits on the voyage itself: until every one of its animations has started (its `ready` promise), up to `limit`
 * frames. A play() is pending until the browser starts the animation in a committed frame, and until then its time
 * holds where it was set. Measured on 0.7.0 (30 November 2026), that took 2 to 4 frames, so a fixed wait of four
 * frames could read the voyage before it started. Returns the frames it took, or null when it did not start.
 */
async function voyageStarts(scene, limit = 120) {
  const all = [...scene.element.querySelectorAll('svg.amb')].flatMap(svg => svg.getAnimations({ subtree: true }));
  let started = false;
  Promise.all(all.map(a => a.ready)).then(() => { started = true; }, () => {});
  for (let n = 0; n <= limit; n += 1) {
    await settled();
    if (started) return n;
    await frames(1);
  }
  return null;
}
const geometry = scene => { const { frame, places } = scene.layout(); return JSON.stringify([frame.k, frame.tx, frame.ty, frame.panel, places]); };
const boxOf = node => node && JSON.stringify([node.style.left, node.style.top, node.style.width, node.style.height]);

export async function runRoomSceneProbe({ host, base, size, large, phones, crowd }) {
  const checks = [];
  const check = (id, ok, detail = {}) => { checks.push({ id, ok: !!ok, detail }); };
  const intents = [], returns = [];
  const handlers = {
    onSeat: seat => intents.push(['seat', seat]), onSlot: slot => intents.push(['slot', slot]), onControl: id => intents.push(['control', id]),
    onFocusReturn: ended => returns.push(ended),
  };
  let t = 1000;
  const clock = { now: () => SKY_EPOCH + t };
  const mount = input => mountRoomScene(host, { ...base, clock, size, ...input }, handlers);
  const tick = (scene, n) => { for (let i = 0; i < n; i += 1) { t += 250; scene.update({ active: i % 2 ? base.active : base.self }); } };
  // A group that throws fails, and the others still run; whatever it mounted is cleared away.
  const guarded = async (group, run) => {
    try { await run(); } catch (error) { check(`${group}: ran without an exception`, false, { error: String(error?.stack ?? error) }); }
    host.replaceChildren();
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // The device's Reduce motion, with the game's own setting off and a trusted clock: still, at the clock's moment.
    t = 5000;
    const scene = mount({ reducedMotion: false });
    const first = voyage(scene);
    t = 8000;
    tick(scene, 4);
    scene.update({ status: 'live' });
    const later = voyage(scene);
    check('device-reduced: the voyage stands still at the clock\'s moment and stays there', first.count > 0 && first.paused && first.time === 5000 && later.paused && later.time === 5000,
      { animations: first.count, first: first.time, afterUpdates: later.time });
    scene.dispose();
    return { mode: 'device-reduced', ok: checks.every(c => c.ok), checks };
  }

  // 1 · held: one Blackout window, 390 × 653 → 430 × 741, lit preview then dark, new insets.
  await guarded('held', async () => {
    const scene = mount({ hold: null, control: null, targets: null });
    const lit = geometry(scene);
    scene.update({ hold: 'blackout-1', targets: { slots: ['B5'], picked: null, icon: 'move' } });
    const slot = scene.element.querySelector('.ms-rs-slot');
    const box = boxOf(slot);
    const steps = [];
    for (const change of [{ size: large }, { lighting: 'dark' }, { insets: { top: 70, bottom: 20 } }, { size }, { size: large, hold: true }]) {
      scene.update(change);
      const now = scene.element.querySelector('.ms-rs-slot');
      steps.push({ change: Object.keys(change).join('+'), same: geometry(scene) === lit, held: scene.layout().frame.held, slotKept: now === slot, slotBox: boxOf(now) === box });
    }
    check('held: one window keeps the frame and every press square through a resize, lit and dark', steps.every(s => s.same && s.held && s.slotKept && s.slotBox)
      && scene.element.style.width === `${large.width}px`, { steps, sceneWidth: scene.element.style.width });
    scene.update({ hold: null, lighting: 'lit', targets: null, insets: { top: 46, bottom: 8 } });
    const after = scene.layout().frame;
    check('held: the window ends and the room is framed again in the current size', !after.held && after.panel.width === large.width && geometry(scene) !== lit,
      { panel: after.panel, held: after.held });
    scene.dispose();
  });

  // 1b · held across a remount (0.5.1, #309's finding 1): the Board view disposes the scene; the next scene of the
  // room, mounted in the same dark window and given the first one's hold(), keeps the frame and every press square.
  await guarded('held', async () => {
    const first = mount({ hold: null, control: null, targets: null });
    const lit = geometry(first);
    const none = first.hold();
    first.update({ hold: 'blackout-9' });
    first.update({ lighting: 'dark', people: [] });
    const held = first.hold();
    first.dispose();
    const after = first.hold();
    const second = mount({ hold: 'blackout-9', lighting: 'dark', people: [], size: large, heldFrame: held, control: null, targets: null });
    const kept = { same: geometry(second) === lit, held: second.layout().frame.held };
    second.dispose();
    const third = mount({ hold: 'blackout-9', lighting: 'dark', people: [], size: large, control: null, targets: null });
    const fresh = { cold: third.layout().frame.cold, same: geometry(third) === lit };
    third.dispose();
    const keys = held ? Object.keys(held).sort().join(',') : null;
    check('held: across a remount in the same window (the Board, then Room again, in another size), a scene given hold() keeps the frame and every press square; without it, every place is framed; hold() is geometry alone, null outside a window and after dispose()',
      none === null && keys === 'cold,context,k,panel,tx,ty,window,zoom' && Object.isFrozen(held) && held.window === 'blackout-9' && after === null
      && kept.same && kept.held && fresh.cold && !fresh.same, { none, keys, window: held?.window, after, kept, fresh });
  });

  // 2 · private: who is where only while the lit room shows them; this viewer's offers and control only.
  await guarded('private', async () => {
    const scene = mount({ targets: { seats: [3, 6, 8], picked: [6] } });
    const q = selector => scene.element.querySelectorAll(selector).length;
    const lit = scene.layout();
    const figuresLit = q('.ms-rs-fig');
    check('private: lit, layout() gives who is where', lit.people.length === 4 && lit.people.every(p => p.slot && p.side > 0), { people: lit.people.map(p => [p.seat, p.slot]) });
    scene.update({ lighting: 'dark', hold: 'blackout-2', targets: null, control: null });
    const dark = scene.layout();
    check('private: dark, layout() is geometry alone and nobody is drawn', dark.people.length === 0 && dark.places.length === 5 && q('.ms-rs-fig') + q('.ms-rs-tag') + q('.ms-rs-press') === 0,
      { people: dark.people.length, places: dark.places.length, drawn: q('.ms-rs-fig') + q('.ms-rs-tag') });
    scene.update({ lighting: 'lit', hold: null, control: base.control, targets: { seats: [3, 6], picked: [] } });
    scene.update({ status: 'concealed' });
    const hidden = scene.layout();
    const nothing = q('.ms-rs-fig') + q('.ms-rs-tag') + q('.ms-rs-press') + q('.ms-rs-slot') + q('.ms-rs-control') + q('.ms-rs-art') + q('.ms-rs-label');
    check('private: concealed, nothing of the room, not even its name', hidden.people.length === 0 && nothing === 0 && scene.element.getAttribute('aria-label') === 'Room hidden'
      && !('room' in scene.element.dataset), { people: hidden.people.length, drawn: nothing, label: scene.element.getAttribute('aria-label') });
    scene.update({ targets: { seats: [3] } });
    const offeredConcealed = q('.ms-rs-press');
    scene.update({ status: 'live' });
    check('private: offers and the control are dropped when concealed, not kept for when it shows', offeredConcealed === 0 && q('.ms-rs-press') === 0 && q('.ms-rs-control') === 0,
      { pressesWhileConcealed: offeredConcealed, presses: q('.ms-rs-press'), controls: q('.ms-rs-control') });
    // 0.5.1 (#309's finding 2): the wake gave the status alone, so nobody comes back, not even "you"; a fresh
    // input brings the people back.
    const woke = scene.layout();
    const empty = { figures: q('.ms-rs-fig'), tags: q('.ms-rs-tag'), you: scene.element.querySelectorAll('.ms-rs-tag[data-self], .ms-rs-you').length, people: woke.people.length };
    scene.update({ people: base.people, self: base.self, active: base.active });
    const back = { figures: q('.ms-rs-fig'), people: scene.layout().people.length };
    check('private: concealed drops the people too; a wake with the status alone shows the room empty, and a fresh input brings them back (0.5.1)',
      empty.figures + empty.tags + empty.you + empty.people === 0 && back.figures === figuresLit && back.people === lit.people.length, { empty, back, figuresLit, peopleLit: lit.people.length });
    scene.update({ targets: { seats: [3, 6], picked: [] }, control: base.control });
    const before = [q('.ms-rs-press'), q('.ms-rs-control')];
    scene.update({ self: 5 });
    const another = [q('.ms-rs-press'), q('.ms-rs-control')];
    scene.update({ self: null });
    check('private: a new viewer, or a shared display, never gets the last viewer\'s offers or control', before.join() === '2,1' && another.join() === '0,0' && q('.ms-rs-press') + q('.ms-rs-control') === 0,
      { before, afterViewerChange: another });
    const element = scene.element;
    scene.dispose();
    check('private: after dispose(), no layout and no element', scene.layout() === null && !element.isConnected && !host.querySelector('.ms-room-scene'), {});
  });

  // 3 · time: still while reduced, reconnecting or suspended, whatever the clock does; back on the clock when live.
  await guarded('time', async () => {
    t = 1000;
    const scene = mount({ reducedMotion: true });
    const a = voyage(scene);
    t = 9000;
    scene.update({ active: base.self });
    const b = voyage(scene);
    check('time: Reduce motion, the clock 1 s → 9 s and an update: still at 1 s', a.count > 0 && a.paused && a.same && a.time === 1000 && b.paused && b.time === 1000,
      { animations: a.count, mounted: a.time, afterUpdate: b.time });
    tick(scene, 8);
    scene.update({ status: 'stale' });
    t = 12000;
    tick(scene, 4);
    const c = voyage(scene);
    check('time: eight 250 ms model updates, then reconnecting: still at 1 s', c.paused && c.time === 1000, { time: c.time, clock: t });
    const live = t;
    scene.update({ status: 'live', reducedMotion: false });
    const d = voyage(scene);
    // Read once it has started, and a frame on: not after a fixed count of frames (see voyageStarts).
    const startedAfter = await voyageStarts(scene);
    await frames(1);
    const e = voyage(scene);
    check('time: back in motion, on the clock again', d.running && near(d.time, live, 1) && startedAfter !== null && e.running && e.time > d.time,
      { resumedAt: d.time, clock: live, startedAfterFrames: startedAfter, aFrameLater: e.time });
    scene.suspend();
    const f = voyage(scene);
    t = 30000;
    tick(scene, 6);
    const g = voyage(scene);
    check('time: suspended, it stands where it was, through clock and updates', f.paused && f.time >= e.time && f.time < live + 5000 && g.paused && g.time === f.time,
      { suspendedAt: f.time, afterUpdates: g.time, clock: t });
    scene.resume();
    const h = voyage(scene);
    check('time: resumed, on the clock again', h.running && near(h.time, t, 1) && t > f.time + 10000, { resumedAt: h.time, clock: t });
    await frames(2);
    scene.update({ clock: null });
    const i = voyage(scene);
    t = 45000;
    tick(scene, 2);
    check('time: the clock withdrawn while running, it stands where it was (no jump to 0 s)', i.paused && i.time >= 30000 && voyage(scene).time === i.time, { time: i.time });
    scene.dispose();
    const none = mountRoomScene(host, { ...base, size, clock: null }, handlers);
    const j = voyage(none);
    none.update({ active: base.self });
    none.update({ reducedMotion: true });
    none.update({ reducedMotion: false });
    const k = voyage(none);
    check('time: no trusted clock ever given, still at 0 s', j.count > 0 && j.paused && j.time === 0 && k.paused && k.time === 0, { mounted: j.time, afterUpdates: k.time });
    none.dispose();
  });

  // 3b · time across a rebuild (Frontend's re-review of 0.2.0): one update that both rebuilds the
  // pictures (a new size) and stops the voyage keeps it where it stood, not at 0 s or at the clock,
  // which has moved on meanwhile. And a voyage concealed while it runs shows again where it stood.
  await guarded('time', async () => {
    for (const [label, change] of [['the clock withdrawn', { clock: null }], ['reconnecting', { status: 'stale' }], ['Reduce motion', { reducedMotion: true }]]) {
      t = 12000;
      const scene = mount({ hold: null });
      await frames(4);
      const svg = scene.element.querySelector('svg.amb');
      const running = voyage(scene);
      t = 40000;
      scene.update({ ...change, size: large });
      const after = voyage(scene);
      const rebuilt = scene.element.querySelector('svg.amb') !== svg;
      t = 52000;
      tick(scene, 2);
      const later = voyage(scene);
      check(`time: ${label} and a resize in one update: still where it stood, not 0 s or the clock`, running.running && rebuilt && after.paused && after.same
        && after.time >= running.time && after.time < running.time + 1000 && later.time === after.time,
        { stood: running.time, after: after.time, clock: 40000, rebuilt, afterUpdates: later.time });
      scene.dispose();
    }
    t = 12000;
    const scene = mount({ hold: null });
    await frames(4);
    const running = voyage(scene);
    t = 30000;
    scene.update({ status: 'concealed' });
    t = 40000;
    scene.update({ status: 'live', reducedMotion: true });
    const shown = voyage(scene);
    check('time: concealed while running, then shown with Reduce motion: where it stood when hidden', running.running && shown.count > 0 && shown.paused && shown.same
      && shown.time >= running.time && shown.time < running.time + 1000, { stood: running.time, shown: shown.time, clockWhenHidden: 30000, clockWhenShown: 40000 });
    scene.dispose();
  });

  // 4 · focus: kept across ordinary updates; moved to the scene, and reported, only when its offer ends.
  await guarded('focus', async () => {
    const scene = mount({ targets: null });
    const root = scene.element;
    const control = root.querySelector('.ms-rs-control');
    control.focus();
    tick(scene, 8);
    scene.update({ control: { ...base.control, label: 'Windows · 3' } });
    const kept = root.querySelector('.ms-rs-control') === control && document.activeElement === control && control.querySelector('.ms-rs-control__label').textContent === 'Windows · 3';
    scene.update({ control: { ...base.control, enabled: false } });
    control.click();
    const off = control.getAttribute('aria-disabled') === 'true' && document.activeElement === control && intents.length === 0;
    scene.update({ control: base.control });
    control.click();
    const on = control.getAttribute('aria-disabled') === null && JSON.stringify(intents) === '[["control","windows"]]';
    scene.update({ status: 'stale' });
    await settled();
    const moved = document.activeElement === root && !control.isConnected && JSON.stringify(returns) === '[{"intent":"control","value":"windows"}]';
    check('focus: the control is kept through updates, a new label and turning off and on; when it ends the focus moves to the scene', kept && off && on && moved,
      { kept, off, on, moved, returns: [...returns] });

    // Offered positions in the dark: kept by place; reconnecting makes them unavailable but keeps the focus.
    scene.update({ status: 'live', lighting: 'dark', hold: 'blackout-3', targets: { slots: ['B5'], picked: null, icon: 'move' } });
    const slot = root.querySelector('.ms-rs-slot[data-value="B5"]');
    slot.focus();
    tick(scene, 8);
    scene.update({ targets: { slots: ['B5', 'B1'], picked: 'B5', icon: 'move' } });
    const slotKept = root.querySelector('.ms-rs-slot[data-value="B5"]') === slot && document.activeElement === slot && slot.hasAttribute('data-picked');
    scene.update({ status: 'stale' });
    slot.click();
    const slotOff = slot.isConnected && slot.getAttribute('aria-disabled') === 'true' && document.activeElement === slot && intents.length === 1;
    scene.update({ status: 'live' });
    slot.click();
    const slotOn = JSON.stringify(intents.at(-1)) === '["slot","B5"]';
    scene.update({ targets: null });
    await settled();
    const slotMoved = document.activeElement === root && JSON.stringify(returns.at(-1)) === '{"intent":"slot","value":"B5"}';
    check('focus: an offered position is kept through updates and reconnecting; when the offer ends the focus moves to the scene', slotKept && slotOff && slotOn && slotMoved,
      { slotKept, slotOff, slotOn, slotMoved });

    // A person's press square: kept through ticks and a pick; removed with its offer.
    scene.update({ lighting: 'lit', hold: null, targets: { seats: [3, 6, 8], picked: [] } });
    const press = root.querySelector('.ms-rs-person[data-seat="6"] .ms-rs-press');
    press.focus();
    tick(scene, 8);
    scene.update({ targets: { seats: [3, 6, 8], picked: [6] } });
    const pressKept = root.querySelector('.ms-rs-person[data-seat="6"] .ms-rs-press') === press && document.activeElement === press && press.hasAttribute('data-picked');
    const before = returns.length;
    scene.update({ targets: { seats: [6, 8], picked: [6] } });
    await settled();
    const quiet = returns.length === before && document.activeElement === press;
    scene.update({ targets: { seats: [8], picked: [] } });
    await settled();
    const pressMoved = document.activeElement === root && JSON.stringify(returns.at(-1)) === '{"intent":"seat","value":"6"}' && returns.length === before + 1;
    check('focus: a press square is kept through updates and a pick; only the focused one ending moves the focus', pressKept && quiet && pressMoved,
      { pressKept, quiet, pressMoved });
    scene.dispose();
  });

  // 5 · films (0.4.0): what the game's films need from the scene.
  await guarded('films', async () => {
    const scene = mount({ targets: null });
    const root = scene.element;
    const first = base.people[0].seat, seat = String(first);
    const person = s => root.querySelector(`.ms-rs-person[data-seat="${s}"]`);
    const figs = s => [...(person(s)?.querySelectorAll('.ms-rs-fig') ?? [])];
    const seen = s => figs(s).length > 0 && figs(s).every(n => getComputedStyle(n).visibility === 'visible');
    const others = base.people.slice(1).map(p => String(p.seat));

    // A stand-in: its figure is not drawn; its tag, its place in layout() and its press square stay.
    scene.update({ standIns: [first], targets: { seats: [first], picked: [] } });
    const hidden = figs(seat).length > 0 && figs(seat).every(n => getComputedStyle(n).visibility === 'hidden');
    const kept = !!person(seat)?.querySelector('.ms-rs-tag') && !!person(seat)?.querySelector('.ms-rs-press')
      && scene.layout().people.some(p => String(p.seat) === seat);
    const othersSeen = others.every(seen);
    scene.update({ standIns: [] });
    const restored = seen(seat);
    check('films: a stand-in keeps its tag, its place and its press square without its figure, and only its own',
      hidden && kept && othersSeen && restored, { hidden, kept, othersSeen, restored });

    // The recoil: one figure moves by dx, dy; its tag stays; null puts it back. No other figure moves. 0.7.1: the offset
    // is clamped to the blocked film's largest recoil (BRACE_LIMIT), so 6, -3 moves it 2, -1.
    const at = n => { const r = n.getBoundingClientRect(); return [r.left, r.top]; };
    const figure = figs(seat)[0], tagNode = person(seat).querySelector('.ms-rs-tag'), other = figs(others[0])[0];
    const [fx, fy] = at(figure), tagBefore = at(tagNode), otherBefore = at(other);
    scene.update({ brace: { seat: first, dx: 6, dy: -3 } });
    const [bx, by] = at(figure);
    const moved = near(bx - fx, 2, 0.5) && near(by - fy, -1, 0.5) && figs(seat)[0] === figure;
    const still = JSON.stringify(at(tagNode)) === JSON.stringify(tagBefore) && JSON.stringify(at(other)) === JSON.stringify(otherBefore);
    scene.update({ brace: null });
    const back = JSON.stringify(at(figure)) === JSON.stringify([fx, fy]);
    check('films: the recoil moves one figure by dx, dy, clamped to the blocked film\'s largest recoil (6, -3 moves it 2, -1), and not its tag or anyone else; null puts it back',
      moved && still && back, { moved: [bx - fx, by - fy], still, back });

    // The films container: in the scene's own stacking context, making none of its own, so a film at
    // z-index 3000 lies under a press square (3100) and one at 3300 over it.
    const films = scene.films;
    const style = getComputedStyle(films);
    const own = films.parentElement === root && style.position === 'absolute' && style.zIndex === 'auto'
      && films.getAttribute('aria-hidden') === 'true' && films.childElementCount === 0;
    const press = person(seat).querySelector('.ms-rs-press');
    const box = press.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
    const film = document.createElement('span');
    Object.assign(film.style, { position: 'absolute', inset: '0', pointerEvents: 'auto', zIndex: '3000' });
    films.append(film);
    const under = document.elementFromPoint(x, y) === press;
    film.style.zIndex = '3300';
    const over = document.elementFromPoint(x, y) === film;
    film.remove();
    scene.update({ status: 'concealed' });
    const concealed = films.hidden && getComputedStyle(films).display === 'none';
    scene.update({ status: 'live' });
    const shown = !films.hidden && getComputedStyle(films).display !== 'none';
    scene.dispose();
    const gone = scene.films === null && !films.isConnected;
    check('films: the films container interleaves with the scene by z-index, hides while concealed and is gone after dispose()',
      own && under && over && concealed && shown && gone, { own, under, over, concealed, shown, gone });
  });

  // 6 · tags (0.5.0, #222 item 34): whole and apart at every text size; the game's Large and Largest
  // text is the root's font size, 150 % and 200 %, as its settings set it.
  await guarded('tags', async () => {
    const html = document.documentElement, was = html.style.fontSize;
    const look = scene => {
      const root = scene.element, o = root.getBoundingClientRect();
      const rel = r => ({ left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top });
      const tags = [...root.querySelectorAll('.ms-rs-tag')].map(n => {
        const b = n.getBoundingClientRect();
        const whole = [...n.children].every(k => { const r = k.getBoundingClientRect(); return r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5; });
        return { seat: n.closest('.ms-rs-person').dataset.seat, ...rel(b), whole };
      });
      const kept = [...root.querySelectorAll('.ms-rs-label, .ms-rs-control')].map(n => rel(n.getBoundingClientRect()));
      return { tags, kept, width: o.width, height: o.height };
    };
    const meet = (a, b, g) => a.left < b.right + g && b.left < a.right + g && a.top < b.bottom + g && b.top < a.bottom + g;
    const judge = ({ tags, kept, width, height }) => ({
      count: tags.length,
      whole: tags.every(t => t.whole),
      apart: tags.every((a, i) => tags.every((b, j) => j <= i || !meet(a, b, 2 - 0.01))),
      inside: tags.every(t => t.left >= 4 - 0.5 && t.top >= 4 - 0.5 && t.right <= width - 4 + 0.5 && t.bottom <= height - 4 + 0.5),
      clear: tags.every(t => kept.every(k => !meet(t, k, 0))),
    });
    try {
      // The standard text: none meet in Room B, so each is where the pack puts it: centred on its press
      // square (kept 4 px inside), its top 2 px above the square's foot, and no lower than 34 px above
      // the scene's foot (the 8 px inset and a 26 px tag).
      html.style.fontSize = '';
      const scene = mount({ targets: null });
      const std = look(scene), people = new Map(scene.layout().people.map(p => [String(p.seat), p]));
      const where = std.tags.every(t => {
        const p = people.get(t.seat), w = t.right - t.left;
        if (!p) return false;
        const left = Math.max(4, Math.min(std.width - 4 - w, p.left + p.side / 2 - w / 2));
        return near(t.left, left, 0.75) && near(t.top, Math.min(std.height - 34, p.top + p.side - 2), 0.75);
      });
      const plain = judge(std);
      check('tags: at the standard text, whole and apart, each where the pack puts it (centred on its press square, 2 px above its foot)',
        plain.count === base.people.length && plain.whole && plain.apart && plain.inside && plain.clear && where, { ...plain, where });
      scene.dispose();
      for (const [text, name] of [[1.5, 'Large'], [2, 'Largest']]) {
        html.style.fontSize = `${text * 100}%`;
        const results = [];
        for (const [phone, at] of [['390 × 844', size], ['430 × 932', large]]) {
          const one = mount({ size: at, targets: null });
          results.push({ phone, ...judge(look(one)) });
          one.dispose();
        }
        check(`tags: at the ${name} text (${text * 100} %), whole, apart, inside and clear of the room's name and control, at both sizes`,
          results.every(r => r.count === base.people.length && r.whole && r.apart && r.inside && r.clear), { results });
      }
    } finally {
      html.style.fontSize = was;
    }
  });

  // Where a node is in its scene, and whether two boxes meet (an overlay is { left, top, width, height }).
  const rel = (root, node) => {
    const o = root.getBoundingClientRect(), r = node.getBoundingClientRect();
    return { left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top };
  };
  const meetsBox = (a, o, g) => a.left < o.left + o.width + g && o.left < a.right + g && a.top < o.top + o.height + g && o.top < a.bottom + g;
  const meetsRect = (a, b, g) => a.left < b.right + g && b.left < a.right + g && a.top < b.bottom + g && b.top < a.bottom + g;
  const slotTable = new Map(slotsOf(base.room, base.roster).map(s => [s.id, s]));
  /** A press square's centre inside its place's painted outline (standing or down), in the scene's frame. */
  const onPlace = (frame, slotId, sq) => {
    const s = slotTable.get(slotId), outs = [paintedExtent({ ...s, eliminated: false }), ...(s.down ? [paintedExtent({ ...s, eliminated: true })] : [])];
    const x0 = frame.tx + Math.min(...outs.map(o => o[0])) * frame.k, x1 = frame.tx + Math.max(...outs.map(o => o[2])) * frame.k;
    const y0 = frame.ty + Math.min(...outs.map(o => o[1])) * frame.k, y1 = frame.ty + Math.max(...outs.map(o => o[3])) * frame.k;
    const cx = sq.left + sq.side / 2, cy = sq.top + sq.side / 2;
    return cx >= x0 - 0.5 && cx <= x1 + 0.5 && cy >= y0 - 0.5 && cy <= y1 + 0.5;
  };

  // 7 · overlays (0.6.0): the shell's boxes over the scene (a choice's bar, the "Other rooms · n" chip).
  // Offered people and positions step clear of them, on their own place, and step back when they go; the
  // frame never moves for them; the tags keep clear of them; a square that cannot step clear is reported.
  await guarded('overlays', async () => {
    const seats = base.people.map(p => p.seat);
    const scene = mount({ targets: { seats, picked: [] }, control: null });
    const root = scene.element, before = scene.layout();
    const lowest = before.people.reduce((a, b) => (b.top > a.top ? b : a));
    const bar = { left: 0, top: 0, width: size.width, height: 60 };
    const chip = { left: lowest.left - 10, top: lowest.top + lowest.side / 2 - 22, width: lowest.side + 20, height: 44 };
    const overlays = [bar, chip];
    scene.update({ overlays });
    const after = scene.layout();
    const sameFrame = JSON.stringify(after.frame) === JSON.stringify(before.frame);
    const presses = [...root.querySelectorAll('.ms-rs-press')].map(n => ({ seat: n.dataset.value, ...rel(root, n) }));
    const clear = presses.length === seats.length && presses.every(p => overlays.every(o => !meetsBox(p, o, 4 - 0.01)));
    const onOwn = after.people.every(p => onPlace(after.frame, p.slot, p));
    const asLaid = presses.every(p => { const l = after.people.find(q => String(q.seat) === p.seat); return !!l && near(p.left, l.left, 0.5) && near(p.top, l.top, 0.5); });
    const was = new Map(before.people.map(p => [String(p.seat), p]));
    const stepped = after.people.filter(p => { const b = was.get(String(p.seat)); return b.left !== p.left || b.top !== p.top; }).map(p => String(p.seat));
    const onlyUnder = stepped.includes(String(lowest.seat)) && stepped.every(s => overlays.some(o => { const b = was.get(s); return meetsBox({ left: b.left, top: b.top, right: b.left + b.side, bottom: b.top + b.side }, o, 4); }));
    const tags = [...root.querySelectorAll('.ms-rs-tag')].map(n => rel(root, n));
    const tagsClear = tags.length === seats.length && tags.every(t => overlays.every(o => !meetsBox(t, o, 0)));
    scene.update({ overlays: [] });
    const back = JSON.stringify(scene.layout().places) === JSON.stringify(before.places) && after.covered.length === 0;
    check('overlays: offered people step clear of the shell\'s overlays, on their own place; the frame stays; the tags keep clear; all step back when they go',
      sameFrame && clear && onOwn && asLaid && onlyUnder && tagsClear && back, { sameFrame, clear, onOwn, asLaid, stepped, onlyUnder, tagsClear, back, covered: after.covered });

    // A square that cannot step clear (an overlay over the whole scene) stays, and layout() reports it covered.
    scene.update({ overlays: [{ left: 0, top: 0, width: size.width, height: size.height }] });
    const all = scene.layout();
    const covered = JSON.stringify([...all.covered].sort()) === JSON.stringify(before.places.map(p => p.slot).sort())
      && JSON.stringify(all.places) === JSON.stringify(before.places);
    scene.update({ overlays: [] });
    const none = scene.layout().covered.length === 0;
    check('overlays: a square no step can clear stays where it is and is reported covered; none once the overlay goes', covered && none,
      { covered: all.covered, none });
    scene.dispose();

    // In a Blackout window, positions offered in the dark under a choice's bar: the frame stays held, and only
    // the marks the bar meets step, clear of it, then back.
    const dark = mount({ targets: null, hold: 'probe-overlay' });
    dark.update({ lighting: 'dark', control: null });
    const free = [...slotTable.keys()].filter(id => !base.people.some(p => p.slot === id));
    dark.update({ targets: { slots: free, picked: null, icon: 'move' } });
    const held = dark.layout();
    const marks = () => [...dark.element.querySelectorAll('.ms-rs-slot')].map(n => ({ slot: n.dataset.value, ...rel(dark.element, n) }));
    const top = Math.min(...marks().map(m => m.top));
    const band = { left: 0, top: 0, width: size.width, height: top + 20 };
    dark.update({ overlays: [band] });
    const under = dark.layout(), shown = marks();
    const heldStill = under.frame.held && JSON.stringify([under.frame.k, under.frame.tx, under.frame.ty]) === JSON.stringify([held.frame.k, held.frame.tx, held.frame.ty]);
    const marksClear = shown.length === free.length && shown.every(m => under.covered.includes(m.slot) || !meetsBox(m, band, 4 - 0.01));
    const someStepped = under.places.some((p, i) => p.top !== held.places[i].top || p.left !== held.places[i].left);
    dark.update({ overlays: [] });
    const marksBack = JSON.stringify(dark.layout().places) === JSON.stringify(held.places);
    check('overlays: in a Blackout window the frame stays held; positions offered in the dark step clear of a choice\'s bar, then back',
      heldStill && marksClear && someStepped && marksBack, { heldStill, marksClear, someStepped, marksBack, covered: under.covered });
    dark.dispose();

    // The tags keep clear of an overlay where one would be, at the Largest text: whole, apart and inside still.
    const html = document.documentElement, wasSize = html.style.fontSize;
    try {
      html.style.fontSize = '200%';
      const big = mount({ targets: null, control: null });
      const first = [...big.element.querySelectorAll('.ms-rs-tag')].map(n => rel(big.element, n));
      const on = first.reduce((a, b) => (b.top > a.top ? b : a));
      const box = { left: on.left - 4, top: on.top - 4, width: on.right - on.left + 8, height: on.bottom - on.top + 8 };
      big.update({ overlays: [box] });
      const moved = [...big.element.querySelectorAll('.ms-rs-tag')].map(n => rel(big.element, n));
      const w = big.element.clientWidth, h = big.element.clientHeight;
      const tagsOk = moved.length === first.length && moved.every(t => !meetsBox(t, box, 0))
        && moved.every((a, i) => moved.every((b, j) => j <= i || !meetsRect(a, b, 2 - 0.01)))
        && moved.every(t => t.left >= 4 - 0.5 && t.top >= 4 - 0.5 && t.right <= w - 4 + 0.5 && t.bottom <= h - 4 + 0.5);
      big.dispose();
      check('overlays: at the Largest text the tags keep clear of an overlay where one stood, whole, apart and inside', tagsOk, { box, moved });
    } finally {
      html.style.fontSize = wasSize;
    }
  });

  // 8 · blocked (0.6.0, sheet 21): the Officer's block, a paper pill over its person's tag.
  await guarded('blocked', async () => {
    const other = base.people.find(p => String(p.seat) !== String(base.self)) ?? base.people[0];
    const next = base.people.find(p => p !== other);
    const pills = scene => [...scene.element.querySelectorAll('.ms-rs-blocked')];
    const scene = mount({ targets: null, blocked: other.seat });
    const root = scene.element;
    const group = root.querySelector(`.ms-rs-person[data-seat="${other.seat}"]`);
    const [pill] = pills(scene), tagBox = rel(root, group.querySelector('.ms-rs-tag')), pillBox = pill && rel(root, pill);
    const look = !!pill && pills(scene).length === 1 && group.contains(pill) && !!pill.querySelector('svg') && pill.textContent.trim() === 'Blocked'
      && getComputedStyle(pill).backgroundColor !== 'rgba(0, 0, 0, 0)';
    const over = !!pillBox && near((pillBox.left + pillBox.right) / 2, (tagBox.left + tagBox.right) / 2, 0.75) && near(pillBox.bottom, tagBox.top - 8, 0.75);
    check('blocked: one paper pill, the block icon and "Blocked", centred over its person\'s tag and 8 px above it, as sheet 21 draws it',
      look && over, { look, over, pillBox, tagBox });

    // Clear of an overlay where it stood, of every tag and of the room's name and control, at the Largest text.
    const html = document.documentElement, wasSize = html.style.fontSize;
    try {
      html.style.fontSize = '200%';
      const big = mount({ targets: null, blocked: other.seat });
      const p0 = rel(big.element, pills(big)[0]);
      const box = { left: p0.left - 2, top: p0.top - 2, width: p0.right - p0.left + 4, height: p0.bottom - p0.top + 4 };
      big.update({ overlays: [box] });
      const p1 = rel(big.element, pills(big)[0]);
      const kept = [...big.element.querySelectorAll('.ms-rs-tag, .ms-rs-label, .ms-rs-control')].map(n => rel(big.element, n));
      const w = big.element.clientWidth, h = big.element.clientHeight;
      const ok = !meetsBox(p1, box, 0) && kept.every(k => !meetsRect(p1, k, 0)) && p1.left >= 4 - 0.5 && p1.top >= 4 - 0.5 && p1.right <= w - 4 + 0.5 && p1.bottom <= h - 4 + 0.5;
      big.dispose();
      check('blocked: at the Largest text the pill keeps clear of an overlay where it stood, of every tag and of the room\'s name and control', ok, { box, p1 });
    } finally {
      html.style.fontSize = wasSize;
    }

    // A crowded room at the Largest text (0.6.1): Room A with five people, the four others offered as the
    // Hacker's Scan offers them, under a choice's bar across the top and the "Other rooms" chip at the foot as
    // the shell draws them there, at each phone. Whoever is blocked, the pill stays centred 8 px over its own
    // tag, as sheet 21 draws it, and the pill and every tag are apart, inside the scene and clear of the
    // overlays and of the room's name and control.
    try {
      html.style.fontSize = '200%';
      const others = crowd.people.filter(p => String(p.seat) !== String(crowd.self)).map(p => p.seat);
      const results = [];
      for (const [phone, at] of Object.entries(phones)) {
        const bar = { left: 8, top: 4, width: at.width - 16, height: 172 };
        const chip = { left: (at.width - 272) / 2, top: at.height - 8 - 52, width: 272, height: 52 };
        for (const person of crowd.people) {
          const one = mount({ ...crowd, size: at, targets: { seats: others, picked: [] }, blocked: person.seat, overlays: [bar, chip] });
          const r = one.element, w = r.clientWidth, h = r.clientHeight;
          const pill = r.querySelector('.ms-rs-blocked'), own = r.querySelector(`.ms-rs-person[data-seat="${person.seat}"] .ms-rs-tag`);
          const p = pill && rel(r, pill), t = own && rel(r, own);
          const tags = [...r.querySelectorAll('.ms-rs-tag')].map(n => rel(r, n));
          const named = [...r.querySelectorAll('.ms-rs-label, .ms-rs-control')].map(n => rel(r, n));
          const all = p ? [...tags, p] : tags;
          const over = !!p && !!t && near((p.left + p.right) / 2, (t.left + t.right) / 2, 0.75) && near(p.bottom, t.top - 8, 0.75);
          const apart = tags.every((a, i) => tags.every((b, j) => j <= i || !meetsRect(a, b, 2 - 0.01))) && !!p && tags.every(k => !meetsRect(p, k, 0));
          const inside = all.every(a => a.left >= 4 - 0.5 && a.top >= 4 - 0.5 && a.right <= w - 4 + 0.5 && a.bottom <= h - 4 + 0.5);
          const clear = all.every(a => !meetsBox(a, bar, 0) && !meetsBox(a, chip, 0) && named.every(k => !meetsRect(a, k, 0)));
          results.push({ phone, seat: person.seat, over, apart, inside, clear, pill: p, tag: t });
          one.dispose();
        }
      }
      const failed = results.filter(x => !(x.over && x.apart && x.inside && x.clear));
      check('blocked: in a crowded room at the Largest text, under a choice\'s bar and the chip, at each phone, whoever is blocked, the pill stays 8 px over its own tag, and it and every tag are apart, inside and clear',
        results.length === Object.keys(phones).length * crowd.people.length && failed.length === 0, { cases: results.length, failed });
    } finally {
      html.style.fontSize = wasSize;
    }

    // Only while the lit room shows its person: none in the dark; concealed drops the block itself, so a wake
    // with the status alone shows none; it follows a change of seat and goes with null.
    scene.update({ lighting: 'dark', hold: 'probe-blocked' });
    const inDark = pills(scene).length === 0;
    scene.update({ lighting: 'lit', hold: null });
    const lit = pills(scene).length === 1;
    scene.update({ status: 'concealed' });
    const hidden = pills(scene).length === 0;
    scene.update({ status: 'live', people: base.people });
    const woke = pills(scene).length === 0;
    scene.update({ blocked: next.seat });
    const follows = pills(scene).length === 1 && root.querySelector(`.ms-rs-person[data-seat="${next.seat}"] .ms-rs-blocked`) !== null;
    scene.update({ blocked: null });
    const gone = pills(scene).length === 0;
    scene.dispose();
    check('blocked: none in the dark; concealed drops the block; it follows a new seat and goes with null', inDark && lit && hidden && woke && follows && gone,
      { inDark, lit, hidden, woke, follows, gone });
  });
  // 9 · painted (0.7.0): Room B's painted view, from the player's own place.
  await guarded('painted', async () => {
    const art = PAINTED_RELEASE;
    const scene = mount({ roomArt: art, targets: { seats: base.people.map(p => p.seat), picked: [] }, control: null });
    const root = scene.element, laid = scene.layout(), view = laid.frame.view;
    const own = base.people.find(p => String(p.seat) === String(base.self));
    const order = [...root.querySelectorAll('.ms-rs-layers > *')].map(n => n.dataset.layer ?? (n.dataset.place ? `${n.dataset.place}${n.dataset.part === 'body' ? '' : ` ${n.dataset.part}`}` : n.dataset.opening ? `sky:${n.dataset.opening}` : n.className));
    const slots = scene.slots;
    const inView = laid.people.map(p => String(p.seat)).sort();
    const tagged = [...root.querySelectorAll('.ms-rs-person')].map(n => n.dataset.seat).sort();
    const pressed = [...root.querySelectorAll('.ms-rs-press')].map(n => n.dataset.value).sort();
    const first = order[0]?.startsWith('PV6-') && order.includes('sky:skylight');
    // A slot for each place the view shows, whether or not someone stands there now.
    const slotsOk = slots instanceof Map && slots.size >= laid.people.length && [...slots.values()].every(v => v.body instanceof Element);
    const viewOk = /^[A-E]$/.test(view) && !laid.people.some(p => String(p.seat) === String(base.self)) && laid.offView.some(p => String(p.seat) === String(base.self));
    check('painted: the view from the player\'s own place: its plate, sky and bands, a slot for each place it shows, tags and press squares for those people only, the rest off view',
      first && slotsOk && viewOk && JSON.stringify(inView) === JSON.stringify(tagged) && JSON.stringify(inView) === JSON.stringify(pressed) && root.querySelectorAll('.ms-rs-fig').length === 0,
      { view, order, slots: slots && [...slots.keys()], inView, tagged, pressed, offView: laid.offView, ownPlace: own?.slot });

    // A Blackout window: the view and frame held through the dark and a resize; no slots in the dark; back lit, slots again.
    scene.update({ hold: 'probe-painted' });
    const before = scene.layout().frame;
    scene.update({ lighting: 'dark', people: [], targets: null, size: large });
    const darkFrame = scene.layout().frame, darkSlots = scene.slots;
    const nobody = root.querySelectorAll('.ms-rs-tag, .ms-rs-press').length === 0;
    scene.update({ lighting: 'lit', people: base.people, hold: null });
    const after = scene.layout().frame;
    const held = darkFrame.held && darkFrame.view === before.view && darkFrame.k === before.k && darkFrame.tx === before.tx && darkFrame.ty === before.ty;
    check('painted: a Blackout window holds the view and the frame through the dark and a resize; no slots and nobody in the dark; lit again, the slots return',
      held && darkSlots === null && nobody && scene.slots instanceof Map && after.view === before.view, { before, darkFrame, after, nobody });

    // 0.7.1: every place's slots are body, front and floor; the floor over the plate, sky and extension bands and
    // under every band; the body and front in the order (10 and up).
    const layersNode = root.querySelector('.ms-rs-layers'), zOf = n => Number(n.style.zIndex);
    const parts = [...scene.slots.entries()].map(([place, s]) => ({ place, body: zOf(s.body), front: zOf(s.front), floor: zOf(s.floor),
      inLayers: [s.body, s.front, s.floor].every(n => n?.parentElement === layersNode), named: s.floor.dataset.part === 'floor' && s.front.dataset.part === 'front' }));
    const under = [...layersNode.children].filter(n => !n.dataset.place).map(n => ({ what: n.dataset.layer ?? n.dataset.opening ?? n.className, z: zOf(n) }));
    check('people: every place\'s slots are body, front and floor; the floor over the plate, sky and extension bands and under every band',
      parts.length >= 3 && parts.every(p => p.inLayers && p.named && p.floor === 5 && p.body >= 10 && p.front > p.body)
        && under.every(u => u.z < 5 || u.z >= 10), { parts, under });
    // Whatever is drawn in a slot is gone once the room goes dark, and once it is concealed: the scene empties the
    // slots itself, whatever the people's module does. A mark stands in for a drawn person.
    const mark = () => { const s = scene.slots; for (const v of s?.values() ?? []) for (const n of [v.body, v.front, v.floor]) n.append(root.ownerDocument.createElement('i')); return s; };
    const left = s => [...(s?.values() ?? [])].reduce((n, v) => n + [v.body, v.front, v.floor].filter(x => x.isConnected && x.childElementCount).length, 0);
    const litSlots = mark();
    scene.update({ lighting: 'dark' });
    const afterDark = { left: left(litSlots), slots: scene.slots, shown: root.querySelectorAll('.ms-rs-layers i').length,
      emptied: [...litSlots.values()].every(v => [v.body, v.front, v.floor].every(n => n.childElementCount === 0)) };
    scene.update({ lighting: 'lit' });
    const relit = mark();
    scene.update({ status: 'concealed' });
    const afterHidden = { left: left(relit), slots: scene.slots, shown: root.querySelectorAll('.ms-rs-layers i').length,
      emptied: [...relit.values()].every(v => [v.body, v.front, v.floor].every(n => n.childElementCount === 0)) };
    check('people: whatever is drawn in the slots is gone in the dark and when concealed; no slots either way',
      litSlots instanceof Map && relit instanceof Map && afterDark.left === 0 && afterDark.slots === null && afterDark.shown === 0 && afterDark.emptied
        && afterHidden.left === 0 && afterHidden.slots === null && afterHidden.shown === 0 && afterHidden.emptied,
      { afterDark: { ...afterDark, slots: afterDark.slots && 'kept' }, afterHidden: { ...afterHidden, slots: afterHidden.slots && 'kept' } });
    scene.dispose();

    // The view asked for wins; a viewer with no place sees the room's set view; a wall window's sky runs ahead of the skylight's.
    const asked = mount({ roomArt: art, view: 'C', targets: null });
    const viewC = asked.layout().frame.view;
    const skies = [...asked.element.querySelectorAll('.ms-rs-sky')].map(n => ({ opening: n.dataset.opening, ahead: Number(n.querySelector('svg.amb')?.dataset.ahead) }));
    asked.dispose();
    const display = mount({ roomArt: art, self: null, targets: null, control: null });
    const setView = display.layout().frame.view;
    display.dispose();
    const ahead = skies.find(x => x.opening === 'window')?.ahead > 0 && skies.find(x => x.opening === 'skylight')?.ahead === 0;
    check('painted: the view asked for wins; a viewer with no place sees the set view; the wall window\'s sky runs ahead of the skylight\'s',
      viewC === 'C' && setView === 'A' && ahead, { viewC, setView, skies });

    // The owner's rule of 17 November: whoever is in the room but out of this view, other than the viewer, is a chip on
    // the right edge, "Name · out of view"; offered, the chip is a 44 px button that picks them; none in the dark or
    // concealed.
    const outOf = mount({ roomArt: art, targets: null, control: null });
    const oroot = outOf.element, oview = outOf.layout();
    const awaySeats = oview.offView.filter(p => String(p.seat) !== String(base.self)).map(p => String(p.seat)).sort();
    const chips = () => [...oroot.querySelectorAll('.ms-rs-away')];
    const plain = chips();
    const plainSeats = plain.map(n => n.dataset.seat).sort();
    const labelTop = oroot.querySelector('.ms-rs-label')?.offsetTop;
    const onEdge = plain.every(n => { const right = n.offsetLeft + n.offsetWidth; return right <= size.width - 4 && right >= size.width - 16; });
    const level = plain[0]?.offsetTop === labelTop;
    const worded = plain.every(n => n.textContent.includes('· out of view'));
    const quiet = plain.every(n => n.tagName === 'SPAN' && !n.dataset.intent);
    const sent = intents.length;
    outOf.update({ active: base.self, targets: { seats: base.people.filter(p => awaySeats.includes(String(p.seat))).map(p => p.seat), picked: [] } });
    const offered = chips();
    const buttons = offered.length === plain.length && offered.every(n => n.tagName === 'BUTTON' && n.dataset.intent === 'seat' && n.offsetHeight >= 44);
    const levelOffered = offered[0]?.offsetTop === labelTop;
    offered[0]?.click();
    const picked = intents.slice(sent);
    const pickedOk = picked.length === 1 && picked[0][0] === 'seat' && String(picked[0][1]) === awaySeats[0];
    outOf.update({ lighting: 'dark', hold: 'probe-away', targets: null });
    const darkNone = chips().length === 0;
    outOf.update({ lighting: 'lit', hold: null, status: 'concealed' });
    const hiddenNone = chips().length === 0;
    outOf.dispose();
    check('painted: whoever is in the room but out of view, other than the viewer, is a chip on the right edge, level with the room\'s name, "· out of view"; offered, a 44 px button there that picks them; none in the dark or concealed',
      awaySeats.length > 0 && JSON.stringify(plainSeats) === JSON.stringify(awaySeats) && onEdge && level && levelOffered && worded && quiet && buttons && pickedOk && darkNone && hiddenNone,
      { awaySeats, plainSeats, onEdge, labelTop, level, levelOffered, worded, quiet, buttons, picked, darkNone, hiddenNone, boxes: plain.map(n => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]) });

    // At the Largest text the room's name and a chip no longer fit side by side: the chip goes under the name, 6 px clear
    // of its box (12 px while offered, so the ring is clear too), 8 px inside the right edge and inside the scene;
    // offered, no shorter than the plain chip.
    const html = document.documentElement, wasSize = html.style.fontSize;
    try {
      html.style.fontSize = '200%';
      const big = mount({ roomArt: art, targets: null, control: null });
      const broot = big.element, w = broot.clientWidth, h = broot.clientHeight;
      const name = broot.querySelector('.ms-rs-label'), nameBottom = name.offsetTop + name.offsetHeight;
      const look = () => [...broot.querySelectorAll('.ms-rs-away')]
        .map(n => ({ left: n.offsetLeft, top: n.offsetTop, right: n.offsetLeft + n.offsetWidth, bottom: n.offsetTop + n.offsetHeight }));
      const plainBig = look();
      big.update({ active: base.self, targets: { seats: base.people.filter(p => awaySeats.includes(String(p.seat))).map(p => p.seat), picked: [] } });
      const offeredBig = look();
      big.dispose();
      const under = (list, space) => list.length === awaySeats.length && list.every(c => c.top >= nameBottom + space
        && c.left >= 8 && Math.abs(c.right - (w - 8)) <= 0.5 && c.bottom <= h);
      const taller = offeredBig.every((c, i) => c.bottom - c.top >= plainBig[i].bottom - plainBig[i].top);
      check('painted: at the Largest text the chip goes under the room\'s name, clear of it and inside the scene; offered, its ring clear and no shorter than the plain chip',
        under(plainBig, 6) && under(offeredBig, 12) && taller, { w, h, nameBottom, plainBig, offeredBig, taller });
    } finally {
      html.style.fontSize = wasSize;
    }
  });
  // 10 · painted Room A (0.8.0), from the same release: from the player's own place, its round window's sky as Room A's
  // own window layer, stretched; view D and the set view; a Blackout window held; concealed; Reduce motion; a remount.
  // Room A's people are the people's module's (0.2.0), drawn in the scene's slots.
  await guarded('painted-a', async () => {
    const art = PAINTED_RELEASE, plateOf = letter => PAINTED_ROOMS['room-a'].views[letter].pictures.find(p => p.kind === 'plate').id;
    const inA = { room: 'room-a', people: crowd.people, self: crowd.self, active: crowd.active, control: null, roomArt: art, targets: null };
    const firstMount = mount(inA), f1 = firstMount.layout().frame;
    firstMount.dispose();
    const scene = mount(inA);
    const root = scene.element, laid = scene.layout(), view = laid.frame.view;
    const remount = view === f1.view && laid.frame.k === f1.k && laid.frame.tx === f1.tx && laid.frame.ty === f1.ty;
    const order = [...root.querySelectorAll('.ms-rs-layers > *')].map(n => n.dataset.layer ?? (n.dataset.place ? `${n.dataset.place}${n.dataset.part === 'body' ? '' : ` ${n.dataset.part}`}` : n.dataset.opening ? `sky:${n.dataset.opening}` : n.className));
    const sky = root.querySelector('.ms-rs-sky[data-opening="window"] svg.amb');
    const kept = sky ? [...sky.children].map(n => n.localName) : [];
    const stretched = !!sky && /^matrix\(/.test(sky.style.transform);
    const slots = scene.slots;
    const inView = laid.people.map(p => String(p.seat)).sort();
    const tagged = [...root.querySelectorAll('.ms-rs-person')].map(n => n.dataset.seat).sort();
    // 0.8.0: the people's module (0.2.0) draws Room A's people in their slots: a body for everyone at a place the view shows.
    const occupied = new Set(inA.people.map(p => p.slot));
    const drawn = slots instanceof Map ? [...slots.entries()].map(([place, v]) => ({ place, occupied: occupied.has(place), body: v.body.childElementCount })) : [];
    const drawnOk = drawn.length > 0 && drawn.some(d => d.occupied) && drawn.every(d => !d.occupied || d.body > 0);
    check('painted-a: Room A from the player\'s own place (A2, view B): its plate, its round window\'s sky (Room A\'s own window layer, stretched: defs, keyframes and glass only), a slot for each place it shows, the people\'s module drawing everyone standing there, tags for those people only; a remount draws the same view and frame',
      view === 'B' && order[0] === plateOf('B') && order.includes('sky:window') && stretched && JSON.stringify(kept) === JSON.stringify(['defs', 'style', 'g'])
        && slots instanceof Map && JSON.stringify([...slots.keys()].sort()) === JSON.stringify(['A1', 'A4', 'A5']) && drawnOk
        && JSON.stringify(inView) === JSON.stringify(tagged) && root.querySelectorAll('.ms-rs-fig').length === 0 && remount,
      { view, order, kept, stretched, slots: slots && [...slots.keys()], drawn, inView, tagged, remount });

    // A Blackout window: the view and frame held through the dark and a resize; no slots and nobody in the dark, the
    // window's sky dimmed; lit again, the slots return. Then concealed: no slots, nobody shown.
    scene.update({ hold: 'probe-painted-a' });
    const before = scene.layout().frame;
    scene.update({ lighting: 'dark', people: [], size: large });
    const darkFrame = scene.layout().frame, darkSlots = scene.slots;
    const nobody = root.querySelectorAll('.ms-rs-tag, .ms-rs-press, .ms-rs-away').length === 0;
    const dimmed = root.querySelector('.ms-rs-sky svg.amb')?.dataset.lights === 'out';
    scene.update({ lighting: 'lit', people: crowd.people, hold: null });
    const after = scene.layout().frame, litAgain = scene.slots instanceof Map;
    const held = darkFrame.held && darkFrame.view === before.view && darkFrame.k === before.k && darkFrame.tx === before.tx && darkFrame.ty === before.ty;
    scene.update({ status: 'concealed' });
    const hidden = { slots: scene.slots, shown: root.querySelectorAll('.ms-rs-tag, .ms-rs-press, .ms-rs-away').length };
    scene.dispose();
    check('painted-a: a Blackout window holds Room A\'s view and frame through the dark and a resize; no slots and nobody in the dark, the window\'s sky dimmed; lit again, the slots return; concealed, no slots and nobody shown',
      held && darkSlots === null && nobody && dimmed && litAgain && after.view === before.view && hidden.slots === null && hidden.shown === 0,
      { before, darkFrame, after, nobody, dimmed, litAgain, hidden: { ...hidden, slots: hidden.slots && 'kept' } });

    // The view asked for (D: the other view of the round window) and the set view (A, for a viewer with no place in the room).
    const asked = mount({ ...inA, view: 'D' });
    const dSky = asked.element.querySelector('.ms-rs-sky[data-opening="window"] svg.amb');
    const dOk = asked.layout().frame.view === 'D' && !!dSky && /^matrix\(/.test(dSky.style.transform) && JSON.stringify([...asked.slots.keys()].sort()) === JSON.stringify(['A1', 'A3', 'A5']);
    asked.dispose();
    const display = mount({ ...inA, self: null });
    const setOk = display.layout().frame.view === 'A' && display.element.querySelectorAll('.ms-rs-sky').length === 0;
    display.dispose();
    check('painted-a: view D asked for shows its round window\'s sky, stretched, with slots for A1, A3 and A5; a viewer with no place in Room A sees view A, which has no window',
      dOk && setOk, { dOk, setOk });

    // Reduce motion: the window's sky stands still at the clock's moment, through an update.
    t = 3000;
    const still = mount({ ...inA, reducedMotion: true });
    const a = voyage(still);
    t = 7000;
    still.update({ active: crowd.self });
    const b = voyage(still);
    still.dispose();
    check('painted-a: Reduce motion: Room A\'s window sky stands still at the clock\'s moment, through an update', a.count > 0 && a.paused && a.time === 3000 && b.paused && b.time === 3000, { a, b });
  });
  return { mode: 'full', ok: checks.every(c => c.ok), checks };
}
