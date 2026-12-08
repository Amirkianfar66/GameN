// The Food Task's people for the 3D room: food-people's figures and each player's own arms
// (design/phone-ui/components/food-people), as Three.js meshes.
//
// Each drawing is rasterized once, at load: every state of every layer of a person, and every state of a player's own
// arms, each cropped to what is drawn and packed, one atlas per person and one per player's arms. Nothing is drawn
// again while the room runs: a person moves by its layers' transforms, state swaps and its holder's step, as
// food-people's poseAt places them; the arms by state swaps.
//
// A person is drawn as the other player's camera sees them (food-people's pitched view), on a plane through the
// person's middle that faces that camera: the drawing is the person's projection onto that plane, so the camera sees
// each point of it where the person's own point would be.

import * as THREE from 'three';
import { LAYERS, VIEW, anchorsOf, layerSvg } from '../food-people/layers.mjs';
import { poseAt } from '../food-people/motion.mjs';
import { ARMS, ARMS_VIEW, drawArms, armsFrameAt } from '../food-people/arms.mjs';
import { PEOPLE_WORLD } from '../food-people/world.mjs';
import { UNITS_PER_METRE } from '../food-people/rig.mjs';

export { poseAt, armsFrameAt, ARMS, ARMS_VIEW, PEOPLE_WORLD, UNITS_PER_METRE };

// The feet's floor point in the figure's frame.
const FEET = VIEW.anchor;
const UP = new THREE.Vector3(0, 1, 0);

// An SVG document drawn once into a canvas w x h.
async function rasterize(svg, w, h) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, w, h);
  return c;
}

