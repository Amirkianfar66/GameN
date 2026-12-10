// Building blocks for the painted rooms: boxes, cylinders and pipe runs in metres, each with its ink round it, and box
// UVs in metres so a painted texture keeps its size on every part. x runs across the room, y up, z from the room's
// open front (0) to its back wall.

import * as THREE from 'three';
import { boxUV, inkShell } from './paint.mjs';

export function createBuilder(group, inkMaterial) {
  const parts = [];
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
      return place(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1, open), material), opts);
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
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(8, points.length * 16), r, 10, false), material);
      place(mesh, { name, ink: 0 });
      if (ink) { const shell = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(8, points.length * 16), r + ink, 10, false), inkMaterial); shell.name = `${name} ink`; group.add(shell); }
      if (flanges) for (const [p, q] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.6, r * 0.9, 14), material);
        f.position.copy(p).addScaledVector(q.clone().sub(p).normalize(), r * 0.6);
        f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
        place(f, { pos: f.position.toArray(), rot: [f.rotation.x, f.rotation.y, f.rotation.z], name: `${name} flange`, ink: 0.008 });
      }
      return mesh;
    },
    parts,
  };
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
