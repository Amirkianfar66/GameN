// Building blocks for the painted rooms: boxes, cylinders and pipe runs in metres, each with its ink round it, and box
// UVs in metres so a painted texture keeps its size on every part. x runs across the room, y up, z from the room's
// open front (0) to its back wall.

import * as THREE from 'three';
import { boxUV, inkShell, shadeTexture, haloTexture, calmTexture } from './paint.mjs';

/**
 * A curve run alongside another, `by` metres off it toward the light: at each point, the part of the light's direction
 * (`light(point)`) square to the curve. Laid along a pipe's lit side it is the pipe's highlight.
 */
class LitSide extends THREE.Curve {
  constructor(base, by, light) { super(); this.base = base; this.by = by; this.light = light; }
  getPoint(t, target = new THREE.Vector3()) {
    const p = this.base.getPoint(t), d = this.base.getTangent(t), l = this.light(p).clone();
    l.addScaledVector(d, -l.dot(d));
    if (l.lengthSq() < 1e-8) l.set(0, 1, 0);
    return target.copy(p).addScaledVector(l.normalize(), this.by);
  }
}

/**
 * A builder that adds parts to `group`. `lean` is for small things merged afterwards (mergeStatic): fewer segments round
 * cylinders and pipes, and a pipe's straight stretches as single segments with only its bends finely divided. `shine`
 * ({ material, holder, light }) lays a thin highlight along every pipe's lit side, into `holder` (to be merged), as the
 * plates paint their pipes; `light(point)` is the direction of the light at a point.
 */
