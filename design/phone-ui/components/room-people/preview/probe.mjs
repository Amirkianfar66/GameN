// mothership:dev-only
//
// The room people's lifecycle probe (index.html?single=1&probe=1): the runtime component itself, mounted in the room
// scene's own slots on view A at 390 × 844 and driven as the room scene drives it. The scene is given nobody in its own
// `people`, so from 0.7.1, where the scene mounts this component itself, it draws nobody here, and the probe's own
// mount is the only one, on any version of the scene. In the real DOM it checks:
//   drawn     the view's three, in the slots: shadow, figure, and the front part in the place's front slot
//   time      it runs on the clock; suspend() freezes it, nothing taken down; resume() draws the clock's moment, the
//             same picture as a new mount at that moment; stale holds where it stands; Reduce motion holds the pose
//   down      update({ slots: null }) takes everything down; new slots draw it again; dispose() leaves nothing
//   private   concealed, nothing is drawn and nothing kept: the status alone brings nobody back
//   people    eliminated fades out and is gone; injured stands; a stand-in goes at once; anyone else arriving while
//             a film runs still fades in; the person a film gives back appears at once, at full opacity, with nothing
//             fading; the recoil moves one figure and back; another character at a place; one person a place; only
//             the view's places
// With the device's Reduce motion (a check emulates it), everyone is held at the pose: then nothing runs, by design.

import { mountRoomScene } from '../../room-scene/room-scene.mjs';
import { SKY_EPOCH } from '../../room-scene/ambient.mjs';
import { paintedView } from '../../room-scene/painted.mjs';
import { ROOM_VIEWS_RELEASE } from '../../room-scene/room-views-room-b.mjs';
import { mountRoomPeople } from '../room-people.mjs';

const wait = ms => new Promise(r => setTimeout(r, ms));
const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const CAST = Object.freeze([{ seat: 2, slot: 'B2', character: 'c7' }, { seat: 3, slot: 'B3', character: 'c3' }, { seat: 5, slot: 'B5', character: 'c1' }]
  .map(p => Object.freeze({ ...p, name: `Player ${p.seat}`, health: 'Healthy' })));
const toPeople = cast => cast.map(({ seat, character, slot, health }) => ({ seat, character, place: slot, health }));

