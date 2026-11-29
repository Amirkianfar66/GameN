// A view of Room B on a phone's stage: the room's picture and its furniture layers in the Rooms builder's depth
// order, the people at their stations, and whoever walks. The room's files are read as they are published
// (scene.json, occlusion.json, and the geometry file where there is one); nothing of the room is drawn here.
// Mira's view (A) mounts the accepted module's three with its own call, unchanged; the other views mount theirs
// from data (station.mjs).
// A walker takes their place by the depth of their drawn feet (the Lead, 18 November): behind whoever at a station
// is nearer the camera, and behind the painted furniture wherever it is nearer than they are.
// Room B, all five views: nothing here is in the repository.
import {mountRoomBPerson} from './people/room-b-people/mount.mjs';
import {drawPerson, VIEW} from './people/room-b-people/draw.mjs';
import {mountStation, drawStation, placeLayers} from './people/room-b-views/station.mjs';
import {mountPathWalker, boxOf} from './people/room-b-views/walker.mjs';
import {ROOM_VIEWS, ROOM_B_CREW} from './people/room-b-views/views.mjs';
import {VISITS} from './people/room-b-views/visits-data.mjs';
import {cameraOf} from './people/room-b-views/camera.mjs';
import {furnitureOf} from './people/room-b-views/furniture.mjs';
import {mountCapsuleParts} from './people/room-b-views/capsule-parts.mjs';
import {mountSkylight, skiesTogether} from './people/room-b-views/skylight.mjs';
import {mountAtomScreen} from './people/room-b-views/screen.mjs';

/** Where each view's room files are. A view with no folder has no picture here yet: a plain ground, and nobody at a station. */
export const ROOMS = Object.freeze({A: 'rooms/A/', B: 'rooms/B/', C: 'rooms/C/', D: 'rooms/D/', E: 'rooms/E/'});
/** The views whose folder has the Rooms builder's geometry file (geo-<view>.json): the furniture as solids. */
export const WITH_GEOMETRY = Object.freeze({A: true, B: true, C: true, D: true, E: true});
/**
 * The views whose folder has the skylight's opening (the Rooms builder's guide-openings.json) and its mask of the
 * plate's own black, by the mask's file. A's mask is the Rooms builder's own; one named "derived" is made on this
 * page from their outline and the plate (tools/sky-mask.py) until theirs is published.
 */
export const SKYLIGHT_MASK = Object.freeze({A: 'mask-skylight.png', B: 'mask-skylight.png', C: 'mask-skylight.png', D: 'mask-skylight.png', E: 'mask-skylight.png'});
/** The mask of a view's wall window, where the view's picture shows it: the Rooms builder's, of the plate's own black in its glass. */
export const WINDOW_MASK = Object.freeze({C: 'mask-window.png', E: 'mask-window.png'});
/**
 * The views whose picture shows the room's wall screen: the mask of the screen's black face and the record of its
 * four corners, both made on this page from the plate's own black (tools/screen-mask.py), as the Lead asked.
 */
export const SCREEN_FACE = Object.freeze({B: Object.freeze({mask: 'mask-screen.derived.png', record: 'screen-face.derived.json'}), C: Object.freeze({mask: 'mask-screen.derived.png', record: 'screen-face.derived.json'})});

const read = url => fetch(url).then(answer => { if (!answer.ok) throw new Error(`${url}: ${answer.status}`); return answer.json(); });
const rooms = new Map();
/** A view's room files, read once. */
export async function roomOf(view) {
  if (!rooms.has(view)) {
    const folder = ROOMS[view];
    if (!folder) {
      // No room yet: the stage's size and horizon from the view's camera, and an empty order.
      const phones = {};
      for (const phone of ['390x844', '430x932']) { const st = cameraOf(view).stage(phone); phones[phone] = {W: st.width, SH: st.height, hy: st.hy, f: st.f, people: [], plate: null}; }
      rooms.set(view, Promise.resolve({folder: null, scene: {view, plate: null, phones}, occlusion: {order: []}, geo: null, openings: null, screenFace: null}));
    } else {
      rooms.set(view, Promise.all([read(`${folder}scene.json`), read(`${folder}occlusion.json`), WITH_GEOMETRY[view] ? read(`${folder}geo-${view}.json`) : null, SKYLIGHT_MASK[view] ? read(`${folder}guide-openings.json`) : null, SCREEN_FACE[view] ? read(`${folder}${SCREEN_FACE[view].record}`) : null])
        .then(([scene, occlusion, geo, openings, screenFace]) => ({folder, scene, occlusion, geo, openings, screenFace})));
    }
  }
  return rooms.get(view);
}

