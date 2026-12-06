// The room scene component (design/phone-ui/components/room-scene): a runtime source the game imports as
// it is, so its module graph, its framing, its art and its inputs are checked here; its drawing and
// lifecycle in a browser under the production headers by design/tools/room-scene-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sceneOf, slotsOf } from '../../../apps/game/hosted/board-v2-drawing/slots-four.mjs';
import { PRESS } from '../../../apps/game/hosted/scene-drawing/frame.mjs';
import { phoneFrame, paintedExtent, pressRects, FIGURE_CLEAR } from '../../../design/phone-ui/components/room-scene/framing.mjs';
import * as componentFraming from '../../../design/phone-ui/components/room-scene/framing.mjs';
import * as packArt from '../../../design/phone-ui/prototype/art.mjs';
import * as packIcons from '../../../design/phone-ui/prototype/icons.mjs';
import * as icons from '../../../design/phone-ui/components/icons.mjs';
import * as packAmbient from '../../../design/phone-ui/prototype/ambient.mjs';
import * as ambient from '../../../design/phone-ui/components/room-scene/ambient.mjs';
import * as packExtents from '../../../design/phone-ui/prototype/figure-extents.mjs';
import * as extents from '../../../design/phone-ui/components/room-scene/figure-extents.mjs';
import { ROOM_ART, ROOM_ART_RELEASE, roomLayers } from '../../../design/phone-ui/components/room-scene/room-art.mjs';
import { TAG_LAYOUT_VERSION, TAG_RULES, layoutTags } from '../../../design/phone-ui/components/tag-layout.mjs';

const REPO = resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const COMPONENTS = join(REPO, 'design/phone-ui/components');
const read = path => readFileSync(join(REPO, path), 'utf8');
const ROOMS = ['command-room', 'room-a', 'room-b', 'hospital', 'jail'];
const SIZES = { '390x844': [390, 844 - 99 - 92], '402x742': [402, 742 - 99 - 92], '430x932': [430, 932 - 99 - 92] };
/** A place's press square, without the frame it was worked out from. */
const squares = rects => rects.map(({ id, left, top, side, press }) => ({ id, left, top, side, press }));

/** The static imports of a module, resolved: relative ones to files, the rest as package names. */
function graph(entry) {
  const seen = new Map();
  const visit = file => {
    if (seen.has(file)) return;
    const source = readFileSync(file, 'utf8');
    const specifiers = [...source.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+'([^']+)'|^\s*import\s+'([^']+)'|@import url\("([^"]+)"\)/gm)].map(m => m[1] ?? m[2] ?? m[3]);
    seen.set(file, specifiers);
    for (const s of specifiers) if (s.startsWith('.')) visit(resolve(dirname(file), s));
  };
  visit(entry);
  return seen;
}

test('the component is a runtime source: its whole graph is runtime-safe and in the hosted graph', () => {
  const files = new Map([...graph(join(COMPONENTS, 'room-scene/room-scene.mjs')), ...graph(join(COMPONENTS, 'room-scene/room-scene.css'))]);
  const local = [...files.keys()].map(f => relative(REPO, f));
  const packages = [...new Set([...files.values()].flat().filter(s => !s.startsWith('.')))];
  for (const path of local) {
    assert.ok(path.startsWith('design/phone-ui/components/') || path.startsWith('apps/game/hosted/'), `${path}: only the component's own files and the hosted game's`);
    assert.doesNotMatch(path, /(?:^|\/)(?:dev|test|tests|fixtures|reference|prototype|preview)(?:\/|\.)/, `${path}: nothing development-only`);
    if (path.startsWith('design/')) assert.doesNotMatch(read(path), /mothership:dev-only/, `${path}: no development marker`);
  }
  assert.deepEqual(packages, ['@mothership/contracts'], 'one package import, the game\'s own contracts (through crew-runtime.mjs)');
  // Every component file the graph reaches, and nothing else in the component folder outside preview/ and review/.
  for (const name of ['room-scene.mjs', 'room-scene.css', 'framing.mjs', 'figure-extents.mjs', 'ambient.mjs', 'ambient.css', 'room-art.mjs', 'room-extension.mjs']) {
    assert.ok(local.includes(`design/phone-ui/components/room-scene/${name}`), `${name} is in the graph`);
  }
  assert.ok(local.includes('design/phone-ui/components/icons.mjs'));
  assert.ok(local.includes('design/phone-ui/components/tag-layout.mjs'), 'the shared tag layout (0.5.0)');
  assert.ok(local.includes('design/phone-ui/components/room-people/room-people.mjs'), 'the people\'s own module, imported as it is (0.7.1)');
});