export function createBuilder(group, inkMaterial, { lean = false, shine = null } = {}) {
  const parts = [];
  const round = n => (lean ? Math.max(6, Math.round(n / 2)) : n);
  const place = (mesh, { pos = [0, 0, 0], rot = [0, 0, 0], name = '', ink = 0.012, order = 0 }) => {
    mesh.position.set(...pos); mesh.rotation.set(...rot); mesh.name = name; mesh.renderOrder = order;
    group.add(mesh); parts.push(mesh);
    if (ink) inkShell(mesh, inkMaterial, ink);
    return mesh;
  };
  return {
    /** A box of size [w, h, d] centred at pos; `tile` metres a texture repeat. */
    box(size, material, { tile = null, offset = [0, 0], ...opts } = {}) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...(opts.pos ?? [0, 0, 0]));
      if (tile) boxUV(mesh, tile, offset);
      return place(mesh, opts);
    },
    /** A cylinder (radius top, bottom, height) standing on y, centred at pos. */
    cylinder(rTop, rBottom, h, material, { segments = 24, open = false, ...opts } = {}) {
      return place(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, round(segments), 1, open), material), opts);
    },
    /** A flat disc of radius r lying on y (its texture's circle fills it), centred at pos; no ink unless asked. */
    disc(r, material, { segments = 48, ...opts } = {}) {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, segments), material);
      return place(mesh, { ink: 0, rot: [-Math.PI / 2, 0, 0], ...opts });
    },
    /** A flat plane w x h facing +z, rotated by rot; no ink unless asked. */
    plane(w, h, material, opts = {}) {
      return place(new THREE.Mesh(new THREE.PlaneGeometry(w, h), material), { ink: 0, ...opts });
    },
    /** A pipe through points (metres), its corners rounded, radius r; flanges at each end. */
    pipe(points, r, material, { bend = 0.12, flanges = true, ink = 0.01, name = 'pipe' } = {}) {
      const path = new THREE.CurvePath(), P = points.map(p => new THREE.Vector3(...p));
      let from = P[0];
      for (let i = 1; i < P.length; i += 1) {
        const a = P[i - 1], b = P[i], c = P[i + 1];
        if (!c) { path.add(new THREE.LineCurve3(from, b)); break; }
        const inDir = b.clone().sub(a).normalize(), outDir = c.clone().sub(b).normalize();
        const k = Math.min(bend, a.distanceTo(b) / 2, b.distanceTo(c) / 2);
        const p0 = b.clone().addScaledVector(inDir, -k), p1 = b.clone().addScaledVector(outDir, k);
        path.add(new THREE.LineCurve3(from, p0)); path.add(new THREE.QuadraticBezierCurve3(p0, b, p1)); from = p1;
      }
      // Lean: each stretch its own tube, a straight one in one segment and a bend in six; else one tube along the path.
      const pieces = lean ? path.curves.map(c => [c, c.isLineCurve3 ? 1 : 6]) : [[path, Math.max(8, points.length * 16)]];
      const radial = lean ? (r < 0.016 ? 6 : 8) : 10;
      let mesh;
      for (const [curve, n] of pieces) {
        const m = new THREE.Mesh(new THREE.TubeGeometry(curve, n, r, radial, false), material);
        place(m, { name, ink: 0 }); mesh ??= m;
        if (ink) { const shell = new THREE.Mesh(new THREE.TubeGeometry(curve, n, r + ink, radial, false), inkMaterial); shell.name = `${name} ink`; group.add(shell); }
        if (shine) {
          // The highlight: a thin tube along the lit side, standing just proud of the pipe, so a sliver of it shows.
          const lit = new THREE.Mesh(new THREE.TubeGeometry(new LitSide(curve, r * 0.86, shine.light), Math.max(1, Math.min(n, 48)), r * 0.28, 4, false), shine.material);
          lit.name = `${name} highlight`; shine.holder.add(lit);
        }
      }
      if (flanges) for (const [p, q] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.6, r * 0.9, round(14)), material);
        f.position.copy(p).addScaledVector(q.clone().sub(p).normalize(), r * 0.6);
        f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
        place(f, { pos: f.position.toArray(), rot: [f.rotation.x, f.rotation.y, f.rotation.z], name: `${name} flange`, ink: 0.008 });
      }
      return mesh;
    },
    /**
     * Clamps along a run (the points of a pipe), every `every` metres on each straight stretch: a band round the pipe,
     * with its ink.
     */
    clamps(points, r, every, material, { name = 'clamp', start = 0.25 } = {}) {
      const made = [];
      for (let i = 1; i < points.length; i += 1) {
        const a = new THREE.Vector3(...points[i - 1]), b = new THREE.Vector3(...points[i]), len = a.distanceTo(b), dir = b.clone().sub(a).normalize();
        for (let d = Math.min(start, len / 2); d < len - 0.08; d += every) {
          const at = a.clone().addScaledVector(dir, d);
          const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.035, round(12)), material);
          band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          made.push(place(band, { pos: at.toArray(), rot: [band.rotation.x, band.rotation.y, band.rotation.z], name, ink: 0.006 }));
        }
      }
      return made;
    },
    /** A cable hung between two points (metres), sagging `sag` at its middle; its ink round it. */
    cable(a, b, sag, r, material, { ink = 0.006, name = 'cable' } = {}) {
      const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), mid = A.clone().lerp(Bv, 0.5); mid.y -= sag * 2;
      const curve = new THREE.QuadraticBezierCurve3(A, mid, Bv);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r, 6, false), material);
      place(mesh, { name, ink: 0 });
      if (ink) { const shell = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r + ink, 6, false), inkMaterial); shell.name = `${name} ink`; group.add(shell); }
      return mesh;
    },
    parts,
  };
}

/**
 * The darkness gathered where a room's surfaces meet, as the plates paint it: on every wall a band at its foot, a band
 * under the ceiling and one down each corner; on the floor and the ceiling a band along every wall. Each band is the
 * shade colour at the corner fading to nothing; the sizes are the bands' widths in metres.
 */