const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

let keeps = 0;
/**
 * What stays at a station while its person is away (the Lead, 18 November: Juno's laptop stays on the cart): the
 * station's own drawing of just those parts, in the person's frame and place, hidden while the person is there.
 * Null for a station that leaves nothing. The accepted module draws its own; nothing of it is changed.
 */
function keptLayer(doc, spec, slot) {
  const who = spec.stations?.[slot.crew];
  if (!who?.stays) return null;
  const prefix = `rb-kept-${slot.crew}-${(keeps += 1)}`;
  const drawn = spec.accepted ? drawPerson(slot.crew, {prefix, live: false, only: who.stays}) : drawStation(who, {prefix, live: false, only: who.stays});
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', VIEW.box.join(' '));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-rb-kept', slot.crew);
  svg.style.cssText = 'position:absolute;display:none;overflow:visible;pointer-events:none;max-width:none;max-height:none';
  svg.innerHTML = `<defs>${drawn.figure.defs}</defs><g id="${prefix}-shape" transform="${VIEW.mirror}">${drawn.figure.body}</g>`;
  svg.dataset.rbShape = `${prefix}-shape`;
  placeLayers([svg], {feet: slot.feet, unit: slot.u});
  return svg;
}

/**
 * Builds a view on a stage. stage: the element that is the phone's stage (its size is set here); world: the element
 * inside it that holds the layers.
 * Returns {view, phone, P, spec, people (by crew id: {slot, handle, boxes(), away(gone)}), walker(id), stand(walker,
 * entry), ready, dispose()}.
 */