test('one source: the pack uses the component\'s outlines and ambient layer, and its frozen framing and icons agree', () => {
  // The ambient layer and the measured outlines: the pack re-exports the component's.
  assert.equal(packAmbient.ambientLayer, ambient.ambientLayer);
  assert.equal(packAmbient.SKY_EPOCH, ambient.SKY_EPOCH);
  assert.equal(packExtents.FIGURE_EXTENTS, extents.FIGURE_EXTENTS);
  for (const path of ['ambient.mjs', 'figure-extents.mjs', 'ambient.css']) {
    assert.match(read(`design/phone-ui/prototype/${path}`), /^(\/\/|\/\*) mothership:dev-only[\s\S]*components\/room-scene\//, `the pack's ${path} only re-exports the component's`);
  }
  // art.mjs and icons.mjs are pinned byte for byte by the frozen Food release (docs/integration/
  // food-consumer-source-2026-11-13.json), so they stay as they are until Integration moves those pins;
  // then they re-export too. Until then the component's framing and icons must give exactly what they give.
  for (const name of ['EDGE_CLEAR', 'FIGURE_CLEAR']) assert.equal(packArt[name], componentFraming[name], name);
  assert.deepEqual(packArt.MOTION_ALLOWANCE, componentFraming.MOTION_ALLOWANCE);
  for (const room of ROOMS) {
    for (const roster of [7, 8, 9]) {
      const scene = sceneOf(room, roster), slots = slotsOf(room, roster);
      for (const slot of slots) for (const eliminated of [false, true]) {
        assert.deepEqual(packArt.paintedExtent({ ...slot, eliminated }), componentFraming.paintedExtent({ ...slot, eliminated }), `${room} ${slot.id}`);
      }
      for (const [width, height] of [...Object.values(SIZES), [320, 377]]) {
        for (let n = 0; n <= slots.length; n += 1) {
          const present = slots.slice(0, n).map(s => ({ ...s, eliminated: false }));
          const panel = { width, height, cap: 46, pad: 8 };
          assert.deepEqual(packArt.phoneFrame(scene, panel, present), componentFraming.phoneFrame(scene, panel, present), `${room} ${roster} ${width}×${height} ${n} present`);
        }
      }
    }
  }
  assert.deepEqual(packIcons.ICONS, icons.ICONS, 'the same icon family');
  // The pinned pack keeps the family as it was (1.0.0). The source may grow within the same major version: 1.1.0
  // adds a painted form and changes none of the icons, which the two lines around this one hold equal.
  const major = version => version.replace(/\.\d+\.\d+$/, '');
  assert.equal(major(packIcons.ICON_FAMILY_VERSION), major(icons.ICON_FAMILY_VERSION));
  assert.equal(major(icons.ICON_FAMILY_VERSION), 'phone-ui-icons-1');
  for (const name of icons.ICON_NAMES) for (const filled of [false, true]) {
    assert.equal(packIcons.iconSvg(name, { filled }), icons.iconSvg(name, { filled }), `${name}${filled ? ' filled' : ''}`);
  }
  assert.doesNotMatch(read('design/phone-ui/components/icons.mjs'), /mothership:dev-only/);
  // The generator writes the outlines where the component reads them.
  assert.match(read('design/tools/phone-ui-figure-extents.mjs'), /const OUT = resolve\(REPO, 'design\/phone-ui\/components\/room-scene\/figure-extents\.mjs'\);/);
});

test('the room art is the approved release, reached through the bundles\' properties', () => {
  const manifest = JSON.parse(read('design/room-drawing/assets/manifest.json'));
  assert.equal(ROOM_ART_RELEASE, manifest.release);
  for (const room of ROOMS) {
    const art = ROOM_ART[room];
    for (const asset of manifest.assets.filter(a => a.room === room)) {
      const file = asset.path.replace('design/room-drawing/assets/', '');
      const entry = asset.kind === 'back' ? art.back : asset.kind === 'dark' ? art.dark : art.layers.find(l => l.id === asset.layer);
      assert.ok(entry, `${room} ${asset.layer}`);
      assert.equal(entry.property, asset.replaces.cssVariable);
      assert.equal(entry.file, file);
      assert.ok(existsSync(join(REPO, asset.path)), `${asset.path} exists`);
      if (asset.kind === 'layer') assert.equal(entry.depth, asset.depth);
    }
    // The room's own layers are the scene's, at the scene's depths.
    const scene = sceneOf(room, 9).layers ?? {};
    assert.deepEqual(Object.fromEntries(art.layers.map(l => [l.id, l.depth])), Object.fromEntries(Object.entries(scene).map(([id, l]) => [id, l.depth])), `${room}: the scene's layers`);
    const lit = roomLayers(room), dark = roomLayers(room, { dark: true });
    assert.equal(lit[0].id, 'back');
    assert.equal(dark.at(-1).id, 'dark');
    assert.equal(dark.at(-1).depth, 1400, 'the dark picture covers the room');
    assert.equal(dark.length, lit.length + 1);
  }
});

test('the frame: whole people, held through the dark, every place framed when opened in the dark', async () => {
  // The component's frame is phoneFrame's; held when dark; cold entry frames every place.
  const { roomSceneFrame, roomScenePlaces } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  for (const [key, [width, height]] of Object.entries(SIZES)) {
    for (const room of ROOMS) {
      const slots = slotsOf(room, 9);
      const people = slots.map((slot, i) => ({ seat: i + 1, slot: slot.id, character: `c${(i % 9) + 1}`, name: `P${i + 1}`, health: 'Healthy' }));
      const state = { room, roster: 9, size: { width, height }, insets: { top: 46, bottom: 8 }, people, lighting: 'lit', hold: false };
      const lit = roomSceneFrame(state);
      const expected = phoneFrame(sceneOf(room, 9), { width, height, cap: 46, pad: 8 }, slots.map(s => ({ ...s, eliminated: false })));
      assert.deepEqual([lit.k, lit.tx, lit.ty], [expected.k, expected.tx, expected.ty], `${key} ${room}: phoneFrame`);
      // Every figure whole, 4 px inside the view; every press square whole and at least 44 px.
      for (const slot of slots) {
        const [x0, y0, x1, y1] = paintedExtent(slot);
        assert.ok(lit.tx + x0 * lit.k >= FIGURE_CLEAR - 0.5 && lit.tx + x1 * lit.k <= width - FIGURE_CLEAR + 0.5, `${key} ${room} ${slot.id}: whole across`);
        assert.ok(lit.ty + y0 * lit.k >= -0.5 && lit.ty + y1 * lit.k <= height + 0.5, `${key} ${room} ${slot.id}: whole up and down`);
      }
      for (const r of roomScenePlaces(state, lit)) {
        assert.ok(r.side >= PRESS - 0.01 && r.left >= 0 && r.left + r.side <= width + 0.01 && r.top >= 0 && r.top + r.side <= height + 0.01, `${key} ${room} ${r.id}: press square`);
      }
      // Lights out: the same frame, held; even if the board changes under it.
      const dark = roomSceneFrame({ ...state, lighting: 'dark', people: people.slice(0, 1) }, lit);
      assert.deepEqual([dark.k, dark.tx, dark.ty, dark.held], [lit.k, lit.tx, lit.ty, true], `${key} ${room}: held in the dark`);
      // Held, a new size or new insets move nothing: the frame, its panel and every press square stay.
      const resized = roomSceneFrame({ ...state, lighting: 'dark', size: { width: width + 40, height: height + 88 }, insets: { top: 60, bottom: 20 } }, dark);
      assert.deepEqual([resized.k, resized.tx, resized.ty, resized.held, resized.panel], [lit.k, lit.tx, lit.ty, true, lit.panel], `${key} ${room}: held through a resize`);
      assert.deepEqual(squares(roomScenePlaces({ ...state, size: { width: width + 40, height: height + 88 } }, resized)), squares(roomScenePlaces(state, lit)), `${key} ${room}: the press squares stay`);
      // Opened in the dark with nobody to frame: every place, as if occupied.
      const cold = roomSceneFrame({ ...state, lighting: 'dark', people: [] });
      assert.equal(cold.cold, true);
      assert.deepEqual([cold.k, cold.tx, cold.ty], [expected.k, expected.tx, expected.ty], `${key} ${room}: cold entry frames every place`);
      // The press squares are the framing's own.
      assert.deepEqual(roomScenePlaces(state, lit).map(r => r.id), pressRects(room, 9, lit.panel, lit).map(r => r.id));
    }
  }
});

test('a fifth wider (the owner, 11 November 2026): with the approved pictures, everyone whole and the view covered', async () => {
  const { roomSceneFrame } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const { REACH, WIDER, zoomFor } = await import('../../../design/phone-ui/components/room-scene/room-extension.mjs');
  // 0.7.0: a match on the painted rooms' release (0.8.0: room-views-1.1.0) draws its other rooms from the approved
  // pictures, framed the same.
  assert.deepEqual({ ...WIDER }, { [ROOM_ART_RELEASE]: 0.8, 'room-views-1.1.0': 0.8 }, 'only the approved pictures are framed wider');
  assert.equal(zoomFor(null), 1);
  assert.equal(zoomFor('design-0.9.0'), 1, 'older art keeps the pack\'s framing');
  for (const room of ROOMS) {
    for (const roster of [7, 8, 9]) {
      const scene = sceneOf(room, roster), slots = slotsOf(room, roster);
      for (const [width, height] of [...Object.values(SIZES), [320, 377]]) {
        const panel = { width, height, cap: 46, pad: 8 };
        const [ix0, iy0, ix1, iy1] = scene.inner ?? [0, 0, 1024, 768];
        const fill = Math.max(width / (ix1 - ix0), height / (iy1 - iy0));
        for (let n = 0; n <= slots.length; n += 1) {
          const present = slots.slice(0, n).map(s => ({ ...s, eliminated: false }));
          const at = `${room} ${roster} ${width}×${height} ${n} present`;
          const today = phoneFrame(scene, panel, present);
          const wide = phoneFrame(scene, panel, present, { zoom: 0.8, reach: REACH });
          // The scale: the filled view's times 0.8, unless the people already zoomed it out further.
          assert.ok(Math.abs(wide.k - Math.min(today.k, fill * 0.8)) < 1e-9, `${at}: k`);
          // Everyone present whole, 4 px inside the view; every press square whole and at least 44 px.
          for (const slot of present) {
            const [x0, y0, x1, y1] = paintedExtent(slot);
            assert.ok(wide.tx + x0 * wide.k >= FIGURE_CLEAR - 0.5 && wide.tx + x1 * wide.k <= width - FIGURE_CLEAR + 0.5, `${at} ${slot.id}: whole across`);
            assert.ok(wide.ty + y0 * wide.k >= -0.5 && wide.ty + y1 * wide.k <= height + 0.5, `${at} ${slot.id}: whole up and down`);
          }
          for (const r of pressRects(room, roster, panel, wide)) {
            assert.ok(r.side >= PRESS - 0.01 && r.left >= 0 && r.left + r.side <= width + 0.01 && r.top >= 0 && r.top + r.side <= height + 0.01, `${at} ${r.id}: press square`);
          }
          // The view is covered: across by the picture, up and down by the picture and its extension.
          assert.ok(wide.tx <= 0.5 && wide.tx + 1024 * wide.k >= width - 0.5, `${at}: covered across`);
          assert.ok(wide.ty <= REACH * wide.k + 0.5 && wide.ty + (768 + REACH) * wide.k >= height - 0.5, `${at}: covered up and down`);
        }
      }
    }
  }
  // The component frames a match on the approved pictures a fifth wider, older art as the pack does,
  // and a change of art is a new frame, even within a Blackout window.
  const state = { room: 'room-b', roster: 9, size: { width: 390, height: 653 }, insets: { top: 46, bottom: 8 }, people: [], lighting: 'lit', hold: null };
  const old = roomSceneFrame({ ...state, roomArt: null });
  const wide = roomSceneFrame({ ...state, roomArt: ROOM_ART_RELEASE });
  assert.deepEqual([old.zoom, wide.zoom], [1, 0.8]);
  assert.ok(wide.k < old.k);
  const held = roomSceneFrame({ ...state, roomArt: ROOM_ART_RELEASE, hold: 'blackout-1', lighting: 'dark' }, old);
  assert.deepEqual([held.held, held.zoom], [false, 0.8]);
});

test('the extension pictures: lit and lights out for every room, the component\'s own, by the bundles\' properties', async () => {
  const { REACH, ROOM_EXTENSION, extensionLayer } = await import('../../../design/phone-ui/components/room-scene/room-extension.mjs');
  assert.deepEqual(Object.keys(ROOM_EXTENSION).sort(), [...ROOMS].sort());
  for (const room of ROOMS) {
    for (const [kind, art] of Object.entries(ROOM_EXTENSION[room])) {
      assert.equal(art.property, `--bm-scene-${room}-${kind === 'lit' ? 'extend' : 'extend-dark'}`);
      const svg = read(`design/phone-ui/components/room-scene/assets/${art.file}`);
      assert.match(svg, new RegExp(`^<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -${REACH} 1024 ${768 + 2 * REACH}"`), `${art.file}: the picture's box and ${REACH} each way`);
      assert.match(svg, /Written by design\/tools\/room-scene-extend\.mjs/, `${art.file}: written by the tool`);
      assert.doesNotMatch(svg, /mothership:dev-only|<script|href="http/, `${art.file}: a runtime picture, nothing fetched`);
      assert.equal((svg.match(/data-band="(top|bottom)"/g) ?? []).length, 2, `${art.file}: a ceiling and a deck`);
    }
    // Drawn just over the picture it continues: the back picture lit, the lights-out one in the dark.
    assert.equal(2 * extensionLayer(room).depth + 1, 2 * -1000 + 2);
    assert.equal(2 * extensionLayer(room, { dark: true }).depth + 1, 2 * 1400 + 2);
  }
});

test('a Blackout window holds one frame, lit and dark, through any resize, until it ends', async () => {
  const { roomSceneFrame, roomScenePlaces } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const room = 'room-b', slots = slotsOf(room, 9);
  const people = slots.slice(0, 4).map((slot, i) => ({ seat: i + 1, slot: slot.id, character: `c${i + 1}`, name: `P${i + 1}`, health: 'Healthy' }));
  const small = { width: 390, height: 653 }, large = { width: 430, height: 741 };
  const at = (size, more = {}) => ({ room, roster: 9, size, insets: { top: 46, bottom: 8 }, people, lighting: 'lit', hold: null, ...more });
  const geometry = (state, frame) => ({ k: frame.k, tx: frame.tx, ty: frame.ty, panel: frame.panel, places: squares(roomScenePlaces(state, frame)) });
  const expect = (size, shown = people) => phoneFrame(sceneOf(room, 9), { ...size, cap: 46, pad: 8 },
    shown.map(p => ({ ...slots.find(s => s.id === p.slot), eliminated: false })));

  // Lit, no hold: framed for who is there, in the current size.
  const lit = roomSceneFrame(at(small));
  assert.deepEqual([lit.k, lit.tx, lit.ty], [expect(small).k, expect(small).tx, expect(small).ty]);
  // The window begins lit (its 5 s preview): the room as it is then, and from here on held.
  const begins = roomSceneFrame(at(small, { hold: 'blackout-3' }), lit);
  assert.deepEqual(geometry(at(small), begins), geometry(at(small), lit));
  assert.equal(begins.window, 'blackout-3');
  // 390 × 653 → 430 × 741 in the same window, lit and then dark, and new insets: nothing moves.
  let frame = begins;
  for (const step of [at(large, { hold: 'blackout-3' }), at(large, { hold: 'blackout-3', lighting: 'dark', people: [] }),
    at(small, { hold: 'blackout-3', lighting: 'dark', insets: { top: 80, bottom: 30 } }), at(large, { hold: 'blackout-3', people: people.slice(0, 1) }),
    at(large, { hold: true }), at(large, { hold: null, lighting: 'dark' })]) {
    frame = roomSceneFrame(step, frame);
    assert.equal(frame.held, true, JSON.stringify([step.size, step.hold, step.lighting]));
    assert.deepEqual(geometry(step, frame), geometry(at(small), lit), JSON.stringify([step.size, step.hold, step.lighting]));
    assert.equal(frame.window, 'blackout-3', 'the window keeps its name');
  }
  // The window ends (no hold, lights on): framed again in the current size.
  const after = roomSceneFrame(at(large), frame);
  assert.equal(after.held, false);
  assert.deepEqual([after.k, after.tx, after.ty, after.panel.width], [expect(large).k, expect(large).tx, expect(large).ty, 430]);
  assert.notDeepEqual(geometry(at(large), after).places, geometry(at(small), lit).places);
  // A differently named window is a new hold; the same name is the same hold.
  const one = roomSceneFrame(at(large, { hold: 'blackout-4', lighting: 'dark' }), roomSceneFrame(at(small, { hold: 'blackout-3' }), lit));
  assert.equal(one.held, false, 'a new window frames afresh');
  assert.equal(roomSceneFrame(at(large, { hold: 'blackout-4', lighting: 'dark' }), one).held, true);
  // A different room, or roster, frames afresh even within a window.
  const moved = roomSceneFrame({ ...at(small, { hold: 'blackout-3', lighting: 'dark', people: [] }), room: 'room-a' }, begins);
  assert.equal(moved.held, false);
  assert.equal(moved.cold, true, 'entered in the dark with nobody given: every place');
  assert.equal(roomSceneFrame({ ...at(small, { hold: 'blackout-3' }), roster: 8 }, begins).held, false);
  // The lights going out with no window named keeps the last lit frame; a hold that begins lit with new
  // people frames them, not the frame before.
  assert.equal(roomSceneFrame(at(large, { lighting: 'dark' }), lit).held, true);
  const joined = roomSceneFrame(at(small, { hold: 'blackout-5', people: people.slice(0, 2) }), lit);
  assert.equal(joined.held, false);
  assert.deepEqual([joined.k, joined.tx, joined.ty], [expect(small, people.slice(0, 2)).k, expect(small, people.slice(0, 2)).tx, expect(small, people.slice(0, 2)).ty]);
});

test('0.4.0: stand-ins and the recoil are plain inputs, checked on the way in', async () => {
  const { nextRoomSceneInput, ROOM_SCENE_DEFAULTS, ROOM_SCENE_VERSION, BRACE_LIMIT } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  assert.equal(ROOM_SCENE_VERSION, 'room-scene-0.8.0');
  assert.deepEqual([ROOM_SCENE_DEFAULTS.standIns, ROOM_SCENE_DEFAULTS.brace], [[], null]);
  const next = nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { standIns: ['seat-4', 6], brace: { seat: 'seat-4', dx: 6, dy: -3, extra: true } });
  assert.deepEqual(next.standIns, ['seat-4', 6]);
  // 0.7.1: the offset is clamped to the blocked film's largest recoil, 2 CSS px across and 1 up or down (the Lead,
  // 6 December 2026): the probe's 6 and -3 come out at 2 and -1. Within it, a brace is kept as given.
  assert.deepEqual(BRACE_LIMIT, { dx: 2, dy: 1 });
  assert.deepEqual(next.brace, { seat: 'seat-4', dx: 2, dy: -1 }, 'only the seat and the offset are kept, the offset clamped');
  assert.deepEqual(nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { brace: { seat: 3, dx: -7.5, dy: 4 } }).brace, { seat: 3, dx: -2, dy: 1 });
  assert.deepEqual(nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { brace: { seat: 3, dx: -1.25, dy: 0.5 } }).brace, { seat: 3, dx: -1.25, dy: 0.5 });
  assert.deepEqual([nextRoomSceneInput(next, { standIns: null }).standIns, nextRoomSceneInput(next, { brace: null }).brace], [[], null]);
  // A malformed brace is still refused; a finite one past the limit is clamped, never refused.
  for (const bad of [{ standIns: 'seat-4' }, { standIns: { seat: 4 } }, { brace: { seat: 4, dx: Number.NaN, dy: 0 } }, { brace: { seat: 4, dx: Infinity, dy: 0 } }, { brace: { dx: 1, dy: 1 } }, { brace: 4 }]) {
    assert.throws(() => nextRoomSceneInput(ROOM_SCENE_DEFAULTS, bad), TypeError, JSON.stringify(bad));
  }
});