export function cornerShade(group, { W, D, H }, { color, foot = 0.6, head = 0.7, side = 0.45, floor = 0.55, ceiling = 0.6, opacity = 1 } = {}) {
  const texture = shadeTexture(color);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // A band of w x h whose dark edge is its top, bottom, left or right (the texture's dark end is v = 1).
  const band = (w, h, dark) => {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      const u = uv.getX(i), v = uv.getY(i);
      uv.setY(i, dark === 'top' ? v : dark === 'bottom' ? 1 - v : dark === 'left' ? 1 - u : u);
    }
    const mesh = new THREE.Mesh(geo, material); mesh.renderOrder = 1; mesh.name = 'corner shade'; return mesh;
  };
  const holder = new THREE.Group(); holder.name = 'corner shade'; group.add(holder);
  // The walls: each in its own frame (x across it, y up, z out of it into the room).
  const walls = [
    { w: W, pos: [0, 0, D], rot: Math.PI }, { w: W, pos: [0, 0, 0], rot: 0 },
    { w: D, pos: [-W / 2, 0, D / 2], rot: Math.PI / 2 }, { w: D, pos: [W / 2, 0, D / 2], rot: -Math.PI / 2 },
  ];
  for (const { w, pos, rot } of walls) {
    const frame = new THREE.Group(); frame.position.set(...pos); frame.rotation.y = rot; holder.add(frame);
    const at = (m, x, y) => { m.position.set(x, y, 0.006); frame.add(m); };
    at(band(w, foot, 'bottom'), 0, foot / 2);
    at(band(w, head, 'top'), 0, H - head / 2);
    at(band(side, H, 'left'), -w / 2 + side / 2, H / 2);
    at(band(side, H, 'right'), w / 2 - side / 2, H / 2);
  }
  // The floor and the ceiling: a band along each wall, dark at the wall.
  for (const [y, width, flip] of [[0.006, floor, 1], [H - 0.006, ceiling, -1]]) {
    const lay = (m, x, z, along) => { m.position.set(x, y, z); m.rotation.set(-flip * Math.PI / 2, 0, along); holder.add(m); };
    // With the band lying down, its top edge points along -z (floor) or +z (ceiling) before it is turned about y.
    lay(band(W, width, flip > 0 ? 'top' : 'bottom'), 0, width / 2, 0);
    lay(band(W, width, flip > 0 ? 'bottom' : 'top'), 0, D - width / 2, 0);
    // Turned a quarter about y, the top edge points along -x, on the floor and the ceiling alike.
    lay(band(D, width, 'top'), -W / 2 + width / 2, D / 2, Math.PI / 2);
    lay(band(D, width, 'bottom'), W / 2 - width / 2, D / 2, Math.PI / 2);
  }
  return { holder, texture, material };
}

/** A pool of a lamp's light painted on the floor (or a table): soft, added to what is under it. */
export function lightPool(group, [x, y, z], [w, d], color, opacity = 0.4) {
  const texture = haloTexture(color);
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.renderOrder = 2; mesh.name = 'light pool'; group.add(mesh);
  return mesh;
}

/** A room's shell: floor, ceiling and four walls facing in, each with its own material and texture repeat in metres. */
export function roomShell(group, { W, D, H }, { floor, ceiling, wall, front = wall, tileFloor = [1.35, 1.35], tileCeiling = [1.35, 1.35], tileWall = [1.08, 1.03] }) {
  const tiled = (geo, w, h, [tx, ty]) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w / tx, uv.getY(i) * h / ty); return geo; };
  const add = (geo, mat, pos, rot, name) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.name = name; group.add(m); return m; };
  return {
    floor: add(tiled(new THREE.PlaneGeometry(W, D), W, D, tileFloor), floor, [0, 0, D / 2], [-Math.PI / 2, 0, 0], 'floor'),
    ceiling: add(tiled(new THREE.PlaneGeometry(W, D), W, D, tileCeiling), ceiling, [0, H, D / 2], [Math.PI / 2, 0, 0], 'ceiling'),
    back: add(tiled(new THREE.PlaneGeometry(W, H), W, H, tileWall), wall, [0, H / 2, D], [0, Math.PI, 0], 'back wall'),
    front: add(tiled(new THREE.PlaneGeometry(W, H), W, H, tileWall), front, [0, H / 2, 0], [0, 0, 0], 'front wall'),
    left: add(tiled(new THREE.PlaneGeometry(D, H), D, H, tileWall), wall, [-W / 2, H / 2, D / 2], [0, Math.PI / 2, 0], 'left wall'),
    right: add(tiled(new THREE.PlaneGeometry(D, H), D, H, tileWall), wall, [W / 2, H / 2, D / 2], [0, -Math.PI / 2, 0], 'right wall'),
  };
}

