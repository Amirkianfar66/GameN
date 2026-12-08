// The room people's reach, measured in a browser (design/tools/room-people-reach.mjs runs it). For each painted view
// and phone, the module is mounted in plain slots with the scene's own frame for that phone (painted.mjs's
// paintedFrame for Room B; Room A's scene files' places and frames, from the tool, for Room A), every character is
// put at every place in turn, and the idle cycle and the work are sampled at the ship-clock moments below. Each layer the module makes is drawn again on a canvas at that phone's own pixels (3 a CSS pixel),
// over a window wider than the layer's box on every side, so nothing it paints past its box is lost; the canvas's
// painted pixels are taken back to the plate's pixels through the same frame. A pixel that reaches the window's edge
// is reported, never cut.
//
// Development only: the preview's own folder; the game never loads it.
import { paintedFrame, paintedView } from '../../room-scene/painted.mjs';
import { ROOM_VIEWS_RELEASE } from '../../room-scene/room-views-room-b.mjs';
import { SKY_EPOCH } from '../../room-scene/ambient.mjs';
import { ROOM_PEOPLE_VERSION, mountRoomPeople } from '../room-people.mjs';

/** The three phones the reach covers, and the stage each gives a painted view (the pack's bars, as the preview's). */
export const REACH_SIZES = Object.freeze({ '390x844': [390, 844], '402x742': [402, 742], '430x932': [430, 932] });
const BAR_TOP = 47 + 52, BAR_BOTTOM = 34 + 58;
/** Device pixels a CSS pixel, as the phones draw. */
export const REACH_DPR = 3;
export const REACH_CHARACTERS = Object.freeze(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9']);
/** Ship-clock moments, in ms after an hour past the sky's epoch: the breath, the blinks and the idle sway between. */
export const REACH_TIMES = Object.freeze([0, 350, 700, 1100, 1500, 2150, 2900, 3600, 4300, 5200, 6100, 7400, 8800, 10400, 12100, 15000]);
/**
 * Room A's moments (0.2.0): every 100 ms through its longest work cycle (Mira's, 11.2 s). Its people work in views A
 * and D with moments as short as 250 ms (Mira's arms on the way down, Echo's wire coming out), which the moments
 * above can miss. Room B keeps the moments it was measured with.
 */
export const REACH_TIMES_ROOM_A = Object.freeze(Array.from({ length: 113 }, (_, i) => i * 100));
const TIMES = Object.freeze({ 'room-b': REACH_TIMES, 'room-a': REACH_TIMES_ROOM_A });
/** How far past a layer's own viewBox each side is drawn again, in the layer's units (the floor shadow falls below). */
const PAST = Object.freeze({ left: 30, top: 30, right: 30, bottom: 110 });

const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const union = (a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice());

/** The painted pixels of one layer, in the stage's CSS pixels, or null; `edge` when they reach the window's edge. */
async function paintedBox(svg, slot) {
  const vb = svg.viewBox.baseVal, box = svg.getBoundingClientRect(), at = slot.getBoundingClientRect();
  const perUnit = box.width / vb.width;
  if (Math.abs(box.height / vb.height - perUnit) > 1e-6 * perUnit) throw new Error('a layer is not drawn at one scale');
  const win = [vb.x - PAST.left, vb.y - PAST.top, vb.width + PAST.left + PAST.right, vb.height + PAST.top + PAST.bottom];
  const scale = REACH_DPR * perUnit, W = Math.ceil(win[2] * scale), H = Math.ceil(win[3] * scale);
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', win.join(' '));
  clone.setAttribute('width', String(W)); clone.setAttribute('height', String(H));
  clone.setAttribute('preserveAspectRatio', 'none');
  clone.removeAttribute('style');
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  await img.decode();
  const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  // Alpha is the top byte of each little-endian pixel word.
  const px = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) if (px[row + x] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x0 === Infinity) return null;
  const edge = x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1;
  // The painted pixels' outer edges in the layer's units, then the stage's CSS pixels.
  const sx = win[2] / W, sy = win[3] / H;
  const u = [win[0] + x0 * sx, win[1] + y0 * sy, win[0] + (x1 + 1) * sx, win[1] + (y1 + 1) * sy];
  const left = box.left - at.left, top = box.top - at.top;
  return { box: [left + (u[0] - vb.x) * perUnit, top + (u[1] - vb.y) * perUnit, left + (u[2] - vb.x) * perUnit, top + (u[3] - vb.y) * perUnit], edge };
}