test('0.5.0: the tags\' layout is pure, the board\'s by default, and apart, inside and deterministic', () => {
  assert.equal(TAG_LAYOUT_VERSION, 'tag-layout-0.1.0');
  assert.deepEqual(TAG_RULES, { pad: 4, gap: 2, lift: 6, footClear: 30 }, 'the board\'s numbers (board-tags-0.1.0) are the defaults');
  const panel = { width: 390, height: 653 };
  const tag = (seat, x, bottom, width = 80, self = false) => ({ seat, at: { x, bottom }, width, height: 26, self });
  // Alone: centred on the press point, `lift` above its foot; kept `pad` inside at an edge.
  assert.deepEqual(layoutTags({ panel, tags: [tag(1, 200, 300)] }).places, [{ seat: 1, left: 160, top: 294 }]);
  assert.deepEqual(layoutTags({ panel, tags: [tag(1, 10, 300)] }).places, [{ seat: 1, left: 4, top: 294 }]);
  // The room scene's numbers: 2 px above the press square's foot, no lower than 34 px above the scene's foot.
  const room = tags => layoutTags({ panel, pad: 4, gap: 2, lift: 2, footClear: 34, tags });
  assert.deepEqual(room([tag(1, 200, 300)]).places, [{ seat: 1, left: 160, top: 298 }]);
  assert.deepEqual(room([tag(1, 200, 700)]).places, [{ seat: 1, left: 160, top: 619 }], 'the floor');
  // Two that would meet: the one further back moves up, no further than it needs, `gap` apart.
  const two = room([tag(3, 200, 300), tag(8, 230, 310)]);
  assert.deepEqual(two.places, [{ seat: 3, left: 160, top: 280 }, { seat: 8, left: 190, top: 308 }]);
  assert.ok(two.apart && two.inside);
  // "You" gives way first, whatever the order given; the same tags in any order give the same places.
  const crowd = [tag(4, 200, 300, 70, true), tag(6, 210, 300), tag(7, 190, 296), tag(9, 205, 304)];
  const once = room(crowd);
  assert.ok(once.apart && once.inside);
  for (const order of [[...crowd].reverse(), [crowd[2], crowd[0], crowd[3], crowd[1]]]) assert.deepEqual(room(order), once);
  const you = once.places.find(p => p.seat === 4), others = once.places.filter(p => p.seat !== 4);
  assert.ok(others.every(p => you.top < p.top), '"You" moved, not the others');
  // keepClear: a tag never lies over a kept box (the room's name, its control); and it says so when it cannot fit.
  const kept = { left: 140, top: 270, width: 120, height: 40 };
  const moved = layoutTags({ panel, pad: 4, gap: 2, lift: 2, footClear: 34, keepClear: [kept], tags: [tag(1, 200, 300)] });
  assert.ok(moved.inside && (moved.places[0].top + 26 <= kept.top || moved.places[0].top >= kept.top + kept.height), 'clear of the kept box');
  assert.equal(layoutTags({ panel: { width: 60, height: 653 }, tags: [tag(1, 30, 300)] }).inside, false, 'too wide to fit 4 px inside');
  for (const bad of [{ panel: null, tags: [] }, { panel, tags: null }, { panel, tags: [{ seat: 1 }] }, { panel, keepClear: [{ left: 0 }], tags: [] }, { panel, lift: Number.NaN, tags: [] }]) {
    assert.throws(() => layoutTags(bad), TypeError, JSON.stringify(bad));
  }
});

test('the offers and the room\'s control are this viewer\'s: dropped when concealed or when the viewer changes; concealed drops the people too (0.5.1)', async () => {
  const { nextRoomSceneInput, ROOM_SCENE_DEFAULTS } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const targets = { seats: [3, 6], picked: [6] }, control = { id: 'windows', label: 'Windows · 2', icon: 'window' };
  const shown = nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { room: 'room-b', self: 4, targets, control });
  assert.deepEqual([shown.targets, shown.control], [targets, control]);
  // Ordinary updates keep them; the same viewer, as a number or a string, is the same viewer.
  assert.deepEqual(nextRoomSceneInput(shown, { active: 6 }).targets, targets);
  assert.deepEqual(nextRoomSceneInput(shown, { self: '4' }).targets, targets);
  // Concealed: gone, and not kept for when the scene shows again.
  const concealed = nextRoomSceneInput(shown, { status: 'concealed' });
  assert.deepEqual([concealed.targets, concealed.control], [null, null]);
  assert.deepEqual([nextRoomSceneInput(concealed, { status: 'live' }).targets, nextRoomSceneInput(concealed, { status: 'live' }).control], [null, null]);
  assert.deepEqual(nextRoomSceneInput(concealed, { targets, control }).targets, null, 'nothing offered while concealed');
  // A new viewer (another seat, or none: a shared display) loses the previous viewer's offers...
  for (const self of [5, null]) {
    const next = nextRoomSceneInput(shown, { self });
    assert.deepEqual([next.targets, next.control], [null, null], `self ${self}`);
  }
  // ...unless the same update gives the new viewer's own.
  const own = { seats: [2], picked: [] };
  assert.deepEqual(nextRoomSceneInput(shown, { self: 5, targets: own }).targets, own);
  assert.throws(() => nextRoomSceneInput(shown, { hold: 3 }), /hold is a Blackout window's id, true, or null/);
  // 0.5.1: concealed keeps nothing this viewer was shown, and a wake that gives the status alone brings none of it
  // back (#309's finding 2): the people, who is "you", whose turn it is, the films' stand-ins and recoil.
  const people = [{ seat: 4, slot: 'B2', character: 'c4', name: 'Ava', health: 'Healthy' }, { seat: 6, slot: 'B3', character: 'c6', name: 'Gus', health: 'Injured' }];
  const full = nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { room: 'room-b', self: 4, active: 6, people, standIns: ['seat-6'], brace: { seat: 'seat-4', dx: 4, dy: 0 }, targets, control });
  const hidden = nextRoomSceneInput(full, { status: 'concealed' });
  assert.deepEqual([hidden.people, hidden.self, hidden.active, hidden.standIns, hidden.brace, hidden.targets, hidden.control], [[], null, null, [], null, null, null]);
  const woke = nextRoomSceneInput(hidden, { status: 'live' });
  assert.deepEqual([woke.people, woke.self, woke.active, woke.standIns, woke.brace], [[], null, null, [], null], 'a status-only wake shows the room empty');
  assert.deepEqual(nextRoomSceneInput(hidden, { people, self: 4 }).people, [], 'given while concealed, dropped');
  const fresh = nextRoomSceneInput(woke, { people, self: 4, active: 6 });
  assert.deepEqual([fresh.people.length, fresh.self, fresh.active], [2, 4, 6], 'a fresh input brings them back');
});

