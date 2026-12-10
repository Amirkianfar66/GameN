// Room A, views B to E: makes a still drawing's markup smaller for a review file that is sent as text.
// A figure's drawing is made of closed outlines sampled every drawing unit or so. This tool thins each outline
// (Ramer-Douglas-Peucker: a point goes when it is within `tolerance` drawing units of the line through its
// neighbours that stay), and writes the points as steps from one to the next, which are shorter than places.
// Nothing else changes: every shape, colour, clip and order is the drawing's own.
// slim(markup, tolerance) -> markup.   Only paths made of M, L and Z (the figure's own) are thinned.

const num = n => { const s = (Math.round(n * 10) / 10).toString(); return s.startsWith('0.') ? s.slice(1) : s.startsWith('-0.') ? `-${s.slice(2)}` : s; };

function thin(points, tolerance) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1; keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = points[a], [bx, by] = points[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i += 1) {
      const d = len < 1e-9 ? Math.hypot(points[i][0] - ax, points[i][1] - ay) : Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / len;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > tolerance && at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

/** One closed ring of an outline, thinned: its farthest point from the first is kept too, so a ring does not fold flat. */
function thinRing(points, tolerance) {
  if (points.length < 5) return points;
  let far = 0, most = -1;
  points.forEach((p, i) => { const d = Math.hypot(p[0] - points[0][0], p[1] - points[0][1]); if (d > most) { most = d; far = i; } });
  const first = thin(points.slice(0, far + 1), tolerance), second = thin([...points.slice(far), points[0]], tolerance);
  return [...first, ...second.slice(1, -1)];
}

export function slimPath(d, tolerance) {
  if (/[^MLZ0-9.\- ,e]/.test(d)) return d;
  const rings = d.split('M').filter(Boolean).map(part => ({closed: /Z\s*$/.test(part), points: part.replace(/Z\s*$/, '').split('L').map(p => p.trim().split(/[ ,]+/).map(Number))}));
  if (rings.some(r => r.points.some(p => p.length !== 2 || p.some(Number.isNaN)))) return d;
  let out = '', at = [0, 0];
  for (const ring of rings) {
    const pts = (ring.closed ? thinRing(ring.points, tolerance) : thin(ring.points, tolerance)).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    out += `M${num(pts[0][0])} ${num(pts[0][1])}`;
    at = pts[0];
    let run = 'l';
    for (let i = 1; i < pts.length; i += 1) {
      const dx = Math.round((pts[i][0] - at[0]) * 10) / 10, dy = Math.round((pts[i][1] - at[1]) * 10) / 10;
      if (dx === 0 && dy === 0) continue;
      const sx = num(dx), sy = num(dy);
      run += `${run.length > 1 && !sx.startsWith('-') ? ' ' : ''}${sx}${sy.startsWith('-') ? '' : ' '}${sy}`;
      at = pts[i];
    }
    if (run.length > 1) out += run;
    if (ring.closed) out += 'z';
  }
  return out;
}

export function slim(markup, tolerance = 0.2) {
  return markup.replace(/ d="([^"]+)"/g, (_, d) => ` d="${slimPath(d, tolerance)}"`);
}