/**
 * Measures a room: { module, sizes, dpr, characters, times, layers, edges, injuredAsHealthy, views: { [view]:
 * { [place]: { [size]: box, union: box } } } }, boxes in the plate's pixels (not clipped to the plate).
 * Room B's places and frames are the room scene's (painted.mjs). Room A's (0.2.0) come in `scenes`, from Room A's
 * scene files: { [view]: { [size]: { frame: { k, tx, ty }, places } } }.
 */
export async function measureRoomPeopleReach(stage, { room = 'room-b', views = ['A', 'B', 'C', 'D', 'E'], sizes = Object.keys(REACH_SIZES), scenes = null, onProgress = () => {} } = {}) {
  const times = TIMES[room];
  const out = { module: ROOM_PEOPLE_VERSION, room, sizes: {}, dpr: REACH_DPR, characters: REACH_CHARACTERS.length, times: times.length, timesMs: [times[0], times[times.length - 1]], layers: 0, edges: [], injuredAsHealthy: true, views: {} };
  if (room === 'room-a' && !scenes) throw new Error('Room A is measured with its scene files\' places and frames');
  for (const size of sizes) {
    const [width, height] = REACH_SIZES[size], stageSize = { width, height: height - BAR_TOP - BAR_BOTTOM };
    out.sizes[size] = stageSize;
    Object.assign(stage.style, { position: 'relative', width: `${stageSize.width}px`, height: `${stageSize.height}px`, overflow: 'visible' });
    for (const view of views) {
      const painted = room === 'room-a' ? null : paintedView(room, ROOM_VIEWS_RELEASE, view);
      const places = painted ? painted.places : scenes[view][size].places, names = Object.keys(places).sort();
      const frame = painted ? paintedFrame(painted, stageSize) : scenes[view][size].frame;
      const toPlate = b => [(b[0] - frame.tx) / frame.k, (b[1] - frame.ty) / frame.k, (b[2] - frame.tx) / frame.k, (b[3] - frame.ty) / frame.k];
      stage.replaceChildren();
      const slots = new Map(names.map(place => {
        const slot = {};
        for (const part of ['floor', 'body', 'front']) {
          const el = document.createElement('div');
          Object.assign(el.style, { position: 'absolute', inset: '0', overflow: 'visible' });
          el.dataset.place = place; el.dataset.part = part; stage.append(el); slot[part] = el;
        }
        return [place, slot];
      }));
      let T = SKY_EPOCH + 3600e3;
      const people = mountRoomPeople({ room, slots, frame, view, places, people: [], clock: { now: () => T }, status: 'live' });
      out.views[view] ??= {};
      for (let i = 0; i < REACH_CHARACTERS.length; i++) {
        const cast = names.map((place, j) => ({ seat: j + 1, character: REACH_CHARACTERS[(i + j) % REACH_CHARACTERS.length], place, health: 'Healthy' }));
        people.update({ people: cast });
        await frames();
        await Promise.all([...stage.querySelectorAll('svg')].flatMap(svg => svg.getAnimations()).map(a => a.finished.catch(() => {})));
        await frames();
        for (const t of times) {
          T = SKY_EPOCH + 3600e3 + t; people.suspend(); people.update({ clock: { now: () => T } }); people.resume(); people.suspend();
          await frames();
          for (const [j, place] of names.entries()) {
            const character = cast[j].character;
            for (const part of ['floor', 'body', 'front']) for (const svg of slots.get(place)[part].querySelectorAll('svg[data-rb-layer]')) {
              if (svg.getAttribute('data-rb-person') !== character) throw new Error(`${view} ${place}: a layer of someone else`);
              const got = await paintedBox(svg, slots.get(place)[part]); out.layers++;
              if (!got) continue;
              if (got.edge) out.edges.push(`${size} ${view} ${place} ${character} ${svg.getAttribute('data-rb-layer')}`);
              const entry = (out.views[view][place] ??= {});
              const plate = toPlate(got.box);
              entry[size] = union(entry[size], plate); entry.union = union(entry.union, plate);
            }
          }
        }
        // Injured stands as Healthy: the same markup in every layer, at the last moment.
        if (i === 0) {
          const healthy = [...stage.querySelectorAll('svg[data-rb-layer]')].map(s => s.outerHTML);
          people.update({ people: cast.map(p => ({ ...p, health: 'Injured' })) });
          await frames();
          const injured = [...stage.querySelectorAll('svg[data-rb-layer]')].map(s => s.outerHTML);
          if (healthy.length !== injured.length || healthy.some((h, k) => h !== injured[k])) out.injuredAsHealthy = false;
        }
        onProgress(`${size} ${view} ${i + 1}/${REACH_CHARACTERS.length}`);
      }
      people.dispose();
    }
  }
  return out;
}
