// A view of Room A on a phone's stage, for views B to E: the room's picture, the people at their stations, and
// whoever walks. It is view A's stage (stage-a.mjs) for the files of the other views as the Rooms builder keeps them
// in design/room-views/room-a/view-<v>/: scene-<V>.json (the plate, the phones' slices, the people's slots),
// occlusion-<V>.json (who covers whom, and the parts of a piece drawn again in front of a person), geo-<V>.json (the
// furniture as solids) and, where a view has it, painted-<V>.json (a piece painted away from the plan's place: view
// D's toolbox and food capsule). Nothing of the room is drawn here.
// One file is the Motion builder's: room.json, an index of those files made by tools/index-room.py (each file's name
// and sha256, each lifted layer's own box). The stage uses a layer in three ways: to hide a walker behind a piece
// along the piece's own painted edge; for the pieces that stand on the deck among the people (the hatch's lid, the
// toolbox), to keep the piece over what lies on the deck behind it (a shadow) and over anyone farther than it; and,
// for a piece that stands on the deck behind everyone (the desk), to keep it over a shadow alone.
// A walker takes their place by the depth of their drawn feet: behind whoever at a station is nearer the camera,
// and behind the painted furniture wherever it is nearer than they are.
// Room A, views B to E: development files.
import {VIEW} from './people/room-b-people/draw.mjs';
import {mountStation, drawStation, placeLayers, layerOf} from './people/room-b-views/station.mjs';
import {mountPathWalker, boxOf} from './people/room-b-views/walker.mjs';
import {cameraOf, PHONES} from './people/room-b-views/camera.mjs';
import {mountCapsuleParts} from './people/room-b-views/capsule-parts.mjs';
import {mountMonitors} from './people/room-a-views/monitors.mjs';
import {ROOM_A_VIEWS, ROOM_A_CREW} from './people/room-a-views/views.mjs';
import {VISITS} from './people/room-a-views/visits-a.mjs';
import {furnitureOf} from './people/room-a-views/furniture-a.mjs';

export {PHONES};
/** Where each view's room files are (beside this file, wherever the page is). Each folder has a room.json. */
export const ROOMS = Object.freeze(Object.fromEntries(['B', 'C', 'D', 'E'].map(view => [view, new URL(`./rooms/${view}/`, import.meta.url).href])));

const read = url => fetch(url).then(answer => { if (!answer.ok) throw new Error(`${url}: ${answer.status}`); return answer.json(); });
const rooms = new Map();
/**
 * A view's room files, read once: {folder, layers (the index: plate, layers, stands, under, fronts), scene, occlusion,
 * geo, and whichever of painted, screens, window and lift the view has}.
 */
export async function roomOf(view) {
  if (!rooms.has(view)) {
    const folder = ROOMS[view];
    if (!folder) throw new Error(`No room files for view ${view}`);
    rooms.set(view, read(`${folder}room.json`).then(async layers => {
      const names = Object.keys(layers.data), files = await Promise.all(names.map(name => read(`${folder}${layers.data[name].file}`)));
      return {folder, layers, ...Object.fromEntries(names.map((name, i) => [name, files[i]]))};
    }));
  }
  return rooms.get(view);
}

/**
 * The food unit's painted hatch and glass on a phone's stage, where the view's scene file does not give them: from the
 * view's painted file (the hatch's own box and the lens's, in painting pixels), brought to the phone's slice.
 * glass: the lens's box is its ring; the glass is the dark disc inside it (measured: 0.72 of the ring's radius).
 */
function unitOn(painted, P) {
  const parts = painted?.capsule?.picture?.parts;
  if (!parts) return null;
  const on = ([x, y]) => [(x - P.slice.x0) / P.k, (y - P.slice.y0) / P.k];
  const [hx0, hy0, hx1, hy1] = parts.hatch.box, [lx0, ly0, lx1, ly1] = parts.lens.box, ringR = (lx1 - lx0 + ly1 - ly0) / 4 / P.k;
  return {hatch: [[hx0, hy0], [hx1, hy0], [hx1, hy1], [hx0, hy1]].map(on), glass: {c: on([(lx0 + lx1) / 2, (ly0 + ly1) / 2]), r: ringR * 0.72, ringR}};
}

const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
let keeps = 0;

