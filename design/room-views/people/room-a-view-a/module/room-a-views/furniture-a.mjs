// The furniture of a view as the Rooms builder's geometry file gives it (solids with their faces, in the room's
// metres): what a walker passes behind, and where nobody may stand.
// A walker is one flat figure at the depth of their drawn feet. A piece hides them wherever its surface is nearer the
// camera than that: on the picture, that is the outline of the part of the solid cut off at the walker's depth.
// So a walker can stand behind the near end of a bench and in front of its far end, as the room's own layers do for
// the people at their stations.
// ROOM A COPY of room-b-views/furniture.mjs: only the owners of the places differ (Room A's crew).
// Room A, view A: nothing here is in the repository.

const key = p => p.map(n => n.toFixed(4)).join(',');
/** Whose each place is, for a piece's name on a page: a station is named by its place's letter ("D bench"). */
const OWNERS = Object.freeze({A: 'Vega', B: 'Mira', C: 'Echo', D: 'Atlas', E: 'Lyra'});
/** A piece's name with its owner: "Vega’s bench", "Juno’s stool"; the food capsule is nobody's. */
export const labelOf = (station, name) => (name === 'food capsule' || !OWNERS[station[0]] ? `the ${name}` : `${OWNERS[station[0]]}’s ${name}`);

/** The outline of a set of points on a plane (their convex hull), counter-clockwise. */
export function hull(points) {
  const pts = [...new Map(points.map(p => [key(p), p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.slice().reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** How far a point is from a closed outline (m): under 0 inside it. */
export function clearanceOf(point, outline) {
  let inside = false, least = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const a = outline[i], b = outline[j];
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    const ab = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((point[0] - a[0]) * ab[0] + (point[1] - a[1]) * ab[1]) / (ab[0] * ab[0] + ab[1] * ab[1] || 1)));
    least = Math.min(least, Math.hypot(point[0] - a[0] - ab[0] * t, point[1] - a[1] - ab[1] * t));
  }
  return inside ? -least : least;
}

/**
 * A view's furniture. geo: the view's geometry file ({stations: {name: {solids: [{name, faces}]}}}); cam: the view's
 * camera (camera.mjs cameraOf).
 * Returns {solids, nearer(depth), clearance(point)}:
 *   solids: [{name, station, label, painted, vertices: [[x, up, z]], edges: [[i, j]], footprint: [[x, z]], depth: [nearest, farthest]}];
 *   nearer(depthM): [{name, station, label, whole, outline: [[nx, ny]]}], the outline on a stage of focal length 1 of
 *     the part of each painted solid that is nearer the camera than that depth (solids wholly farther are left out);
 *     whole: every corner of the solid is nearer than that depth;
 *   clearance(point): {name, label, metres}: the piece nearest a deck point, and how far its footprint is (under 0: inside).
 * painted: the stations this view's picture paints (its layers' own list), or null for all of them. A piece that is
 * in the room but not in this view's picture hides nobody here: it is out of the frame.
 */
export function furnitureOf(geo, cam, {painted = null} = {}) {
  const NEAR = 0.25, solids = [];
  for (const [station, entry] of Object.entries(geo?.stations ?? {})) {
    for (const solid of entry.solids ?? []) {
      const index = new Map(), vertices = [], edges = new Map();
      const idOf = p => { const k = key(p); if (!index.has(k)) { index.set(k, vertices.length); vertices.push(p); } return index.get(k); };
      for (const face of solid.faces) {
        const ids = face.map(idOf);
        ids.forEach((a, i) => { const b = ids[(i + 1) % ids.length]; if (a !== b) edges.set(a < b ? `${a}-${b}` : `${b}-${a}`, a < b ? [a, b] : [b, a]); });
      }
      const depths = vertices.map(v => cam.seen([v[0], v[2]]).depth);
      solids.push({name: solid.name, station, label: labelOf(station, solid.name), painted: !painted || painted.includes(station), vertices, edges: [...edges.values()], depths, footprint: hull(vertices.map(v => [v[0], v[2]])), depth: [Math.min(...depths), Math.max(...depths)]});
    }
  }
  const project = v => { const {across, depth} = cam.seen([v[0], v[2]]); return [across / depth, (cam.eye - v[1]) / depth]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return {
    solids,
    nearer(depthM) {
      const out = [];
      for (const s of solids) {
        if (!s.painted || s.depth[0] >= depthM || s.depth[1] <= NEAR) continue;
        // The solid between the camera's own plane and the walker's depth: the corners in it, and where an edge crosses either.
        const kept = [];
        s.vertices.forEach((v, i) => { if (s.depths[i] > NEAR && s.depths[i] <= depthM) kept.push(v); });
        for (const [a, b] of s.edges) {
          for (const cut of [NEAR, depthM]) {
            const da = s.depths[a] - cut, db = s.depths[b] - cut;
            if ((da < 0) !== (db < 0)) kept.push(mix(s.vertices[a], s.vertices[b], da / (da - db)));
          }
        }
        // A crossing on one plane can lie beyond the other: keep only what is between the two.
        const within = kept.filter(v => { const d = cam.seen([v[0], v[2]]).depth; return d >= NEAR - 1e-6 && d <= depthM + 1e-6; });
        if (within.length < 3) continue;
        const outline = hull(within.map(project));
        if (outline.length >= 3) out.push({name: s.name, station: s.station, label: s.label, whole: s.depth[1] <= depthM, outline});
      }
      return out;
    },
    clearance(point) {
      let best = {name: null, label: null, metres: Infinity};
      for (const s of solids) { const metres = clearanceOf(point, s.footprint); if (metres < best.metres) best = {name: s.name, label: s.label, metres}; }
      return best;
    },
  };
}