test('0.5.1: a Blackout window\'s held frame survives a remount (Board → Room), coordinates only; concealed keeps the frame', async () => {
  const { roomSceneFrame, roomScenePlaces, nextRoomSceneInput, ROOM_SCENE_DEFAULTS } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const room = 'room-b', slots = slotsOf(room, 9);
  const people = slots.slice(0, 3).map((slot, i) => ({ seat: i + 1, slot: slot.id, character: `c${i + 1}`, name: `P${i + 1}`, health: 'Healthy' }));
  const small = { width: 390, height: 653 }, large = { width: 430, height: 741 };
  const at = (size, more = {}) => ({ room, roster: 9, size, insets: { top: 46, bottom: 8 }, people, lighting: 'lit', hold: null, status: 'live', heldFrame: null, ...more });
  const places = (state, frame) => squares(roomScenePlaces(state, frame));
  // What hold() gives (the mounted scene's method; the probe checks it in the browser): the frame's geometry alone.
  const holdOf = frame => ({ context: frame.context, window: frame.window ?? null, k: frame.k, tx: frame.tx, ty: frame.ty, zoom: frame.zoom,
    panel: { width: frame.panel.width, height: frame.panel.height, cap: frame.panel.cap, pad: frame.panel.pad }, cold: !!frame.cold });
  // The lit preview of window blackout-3, then dark: the frame this scene holds.
  const lit = roomSceneFrame(at(small, { hold: 'blackout-3' }));
  const dark = roomSceneFrame(at(small, { hold: 'blackout-3', lighting: 'dark', people: [] }), lit);
  assert.equal(dark.held, true);
  const held = holdOf(dark);
  assert.deepEqual(Object.keys(held).sort(), ['cold', 'context', 'k', 'panel', 'tx', 'ty', 'window', 'zoom']);
  assert.ok(!JSON.stringify(held).includes('P1') && !('people' in held), 'no person rides along');
  // The Board, then Room again in the same dark window, in another size: a new scene given the held frame keeps
  // every press square; without it, the dark room with nobody given frames every place (the cold fallback).
  const back = roomSceneFrame(at(large, { hold: 'blackout-3', lighting: 'dark', people: [], heldFrame: held }));
  assert.equal(back.held, true);
  assert.deepEqual(places(at(large), back), places(at(small), lit));
  const cold = roomSceneFrame(at(large, { hold: 'blackout-3', lighting: 'dark', people: [] }));
  assert.equal(cold.cold, true);
  assert.notDeepEqual(places(at(large), cold), places(at(small), lit));
  // The hold handed over is used only within its window, room and roster: otherwise the scene frames afresh.
  assert.equal(roomSceneFrame(at(large, { hold: 'blackout-4', lighting: 'dark', people: [], heldFrame: held })).held, false, 'another window');
  assert.equal(roomSceneFrame(at(large, { heldFrame: held })).held, false, 'the window over, the lights on');
  assert.equal(roomSceneFrame({ ...at(large, { hold: 'blackout-3', lighting: 'dark', people: [], heldFrame: held }), room: 'room-a' }).held, false, 'another room');
  assert.equal(roomSceneFrame(at(large, { roster: 8, hold: 'blackout-3', lighting: 'dark', people: [], heldFrame: held })).held, false, 'another roster');
  // The input takes only that shape: anything else (a person, a seat, a missing number) is refused.
  assert.deepEqual(nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { heldFrame: held }).heldFrame, held);
  for (const bad of [{ ...held, people }, { ...held, seat: 4 }, { ...held, k: Number.NaN }, { ...held, panel: { width: 390 } }, { ...held, window: 3 }, { ...held, cold: 'no' }, 'blackout-3']) {
    assert.throws(() => nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { heldFrame: bad }), /heldFrame is what hold\(\) gives/, JSON.stringify(bad));
  }
  // Concealed, the room keeps the frame it had, though its people are gone from the input; mounted concealed with
  // nothing framed, every place is framed.
  const shown = roomSceneFrame(at(small));
  const concealed = roomSceneFrame(at(large, { status: 'concealed', people: [] }), shown);
  assert.deepEqual(places(at(small), concealed), places(at(small), shown));
  const blind = roomSceneFrame(at(small, { status: 'concealed', people: [] }));
  const every = roomSceneFrame(at(small, { lighting: 'dark', people: [] }));
  assert.deepEqual([blind.k, blind.tx, blind.ty], [every.k, every.tx, every.ty], 'every place, as the dark room opened with nobody given');
});

test('0.6.0: the shell\'s overlays and the Officer\'s block are inputs, checked on the way in; concealed drops the block and keeps the overlays', async () => {
  const { nextRoomSceneInput, ROOM_SCENE_DEFAULTS } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  assert.deepEqual([ROOM_SCENE_DEFAULTS.overlays, ROOM_SCENE_DEFAULTS.blocked], [[], null]);
  const chip = { left: 25, top: 560, width: 340, height: 44 };
  const next = nextRoomSceneInput(ROOM_SCENE_DEFAULTS, { overlays: [{ ...chip, extra: 'kept out' }], blocked: 'seat-7' });
  assert.deepEqual(next.overlays, [chip], 'only the box is kept');
  assert.equal(next.blocked, 'seat-7');
  assert.equal(nextRoomSceneInput(next, { blocked: 7 }).blocked, 7);
  assert.deepEqual([nextRoomSceneInput(next, { overlays: null }).overlays, nextRoomSceneInput(next, { blocked: null }).blocked], [[], null]);
  const hidden = nextRoomSceneInput(next, { status: 'concealed' });
  assert.equal(hidden.blocked, null, 'concealed: who is blocked is not kept');
  assert.deepEqual(hidden.overlays, [chip], 'concealed: the shell\'s geometry is');
  assert.equal(nextRoomSceneInput(hidden, { status: 'live' }).blocked, null, 'a wake with the status alone brings no block back');
  for (const bad of [{ overlays: chip }, { overlays: [{ left: 0, top: 0, width: -1, height: 4 }] }, { overlays: [{ left: 0, top: 0, width: 4 }] },
    { overlays: [{ left: Number.NaN, top: 0, width: 4, height: 4 }] }, { blocked: { seat: 7 } }, { blocked: true }]) {
    assert.throws(() => nextRoomSceneInput(ROOM_SCENE_DEFAULTS, bad), TypeError, JSON.stringify(bad));
  }
});

test('0.6.0: under the shell\'s overlays the press squares step clear, on their own place; the frame never moves; covered when they cannot', async () => {
  const { roomSceneFrame, roomScenePlaces, roomSceneKeepClear } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const { OVERLAY_CLEAR } = componentFraming;
  assert.equal(OVERLAY_CLEAR, 4);
  const meets = (r, o, g) => r.left < o.left + o.width + g && o.left < r.left + r.side + g && r.top < o.top + o.height + g && o.top < r.top + r.side + g;
  const outline = (slot, frame) => {
    const outs = [paintedExtent({ ...slot, eliminated: false }), ...(slot.down ? [paintedExtent({ ...slot, eliminated: true })] : [])];
    return [frame.tx + Math.min(...outs.map(o => o[0])) * frame.k, frame.ty + Math.min(...outs.map(o => o[1])) * frame.k,
      frame.tx + Math.max(...outs.map(o => o[2])) * frame.k, frame.ty + Math.max(...outs.map(o => o[3])) * frame.k];
  };
  /** One square under `overlays`: unmoved if none meets it; else stepped (clear, on its place, inside, the least step) or covered and unmoved. */
  const judge = (where, was, r, overlays, slot, frame, width, height) => {
    if (!overlays.some(o => meets(was, o, OVERLAY_CLEAR))) { assert.deepEqual(squares([r]), squares([was]), `${where}: no overlay meets it, so it stays as it was`); return 'kept'; }
    if (r.covered) { assert.deepEqual([r.left, r.top], [was.left, was.top], `${where}: covered, it stays`); return 'covered'; }
    assert.ok(overlays.every(o => !meets(r, o, OVERLAY_CLEAR - 1e-9)), `${where}: clear of every overlay`);
    const [x0, y0, x1, y1] = outline(slot, frame);
    const on = (left, top) => left + r.side / 2 >= x0 && left + r.side / 2 <= x1 && top + r.side / 2 >= y0 && top + r.side / 2 <= y1;
    const inside = (left, top) => left >= 0 && left + r.side <= width && top >= 46 && top + r.side <= height - 8;
    assert.ok(on(r.left, r.top), `${where}: still on its own place`);
    assert.ok(inside(r.left, r.top), `${where}: inside the scene`);
    // The least step: no shorter straight move up, down, left or right clears it.
    const d = Math.hypot(r.left - was.left, r.top - was.top);
    for (const o of overlays) {
      for (const [left, top] of [[was.left, o.top - OVERLAY_CLEAR - was.side], [was.left, o.top + o.height + OVERLAY_CLEAR], [o.left - OVERLAY_CLEAR - was.side, was.top], [o.left + o.width + OVERLAY_CLEAR, was.top]]) {
        if (overlays.every(q => !meets({ ...was, left, top }, q, OVERLAY_CLEAR - 1e-9)) && inside(left, top) && on(left, top)) {
          assert.ok(d <= Math.hypot(left - was.left, top - was.top) + 1e-9, `${where}: the least step`);
        }
      }
    }
    return 'stepped';
  };
  const PHONES = { ...SIZES, '402x742': [402, 551], '320x568': [320, 438] };
  const tally = { kept: 0, stepped: 0, covered: [] };
  for (const room of ROOMS) for (const roster of [7, 8, 9]) for (const [name, [width, height]] of Object.entries(PHONES)) {
    const slots = slotsOf(room, roster);
    const people = slots.map((slot, i) => ({ seat: i + 1, slot: slot.id, character: `c${i + 1}`, name: `P${i + 1}`, health: 'Healthy' }));
    const state = { room, roster, size: { width, height }, insets: { top: 46, bottom: 8 }, people, lighting: 'lit', hold: null, roomArt: 'room-drawing-1.0.0', overlays: [] };
    const frame = roomSceneFrame(state);
    const plain = roomScenePlaces(state, frame);
    // No overlay: exactly pressRects(), the same squares as 0.5.1.
    assert.deepEqual(squares(plain), squares(pressRects(room, roster, frame.panel, frame)), `${room} ${roster} ${name}: no overlay, no change`);
    // A choice's bar across the top and the Largest text's "Other rooms" chip, 340 px wide, at the foot.
    const shell = [{ left: 0, top: 0, width, height: 72 }, { left: (width - 340) / 2, top: height - 76 - 8 - 64, width: 340, height: 64 }];
    assert.deepEqual(roomSceneFrame({ ...state, overlays: shell }), frame, `${room} ${roster} ${name}: the frame never moves for an overlay`);
    roomScenePlaces({ ...state, overlays: shell }, frame).forEach((r, i) => judge(`${room} ${roster} ${name} ${r.id} (bar and chip)`, plain[i], r, shell, slots[i], frame, width, height));
    // A chip-sized box (120 × 44) on each square in turn.
    plain.forEach((was, i) => {
      const chip = [{ left: was.left + was.side / 2 - 60, top: was.top + was.side / 2 - 22, width: 120, height: 44 }];
      const r = roomScenePlaces({ ...state, overlays: chip }, frame)[i];
      const how = judge(`${room} ${roster} ${name} ${r.id} (a chip on it)`, was, r, chip, slots[i], frame, width, height);
      if (how === 'covered') tally.covered.push(`${room} ${roster} ${name} ${r.id}`); else tally[how] += 1;
    });
    // An overlay over the whole scene: nothing can step clear, so every square stays, reported covered.
    const all = roomScenePlaces({ ...state, overlays: [{ left: 0, top: 0, width, height }] }, frame);
    assert.ok(all.every(r => r.covered), `${room} ${roster} ${name}: covered`);
    assert.deepEqual(all.map(r => [r.left, r.top]), plain.map(r => [r.left, r.top]));
  }
  // Of the 240 places on the four phones, a chip on its square: all but the Jail's lowest cot at 320 × 568 step clear.
  assert.equal(tally.stepped + tally.covered.length, 240);
  assert.deepEqual(tally.covered, ['jail 7 320x568 J4', 'jail 8 320x568 J4', 'jail 9 320x568 J4']);
  // Held in a Blackout window, an overlay still steps the squares it meets, and they step back when it goes.
  const room = 'room-b', state = { room, roster: 9, size: { width: 390, height: 653 }, insets: { top: 46, bottom: 8 }, people: [], lighting: 'dark', hold: 'blackout-2', roomArt: 'room-drawing-1.0.0', overlays: [] };
  const held = roomSceneFrame(state);
  const band = { left: 0, top: 0, width: 390, height: Math.min(...roomScenePlaces(state, held).map(r => r.top)) + 30 };
  const under = roomScenePlaces({ ...state, overlays: [band] }, roomSceneFrame({ ...state, overlays: [band] }, held));
  assert.ok(under.some(r => r.stepped) && under.every(r => r.covered || !meets(r, band, OVERLAY_CLEAR - 1e-9)));
  assert.deepEqual(squares(roomScenePlaces(state, roomSceneFrame(state, held))), squares(roomScenePlaces(state, held)), 'back when it goes');
  // What the tags keep clear of: the overlays, and the art's boxes through the frame.
  const frame = { k: 0.5, tx: -10, ty: 20 };
  assert.deepEqual(roomSceneKeepClear({ overlays: [band] }, frame, [[100, 40, 300, 140]]), [band, { left: 40, top: 40, width: 100, height: 50 }]);
  assert.deepEqual(roomSceneKeepClear({ overlays: [] }, frame), [], 'today\'s pictures keep nothing clear of their own');
});

