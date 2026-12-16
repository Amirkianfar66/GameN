// The people of the 3D rooms: the game's own crew figures (apps/game/hosted/crew-runtime.mjs, crewFigureSvg), in the
// game's own poses (the gestures of scene-drawing/gestures.mjs, the private talk's seated poses of
// board-v2-drawing/capsule-figures.mjs) and the room's own clothes (outfitFor: the prisoner's banded suit in the Jail,
// the crew suit elsewhere), drawn the way the Food room draws its people: each drawing rasterized once at load, every
// pose a person needs packed into one atlas, and shown in the room on a plane that faces the viewer's camera.
//
// Nothing here draws a new person or a new pose: a pose the game does not have cannot be asked for (an unknown gesture
// throws). Only public facts are read: a character and a pose.

import * as THREE from 'three';
import { crewFigureSvg } from '../../../../apps/game/hosted/crew-runtime.mjs';
import { FRAME } from '../../../../apps/game/hosted/scene-drawing/body.mjs';
import { blobShadow } from './paint.mjs';

/** The figures' frame: units per metre (a standing crew member is 239.7 units, 1.72 m), the box and the feet's anchor. */
export const FIGURE = Object.freeze({ unitsPerMetre: 239.7 / 1.72, box: FRAME.box, anchor: FRAME.anchor, floor: FRAME.floor });
/** Texels per figure unit at load: about 2.4, so a person seen near is not soft. */
const PX_PER_UNIT = 2.4;

/** How high a skeleton's point is above the feet's floor, in metres at a scale. */
export const heightOf = (point, scale = 1) => ((FIGURE.floor - point[1]) / FIGURE.unitsPerMetre) * scale;
/** A skeleton's eye height in metres (its head's centre), and its seat height (its pelvis). */
export const eyeOf = (sk, scale = 1) => heightOf(sk.head, scale);
export const seatOf = (sk, scale = 1) => heightOf(sk.pelvis, scale);