export async function buildView({view, phone, stage, world, document: doc = globalThis.document}) {
  const {folder, scene, occlusion, geo, openings, screenFace} = await roomOf(view);
  const P = scene.phones[phone], spec = ROOM_VIEWS[view], cam = cameraOf(view), st = cam.stage(phone);
  // The pieces this view's picture paints: the stations its layers were lifted for.
  // (A view's layers: the furniture's bands, the food capsule's where it shows, a seat's where it has its own, and
  // what is painted on the walls behind everyone, where the room gives it a layer.)
  const layersOf = [...(occlusion.bands ?? []), ...(occlusion.capsuleBands ?? []), ...(occlusion.stoolBands ?? []), ...(occlusion.wallBands ?? []), ...(occlusion.fixBands ?? [])];
  const paintedStations = [...new Set(layersOf.flatMap(b => b.stations ?? []))];
  const furniture = geo ? furnitureOf(geo, cam, {painted: paintedStations.length ? paintedStations : null}) : null;
  stage.style.width = `${P.W}px`;
  stage.style.height = `${P.SH}px`;
  world.textContent = '';
  const image = file => {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.decoding = 'sync';
    img.src = `${folder}${file}`;
    img.dataset.rbRoom = file;
    img.style.cssText = `position:absolute;display:block;max-width:none;max-height:none;user-select:none;pointer-events:none;left:${P.plate.left}px;top:${P.plate.top}px;width:${P.plate.width}px;height:${P.plate.height}px`;
    return img;
  };
  // The people at their stations.
  const people = {}, bySlot = {};
  for (const slot of P.people) {
    const handle = spec.accepted
      ? mountRoomBPerson({id: slot.crew, feet: slot.feet, unit: slot.u})
      : mountStation({who: spec.stations[slot.crew], feet: slot.feet, unit: slot.u});
    const layers = [handle.shadow, handle.figure, handle.front].filter(Boolean);
    const kept = keptLayer(doc, spec, slot);
    let measured = null;
    const person = {
      id: slot.crew, slot, handle, kept, gone: false,
      /** The person's boxes on the stage in the held pose: the accepted module's own measure, or the view's. */
      boxes() {
        if (measured) return measured;
        if (handle.boxes) measured = handle.boxes();
        else {
          // The view's own measure: offsets from the feet in drawing units, as the accepted module's are.
          const m = spec.stations[slot.crew].measured;
          const on = box => (box ? [slot.feet[0] + box[0] * slot.u, slot.feet[1] + box[1] * slot.u, slot.feet[0] + box[2] * slot.u, slot.feet[1] + box[3] * slot.u] : null);
          measured = {feet: slot.feet.slice(), figure: on(m.figure), head: on(m.head), face: on(m.face)};
        }
        return measured;
      },
      /** Away from the station (walking) or back at it. What stays at the station shows while they are away. */
      away(gone) {
        person.gone = gone;
        for (const el of layers) el.style.display = gone ? 'none' : 'block';
        if (kept) kept.style.display = gone ? 'block' : 'none';
      },
    };
    people[slot.crew] = person;
    bySlot[slot.id] = person;
  }
  let plate;
  if (scene.plate) plate = image(scene.plate);
  else {
    // The plain ground: the room's plum, a little lighter under the horizon.
    plate = doc.createElement('div');
    plate.dataset.rbRoom = 'plain';
    plate.style.cssText = `position:absolute;left:0;top:0;width:${P.W}px;height:${P.SH}px;background:linear-gradient(#3A2848 0, #46305A ${P.hy}px, #573C63 ${P.hy}px, #6B4A6E 100%)`;
  }
  world.append(plate);
  // The skylight's sky: just over the plate and under everything else, cut to the plate's own black in the opening.
  let sky = null;
  if (openings?.skylight && SKYLIGHT_MASK[view] && scene.plate) {
    sky = mountSkylight({
      size: [P.W, P.SH], glass: openings.skylight.glass.map(([x, y]) => [(x - P.slice.x0) / P.k, (y - P.slice.y0) / P.k]),
      mask: {href: `${folder}${SKYLIGHT_MASK[view]}`, left: P.plate.left, top: P.plate.top, width: P.plate.width, height: P.plate.height},
    });
    if (sky) world.append(sky.el);
    // The wall window, where the view shows one: the same voyage in its own glass, with no home world, its clock a
    // fixed time ahead of the skylight's (the view's own number).
    if (sky && openings.window && WINDOW_MASK[view] && spec.window) {
      const pane = mountSkylight({
        size: [P.W, P.SH], glass: openings.window.glass.map(([x, y]) => [(x - P.slice.x0) / P.k, (y - P.slice.y0) / P.k]),
        mask: {href: `${folder}${WINDOW_MASK[view]}`, left: P.plate.left, top: P.plate.top, width: P.plate.width, height: P.plate.height},
        homeWorld: false, ahead: spec.window.ahead,
      });
      if (pane) { world.append(pane.el); sky = skiesTogether([sky, pane]); }
    }
  }
  // The wall screen, where the view shows it: Room B's own atom diagram, just over the plate, in the screen's black face.
  let screen = null;
  if (screenFace && scene.plate) {
    screen = mountAtomScreen({
      face: screenFace.face.map(([x, y]) => [(x - P.slice.x0) / P.k, (y - P.slice.y0) / P.k]),
      mask: {href: `${folder}${SCREEN_FACE[view].mask}`, left: P.plate.left, top: P.plate.top, width: P.plate.width, height: P.plate.height},
    });
    world.append(screen.el);
  }
  // What everyone leaves on the deck lies under every piece of furniture.
  const shadows = doc.createElement('div');
  shadows.dataset.rbShadows = '';
  shadows.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0';
  world.append(shadows);
  for (const person of Object.values(people)) if (person.handle.shadow) shadows.append(person.handle.shadow);
  // The room's order, far to near. A person's "front" goes where the order names it, or just after the next band.
  const sequence = [];
  let waiting = null;
  const add = (kind, el, person = null) => { world.append(el); sequence.push({kind, el, person}); };
  // What a person leaves at the station is drawn where it is drawn while they are there: over the furniture when it
  // is part of their front (Juno's laptop on the cart in views A and E), and in the person's own place when it is
  // not. In view C the station has no front at all: the room paints the cart and its glassware in front of the
  // laptop, so the lid Juno leaves stays under them, as it is while Juno sits there.
  const keptOver = person => { const who = spec.stations?.[person.id]; return Boolean(who?.stays && who.front && who.stays.some(part => who.front.includes(part))); };
  // A person's front, and over it what they leave at the station while they are away.
  const addFront = person => {
    if (person.handle.front) add('front', person.handle.front, person);
    if (person.kept && keptOver(person)) add('kept', person.kept, person);
  };
  const pieceOf = img => ({href: img.src, left: P.plate.left, top: P.plate.top, width: P.plate.width, height: P.plate.height});
  // The food capsule, where this view's picture paints it: what code draws of it goes just above its painted layer.
  const capsuleFiles = new Set((occlusion.capsuleBands ?? []).map(b => b.file));
  let capsule = null;
  // The painted layers by their names in the order: the furniture's bands, and the food capsule's where a view has one.
  const painted = new Map(layersOf.map(b => [b.file.replace(/\.png$/, ''), b.file]));
  // A later layer the room lists as part of the capsule itself (view C's code-drawn edge, fix-2) is drawn before the
  // capsule's code parts: the hatch that slides up is over all the room paints of the capsule, as in view B.
  const ofCapsule = name => painted.has(name) && (occlusion.fixBands ?? []).some(b => b.file === painted.get(name) && (b.stations ?? []).length > 0 && b.stations.every(station => occlusion.depthHits?.[station]?.of === scene.capsule?.piece));
  let partsWaiting = null;
  for (const [at, name] of occlusion.order.entries()) {
    if (painted.has(name) || name.startsWith('band')) {
      const file = painted.get(name) ?? `${name}.png`, img = image(file);
      add('band', img);
      if (partsWaiting && !ofCapsule(occlusion.order[at + 1] ?? '')) { add('parts', partsWaiting.el); partsWaiting = null; }
      if (spec.capsule && P.capsule && capsuleFiles.has(file) && !capsule) {
        // The painted glass, from the picture's own pixels to this phone's stage.
        // The painted glass, as the room's own data gives it (the Rooms builder's measure of the capsule's layer).
        const glass = scene.capsule?.painting?.glass;
        if (!glass) throw new Error(`View ${view}: the room's data gives no glass for the painted capsule`);
        const lens = {x: (glass.centre[0] - P.slice.x0) / P.k, y: (glass.centre[1] - P.slice.y0) / P.k, r: glass.radius / P.k};
        const parts = mountCapsuleParts({size: [P.W, P.SH], hatch: P.capsule.hatch, lens, picture: pieceOf(img)});
        if (ofCapsule(occlusion.order[at + 1] ?? '')) partsWaiting = parts; else add('parts', parts.el);
        capsule = {
          parts,
          /** For a visit's plan: the hatch's middle on the deck plan, and the painted hatch on a stage of focal length 1. */
          spec: {front: spec.capsule.front, hatch: P.capsule.hatch.map(([x, y]) => [(x - st.cx) / st.f, (y - st.hy) / st.f])},
          set(patch) { parts.set(patch); },
        };
      }
      if (waiting) { addFront(waiting); waiting = null; }
    } else if (name.endsWith(' front')) {
      const person = bySlot[name.slice(0, -6)];
      if (person) addFront(person);
    } else if (bySlot[name]) {
      const person = bySlot[name];
      add('person', person.handle.figure, person);
      if (person.kept && !keptOver(person)) add('kept', person.kept, person);
      if (!occlusion.order.includes(`${name} front`)) {
        if (person.handle.front) waiting = person;
        else if (person.kept && keptOver(person)) add('kept', person.kept, person);
      }
    }
  }
  if (partsWaiting) add('parts', partsWaiting.el);
  if (waiting) addFront(waiting);
  // The people's boxes are measured now, while every one of them shows.
  const measure = () => { for (const person of Object.values(people)) person.boxes(); };

  const walkers = new Map();
  function walker(id) {
    if (!walkers.has(id)) {
      const w = mountPathWalker({view, id, phone});
      w.hide();
      shadows.append(w.shadow);
      world.append(w.figure);
      walkers.set(id, w);
    }
    return walkers.get(id);
  }
  /**
   * Puts a shown walker where the depth of their drawn feet has them: just under the first person at a station who
   * is nearer the camera (so under everything nearer still), over every layer before that; and out of the figure
   * goes whatever furniture in those layers is nearer than the walker. Returns {depth, under, behind}: for the checks.
   * leaveOut: a piece's label that hides nothing this once (for the measure of what one piece alone hides).
   */
  function stand(w, entry, {leaveOut = null} = {}) {
    const depth = entry.drawnDepth;
    const present = sequence.filter(item => item.kind === 'person' && !item.person.gone);
    const next = present.find(item => item.person.slot.Z < depth) ?? null;
    if (next) { if (w.figure.nextSibling !== next.el) world.insertBefore(w.figure, next.el); }
    else if (world.lastChild !== w.figure) world.append(w.figure);
    // The layers that may hold furniture on both sides of the walker: those after the last person farther than they
    // are, and before the walker's own place. (Earlier ones are all farther; later ones all nearer, and drawn over.)
    const upTo = next ? sequence.indexOf(next) : sequence.length;
    let from = 0;
    for (let i = 0; i < upTo; i += 1) if (sequence[i].kind === 'person' && !sequence[i].person.gone && sequence[i].person.slot.Z >= depth) from = i + 1;
    const pieces = sequence.slice(from, upTo).filter(item => item.kind === 'band').map(item => pieceOf(item.el));
    let behind = [], grown = [];
    // What someone left at their station between themselves and the camera (Juno's laptop in view C) hides their own
    // walker while it is no nearer than their place: the walker is taken out wherever that thing is drawn.
    const shapes = Object.values(people)
      .filter(person => person.kept && person.gone && spec.stations?.[person.id]?.staysHide && depth >= person.slot.Z - 0.005)
      .map(person => ({id: person.kept.dataset.rbShape, feet: person.slot.feet, unit: person.slot.u}));
    if (furniture && pieces.length) {
      const box = boxOf(w.placeOf(entry));
      // (A person's own seat is behind them, as the room's order has it for the people at their stations.)
      const seat = spec.stations?.[w.id]?.seatPiece ?? null;
      // A piece the view names as having things painted on top of it (the glassware on the cart in view C) hides a
      // walker who is behind the whole of it with all the room paints of it: the painted part's own box, as the
      // room's occlusion.json gives it, in place of the solid's outline.
      const onTop = new Set(spec.paintedOnTop ?? []);
      // (The piece's own painted part, and the parts the room lists as belonging to it: the jars' tops on the cart.)
      const partBox = s => {
        const parts = s.whole && onTop.has(s.name) ? (occlusion.parts ?? []).filter(item => item.x && item.y && (item.station === s.station || occlusion.depthHits?.[item.station]?.of === s.station)) : [];
        if (!parts.length) return null;
        const x0 = (Math.min(...parts.map(q => q.x[0])) - P.slice.x0) / P.k - 1, x1 = (Math.max(...parts.map(q => q.x[1])) + 1 - P.slice.x0) / P.k + 1;
        const y0 = (Math.min(...parts.map(q => q.y[0])) - P.slice.y0) / P.k - 1, y1 = (Math.max(...parts.map(q => q.y[1])) + 1 - P.slice.y0) / P.k + 1;
        return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      };
      const near = furniture.nearer(depth).filter(s => s.name !== seat && s.label !== leaveOut).map(s => { const whole = partBox(s); return {name: s.name, label: s.label, whole: Boolean(whole), outline: whole ?? s.outline.map(([nx, ny]) => [st.cx + st.f * nx, st.hy + st.f * ny])}; })
        .filter(s => hit(box, [Math.min(...s.outline.map(q => q[0])), Math.min(...s.outline.map(q => q[1])), Math.max(...s.outline.map(q => q[0])), Math.max(...s.outline.map(q => q[1]))]));
      // The painted piece reaches a few pixels past its solid's outline: the outline is let out by as much.
      const out = 3;
      grown = near.map(s => {
        if (s.whole) return s.outline;
        const cx = s.outline.reduce((sum, q) => sum + q[0], 0) / s.outline.length, cy = s.outline.reduce((sum, q) => sum + q[1], 0) / s.outline.length;
        return s.outline.map(q => { const d = Math.hypot(q[0] - cx, q[1] - cy) || 1; return [q[0] + ((q[0] - cx) / d) * out, q[1] + ((q[1] - cy) / d) * out]; });
      });
      behind = near.map(s => s.label);
    }
    const cut = grown.length ? pieces : [];
    w.hideBehind(grown.length || shapes.length ? {key: `${entry.key}|${from}-${upTo}${leaveOut ? `|without ${leaveOut}` : ''}${shapes.length ? `|kept ${shapes.map(s => s.id).join()}` : ''}`, outlines: grown, pieces: cut, shapes} : null);
    return {depth, under: next ? next.person.id : null, behind};
  }
  const ready = Promise.all([...[...world.querySelectorAll('img')].map(img => img.decode().catch(() => {})), sky ? sky.ready : null, screen ? screen.ready : null]).then(measure);
  return {
    view, phone, P, spec, scene, occlusion, people, walkers, walker, stand, ready, furniture, cam, capsule, sky, screen,
    crew: ROOM_B_CREW, walks: VISITS.views[view].walks,
    dispose() {
      for (const person of Object.values(people)) person.handle.dispose();
      for (const w of walkers.values()) w.dispose();
      if (capsule) capsule.parts.dispose();
      if (sky) sky.dispose();
      if (screen) screen.dispose();
      world.textContent = '';
    },
  };
}