/**
 * What a station keeps while its person is away (Lyra's wrench on the hatch's rim, Vega's chair): the station's own
 * drawing of just those parts, in the person's frame and place, hidden while the person is there.
 * who.away: {order, set, leaving}. With leaving (a thing nobody holds: the chair), the layer has its steps too
 * (svg.raSteps): the thing where it is while its person sits, then on its way as they get up, each its own drawing
 * in the same place. It is drawn in every drawing, from rest through the rise (the Lead, 30 November 2026).
 * At rest the thing is still round its person: the parts the station draws over the seated body (the chair's back
 * pad, after the torso in the pose's order) are their own layer (svg.raOver), which the stage puts over the walker.
 */
function keptLayer(doc, who, slot) {
  if (!who.away) return null;
  const make = (set, step = null, parts = who.away.order) => {
    const prefix = `ra-kept-${slot.crew}-${(keeps += 1)}`;
    const drawn = drawStation({...who, pose: {...who.pose, ...set, order: parts}}, {prefix, live: false, only: parts});
    const svg = layerOf(doc, 'kept', slot.crew);
    svg.setAttribute('data-ra-kept', slot.crew);
    if (step !== null) svg.setAttribute('data-ra-kept-step', String(step));
    svg.innerHTML = `<defs>${drawn.figure.defs}</defs><g id="${prefix}-shape" transform="${VIEW.mirror}">${drawn.figure.body}</g>`;
    svg.dataset.rbShape = `${prefix}-shape`;
    svg.style.display = 'none';
    placeLayers([svg], {feet: slot.feet, unit: slot.u});
    return svg;
  };
  const svg = make(who.away.set ?? {});
  if (who.away.leaving) {
    const torso = who.pose.order.indexOf('torso'), over = who.away.order.filter(part => who.pose.order.indexOf(part) > torso), under = who.away.order.filter(part => !over.includes(part));
    svg.raSteps = [make({}, 0, under), ...who.away.leaving.map((set, k) => make(set, k + 1))];
    svg.raOver = over.length ? make({}, 0, over) : null;
    if (svg.raOver) svg.raOver.setAttribute('data-ra-kept-over', slot.crew);
  }
  return svg;
}
/**
 * Which step of what a station keeps a drawing of the rise or the settle has (keptLayer): the rise's first drawing
 * (the settle's last) has it at rest, the next ones on its way; any other drawing has it where it is left (null).
 */
const KEPT_STEP = Object.freeze({'0': 0, '1': 1, t1: 2});
const keptStep = (key, steps) => { const m = /^rise-(?:start|end)-(\w+)$/.exec(key ?? ''), k = m ? KEPT_STEP[m[1]] : undefined; return k !== undefined && k < steps ? k : null; };

/**
 * Builds a view on a stage. stage: the element that is the phone's stage (its size is set here); world: the element
 * inside it that holds the layers.
 * Returns {view, phone, P, spec, people (by crew id: {slot, handle, boxes(), away(gone)}), walker(id), stand(walker,
 * entry), ready, capsule, monitors (the workstation's screens, or null: settle({live, now})), marks, dispose()}.
 */