// What a canvas has drawn (any alpha) between columns xa and xb, with `pad` texels round it; null if nothing.
function drawnBox(c, pad = 2, xa = 0, xb = c.width) {
  const { width: w, height: h } = c, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y += 1) for (let x = xa; x < xb; x += 1) if (d[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  x0 = Math.max(xa, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(xb - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// The drawn parts of several canvases packed into one atlas (rows by height, 2 texels apart), as one texture without
// mipmaps (each part is drawn at about its own size). `bleed`: texels of each part's own surroundings copied round it,
// so parts that meet on the screen filter into each other's real texels, with no seam. Returns { texture, width,
// height, rects, bytes }; each rect is the part itself.
function atlas(items, bleed = 0) {
  const GAP = 2, B = 2 * bleed, total = items.reduce((s, it) => s + (it.box.w + B + GAP) * (it.box.h + B + GAP), 0), widest = Math.max(...items.map(it => it.box.w + B));
  const width = Math.min(2048, Math.max(widest, Math.ceil(Math.sqrt(total * 1.15))));
  const order = items.map((_, i) => i).sort((a, b) => items[b].box.h - items[a].box.h), at = [];
  let x = 0, y = 0, row = 0;
  for (const i of order) {
    const b = items[i].box;
    if (x + b.w + B > width) { x = 0; y += row + GAP; row = 0; }
    at[i] = [x, y]; x += b.w + B + GAP; row = Math.max(row, b.h + B);
  }
  const height = y + row, c = document.createElement('canvas'); c.width = width; c.height = height;
  const g = c.getContext('2d');
  items.forEach((it, i) => {
    const b = it.box, sx = Math.max(0, b.x - bleed), sy = Math.max(0, b.y - bleed), ex = Math.min(it.canvas.width, b.x + b.w + bleed), ey = Math.min(it.canvas.height, b.y + b.h + bleed);
    g.drawImage(it.canvas, sx, sy, ex - sx, ey - sy, at[i][0] + bleed - (b.x - sx), at[i][1] + bleed - (b.y - sy), ex - sx, ey - sy);
  });
  const texture = new THREE.CanvasTexture(c);
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  return { texture, width, height, rects: at.map(([ax, ay], i) => [ax + bleed, ay + bleed, items[i].box.w, items[i].box.h]), bytes: width * height * 4 };
}
// A drawing's box as bands SH texels high, each cut to the columns its rows draw (with `pad` clear texels each side):
// an arm runs at a slant, so its box is mostly empty, and bands of one height pack with little waste.
function bands(c, box, SH = 32, pad = 2) {
  const W = c.width, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, c.height).data, out = [];
  for (let y0 = box.y; y0 < box.y + box.h; y0 += SH) {
    const y1 = Math.min(box.y + box.h, y0 + SH);
    let xa = Infinity, xb = -1;
    for (let y = y0; y < y1; y += 1) for (let x = box.x; x < box.x + box.w; x += 1) if (d[(y * W + x) * 4 + 3]) { if (x < xa) xa = x; if (x > xb) xb = x; }
    if (xb < 0) continue;
    xa = Math.max(box.x, xa - pad); xb = Math.min(box.x + box.w - 1, xb + pad);
    out.push({ x: xa, y: y0, w: xb - xa + 1, h: y1 - y0 });
  }
  return out;
}
// A plane wM x hM showing the atlas rect [x, y, w, h] (the atlas W x H, its canvas uploaded flipped).
function quad(wM, hM, [x, y, w, h], W, H) {
  const g = new THREE.PlaneGeometry(wM, hM), uv = g.attributes.uv;
  const u0 = x / W, u1 = (x + w) / W, v1 = 1 - y / H, v0 = 1 - (y + h) / H;
  uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
  return g;
}

// A soft round shadow, dark in the middle and gone at the edge (one small texture, shared).
let shadowMap = null;
function shadowTexture() {
  if (shadowMap) return shadowMap;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(0, 0, 0, 1)'); r.addColorStop(0.45, 'rgba(0, 0, 0, 0.72)'); r.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  shadowMap = new THREE.CanvasTexture(c); shadowMap.colorSpace = THREE.SRGBColorSpace;
  return shadowMap;
}
// A person at a place ('panel' or 'winch'), drawn once at `tpu` texels a figure unit. Returns the holder to add to the
// scene, and update() to place it each frame.
//
// Each layer is cut out at half alpha, its edge smoothed by the multisampling (alpha to coverage), and the layers cover
// each other in poseAt's order. `clip`: world planes that cut the drawing where they all meet. `trueDepth`: the drawing
// stays where it is, but each of its points is depth-tested at the person's own place (where its line from the camera
// meets the upright plane through the person's middle, square to the camera's flat look), so things in front of or
// behind the person cover them correctly.
export async function createPerson({ station, character, tpu, clip = null, trueDepth = false }) {
  const px = Math.min(1024, Math.ceil(300 * tpu)), k = px / VIEW.box[2];
  const items = [];
  for (const l of LAYERS[station]) for (const frame of l.frames) {
    const canvas = await rasterize(layerSvg({ character, station, layer: l.name, frame }, px), px, px);
    const box = drawnBox(canvas);
    if (box) items.push({ layer: l.name, frame, canvas, box });
  }
  const A = atlas(items);
  const TD = trueDepth ? { uTDPoint: { value: new THREE.Vector3() }, uTDNormal: { value: new THREE.Vector3(0, 0, 1) } } : null, TD_STEP = 2e-6;
  const slots = [0, 1, 2, 3].map(i => {
    const m = new THREE.MeshBasicMaterial({ map: A.texture, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, toneMapped: false, polygonOffset: i > 0, polygonOffsetFactor: -i, polygonOffsetUnits: -4 * i, ...(clip ? { clippingPlanes: clip, clipIntersection: true } : {}) });
    if (TD) {
      m.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, TD, { uTDBias: { value: i * TD_STEP } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTDWorld;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n\tvTDWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTDWorld;\nuniform vec3 uTDPoint;\nuniform vec3 uTDNormal;\nuniform float uTDBias;\nuniform mat4 projectionMatrix;')
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>
\t{ vec3 dir = vTDWorld - cameraPosition; float t = dot( uTDNormal, uTDPoint - cameraPosition ) / dot( uTDNormal, dir );
\t  vec4 clip = projectionMatrix * viewMatrix * vec4( cameraPosition + dir * t, 1.0 );
\t  gl_FragDepth = clamp( 0.5 * clip.z / clip.w + 0.5 - uTDBias, 0.0, 1.0 ); }`);
      };
      m.customProgramCacheKey = () => 'figure true depth';
    }
    return m;
  });
  const { larger, heightM } = PEOPLE_WORLD[station], s = larger / UNITS_PER_METRE;
  const X = u => (u - FEET[0]) * s, Y = v => (FEET[1] - v) * s;
  const holder = new THREE.Group(), face = new THREE.Group(); holder.name = `figure ${station}`; holder.add(face); holder.visible = false;
  const layers = Object.fromEntries(LAYERS[station].map(l => { const group = new THREE.Group(); group.name = `figure ${station} ${l.name}`; face.add(group); return [l.name, { group, meshes: {} }]; }));
  items.forEach((it, i) => {
    const b = it.box, u0 = VIEW.box[0] + b.x / k, v0 = VIEW.box[1] + b.y / k, uw = b.w / k, vh = b.h / k;
    const m = new THREE.Mesh(quad(uw * s, vh * s, A.rects[i], A.width, A.height), slots[0]);
    m.name = 'figure layer'; m.visible = false; m.userData.center = [u0 + uw / 2, v0 + vh / 2]; m.raycast = () => {};
    layers[it.layer].group.add(m); layers[it.layer].meshes[it.frame] = m;
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: shadowTexture(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // The contact shadow under the feet: a soft dark oval on the floor.
  shadow.name = 'figure shadow'; shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.006; shadow.scale.set(0.26 * larger, 0.19 * larger, 1); shadow.raycast = () => {};
  holder.add(shadow);
  const anchors = anchorsOf(station);
  const v = new THREE.Vector3(), pivot = new THREE.Vector3(), n = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), basis = new THREE.Matrix4();
  return {
    station, character, holder, anchors, bytes: A.bytes, atlas: [A.width, A.height], pictures: items.length, texelsPerUnit: k,
    // The meshes this person draws.
    meshes() { const out = []; holder.traverse(o => { if (o.isMesh) out.push(o); }); return out; },
    // Places the person for one view: `feet` (world; the step moves it), `eye` (the camera that sees the person),
    // `facing` (unit, flat), `pose` (poseAt's), `shown` (this view draws them). The drawing's plane goes through the
    // person's middle, facing the camera; the feet's floor point is where the line from the camera to the feet meets
    // it.
    update({ feet, eye, facing, pose, shown }) {
      holder.visible = !!shown && !!pose?.visible;
      if (!holder.visible) return;
      holder.position.copy(feet).addScaledVector(facing, pose.step * larger);
      pivot.copy(holder.position); pivot.y += heightM / 2;
      n.copy(eye).sub(pivot).normalize(); right.crossVectors(UP, n).normalize(); up.crossVectors(n, right);
      v.copy(holder.position).sub(eye);
      const t = pivot.clone().sub(eye).dot(n) / v.dot(n);
      face.position.copy(eye).addScaledVector(v, t).sub(holder.position);
      face.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, n));
      if (TD) { TD.uTDPoint.value.copy(pivot); TD.uTDNormal.value.set(eye.x - pivot.x, 0, eye.z - pivot.z).normalize(); }
      shadow.rotation.z = Math.atan2(facing.x, facing.z);
      for (const [name, L] of Object.entries(layers)) {
        const p = pose.layers[name], slot = slots[Math.max(0, pose.order.indexOf(name))];
        L.group.visible = !!p;
        if (!p) continue;
        const [ou, ov] = p.origin;
        L.group.position.set(X(ou) + p.x * s, Y(ov) - p.y * s, 0);
        L.group.rotation.set(0, 0, (-p.rotate * Math.PI) / 180);
        L.group.scale.set(p.scaleX, p.scaleY, 1);
        for (const [frame, m] of Object.entries(L.meshes)) {
          m.visible = frame === p.frame;
          if (!m.visible) continue;
          const [cu, cv] = m.userData.center; m.position.set(X(cu) - X(ou), Y(cv) - Y(ov), 0); m.material = slot;
        }
      }
    },
  };
}
// Units down the arms' frame: the shoulders are at 90, an arm is drawn about 6 units round its bones, and the canvas's
// foot is at about 99 to 102.
const ARMS_DEPTH = 104;
// A player's own arms ('winch': both fists on the levers; 'panel': the hand by the console), drawn once with the room's
// hand anchors (in ARMS_VIEW's frame) at `tpu` texels a unit. Each arm is drawn whole from its shoulder, below the
// frame's foot, so there is no cut where its sleeve meets the frame's foot on the screen. `shown`: the part of the
// frame across, [u0, u1], that lies on the screen; only that is drawn, from 20 units above the highest hand down to
// ARMS_DEPTH. Returns the group to hang on the player's camera, show() for the state of the moment, and place() to lay
// its frame on the screen.
export async function createOwnArms({ station, character, anchors, tpu, shown = [0, ARMS_VIEW.box[2]] }) {
  const [, , FW] = ARMS_VIEW.box, u0 = Math.max(0, shown[0]), u1 = Math.min(FW, shown[1]), w = u1 - u0;
  const hands = Object.entries(anchors).filter(([k]) => k !== 'push').map(([, p]) => p[1] + Math.min(0, anchors.push?.[1] ?? 0));
  const v0 = Math.max(0, Math.floor(Math.min(...hands) - 20)), depth = ARMS_DEPTH - v0;
  const pxW = Math.min(1024, Math.ceil(w * tpu)), kx = pxW / w, pxH = Math.min(1024, Math.round(depth * kx)), ky = pxH / depth;
  const mid = Math.round((FW / 2 - u0) * kx), items = [], pictures = [];
  let cut = 0;
  for (const frame of ARMS[station]) {
    const { defs, body } = drawArms({ character, station, frame, anchors });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${u0} ${v0} ${w} ${depth}" width="${pxW}" height="${pxH}" preserveAspectRatio="none"><defs>${defs}</defs><g>${body}</g></svg>`;
    const canvas = await rasterize(svg, pxW, pxH), g2 = canvas.getContext('2d', { willReadFrequently: true });
    for (const row of [0, pxH - 1]) { const d = g2.getImageData(0, row, pxW, 1).data; for (let i = 3; i < d.length; i += 4) if (d[i]) cut += 1; }
    // The Winch's two arms apart (each its own side of the middle), so the atlas holds what is drawn, not the gap.
    const halves = station === 'winch' ? [[0, mid], [mid, pxW]] : [[0, pxW]];
    halves.forEach(([xa, xb], h) => { const box = drawnBox(canvas, 2, xa, xb); if (box) { pictures.push({ frame, box }); for (const band of bands(canvas, box)) items.push({ frame, pic: `${frame} ${h}`, canvas, box: band }); } });
  }
  const A = atlas(items, 1);
  const material = new THREE.MeshBasicMaterial({ map: A.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const group = new THREE.Group(); group.name = `own arms ${station}`; group.visible = false;
  const meshes = {}, byPic = new Map();
  items.forEach((it, i) => { if (!byPic.has(it.pic)) byPic.set(it.pic, []); byPic.get(it.pic).push(i); });
  // Each drawing one mesh: its bands' quads, in the frame's units (y down the frame, so negated), meeting edge to edge.
  for (const [pic, list] of byPic) {
    const pos = [], uv = [], index = [];
    for (const i of list) {
      const b = items[i].box, [ax, ay, aw, ah] = A.rects[i], xL = u0 + b.x / kx, xR = u0 + (b.x + b.w) / kx, yT = -(v0 + b.y / ky), yB = -(v0 + (b.y + b.h) / ky);
      const tu0 = ax / A.width, tu1 = (ax + aw) / A.width, tv1 = 1 - ay / A.height, tv0 = 1 - (ay + ah) / A.height, n = pos.length / 3;
      pos.push(xL, yT, 0, xR, yT, 0, xL, yB, 0, xR, yB, 0); uv.push(tu0, tv1, tu1, tv1, tu0, tv0, tu1, tv0); index.push(n, n + 2, n + 1, n + 2, n + 3, n + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
    const m = new THREE.Mesh(g, material), frame = items[list[0]].frame;
    m.renderOrder = 1000; m.name = 'own arm'; m.visible = false; m.raycast = () => {}; m.frustumCulled = false;
    group.add(m); (meshes[frame] ??= []).push(m);
  }
  const o = new THREE.Vector3(), e = new THREE.Vector3(), at = (cam, cw, ch, x, y, d, out) => out.set((x / cw) * 2 - 1, 1 - (y / ch) * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse).multiplyScalar(-d / out.z);
  return {
    station, group, bytes: A.bytes, atlas: [A.width, A.height], pictures: pictures.length, bands: items.length, texelsPerUnit: kx, shown: [u0, u1], drawn: [v0, ARMS_DEPTH], cut, boxes: pictures.map(p => [p.frame, p.box.x, p.box.y, p.box.w, p.box.h]),
    // Shows the state `frame` (one of ARMS[station]).
    show(frame) { for (const [f, list] of Object.entries(meshes)) for (const m of list) m.visible = f === frame; },
    // Lays the frame on the screen: its top-left corner at (x0, top) CSS px of a canvas cw x ch, `pxPerUnit` CSS px a
    // unit, just beyond the camera's near plane (over the room, under the Food component's controls).
    place(cam, { cw, ch, x0, top, pxPerUnit }) {
      const d = cam.near * 1.5;
      at(cam, cw, ch, x0, top, d, o); at(cam, cw, ch, x0 + 1, top + 1, d, e);
      group.position.copy(o); group.scale.set((e.x - o.x) * pxPerUnit, (o.y - e.y) * pxPerUnit, 1);
    },
  };
}