async function rasterize(svg, w, h) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, w, h);
  return c;
}
/** What a canvas has drawn (any alpha), with `pad` texels round it. */
function drawnBox(c, pad = 2) {
  const { width: w, height: h } = c, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** The drawn parts packed into one atlas (rows by height, 2 texels apart). */
function pack(items) {
  const GAP = 2, total = items.reduce((s, it) => s + (it.box.w + GAP) * (it.box.h + GAP), 0), widest = Math.max(...items.map(it => it.box.w));
  const width = Math.min(4096, Math.max(widest, Math.ceil(Math.sqrt(total * 1.2))));
  const order = items.map((_, i) => i).sort((a, b) => items[b].box.h - items[a].box.h), at = [];
  let x = 0, y = 0, row = 0;
  for (const i of order) {
    const b = items[i].box;
    if (x + b.w > width) { x = 0; y += row + GAP; row = 0; }
    at[i] = [x, y]; x += b.w + GAP; row = Math.max(row, b.h);
  }
  const height = y + row, c = document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d');
  items.forEach((it, i) => g.drawImage(it.canvas, it.box.x, it.box.y, it.box.w, it.box.h, at[i][0], at[i][1], it.box.w, it.box.h));
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return { texture, width, height, at, bytes: width * height * 4 };
}

/**
 * One person: their character's figure in each of the poses given ({ key: skeleton }), in their outfit, packed into
 * one atlas, at `scale` times true size. Returns { group, show(key), face(camera), shadow, frames, bytes, dispose }:
 * the group stands at the feet's floor point; show() picks a pose; face() turns the drawing toward a camera (about
 * the vertical only); `mirror` draws it mirrored; `centre` stands it on that point across (figure units) in place of
 * the feet's.
 */
export async function createFigure({ character, poses = {}, drawings = null, outfit, versions, scale = 1, mirror = false, tint = '#FFFFFF', prefix = 'r3', centre = null }) {
  const [bx, by, bw, bh] = FIGURE.box, px = Math.round(bw * PX_PER_UNIT), py = Math.round(bh * PX_PER_UNIT);
  const items = [];
  // A pose is a skeleton of the game's (drawn by crewFigureSvg), or a drawing already made in the figures' frame
  // (`drawings`: key → (width, height) → SVG, as seated.mjs makes the partner across the table).
  const sources = drawings ? Object.entries(drawings) : Object.entries(poses);
  for (const [key, source] of sources) {
    const svg = drawings ? source(px, py) : crewFigureSvg(character, source, { versions, outfit, prefix: `${prefix}-${key}`.replace(/[^a-z0-9-]/gi, '') });
    if (!svg) throw new Error(`No figure for ${character}`);
    const canvas = await rasterize(svg, px, py), box = drawnBox(canvas);
    if (!box) throw new Error(`Nothing drawn for ${character} ${key}`);
    items.push({ key, canvas, box });
  }
  const atlas = pack(items);
  const material = new THREE.MeshBasicMaterial({ map: atlas.texture, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide, color: new THREE.Color(tint), toneMapped: false });
  const group = new THREE.Group(); group.name = `person ${character}`;
  const turn = new THREE.Group(); group.add(turn);
  const metresPerTexel = scale / (FIGURE.unitsPerMetre * PX_PER_UNIT);
  // The point the group stands on, in the rasterized drawing, texels from its top left: the feet's anchor, or across at
  // `centre` (figure units: a seated person's pelvis, so that they sit on the middle of their seat).
  const ax = ((centre ?? FIGURE.anchor[0]) - bx) * PX_PER_UNIT, ay = (FIGURE.anchor[1] - by) * PX_PER_UNIT;
  const frames = new Map();
  items.forEach((it, i) => {
    const [u0, v0] = atlas.at[i], b = it.box, geo = new THREE.PlaneGeometry(b.w * metresPerTexel, b.h * metresPerTexel);
    // The plane's centre from the feet: right of the anchor by the box's centre, up from the floor by its centre.
    geo.translate(((b.x + b.w / 2) - ax) * metresPerTexel, (ay - (b.y + b.h / 2)) * metresPerTexel, 0);
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k += 1) {
      const u = uv.getX(k), v = uv.getY(k);
      uv.setXY(k, (u0 + u * b.w) / atlas.width, 1 - (v0 + (1 - v) * b.h) / atlas.height);
    }
    const mesh = new THREE.Mesh(geo, material); mesh.name = `${character} ${it.key}`; mesh.visible = false; mesh.renderOrder = 2;
    turn.add(mesh); frames.set(it.key, mesh);
  });
  if (mirror) turn.scale.x = -1;
  // A soft shadow on the floor, as wide as the person.
  const shadowTex = blobShadow();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.62 * scale, 0.3 * scale), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; shadow.renderOrder = 1; group.add(shadow);
  let showing = null;
  return {
    group, shadow, frames: [...frames.keys()], bytes: atlas.bytes,
    show(key) { if (showing === key) return; for (const [k, m] of frames) m.visible = k === key; showing = key; },
    /** Where the drawing shown now is on a camera's picture: its top and bottom, 0 at the top and 1 at the foot; null when out of view. */
    span(camera) {
      const mesh = showing ? frames.get(showing) : null;
      if (!mesh) return null;
      mesh.geometry.computeBoundingBox(); mesh.updateWorldMatrix(true, false);
      const b = mesh.geometry.boundingBox, xs = [], ys = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) {
        const p = new THREE.Vector3(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera);
        if (p.z > 1) return null; // behind the camera
        xs.push(p.x); ys.push(p.y);
      }
      // Off the picture altogether: not in this view.
      if (Math.max(...xs) < -1 || Math.min(...xs) > 1 || Math.max(...ys) < -1 || Math.min(...ys) > 1) return null;
      return [(1 - Math.max(...ys)) / 2, (1 - Math.min(...ys)) / 2];
    },
    face(camera) {
      const p = group.getWorldPosition(new THREE.Vector3());
      turn.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    },
    dispose() { for (const m of frames.values()) m.geometry.dispose(); material.dispose(); atlas.texture.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); shadowTex.dispose(); },
  };
}