/**
 * A calm patch on a wall: a soft wash of the wall's own tone laid just off it, where a face is seen against the wall, so
 * the wall's detail there does not compete with the face. pos: its middle; rot: the wall's turn; size: its width.
 */
export function calmPatch(group, pos, rot, size, color, strength = 0.6) {
  const texture = calmTexture(color, strength);
  // Lit as the wall is, so it quiets the wall's detail without showing as a flat patch of its own. The tiny alpha test
  // drops nothing visible; it lets the patch share the pinned papers' shader, so it adds no shader to compile.
  const material = new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.002, depthWrite: false, roughness: 0.62, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.position.set(...pos); mesh.rotation.set(...rot); mesh.renderOrder = 1; mesh.name = 'calm patch'; group.add(mesh);
  return mesh;
}

/**
 * Static detail merged at build: every mesh under `holder` joined into one mesh per material and render order, baked
 * where it stands, so a wall's many small things draw in a handful of calls. Materials stay shared, so the room's
 * lighting changes still reach them; nothing in it may move, hide or change on its own afterwards.
 */
/** Geometries joined into one (position, normal and uv; each indexed or not); the parts are disposed. */
export function mergeGeometries(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3); uv.set(g.attributes.uv.array, v * 2);
    if (g.index) { const a = g.index.array; for (let j = 0; j < a.length; j += 1) index[i + j] = a[j] + v; i += a.length; }
    else { for (let j = 0; j < n; j += 1) index[i + j] = v + j; i += n; }
    v += n; g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  return geo;
}

export function mergeStatic(holder) {
  holder.updateMatrixWorld(true);
  const inverse = holder.matrixWorld.clone().invert(), sets = new Map(), used = new Set(), relative = new THREE.Matrix4();
  holder.traverse((o) => {
    if (!o.isMesh) return;
    const key = `${o.material.uuid}:${o.renderOrder}`;
    if (!sets.has(key)) sets.set(key, { material: o.material, order: o.renderOrder, list: [] });
    relative.multiplyMatrices(inverse, o.matrixWorld);
    sets.get(key).list.push(o.geometry.clone().applyMatrix4(relative)); used.add(o.geometry);
  });
  for (const child of [...holder.children]) holder.remove(child);
  for (const g of used) g.dispose();
  for (const [, { material, order, list }] of sets) {
    const mesh = new THREE.Mesh(mergeGeometries(list), material); mesh.renderOrder = order; mesh.name = `${holder.name} (merged)`; holder.add(mesh);
  }
  return holder;
}

/**
 * Many calm patches as one mesh (one texture, one material, one draw call): a soft wash of the wall's own tone where a
 * head is seen against the wall from some place, so the wall's detail there is quieter than elsewhere. Each patch is
 * { pos, rot, size: [w, h] }; it is lit as the wall is, and shares the papers' and the calm patch's shader.
 */
export function calmPatches(group, patches, color, strength = 0.6, { alphaTest = 0.002, order = 1 } = {}) {
  const texture = calmTexture(color, strength);
  const material = new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest, depthWrite: false, roughness: 0.62, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const parts = patches.map(({ pos, rot, size: [w, h] }) => new THREE.PlaneGeometry(w, h).applyMatrix4(m.compose(new THREE.Vector3(...pos), q.setFromEuler(e.set(...rot)), one)));
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  mesh.renderOrder = order; mesh.name = 'calm patches'; group.add(mesh);
  return mesh;
}