export async function buildView({view, phone, stage, world, fronts = true, document: doc = globalThis.document}) {
  const {folder, scene, occlusion, geo, painted = null, layers} = await roomOf(view), marks = null;
  const P = {...scene.phones[phone]}, spec = ROOM_A_VIEWS[view], cam = cameraOf(view), st = cam.stage(phone);
  if (!spec) throw new Error(`View ${view} has no people yet`);
  // The walkers' heads as this view draws them, for the name tags (drawn.mjs): the view's own measure, where it has one.
  const heads = await import(`./people/room-a-views/measured-heads-${view.toLowerCase()}.mjs`).then(m => m.HEADS_MEASURED, () => null);
  // And each walker's drawing as this view shows it, for the station tags that hide under a walker: the view's own measure too.
  const outlines = await import(`./people/room-a-views/measured-outlines-${view.toLowerCase()}.mjs`).then(m => m.OUTLINES_MEASURED, () => null);
  if (!P.unit) P.unit = unitOn(painted, P);
  const furniture = furnitureOf(geo, cam);
  // A piece that lies flat on the deck (the floor hatch, 1.2 cm high) hides nobody: whatever of it is nearer than a
  // walker is below the walker's feet line (the room's own rule counts only what is above it).
  const FLAT_M = 0.05, flat = new Set(furniture.solids.filter(s => Math.max(...s.vertices.map(v => v[1])) - Math.min(...s.vertices.map(v => v[1])) < FLAT_M).map(s => `${s.station}|${s.name}`));
  stage.style.width = `${P.W}px`;
  stage.style.height = `${P.SH}px`;
  world.textContent = '';
  const image = file => {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.decoding = 'sync';
    img.src = `${folder}${file}`;
    img.dataset.raRoom = file;
    img.style.cssText = `position:absolute;display:block;max-width:none;max-height:none;user-select:none;pointer-events:none;left:${P.plate.left}px;top:${P.plate.top}px;width:${P.plate.width}px;height:${P.plate.height}px`;
    return img;
  };
  const pieceOf = img => ({href: img.src, left: P.plate.left, top: P.plate.top, width: P.plate.width, height: P.plate.height});
  // The people at their stations. A slot whose station is not built yet is left empty.
  const people = {}, byName = {};
  for (const slot of P.people) {
    const who = spec.stations[slot.crew];
    if (!who) continue;
    const handle = mountStation({who, feet: slot.feet, unit: slot.u});
    const own = [handle.shadow, handle.figure, handle.front].filter(Boolean);
    const kept = keptLayer(doc, who, slot);
    let measured = null;
    const person = {
      id: slot.crew, slot, handle, kept, gone: false,
      /** The person's boxes on the stage in the held pose, from the view's own measure (offsets from the feet, drawing units). */
      boxes() {
        if (measured) return measured;
        const m = who.measured, on = box => (box ? [slot.feet[0] + box[0] * slot.u, slot.feet[1] + box[1] * slot.u, slot.feet[0] + box[2] * slot.u, slot.feet[1] + box[3] * slot.u] : null);
        measured = {feet: slot.feet.slice(), figure: m ? on(m.figure) : null, head: m ? on(m.head) : null, face: m ? on(m.face) : null};
        return measured;
      },
      /** Away from the station (walking) or back at it. What the station keeps shows while they are away. */
      away(gone) {
        person.gone = gone;
        for (const el of own) el.style.display = gone ? 'none' : 'block';
        if (kept) kept.style.display = gone ? 'block' : 'none';
        for (const el of [...(kept?.raSteps ?? []), kept?.raOver]) if (el) el.style.display = 'none';
      },
      /**
       * What the station keeps, for one drawing of its person's visit (the drawing's key). A thing held at the
       * station (Lyra's wrench) is let go of half way through getting up and taken up again half way through
       * settling: in the first drawing of the rise (the last of the settle) it is still in the person's own hand,
       * so it does not show yet. A thing nobody holds (Vega's chair) shows in every drawing, on its way.
       */
      keep(key) {
        if (!kept || !person.gone) return;
        const steps = kept.raSteps;
        if (!steps) { kept.style.display = /^rise-(start|end)-0$/.test(key ?? '') ? 'none' : 'block'; return; }
        const k = keptStep(key, steps.length);
        kept.style.display = k === null ? 'block' : 'none';
        steps.forEach((el, i) => { el.style.display = i === k ? 'block' : 'none'; });
        if (kept.raOver) kept.raOver.style.display = k === 0 ? 'block' : 'none';
      },
    };
    people[slot.crew] = person;
    byName[slot.name] = person;
  }
  // The plate: the furnished picture, every piece painted in it.
  const plate = image(layers.plate.file);
  world.append(plate);
  // The food unit's code parts go just over the plate: the light, the hatch that slides, what is behind it. The
  // hatch that slides is cut from the plate itself.
  let capsule = null;
  if (spec.capsule && P.unit) {
    const parts = mountCapsuleParts({size: [P.W, P.SH], hatch: P.unit.hatch, lens: {x: P.unit.glass.c[0], y: P.unit.glass.c[1], r: P.unit.glass.r}, picture: pieceOf(plate)});
    world.append(parts.el);
    capsule = {
      parts,
      /** For a visit's plan: the hatch's middle on the deck plan, how the visitor stands, and the painted hatch on a stage of focal length 1. */
      spec: {front: spec.capsule.front, faces: spec.capsule.faces ?? null, hatch: P.unit.hatch.map(([x, y]) => [(x - st.cx) / st.f, (y - st.hy) / st.f])},
      set(patch) { parts.set(patch); },
    };
  }
  // What everyone leaves on the deck lies under every person and every piece that stands on the deck.
  const shadows = doc.createElement('div');
  shadows.dataset.raShadows = '';
  shadows.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0';
  world.append(shadows);
  for (const person of Object.values(people)) if (person.handle.shadow) shadows.append(person.handle.shadow);
  // A piece that stands on the deck behind everyone is over what lies on the deck, and under every person.
  const unders = (layers.under ?? []).map(station => image(layers.layers[station].file));
  for (const img of unders) { img.dataset.raUnder = ''; world.append(img); }
  // The workstation's monitors: the room scene's own screen marks on the painted black faces (the view's scene file
  // has their corners for this phone). Over the desk's layer, under every person.
  let monitors = null;
  if (P.screens?.length && spec.monitors !== false) { monitors = mountMonitors({size: [P.W, P.SH], screens: P.screens, document: doc}); world.append(monitors.el); }
  // The lifted layers: one picture for each painted piece (the plate's own pixels), made once.
  const pictures = new Map();
  const pictureOf = station => {
    const layer = layers.layers[station];
    if (!layer) return null;
    if (!pictures.has(station)) pictures.set(station, image(layer.file));
    return pictures.get(station);
  };
  const depthOf = station => { const all = furniture.solids.filter(s => s.station === station); return all.length ? [Math.min(...all.map(s => s.depth[0])), Math.max(...all.map(s => s.depth[1]))] : null; };
  const boxOn = station => { const l = layers.layers[station]; return [(l.x[0] - P.slice.x0) / P.k, (l.y[0] - P.slice.y0) / P.k, (l.x[1] + 1 - P.slice.x0) / P.k, (l.y[1] + 1 - P.slice.y0) / P.k]; };
  // The room's order, far to near: the people as the room's file has them, and each piece that stands on the deck
  // before the first person who is nearer than its nearest surface. Nobody at a station may be inside a standing
  // piece's depths and overlap it: the room's file says no piece is nearer than a person it overlaps.
  const sequence = [];
  for (const name of occlusion.order) {
    const person = byName[name];
    if (!person) continue;
    sequence.push({kind: 'person', el: person.handle.figure, person});
    if (person.handle.front) sequence.push({kind: 'front', el: person.handle.front, person});
    if (person.kept) sequence.push({kind: 'kept', el: person.kept, person});
    for (const el of person.kept?.raSteps ?? []) sequence.push({kind: 'kept', el, person});
    // (What is over the walker at rest is not in the far-to-near order: stand() puts it right over the walker.)
    if (person.kept?.raOver) world.append(person.kept.raOver);
    // The room's own parts of a piece that are drawn again in front of this person (occlusion.frontParts): right
    // after the person, over them and everything farther.
    if (fronts) for (const part of (layers.fronts ?? []).filter(f => f.person === name)) { const el = image(part.file); el.dataset.raFront = part.layer; sequence.push({kind: 'piece', el, person, part}); }
  }
  const stands = (layers.stands ?? []).map(station => ({station, depth: depthOf(station)})).filter(s => s.depth && pictureOf(s.station)).sort((a, b) => b.depth[1] - a.depth[1]);
  for (const piece of stands) {
    const box = boxOn(piece.station);
    for (const item of sequence) {
      if (item.kind !== 'person') continue;
      const m = item.person.slot.box;
      if (m && item.person.slot.Z < piece.depth[1] && item.person.slot.Z > piece.depth[0] && hit(m, box)) throw new Error(`${item.person.slot.name} stands inside the depths of ${piece.station} and overlaps it: the stage has no rule for that`);
    }
    const before = sequence.findIndex(item => item.kind === 'person' && item.person.slot.Z < piece.depth[0]);
    const band = {kind: 'band', el: pictureOf(piece.station), station: piece.station, depth: piece.depth};
    if (before < 0) sequence.push(band); else sequence.splice(before, 0, band);
  }
  for (const item of sequence) world.append(item.el);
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
   * Where one drawing of a walker stands among what is on the stage, with nothing on the stage changed: what is
   * next nearer the camera, the painted furniture nearer than the walker where the walker's box meets it, and whether
   * the feet are hidden. For stand(), below, and for whoever plans a visit ahead (the name tags' guard).
   * The walker's own place at a station counts as empty: they are the one walking.
   */
  function where(w, entry, {leaveOut = null} = {}) {
    const depth = entry.drawnDepth;
    const there = item => item.kind === 'person' && !item.person.gone && item.person.id !== w.id;
    const nearerThan = item => (item.kind === 'person' ? there(item) && item.person.slot.Z < depth : item.kind === 'band' ? item.depth[1] < depth : false);
    const next = sequence.find(nearerThan) ?? null;
    // Furniture nearer than the walker, where the walker's box meets it on the stage.
    const placed = w.placeOf(entry), box = boxOf(placed), onTop = new Set(spec.paintedOnTop ?? []);
    // A piece whose painted layer stands past its plan solid hides a walker behind the whole of it by the painted
    // piece's own box (the lift record's).
    const whole = s => { const b = boxOn(s.station); return [[b[0] - 1, b[1] - 1], [b[2] + 1, b[1] - 1], [b[2] + 1, b[3] + 1], [b[0] - 1, b[3] + 1]]; };
    const near = furniture.nearer(depth).filter(s => s.label !== leaveOut && layers.layers[s.station] && !flat.has(`${s.station}|${s.name}`))
      .map(s => { const all = s.whole && onTop.has(s.name); return {name: s.name, station: s.station, label: s.label, whole: all, outline: all ? whole(s) : s.outline.map(([nx, ny]) => [st.cx + st.f * nx, st.hy + st.f * ny])}; })
      .filter(s => hit(box, [Math.min(...s.outline.map(q => q[0])), Math.min(...s.outline.map(q => q[1])), Math.max(...s.outline.map(q => q[0])), Math.max(...s.outline.map(q => q[1]))]));
    // Are the feet hidden? The feet's own point, against each nearer piece's outline and each nearer person's figure.
    const feet = placed.feet;
    const inside = (q, outline) => {
      let within = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
        const a = outline[i], b = outline[j];
        if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) within = !within;
      }
      return within;
    };
    const byPiece = near.find(s => inside(feet, s.outline)) ?? null;
    const byPerson = sequence.find(item => { if (!there(item) || item.person.slot.Z >= depth) return false; const f = item.person.boxes().figure; return Boolean(f) && feet[0] >= f[0] && feet[0] <= f[2] && feet[1] >= f[1] && feet[1] <= f[3]; }) ?? null;
    return {depth, next, near, box, feet, under: next ? (next.kind === 'person' ? next.person.id : next.station) : null, behind: near.map(s => s.label), feetHidden: Boolean(byPiece || byPerson), feetBehind: byPiece ? byPiece.label : byPerson ? byPerson.person.slot.name : null};
  }
  /**
   * Puts a shown walker where the depth of their drawn feet has them: just under the first person at a station, or
   * piece standing on the deck, that is nearer the camera; and out of the figure goes whatever painted furniture is
   * nearer than the walker, along its own painted edge. Returns {depth, under, behind, feetHidden}: for the checks,
   * and for the walker's name tag (feetHidden: the feet's point is behind a piece that is nearer, or inside the
   * figure of someone at a station who is nearer; the tag then goes over the head: the Lead, 19 November).
   */
  function stand(w, entry, {leaveOut = null} = {}) {
    const {depth, next, near, under, behind, feetHidden, feetBehind} = where(w, entry, {leaveOut});
    // What the station keeps while its person is up, for this drawing (the person's keep()).
    people[w.id]?.keep(entry.key ?? '');
    if (next) { if (w.figure.nextSibling !== next.el) world.insertBefore(w.figure, next.el); }
    else if (world.lastChild !== w.figure) world.append(w.figure);
    // At rest, what the station keeps round its person is over the walker (the chair's back pad).
    const over = people[w.id]?.kept?.raOver;
    if (over && over.style.display !== 'none' && w.figure.nextSibling !== over) world.insertBefore(over, w.figure.nextSibling);
    const out = 3;
    const grown = near.map(s => {
      if (s.whole) return s.outline;
      const cx = s.outline.reduce((sum, q) => sum + q[0], 0) / s.outline.length, cy = s.outline.reduce((sum, q) => sum + q[1], 0) / s.outline.length;
      return s.outline.map(q => { const d = Math.hypot(q[0] - cx, q[1] - cy) || 1; return [q[0] + ((q[0] - cx) / d) * out, q[1] + ((q[1] - cy) / d) * out]; });
    });
    const pieces = [...new Set(near.map(s => s.station))].map(station => pieceOf(pictureOf(station)));
    w.hideBehind(grown.length ? {key: `${entry.key}|${near.map(s => s.station).join('+')}${leaveOut ? `|without ${leaveOut}` : ''}`, outlines: grown, pieces, shapes: []} : null);
    return {depth, under, behind, feetHidden, feetBehind};
  }
  const ready = Promise.all([plate, ...unders, ...sequence.filter(item => item.kind === 'band' || item.kind === 'piece').map(item => item.el)].map(img => img.decode().catch(() => {})).concat(monitors ? [monitors.ready] : [])).then(measure);
  return {
    view, phone, P, spec, scene, occlusion, marks, painted, layers, people, walkers, walker, stand, where, ready, furniture, cam, capsule, monitors, sequence,
    crew: ROOM_A_CREW, walks: VISITS.views[view].walks, heads, outlines,
    dispose() {
      for (const person of Object.values(people)) person.handle.dispose();
      for (const w of walkers.values()) w.dispose();
      if (capsule) capsule.parts.dispose();
      if (monitors) monitors.dispose();
      world.textContent = '';
    },
  };
}