export async function runRoomPeopleProbe() {
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'relative', width: '390px', height: '653px' });
  document.body.append(host);
  const layers = () => [...host.querySelectorAll('svg[data-rb-layer]')];
  const heads = () => layers().flatMap(svg => [...svg.querySelectorAll('[data-crew-head]')].map(g => g.getAttribute('transform'))).join('|');
  const snapshot = () => layers().map(svg => `${svg.getAttribute('data-rb-person')}:${svg.getAttribute('data-rb-layer')}:${svg.style.left}:${svg.innerHTML.replace(/\b(rbs?)-(c\d)-\d+/g, '$1-$2-#')}`).join('\n');
  const who = () => [...new Set(layers().map(svg => svg.getAttribute('data-rb-person')))].sort().join(',');
  // A person arriving or leaving fades for 80 ms: wait for the people's own fades to finish (not a set time, which a
  // busy frame can outrun), then two frames, so whoever left is gone.
  const fades = async () => { await Promise.all(layers().flatMap(svg => svg.getAnimations()).map(a => a.finished.catch(() => {}))); await frames(); };
  const results = [];
  const check = (group, name, ok, detail = '') => results.push({ group, name, ok: !!ok, detail: String(detail) });
  const systemReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moves = (a, b) => (systemReduced ? a === b : a !== b);

  const fixed = { now: () => SKY_EPOCH + 3600e3 };
  const live = { now: () => Date.now() };
  const scene = mountRoomScene(host, { room: 'room-b', roster: 9, size: { width: 390, height: 653 }, people: [], roomArt: ROOM_VIEWS_RELEASE, view: 'A', clock: live, label: false });
  const input = () => ({ slots: scene.slots, frame: scene.layout().frame, view: 'A', places: paintedView('room-b', ROOM_VIEWS_RELEASE, 'A').places });

  const people = mountRoomPeople({ ...input(), people: toPeople(CAST), clock: live });
  await frames();
  check('drawn', 'the view\'s three', who() === 'c1,c3,c7', who());
  check('drawn', 'in the slots, the front part in the place\'s front slot', layers().every(svg => svg.parentElement?.classList.contains('ms-rs-place'))
    && host.querySelector('.ms-rs-place[data-part="front"] svg[data-rb-layer="front"]'), layers().length);
  const h0 = heads(); await wait(700);
  check('time', systemReduced ? 'the device\'s Reduce motion: held, nothing moves' : 'runs on the clock', moves(h0, heads()));
  people.suspend(); const s0 = snapshot(); await wait(500);
  check('time', 'suspend(): frozen, nothing taken down', snapshot() === s0 && layers().length > 0);
  people.update({ clock: fixed }); people.resume(); people.suspend();
  const atMoment = snapshot();
  people.dispose();
  check('down', 'dispose(): nothing left', layers().length === 0);
  const other = mountRoomPeople({ ...input(), people: toPeople(CAST), clock: fixed });
  other.suspend(); await frames();
  check('time', 'resume() draws the clock\'s moment: as a new mount at that moment', snapshot() === atMoment);
  other.dispose();

  const p = mountRoomPeople({ ...input(), people: toPeople(CAST), clock: fixed });
  await frames();
  p.update({ slots: null });
  check('down', 'update({ slots: null }): everything taken down', layers().length === 0);
  scene.update({ size: { width: 390, height: 640 } });
  p.update(input()); await frames();
  check('down', 'new slots: drawn again in them', who() === 'c1,c3,c7' && layers().every(svg => [...scene.slots.values()].some(s => s.body === svg.parentElement || s.front === svg.parentElement || s.floor === svg.parentElement)));
  p.update({ status: 'concealed' });
  check('private', 'concealed: nothing drawn', layers().length === 0);
  p.update({ status: 'live' }); await frames();
  check('private', 'concealed: nothing kept, the status alone brings nobody back', layers().length === 0);
  p.update({ people: toPeople(CAST) }); await fades();
  check('private', 'a fresh input brings them back', who() === 'c1,c3,c7');
  p.update({ clock: live }); await wait(300);
  p.update({ status: 'stale' }); const st0 = snapshot(); await wait(400);
  check('time', 'stale: held where it stands', snapshot() === st0 && layers().length > 0);
  p.update({ status: 'live' }); const st1 = heads(); await wait(500);
  check('time', systemReduced ? 'live again: still held (the device\'s Reduce motion)' : 'live again: runs', moves(st1, heads()));
  p.update({ reducedMotion: true }); const r0 = snapshot(); await wait(400);
  check('time', 'Reduce motion: still', snapshot() === r0);
  p.update({ slots: null });
  const held = mountRoomPeople({ ...input(), people: toPeople(CAST), clock: null }); await frames();
  const heldSnap = snapshot();
  held.dispose();
  p.update(input()); await frames();
  check('time', 'Reduce motion: the held pose, as with no clock', r0 === heldSnap && snapshot() === r0);
  p.update({ reducedMotion: false });

  p.update({ people: toPeople(CAST).map(q => (q.seat === 3 ? { ...q, health: 'Eliminated' } : q)) });
  const fading = who(); await fades();
  check('people', 'eliminated: fades, then is not drawn', fading.includes('c3') && who() === 'c1,c7', `${fading} → ${who()}`);
  p.update({ people: toPeople(CAST).map(q => (q.seat === 3 ? { ...q, health: 'Injured' } : q)) }); await fades();
  check('people', 'injured: drawn standing', who() === 'c1,c3,c7');
  const layersOf = id => layers().filter(svg => svg.getAttribute('data-rb-person') === id);
  const opacities = id => layersOf(id).map(svg => `${svg.getAttribute('data-rb-layer')}:${getComputedStyle(svg).opacity}`).join(',');
  const restC1 = opacities('c1');
  p.update({ standIns: [5] });
  check('people', 'a stand-in: no figure, at once', who() === 'c3,c7');
  // Someone else arriving while a film runs still fades in, as everyone arriving does.
  p.update({ people: toPeople(CAST).filter(q => q.seat !== 3) }); await fades();
  p.update({ people: toPeople(CAST) });
  const arriving = layersOf('c3');
  check('people', 'someone else arriving while a film runs: fades in', arriving.length > 0 && arriving.every(svg => svg.getAnimations().length > 0),
    arriving.map(svg => svg.getAnimations().length).join(','));
  await fades();
  // The film over: the person it gives back appears at once, at full opacity, with nothing fading.
  p.update({ standIns: [] });
  const given = layersOf('c1');
  check('people', 'the stand-in over: given back at once, at full opacity, nothing fading',
    who() === 'c1,c3,c7' && given.length > 0 && given.every(svg => svg.getAnimations().length === 0) && opacities('c1') === restC1,
    `${opacities('c1')} (at rest before the film: ${restC1})`);
  const leftOf = id => parseFloat(host.querySelector(`svg[data-rb-person="${id}"][data-rb-layer="figure"]`).style.left);
  const l0 = leftOf('c7');
  p.update({ brace: { seat: 2, dx: 6, dy: 0 } }); const l1 = leftOf('c7');
  p.update({ brace: null });
  check('people', 'the recoil moves the figure by dx, and back', Math.abs(l1 - l0 - 6) < 0.011 && Math.abs(leftOf('c7') - l0) < 0.011, `${l0} → ${l1}`);
  p.update({ people: [...toPeople(CAST).filter(q => q.seat !== 2), { seat: 8, character: 'c2', place: 'B2', health: 'Healthy' }] }); await fades();
  check('people', 'another character at a place, in the place\'s pose', who() === 'c1,c2,c3');
  p.update({ people: [...toPeople(CAST), { seat: 9, character: 'c9', place: 'B2', health: 'Healthy' }] }); await fades();
  check('people', 'one person a place: the first given', who() === 'c1,c3,c7');
  p.update({ people: [...toPeople(CAST), { seat: 1, character: 'c8', place: 'B1', health: 'Healthy' }, { seat: 4, character: 'c4', place: 'B4', health: 'Healthy' }] }); await fades();
  check('people', 'only the places the view shows', who() === 'c1,c3,c7');
  p.dispose();
  scene.dispose();
  check('down', 'all gone', layers().length === 0 && !host.childElementCount);
  host.remove();

  // Room A (0.2.0): the module in plain slots, with view A's places from Room A's own cameras, in the 390 × 653 stage's
  // pixels (frame k 1). Room A's plates are the room scene's (0.8.0), so this checks the module, not the picture.
  const { cameraOf } = await import('../room-a-views/camera.mjs');
  const { ROOM_A_VIEWS } = await import('../room-a-views/views.mjs');
  const hostA = document.createElement('div');
  Object.assign(hostA.style, { position: 'relative', width: '390px', height: '653px' });
  document.body.append(hostA);
  const castA = { A2: 'c8', A3: 'c9', A5: 'c3' }, camA = cameraOf('A');
  const placesA = Object.fromEntries(Object.entries(castA).map(([place, id]) => {
    const { feet, unit } = camA.feetOn('390x844', ROOM_A_VIEWS.A.stations[id].spot);
    return [place, { pose: 'p', feet, unit }];
  }));
  const slotsA = new Map(Object.keys(castA).map(place => {
    const slot = {};
    for (const part of ['floor', 'body', 'front']) { const el = document.createElement('div'); Object.assign(el.style, { position: 'absolute', inset: '0' }); el.dataset.place = place; el.dataset.part = part; hostA.append(el); slot[part] = el; }
    return [place, slot];
  }));
  const layersA = () => [...hostA.querySelectorAll('svg[data-rb-layer]')];
  const whoA = () => [...new Set(layersA().map(svg => svg.getAttribute('data-rb-person')))].sort().join(',');
  const headsA = () => layersA().flatMap(svg => [...svg.querySelectorAll('[data-crew-head]')].map(g => g.getAttribute('transform'))).join('|');
  const snapA = () => layersA().map(svg => `${svg.getAttribute('data-rb-person')}:${svg.getAttribute('data-rb-layer')}:${svg.style.left}:${svg.innerHTML}`).join('\n');
  const peopleA = Object.entries(castA).map(([place, character], i) => ({ seat: i + 1, character, place, health: 'Healthy' }));
  const a = mountRoomPeople({ room: 'room-a', slots: slotsA, frame: { k: 1, tx: 0, ty: 0 }, view: 'A', places: placesA, people: peopleA, clock: live });
  await frames();
  check('room-a', 'view A\'s three, in their slots', whoA() === 'c3,c8,c9' && layersA().every(svg => [...slotsA.values()].some(s => s.body === svg.parentElement || s.front === svg.parentElement || s.floor === svg.parentElement)), whoA());
  const ha = headsA(); await wait(700);
  check('room-a', systemReduced ? 'the device\'s Reduce motion: held' : 'runs on the clock', moves(ha, headsA()));
  a.update({ clock: fixed }); a.suspend(); const sa = snapA(); await wait(400);
  check('room-a', 'suspend(): frozen, nothing taken down', snapA() === sa && layersA().length > 0);
  a.update({ people: peopleA.map(q => (q.place === 'A5' ? { ...q, character: 'c2' } : q)) }); a.resume(); a.suspend(); await fades();
  check('room-a', 'another character at a place, in the place\'s pose', whoA() === 'c2,c8,c9', whoA());
  a.update({ room: 'room-b' }); await fades();
  check('room-a', 'a change of room keeps nothing of the last one', layersA().length === 0);
  a.dispose();
  check('room-a', 'dispose(): nothing left', layersA().length === 0);
  hostA.remove();
  return { systemReduced, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length, results };
}