test('0.6.0: the windows option draws the voyage in a painted view\'s windows alone; fitWindow() fits a room\'s view to its panes', () => {
  // ambientLayer() makes its element with the page's document: a stand-in here, holding what it is given.
  const made = () => ({ attrs: {}, dataset: {}, style: {}, innerHTML: '', setAttribute(k, v) { this.attrs[k] = String(v); } });
  const had = globalThis.document;
  globalThis.document = { createElementNS: made };
  try {
    const panes = [[[300, 120], [700, 110], [705, 300], [295, 310]]];
    const w = ambient.fitWindow('room-b', panes, { unit: 1.5 });
    const own = ambient.AMBIENT_ROOMS['room-b'].windows[0];
    assert.deepEqual(w.box, { x: 295 / 1.5, y: 110 / 1.5, w: 410 / 1.5, h: 200 / 1.5 }, 'the glass is the panes\' extent, in the layer\'s units');
    assert.equal(w.shape, 'path');
    assert.equal(w.d, 'M200 80L466.67 73.33L470 200L196.67 206.67Z');
    assert.equal(w.delay, ambient.WINDOW_DELAY['room-b']);
    assert.equal(w.voyage.home.kind, 'cream');
    assert.ok(Math.abs(w.voyage.home.r - own.voyage.home.r * (w.box.w / own.w)) < 0.01, 'the home world keeps its size by the glass\'s width');
    assert.equal(ambient.fitWindow('jail', panes), null, 'a room with no window of its own');
    assert.equal(ambient.fitWindow('capsule', panes), null);
    for (const bad of [() => ambient.fitWindow('room-b', [[[0, 0], [1, 1]]]), () => ambient.fitWindow('room-b', panes, { unit: 0 }), () => ambient.fitWindow('room-b', 'panes')]) {
      assert.throws(bad, TypeError);
    }
    const frame = { tx: 3, ty: -4, k: 0.5 };
    for (const dark of [false, true]) {
      const layer = ambient.ambientLayer('room-b', frame, { dark, windows: [w] });
      assert.equal(layer.dataset.windows, 'fitted');
      assert.equal(layer.attrs.viewBox, '0 0 1024 768');
      assert.equal(layer.style.zIndex, dark ? '2802' : '-1998');
      assert.equal((layer.innerHTML.match(/-glass\d+"/g) ?? []).length, 1, 'one glass');
      assert.match(layer.innerHTML, /<path d="M200 80L466\.67 73\.33L470 200L196\.67 206\.67Z"\/>/);
      // None of the room's other moving parts: the old picture's moved screen, its keys, its bubbles.
      const roomOwn = ambient.ambientLayer('room-b', frame, { dark });
      assert.equal(roomOwn.dataset.windows, undefined);
      // Room B's own: lit, its keys and the tank's bubbles; dark, its moved screen, switched off.
      const parts = dark ? ['x="742" y="126" width="130" height="46"'] : ['amb-key', 'amb-bubble'];
      for (const part of parts) {
        assert.ok(roomOwn.innerHTML.includes(part), `${part}: the room's own layer draws it`);
        assert.ok(!layer.innerHTML.includes(part), `${part}: the room's own, not a painted view's`);
      }
    }
    // A window further right or down than the room's drawing: the layer reaches it.
    const far = ambient.ambientLayer('room-b', frame, { windows: [{ shape: 'rect', x: 900, y: 700, w: 200, h: 120, voyage: w.voyage }] });
    assert.equal(far.attrs.viewBox, '0 0 1100 820');
    assert.equal(ambient.ambientLayer('room-b', frame, { windows: [] }), null, 'no window, nothing drawn');
    for (const bad of [{ windows: w }, { windows: [{ ...w, shape: 'oval' }] }, { windows: [{ ...w, d: 'M0 0"/><script>' }] },
      { windows: [{ ...w, voyage: { ...w.voyage, home: { ...w.voyage.home, kind: 'room-a' } } }] }, { windows: [{ shape: 'rect', x: -4, y: 10, w: 50, h: 40, voyage: w.voyage }] },
      { windows: [{ ...w, delay: -1 }] }, { windows: [{ ...w, voyage: { ...w.voyage, glare: [['M0 0 L4 4', 2]] } }] }]) {
      assert.throws(() => ambient.ambientLayer('room-b', frame, bad), TypeError, JSON.stringify(bad).slice(0, 80));
    }
    // Too wide for the voyage's loop with its room's delay: refused when it is fitted.
    assert.throws(() => ambient.fitWindow('hospital', [[[0, 0], [1400, 0], [1400, 300], [0, 300]]]), /does not cross it within the voyage's loop/);
  } finally {
    if (had === undefined) delete globalThis.document; else globalThis.document = had;
  }
});

test('0.7.0: the painted view: its data and web copies, one frame for any stage, the view by place, held through the dark and a remount', async () => {
  const m = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const { ROOM_VIEWS_ROOM_B } = await import('../../../design/phone-ui/components/room-scene/room-views-room-b.mjs');
  const { PAINTED_RELEASE, VIEW_OF_PLACE, SET_VIEW, paintedPlaces } = await import('../../../design/phone-ui/components/room-scene/painted.mjs');
  assert.equal(PAINTED_RELEASE, 'room-views-1.1.0');
  // The data: five views, each drawn from one place, its pictures the release candidate's copies, byte for byte.
  const release = 'design/room-views/release/room-views-1.1.0';
  const manifest = JSON.parse(read(`${release}/manifest.json`));
  const check = JSON.parse(read(`${release}/check.json`));
  assert.equal(check.ok, true, 'the candidate passed its pixel check');
  // 0.8.0: Room B's copies in room-views-1.1.0 are room-views-1.0.0's, byte for byte.
  const old = JSON.parse(read('design/room-views/release/room-views-1.0.0/manifest.json'));
  for (const V of 'ABCDE') {
    assert.deepEqual(manifest.rooms['room-b'][V].files.map(f => [f.name, f.copy ?? null, f.sha256 ?? null]), old.rooms['room-b'][V].files.map(f => [f.name, f.copy ?? null, f.sha256 ?? null]), `${V}: 1.0.0's copies`);
  }
  assert.deepEqual(Object.keys(ROOM_VIEWS_ROOM_B.views), ['A', 'B', 'C', 'D', 'E']);
  const properties = new Set();
  for (const [V, view] of Object.entries(ROOM_VIEWS_ROOM_B.views)) {
    assert.equal(VIEW_OF_PLACE['room-b'][view.from], V, `${V}: drawn from ${view.from}'s place`);
    assert.ok(!view.places[view.from], `${V}: the viewer is not in their own view`);
    const files = manifest.rooms['room-b'][V].files.filter(f => !f.empty);
    assert.deepEqual(view.pictures.map(p => p.sha256), files.map(f => f.sha256), `${V}: the candidate's copies`);
    assert.ok(manifest.rooms['room-b'][V].bytes <= manifest.budgetBytesPerView, `${V}: within the budget`);
    for (const p of view.pictures) {
      assert.ok(!properties.has(p.property), p.property); properties.add(p.property);
      // The plate is the cut, the plate's full height; its bands and masks lie inside it; past its top and foot, only
      // the extension bands (the cut's width, 200 rows) and a window mask's continuation where its glass meets the edge.
      const [x0, y0, x1, y1] = p.box;
      assert.ok(x0 >= 84 && x1 <= 940 && x0 < x1 && y0 < y1, `${V} ${p.id}: across the cut`);
      if (p.kind === 'plate') assert.deepEqual(p.box, [84, 0, 940, 1536], `${V}: the plate is the cut`);
      else if (p.kind === 'extend') assert.ok(p.box.join() === '84,-200,940,0' || p.box.join() === '84,1536,940,1736', `${V} ${p.id}: past the top or foot`);
      else if (p.kind === 'mask-extend') {
        assert.ok((y0 === -200 && y1 === 0) || (y0 === 1536 && y1 === 1736), `${V} ${p.id}: past the top or foot`);
        assert.ok(view.pictures.some(q => q.kind === 'mask' && p.id === `${q.id}-${y0 < 0 ? 'top' : 'bottom'}`), `${V} ${p.id}: its own mask's continuation`);
      } else assert.ok(y0 >= 0 && y1 <= 1536 && ['band', 'mask'].includes(p.kind), `${V} ${p.id}: inside the plate`);
      assert.ok(existsSync(join(REPO, release, p.file)), `${V} ${p.id}: ${p.file}`);
    }
    // Every view's skylight meets the plate's top, so its sky goes on into the top band.
    assert.ok(view.pictures.some(p => p.id === 'mask-skylight-top'), `${V}: the skylight's sky goes on past the top`);
    // Every band the order draws has its picture; every person's slots are named for a place the view shows.
    for (const entry of view.order) {
      const person = /^(B\d)( front)?$/.exec(entry);
      if (person) assert.ok(view.places[person[1]], `${V} ${entry}: a place the view shows`);
      else assert.ok(view.pictures.some(p => p.id === entry), `${V} ${entry}: its picture`);
    }
    assert.deepEqual(view.camera, { across: 854.49, middle: 767.4 });
  }
  // One frame for any stage: the same plate pixels across, centred on the same row.
  const people = ['B1', 'B2', 'B3', 'B4'].map((slot, i) => ({ seat: i + 1, slot, character: `c${i + 1}`, name: `P${i + 1}`, health: 'Healthy' }));
  const at = (size, more = {}) => m.nextRoomSceneInput(m.ROOM_SCENE_DEFAULTS, { room: 'room-b', roster: 9, roomArt: PAINTED_RELEASE, size, people, self: 3, ...more });
  for (const [width, height] of [[390, 653], [430, 741], [402, 551], [320, 438], [390, 609], [412, 781]]) {
    const frame = m.roomSceneFrame(at({ width, height }));
    assert.equal(m.viewOfFrame(frame), 'C', 'seat 3 stands at B3: Lyra\'s view');
    assert.ok(Math.abs(frame.k - width / 854.49) < 1e-9);
    assert.ok(Math.abs((width / 2 - frame.tx) / frame.k - 512) < 1e-6, 'the plate centred across');
    assert.ok(Math.abs((height / 2 - frame.ty) / frame.k - 767.4) < 1e-6, 'the stage\'s middle on the camera\'s row');
    // Whatever the stage shows past the plate's top or foot (a 20:9 phone), the 200-row extension bands cover.
    assert.ok(frame.ty <= 200 * frame.k && height - (frame.ty + 1536 * frame.k) <= 200 * frame.k, `${width}x${height}: the bands cover the stage`);
    assert.equal(frame.ty > 0, width === 412, `${width}x${height}: only the 20:9 phone shows past the plate`);
    const places = m.roomScenePlaces(at({ width, height }), frame);
    assert.deepEqual(places.map(p => p.id).sort(), ['B1', 'B2', 'B4'], 'the places view C shows');
    for (const p of places) assert.ok(p.side >= 44 && p.left >= 0 && p.left + p.side <= width && p.top >= 46 && p.top + p.side <= height - 8, `${width}x${height} ${p.id}`);
  }
  const lit = m.roomSceneFrame(at({ width: 390, height: 653 }));
  // The view asked for wins; with no place in the room, the set view.
  assert.equal(m.viewOfFrame(m.roomSceneFrame(at({ width: 390, height: 653 }, { view: 'E' }))), 'E');
  assert.equal(m.viewOfFrame(m.roomSceneFrame(at({ width: 390, height: 653 }, { self: null }))), SET_VIEW['room-b']);
  assert.throws(() => at({ width: 390, height: 653 }, { view: 'F' }), TypeError);
  // Held through the dark, where nobody's place is known, and across a remount in the same window: the same view and frame.
  const dark = m.roomSceneFrame(at({ width: 430, height: 741 }, { lighting: 'dark', people: [], hold: 'w1' }), lit);
  assert.deepEqual([m.viewOfFrame(dark), dark.k, dark.tx, dark.ty, dark.held], ['C', lit.k, lit.tx, lit.ty, true]);
  const held = { context: dark.context, window: 'w1', k: dark.k, tx: dark.tx, ty: dark.ty, zoom: dark.zoom, panel: dark.panel, cold: false };
  const again = m.roomSceneFrame(at({ width: 430, height: 741 }, { lighting: 'dark', people: [], self: null, hold: 'w1', heldFrame: held }));
  assert.deepEqual([m.viewOfFrame(again), again.k, again.held], ['C', lit.k, true]);
  // The other rooms of a painted match: today's approved pictures, a fifth wider (0.8.0: Room A is painted too).
  const command = m.roomSceneFrame(at({ width: 390, height: 653 }, { room: 'command-room', people: [] }));
  assert.deepEqual([m.viewOfFrame(command), command.zoom], [null, 0.8]);
  // A painted place's square steps clear of an overlay too, inside its own place's box.
  const view = ROOM_VIEWS_ROOM_B.views.C, frame = m.roomSceneFrame(at({ width: 390, height: 653 }));
  const own = paintedPlaces(view, frame, frame.panel).find(p => p.id === 'B2');
  const chip = { left: own.left - 10, top: own.top + own.side / 2 - 22, width: own.side + 20, height: 44 };
  const stepped = m.roomScenePlaces(at({ width: 390, height: 653 }, { overlays: [chip] }), frame).find(p => p.id === 'B2');
  assert.ok(stepped.stepped && !(stepped.top < chip.top + chip.height + 4 && chip.top < stepped.top + stepped.side + 4 && stepped.left < chip.left + chip.width + 4 && chip.left < stepped.left + stepped.side + 4));
  const [x0, y0, x1, y1] = own.outline;
  assert.ok(stepped.left + stepped.side / 2 >= x0 && stepped.left + stepped.side / 2 <= x1 && stepped.top + stepped.side / 2 >= y0 && stepped.top + stepped.side / 2 <= y1, 'still on its place');
});

test('0.8.0: Room A painted from the same release: its data and copies, the view by place and the set view, its round window as the owner\'s page drew it, and nobody given to the people\'s module yet', async () => {
  const m = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const { ROOM_VIEWS_ROOM_A } = await import('../../../design/phone-ui/components/room-scene/room-views-room-a.mjs');
  const { PAINTED_RELEASE, PAINTED_ROOMS, VIEW_OF_PLACE, SET_VIEW, paintedFrame, paintedSkies, slotOf } = await import('../../../design/phone-ui/components/room-scene/painted.mjs');
  const { AMBIENT_ROOMS } = await import('../../../design/phone-ui/components/room-scene/ambient.mjs');
  assert.equal(ROOM_VIEWS_ROOM_A.release, PAINTED_RELEASE);
  assert.equal(PAINTED_ROOMS['room-a'], ROOM_VIEWS_ROOM_A);
  const release = `design/room-views/release/${PAINTED_RELEASE}`;
  const manifest = JSON.parse(read(`${release}/manifest.json`)), check = JSON.parse(read(`${release}/check.json`));
  assert.equal(check.ok, true, 'the release passed its pixel check');
  assert.deepEqual(Object.keys(ROOM_VIEWS_ROOM_A.views), ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual({ ...VIEW_OF_PLACE['room-a'] }, { A1: 'A', A2: 'B', A3: 'C', A4: 'D', A5: 'E' });
  assert.equal(SET_VIEW['room-a'], 'A', 'a viewer with no place in Room A sees view A: the owner\'s rule (6 December 2026)');
  const properties = new Set();
  for (const [V, view] of Object.entries(ROOM_VIEWS_ROOM_A.views)) {
    assert.ok(!view.places[view.from], `${V}: the viewer is not in their own view`);
    assert.equal(Object.keys(view.places).length, 3, `${V}: three of the other four places`);
    const files = manifest.rooms['room-a'][V].files.filter(f => !f.empty);
    assert.deepEqual(view.pictures.map(p => p.sha256), files.map(f => f.sha256), `${V}: the release's copies`);
    assert.ok(manifest.rooms['room-a'][V].bytes <= manifest.budgetBytesPerView, `${V}: within the budget`);
    for (const p of view.pictures) {
      assert.ok(p.property.startsWith('--rv-room-a-') && !properties.has(p.property), p.property); properties.add(p.property);
      assert.ok(existsSync(join(REPO, release, p.file)), `${V} ${p.id}: ${p.file}`);
    }
    // The order: each place the view shows once, as a body slot; each front part by its picture, drawn as a band.
    for (const entry of view.order) {
      const slot = slotOf(entry);
      if (slot) assert.ok(view.places[slot.place] && slot.part === 'body', `${V} ${entry}: a place the view shows`);
      else assert.ok(view.pictures.some(p => p.id === entry && p.kind === 'band'), `${V} ${entry}: its front part's picture`);
    }
    assert.deepEqual(view.order.filter(e => slotOf(e)).sort(), Object.keys(view.places).sort(), `${V}: every place it shows, once`);
    // The round window, in views B and D: Room A's own window layer, its glass circle stretched along the opening's
    // ellipse onto it and grown; drawn in the mask's box on the stage; no clock ahead of another opening's.
    const win = view.glass.window;
    assert.equal(!!win, V === 'B' || V === 'D', `${V}: the round window`);
    if (!win) continue;
    assert.ok(win.grow > 1 && win.grow < 1.05, `${V}: grown a little`);
    const size = { width: 390, height: 703 }, frame = paintedFrame(view, size);
    const [o] = paintedSkies(view, frame, size).openings;
    const mask = view.pictures.find(p => p.id === win.mask), at = ([x, y]) => [frame.tx + x * frame.k, frame.ty + y * frame.k];
    assert.deepEqual(o.box, [...at([mask.box[0], mask.box[1]]).map(Math.floor), ...at([mask.box[2], mask.box[3]]).map(Math.ceil)], `${V}: the mask's box`);
    const glass = AMBIENT_ROOMS['room-a'].windows[0], [a, b, c, d, e, f] = o.stretch;
    const map = ([x, y]) => [a * x + c * y + e + o.box[0], b * x + d * y + f + o.box[1]];
    const centre = map([glass.cx, glass.cy]), want = at(win.ellipse.centre);
    assert.ok(Math.hypot(centre[0] - want[0], centre[1] - want[1]) < 1e-6, `${V}: the glass's centre on the ellipse's`);
    const th = (win.ellipse.rotationDeg * Math.PI) / 180;
    for (const [axis, semi] of [[[Math.cos(th), Math.sin(th)], win.ellipse.semiAxes[0]], [[-Math.sin(th), Math.cos(th)], win.ellipse.semiAxes[1]]]) {
      const p = map([glass.cx + glass.r * axis[0], glass.cy + glass.r * axis[1]]);
      assert.ok(Math.abs(Math.hypot(p[0] - centre[0], p[1] - centre[1]) - semi * win.grow * frame.k) < 1e-6, `${V}: stretched along the ellipse's axes`);
    }
    assert.equal(o.ahead, 0);
  }
  assert.equal(ROOM_VIEWS_ROOM_A.views.B.glass.window.grow, 1.0171, 'view B grown as the owner\'s page grew it');
  // View D's mask is drawn from its recorded departure (the Lead, 6 December 2026), with the Lead's guards.
  const dMask = manifest.rooms['room-a'].D.files.find(f => f.name === 'mask-window.png');
  const dep = dMask.departure;
  assert.deepEqual([dep.raysMoved, dep.maxMovePx, dep.endRaysMovePx, dep.openingPx, dep.centresUnderSky['lightness0.25OrMore'], dMask.sampling.centresInside],
    [79, 4.02, [0, 0], { windowFile: 32353, release: 32443 }, 0, 32443]);
  assert.equal(check.files['room-a/D/mask-window.png'].departureRemade, true);
  // The front parts, version 2 (the Lead, 6 December 2026): each place's parts are cut to the columns anyone there can draw
  // in, the people module's reach widened by the brace and 16 px. The module's reach must stay inside them: if it ever grows
  // past them, the parts would no longer cover everyone who can stand there.
  const { roomPeopleReach } = await import('../../../design/phone-ui/components/room-people/room-people.mjs');
  for (const [V, view] of Object.entries(ROOM_VIEWS_ROOM_A.views)) {
    const f = view.fronts, brace = Math.ceil((2 * view.camera.across) / 390);
    assert.ok(f && f.version === 2 && f.bracePx === brace && f.padPx === 16, `${V}: version 2's columns, the brace ${brace} px and 16 px`);
    assert.deepEqual(Object.keys(f.columns).sort(), Object.keys(view.places).sort(), `${V}: columns for the places the view draws`);
    for (const place of Object.keys(view.places)) {
      const reach = roomPeopleReach('room-a', V, place), [c0, c1] = f.columns[place];
      assert.ok(reach, `${V} ${place}: the module gives a reach`);
      assert.ok(c0 <= Math.max(0, reach.box[0] - brace - 16) && c1 >= Math.min(1024, reach.box[2] + brace + 16),
        `${V} ${place}: the reach [${reach.box[0]}, ${reach.box[2]}] with the brace and 16 px lies inside the columns [${c0}, ${c1}]`);
      for (const p of view.pictures.filter(q => q.id.startsWith(`front-${place}-`))) {
        assert.ok(p.box[0] >= c0 && p.box[2] <= c1, `${V} ${p.id}: inside its place's columns`);
        const at = view.order.indexOf(p.id), body = view.order.indexOf(place);
        const next = view.order.findIndex((e, i) => i > body && slotOf(e)?.part === 'body');
        assert.ok(at > body && (next < 0 || at < next), `${V} ${p.id}: drawn after ${place}'s person and before any nearer person`);
      }
    }
  }
  // The frame: the view by place on every phone, three places shown, the set view, the asked view, held in the dark.
  const people = ['A1', 'A2', 'A3', 'A4'].map((slot, i) => ({ seat: [1, 4, 7, 9][i], slot, character: `c${i + 1}`, name: `P${i + 1}`, health: 'Healthy' }));
  const atSize = (size, more = {}) => m.nextRoomSceneInput(m.ROOM_SCENE_DEFAULTS, { room: 'room-a', roster: 9, roomArt: PAINTED_RELEASE, size, people, self: 4, ...more });
  for (const [width, height] of [[390, 653], [430, 741], [402, 551], [412, 781]]) {
    const frame = m.roomSceneFrame(atSize({ width, height }));
    assert.deepEqual([m.viewOfFrame(frame), frame.zoom], ['B', 1], 'seat 4 at A2 sees view B, unwidened');
    const places = m.roomScenePlaces(atSize({ width, height }), frame);
    assert.deepEqual(places.map(p => p.id).sort(), ['A1', 'A4', 'A5'], 'the places view B shows');
    for (const p of places) assert.ok(p.side >= 44 && p.left >= 0 && p.left + p.side <= width && p.top >= 46 && p.top + p.side <= height - 8, `${width}x${height} ${p.id}`);
  }
  assert.equal(m.viewOfFrame(m.roomSceneFrame(atSize({ width: 390, height: 653 }, { self: null }))), 'A', 'no place in Room A: view A');
  assert.equal(m.viewOfFrame(m.roomSceneFrame(atSize({ width: 390, height: 653 }, { view: 'D' }))), 'D', 'the view asked for');
  const lit = m.roomSceneFrame(atSize({ width: 430, height: 741 }));
  const dark = m.roomSceneFrame(atSize({ width: 430, height: 741 }, { lighting: 'dark', people: [], hold: 'w1' }), lit);
  assert.deepEqual([m.viewOfFrame(dark), dark.k, dark.tx, dark.ty, dark.held], ['B', lit.k, lit.tx, lit.ty, true]);
  // The people's module draws Room A's and Room B's people (0.2.0).
  assert.deepEqual([...m.PEOPLE_ROOMS], ['room-a', 'room-b']);
});

test('0.7.1: the people\'s own module is given public facts and geometry alone, by the agreed keys, only what changed; nobody in the dark or concealed', async () => {
  const m = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  const { PAINTED_RELEASE, paintedView, FLOOR_Z, ORDER_Z } = await import('../../../design/phone-ui/components/room-scene/painted.mjs');
  const roomPeople = await import('../../../design/phone-ui/components/room-people/room-people.mjs');
  const people = ['B1', 'B2', 'B3', 'B4', 'B5'].map((slot, i) => ({ seat: i + 1, slot, character: `c${i + 1}`, name: `P${i + 1}`, health: i === 1 ? 'Injured' : 'Healthy' }));
  const at = (more = {}) => m.nextRoomSceneInput(m.ROOM_SCENE_DEFAULTS, { room: 'room-b', roster: 9, roomArt: PAINTED_RELEASE, size: { width: 390, height: 653 }, people, self: 3, ...more });
  const layer = () => ({ append() {}, replaceChildren() {} });
  const slotsFor = view => new Map(Object.keys(view.places).map(place => [place, { body: layer(), front: layer(), floor: layer() }]));
  const lit = at(), frame = m.roomSceneFrame(lit), letter = m.viewOfFrame(frame), view = paintedView('room-b', PAINTED_RELEASE, letter);
  const given = (state, slots = slotsFor(view), f = frame) => m.roomPeopleInput(state, { slots, frame: f, view: letter, places: view.places });
  // The floor slot lies over the plate, the sky and the extension bands (1 to 4) and under every band (10 and up).
  assert.ok(FLOOR_Z > 4 && FLOOR_Z < ORDER_Z(0));
  // Lit, in the viewer's own view (B3 sees C): the people at the view's places, by the agreed keys alone; never the viewer.
  const input = given(lit);
  assert.equal(letter, 'C');
  assert.deepEqual(Object.keys(input), ['room', 'slots', 'frame', 'view', 'places', 'people', 'standIns', 'brace', 'clock', 'reducedMotion', 'status']);
  assert.equal(input.room, 'room-b');
  assert.deepEqual(m.ROOM_PEOPLE_KEYS, ['seat', 'character', 'place', 'health']);
  assert.deepEqual(input.people.map(p => p.place).sort(), people.map(p => p.slot).filter(place => view.places[place]).sort(), 'the people at the view\'s places, nobody else');
  // View C shows B1, B2 and B4: the viewer stands at B3, and seat 5 at B5 is out of view. Neither is passed.
  assert.deepEqual(Object.keys(view.places).sort(), ['B1', 'B2', 'B4']);
  assert.deepEqual(input.people.map(p => p.seat).sort(), [1, 2, 4]);
  assert.ok(!input.people.some(p => p.seat === 3 || p.place === 'B3'), 'never the viewer');
  assert.ok(!input.people.some(p => p.seat === 5 || p.place === 'B5'), 'never anyone out of view');
  // A view asked for that shows the viewer's place passes the viewer like anyone there (the Lead, 6 December 2026): the
  // viewer at B3, view A asked for, which shows B2, B3 and B5.
  const askedA = at({ view: 'A' }), frameA = m.roomSceneFrame(askedA), viewA = paintedView('room-b', PAINTED_RELEASE, 'A');
  assert.equal(m.viewOfFrame(frameA), 'A');
  const inA = m.roomPeopleInput(askedA, { slots: slotsFor(viewA), frame: frameA, view: 'A', places: viewA.places });
  assert.deepEqual(inA.people.map(p => p.seat).sort(), [2, 3, 5]);
  assert.deepEqual(inA.people.find(p => p.seat === 3), { seat: 3, character: 'c3', place: 'B3', health: 'Healthy' }, 'the viewer, whose place view A shows');
  for (const p of input.people) assert.deepEqual(Object.keys(p), [...m.ROOM_PEOPLE_KEYS], 'exactly the agreed keys');
  assert.deepEqual(input.people.find(p => p.seat === 2), { seat: 2, character: 'c2', place: 'B2', health: 'Injured' });
  assert.deepEqual(input.frame, { k: frame.k, tx: frame.tx, ty: frame.ty });
  // Nothing else of a person, and nothing of the viewer's own offers or control, is read: those throw if read.
  const trap = name => ({ get() { throw new Error(`${name} was read`); }, enumerable: true, configurable: true });
  const traps = { role: trap('a role'), team: trap('a team'), targets: trap('offers'), control: trap('a control'), name: trap('a name') };
  const trapped = Object.defineProperties({ ...lit, people: lit.people.map(p => Object.defineProperties({ seat: p.seat, slot: p.slot, character: p.character, health: p.health }, traps)) },
    { targets: trap('the viewer\'s offers'), control: trap('the room\'s control') });
  assert.deepEqual(given(trapped, input.slots).people, input.people);
  // The module takes the scene's input as it is, and every person in it.
  assert.doesNotThrow(() => roomPeople.nextRoomPeopleInput(roomPeople.ROOM_PEOPLE_DEFAULTS, input));
  // 0.8.0: Room A's people too (room-people 0.2.0). The room is named, the people at the view's places are passed by the
  // same keys, and the module takes them.
  const peopleA = ['A1', 'A2', 'A3', 'A4', 'A5'].map((slot, i) => ({ seat: i + 1, slot, character: `c${i + 1}`, name: `P${i + 1}`, health: i === 3 ? 'Injured' : 'Healthy' }));
  const litA = m.nextRoomSceneInput(m.ROOM_SCENE_DEFAULTS, { room: 'room-a', roster: 9, roomArt: PAINTED_RELEASE, size: { width: 390, height: 653 }, people: peopleA, self: 3 });
  const frameRA = m.roomSceneFrame(litA), letterRA = m.viewOfFrame(frameRA), viewRA = paintedView('room-a', PAINTED_RELEASE, letterRA);
  const inRoomA = m.roomPeopleInput(litA, { slots: slotsFor(viewRA), frame: frameRA, view: letterRA, places: viewRA.places });
  assert.equal(inRoomA.room, 'room-a');
  assert.ok(inRoomA.people.length > 0 && !inRoomA.people.some(p => p.seat === 3), 'the people at the view\'s places, never the viewer');
  assert.deepEqual(inRoomA.people.map(p => p.place).sort(), Object.keys(viewRA.places).sort(), 'everyone standing at the view\'s places');
  for (const p of inRoomA.people) assert.deepEqual(Object.keys(p), [...m.ROOM_PEOPLE_KEYS], 'exactly the agreed keys');
  assert.doesNotThrow(() => roomPeople.nextRoomPeopleInput(roomPeople.ROOM_PEOPLE_DEFAULTS, inRoomA));
  // From Room B to Room A: one update names the new room, with its slots, places and people.
  const toA = m.roomPeopleUpdate(input, inRoomA);
  assert.equal(toA.room, 'room-a'); assert.ok(toA.slots instanceof Map); assert.equal(toA.places, viewRA.places); assert.deepEqual(toA.people, inRoomA.people);
  assert.doesNotThrow(() => roomPeople.nextRoomPeopleInput(roomPeople.nextRoomPeopleInput(roomPeople.ROOM_PEOPLE_DEFAULTS, input), toA));
  // A room the module doesn't draw: no room is named and nobody is passed, and the update sends no room, so the module
  // keeps its last; it is given no slots and draws nothing.
  const elsewhere = m.nextRoomSceneInput(m.ROOM_SCENE_DEFAULTS, { room: 'hospital', roster: 9, size: { width: 390, height: 653 } });
  const inElsewhere = m.roomPeopleInput(elsewhere, { slots: null, frame: m.roomSceneFrame(elsewhere), view: null, places: null });
  assert.equal(inElsewhere.room, null); assert.equal(inElsewhere.slots, null); assert.deepEqual(inElsewhere.people, []);
  const away = m.roomPeopleUpdate(inRoomA, inElsewhere);
  assert.ok(!('room' in away), 'no room is sent'); assert.equal(away.slots, null); assert.deepEqual(away.people, []);
  assert.doesNotThrow(() => roomPeople.nextRoomPeopleInput(roomPeople.nextRoomPeopleInput(roomPeople.ROOM_PEOPLE_DEFAULTS, inRoomA), away));
  assert.equal(m.roomPeopleUpdate(inRoomA, m.roomPeopleInput(litA, { slots: inRoomA.slots, frame: frameRA, view: letterRA, places: viewRA.places })), null, 'Room A again sends nothing');
  // Nobody in the dark, concealed, or with today's pictures: no slots, and nobody passed.
  const dark = given(at({ lighting: 'dark' }), input.slots);
  const hidden = given(at({ status: 'concealed' }), input.slots);
  for (const none of [dark, hidden]) { assert.equal(none.slots, null); assert.deepEqual(none.people, []); }
  assert.equal(hidden.status, 'concealed');
  const today = m.nextRoomSceneInput(m.ROOM_SCENE_DEFAULTS, { room: 'room-b', roster: 9, size: { width: 390, height: 653 }, people, self: 3 });
  const plain = m.roomPeopleInput(today, { slots: null, frame: m.roomSceneFrame(today), view: null, places: null });
  assert.equal(plain.slots, null); assert.deepEqual(plain.people, []);
  // Only what changed: the same scene again sends nothing; a new size sends the new slots and frame in one update.
  assert.equal(m.roomPeopleUpdate(input, input), null);
  assert.equal(m.roomPeopleUpdate(input, given(lit, input.slots)), null);
  const bigger = at({ size: { width: 430, height: 741 } });
  assert.deepEqual(Object.keys(m.roomPeopleUpdate(input, given(bigger, slotsFor(view), m.roomSceneFrame(bigger)))).sort(), ['frame', 'slots']);
  // Going dark: the slots go and nobody is passed, the frame stays. Concealed: the same, with the status. Lit again:
  // new slots and the people.
  const toDark = m.roomPeopleUpdate(input, dark);
  assert.equal(toDark.slots, null); assert.deepEqual(toDark.people, []); assert.ok(!('frame' in toDark));
  const toHidden = m.roomPeopleUpdate(input, hidden);
  assert.equal(toHidden.slots, null); assert.deepEqual(toHidden.people, []); assert.equal(toHidden.status, 'concealed');
  const back = m.roomPeopleUpdate(dark, given(lit));
  assert.ok(back.slots instanceof Map); assert.deepEqual(back.people, input.people);
  // A film's recoil: the brace alone, as the scene clamps it (4 across comes out at 2).
  const braced = given(at({ brace: { seat: 1, dx: 4, dy: 0 } }), input.slots);
  assert.deepEqual(m.roomPeopleUpdate(input, braced), { brace: { seat: 1, dx: 2, dy: 0 } });
  for (const u of [back, braced]) for (const p of u.people ?? []) assert.deepEqual(Object.keys(p), [...m.ROOM_PEOPLE_KEYS]);
});

test('inputs: unknown rooms, rosters, lights and states are refused; seat numbers read from seat ids', async () => {
  const { seatNumber, ROOM_NAMES, ROOM_SCENE_DEFAULTS } = await import('../../../design/phone-ui/components/room-scene/room-scene.mjs');
  assert.deepEqual(Object.keys(ROOM_NAMES).sort(), [...ROOMS].sort());
  assert.equal(seatNumber({ seat: 'seat-4' }), 4);
  assert.equal(seatNumber({ seat: 7 }), 7);
  assert.equal(seatNumber({ seat: 'seat-4', number: 9 }), 9);
  assert.equal(ROOM_SCENE_DEFAULTS.lighting, 'lit');
  assert.equal(ROOM_SCENE_DEFAULTS.status, 'live');
  assert.equal(ROOM_SCENE_DEFAULTS.clock, null, 'no clock is a still voyage');
  const source = read('design/phone-ui/components/room-scene/room-scene.mjs');
  for (const refusal of ['Unknown room', 'A roster is 7, 8 or 9 players', 'A room scene needs a positive size', 'Lighting is lit or dark', 'Status is', 'A clock is null or has now()', 'roomArt is a room-art release, or null']) {
    assert.ok(source.includes(refusal), refusal);
  }
});

test('the check\'s record: every capture passed under the production headers, at each phone size', () => {
  const record = JSON.parse(read('design/phone-ui/components/room-scene/review/check.json'));
  const csp = record.headers.find(h => h.key === 'Content-Security-Policy')?.value ?? '';
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /img-src 'self' data:/);
  assert.deepEqual(record.headers.map(h => h.key), ['Cache-Control', 'Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'X-Robots-Tag', 'Permissions-Policy']);
  const captures = Object.entries(record.captures);
  // Twenty states at each of four phones: the owner's own iPhone (402 x 742), the two development presets and, from
  // 0.7.0, a 20:9 Android phone (412 x 915). 0.8.0 adds Room A's six.
  assert.equal(captures.length, 80);
  for (const [key, c] of captures) {
    assert.ok(c.ok, `${key} passed`);
    assert.deepEqual(c.problems, [], `${key}: no page error or failed request`);
    assert.ok(c.violations.every(v => v.kind.startsWith('known:')), `${key}: no unexpected policy report`);
    assert.ok(existsSync(join(REPO, c.file)), `${key}: ${c.file}`);
  }
  for (const size of ['402x742', ...Object.keys(SIZES), '412x915']) {
    assert.ok(record.captures[`${size}/lit`].figures > 0 && record.captures[`${size}/lit`].tags === 4, `${size}: Room B's four people`);
    assert.equal(record.captures[`${size}/dark`].tags, 0, `${size}: nobody shown in the dark`);
    assert.ok(record.captures[`${size}/dark`].layout.held, `${size}: the lit frame held in the dark`);
    assert.ok(record.captures[`${size}/cold`].layout.cold, `${size}: opened in the dark, every place framed`);
    assert.equal(record.captures[`${size}/concealed`].figures + record.captures[`${size}/concealed`].tags, 0, `${size}: nothing shown concealed`);
    assert.equal(record.captures[`${size}/concealed`].art.length, 0, `${size}: concealed loads no picture`);
    // The approved pictures, a fifth wider with their extension; older art as the pack frames it.
    assert.equal(record.captures[`${size}/lit`].layout.zoom, 0.8, `${size}: lit, a fifth wider`);
    assert.ok(record.captures[`${size}/lit`].layers.includes('extend'), `${size}: lit, the extension`);
    assert.ok(record.captures[`${size}/dark`].layers.includes('extend-dark'), `${size}: dark, the lights-out extension`);
    assert.equal(record.captures[`${size}/today`].layout.zoom, 1, `${size}: older art, the pack's framing`);
    assert.ok(!record.captures[`${size}/today`].layers.some(l => l.startsWith('extend')), `${size}: older art, no extension`);
    // 0.7.0: the painted view from this player's place, with its sky and its people's slots; lights out, held, nobody.
    const painted = record.captures[`${size}/painted`], dark = record.captures[`${size}/painted-dark`];
    assert.ok(/^[A-E]$/.test(painted.layout.view) && painted.layers[0].startsWith('PV6-'), `${size}: a painted view, its plate first`);
    assert.ok(painted.places > 0 && painted.skies > 0 && painted.tags > 0 && painted.figures === 0, `${size}: slots, sky and tags; the people are their module's`);
    assert.ok(painted.art.every(a => a.endsWith('.webp')) && painted.art.length > 0, `${size}: the release candidate's web copies`);
    assert.ok(dark.layout.held && dark.layout.view === painted.layout.view && dark.tags === 0, `${size}: lights out, the view held, nobody shown`);
    // The owner's rule of 17 November: the one out of view is a chip on the right edge, none in the dark; offered, a button.
    const offer = record.captures[`${size}/painted-offer`];
    assert.ok(painted.away > 0 && /· out of view/.test(painted.awayText) && painted.awayOffered === 0, `${size}: the out-of-view chip`);
    assert.ok(painted.awayBox[0] + painted.awayBox[2] <= painted.layout.panel.width - 4, `${size}: the chip inside the right edge`);
    assert.equal(painted.awayBox[1], painted.labelBox[1], `${size}: the chip level with the room's name`);
    assert.equal(offer.awayBox[1], offer.labelBox[1], `${size}: the offered chip level with the room's name`);
    assert.equal(dark.away, 0, `${size}: no chip in the dark`);
    assert.ok(offer.awayOffered > 0 && offer.ok, `${size}: offered, the chip is a button`);
    // The extension bands only where the stage shows past the plate: the 20:9 phone, above and below.
    for (const c of [painted, dark]) {
      assert.equal(c.layers.includes('extend-top') && c.layers.includes('extend-bottom'), size === '412x915', `${size}: the extension bands where the stage shows past the plate`);
    }
    // 0.8.0: Room A painted, from the same release. The player at A2 sees view B; view D asked for; a viewer with no
    // place sees view A. Views B and D show the round window's sky; the people are their module's, which draws Room A's
    // with its 0.2.0. Lights out, the view held and nobody shown; concealed, nothing shown and no picture loaded;
    // offered, the one out of view is a button.
    const a = record.captures[`${size}/painted-a`], aD = record.captures[`${size}/painted-a-d`], aSet = record.captures[`${size}/painted-a-set`];
    const aDark = record.captures[`${size}/painted-a-dark`], aHidden = record.captures[`${size}/painted-a-concealed`], aOffer = record.captures[`${size}/painted-a-offer`];
    assert.deepEqual([a.layout.view, aD.layout.view, aSet.layout.view], ['B', 'D', 'A'], `${size}: Room A's views`);
    assert.ok(a.layers[0] === 'ra-B-3c' && aD.layers[0] === 'ra-D-4c' && aSet.layers[0] === 'ra-A-4-frame', `${size}: each view's plate first`);
    assert.deepEqual([a.skies, aD.skies, aSet.skies], [1, 1, 0], `${size}: the round window's sky in views B and D`);
    for (const c of [a, aD, aSet]) {
      assert.ok(c.places > 0 && c.tags > 0 && c.figures === 0 && c.away > 0 && c.art.every(u => u.endsWith('.webp')), `${size}: Room A's slots, tags and chip, its copies`);
    }
    assert.ok(aDark.layout.held && aDark.layout.view === 'B' && aDark.tags === 0 && aDark.away === 0, `${size}: Room A lights out, the view held, nobody shown`);
    assert.equal(aHidden.figures + aHidden.tags + aHidden.places + aHidden.art.length, 0, `${size}: Room A concealed, nothing shown and no picture loaded`);
    assert.ok(aOffer.awayOffered > 0 && aOffer.ok, `${size}: Room A offered, the chip is a button`);
  }
  // The lifecycle probe (preview/probe.mjs), in the same bundle under the same headers: as the page
  // comes, and with the device's Reduce motion emulated. Every check passed, and none is missing.
  const probe = record.probe ?? {};
  assert.deepEqual(Object.keys(probe).sort(), ['device-reduced', 'full']);
  for (const [mode, run] of Object.entries(probe)) {
    assert.ok(run.ok && run.mode === mode, `probe ${mode} passed`);
    assert.deepEqual(run.problems, [], `probe ${mode}: no page error or failed request`);
    assert.ok(run.violations.every(v => v.kind.startsWith('known:')), `probe ${mode}: no unexpected policy report`);
    for (const c of run.checks) assert.ok(c.ok, `probe ${mode}: ${c.id}`);
  }
  const groups = probe.full.checks.map(c => c.id.split(':')[0]);
  for (const [group, count] of Object.entries({ held: 3, private: 7, time: 11, focus: 3, films: 3, tags: 3, overlays: 4, blocked: 4, painted: 5, people: 2, 'painted-a': 4 })) {
    assert.equal(groups.filter(g => g === group).length, count, `probe: the ${group} checks`);
  }
  assert.deepEqual(probe['device-reduced'].checks.map(c => c.id.split(':')[0]), ['device-reduced']);
  assert.deepEqual(probe['device-reduced'].emulated, { 'prefers-reduced-motion': 'reduce' });
});
