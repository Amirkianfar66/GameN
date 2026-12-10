// The painted look of the 3D rooms, as a kit: the Food room's way of painting in code (food-room3d/paint.mjs), given a
// room's own palette. Painted steel in dark ink: a gradient ground, mottled, brushed and crackled; riveted panels with
// inset fields; ink outlines round the parts; warm light and a darkened edge. Nothing is loaded or generated: every
// texture is drawn here, seeded, so the same build draws the same frames.
//
// food-room3d keeps its own painter, unchanged: this kit takes the same drawing steps with a palette, so that the Jail
// and the Private Room are painted as the Food room is without the Food room's output changing.

import * as THREE from 'three';

/** Deterministic noise (mulberry32), so the textures are the same on every load. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
/** A colour between two, k from 0 (a) to 1 (b). */
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };

/**
 * A room's palette: its approved tones from deep to pale (the plates' camera reports), its ink, and what is drawn
 * from them. `accent` and `glow` are optional (the Private Room's lamp and door light).
 */
export function palette({ deep, shadow, mid, light, pale, ink, accent = null, glow = null }) {
  return Object.freeze({ deep, shadow, mid, light, pale, ink, accent, glow,
    rivet: mix(mid, light, 0.35), rivetLight: mix(pale, '#FFFFFF', 0.45), field: rgba(deep, 0.18), lip: rgba(pale, 0.5) });
}

/** A texture drawn in code at w x h; `scale` draws it at a fraction of that size, `mips: false` keeps it without mipmaps. */
export function canvasTexture(w, h, draw, { wrap = true, scale = 1, mips = true } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d', { willReadFrequently: true }); if (scale !== 1) g.scale(c.width / w, c.height / h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

// ── Drawing steps: mottling, brush strokes, a fine crackle, rivets, insets, slots and slats (the Food room's) ──
export function mottle(g, w, h, rand, colors, n, [r0, r1], [a0, a1]) {
  for (let i = 0; i < n; i += 1) {
    const x = rand() * w, y = rand() * h, rr = r0 + rand() * (r1 - r0), col = colors[Math.floor(rand() * colors.length)], a = a0 + rand() * (a1 - a0);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const cx = x + ox, cy = y + oy;
      if (cx + rr < 0 || cx - rr > w || cy + rr < 0 || cy - rr > h) continue;
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grd.addColorStop(0, rgba(col, a)); grd.addColorStop(1, rgba(col, 0));
      g.fillStyle = grd; g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
    }
  }
}
export function brush(g, w, h, rand, colors, n, len, wid, [a0, a1], slant = -0.5) {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i += 1) {
    const x = rand() * w, y = rand() * h, l = len * (0.5 + rand()), ang = slant + (rand() - 0.5) * 0.7;
    const dx = Math.cos(ang) * l / 2, dy = Math.sin(ang) * l / 2;
    g.strokeStyle = rgba(colors[Math.floor(rand() * colors.length)], a0 + rand() * (a1 - a0)); g.lineWidth = wid * (0.6 + rand() * 0.8);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + l < 0 || x + ox - l > w || y + oy + l < 0 || y + oy - l > h) continue;
      g.beginPath(); g.moveTo(x + ox - dx, y + oy - dy); g.lineTo(x + ox + dx, y + oy + dy); g.stroke();
    }
  }
  g.restore();
}
export function crackle(g, w, h, rand, { cells = 7, color, alpha = 0.12, width = 0.08, grain = 5 } = {}) {
  const cx = cells, cy = Math.max(1, Math.round(cells * h / w)), pts = [];
  for (let j = 0; j < cy; j += 1) for (let i = 0; i < cx; i += 1) pts.push([(i + 0.15 + 0.7 * rand()) / cx, (j + 0.15 + 0.7 * rand()) / cy]);
  const img = g.getImageData(0, 0, w, h), d = img.data, [cr, cg, cb] = rgb(color);
  for (let y = 0; y < h; y += 1) {
    const v = y / h, j = Math.floor(v * cy);
    for (let x = 0; x < w; x += 1) {
      const u = x / w, i = Math.floor(u * cx);
      let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj += 1) for (let di = -1; di <= 1; di += 1) {
        const ii = (i + di + cx) % cx, jj = (j + dj + cy) % cy, p = pts[jj * cx + ii];
        const px = p[0] + (i + di < 0 ? -1 : i + di >= cx ? 1 : 0), py = p[1] + (j + dj < 0 ? -1 : j + dj >= cy ? 1 : 0);
        const ddx = (px - u) * cx, ddy = (py - v) * cy, dd = Math.sqrt(ddx * ddx + ddy * ddy);
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const e = f2 - f1, k = (y * w + x) * 4;
      const a = e < width ? alpha * (1 - e / width) : 0, n = (rand() - 0.5) * grain;
      d[k] = d[k] * (1 - a) + cr * a + n; d[k + 1] = d[k + 1] * (1 - a) + cg * a + n; d[k + 2] = d[k + 2] * (1 - a) + cb * a + n;
    }
  }
  g.putImageData(img, 0, 0);
}
export const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
export function rivet(g, P, x, y, r, base = P.rivet, light = P.rivetLight) {
  g.fillStyle = rgba(P.ink, 0.55); g.beginPath(); g.arc(x + r * 0.35, y + r * 0.45, r * 1.05, 0, Math.PI * 2); g.fill();
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, light); grd.addColorStop(0.4, base); grd.addColorStop(1, P.deep);
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = rgba(P.ink, 0.8); g.lineWidth = Math.max(1, r * 0.22); g.stroke();
}
export function inset(g, P, x, y, w, h, r, k, field = P.field) {
  g.fillStyle = field; rrect(g, x, y, w, h, r); g.fill();
  g.save(); rrect(g, x, y, w, h, r); g.clip();
  g.strokeStyle = rgba(P.ink, 0.5); g.lineWidth = 5 * k; rrect(g, x - 2 * k, y - 2 * k, w + 1 * k, h + 1 * k, r); g.stroke();
  g.restore();
  g.strokeStyle = P.lip; g.lineWidth = 1.6 * k; rrect(g, x + 1.2 * k, y + 1.2 * k, w, h, r); g.stroke();
  g.strokeStyle = rgba(P.ink, 0.85); g.lineWidth = 1.8 * k; rrect(g, x, y, w, h, r); g.stroke();
}
export function slats(g, P, x, y, w, h, k, n = 6) {
  g.fillStyle = rgba(P.ink, 0.92); rrect(g, x, y, w, h, 4 * k); g.fill();
  const step = h / n;
  for (let i = 0; i < n; i += 1) { const s = g.createLinearGradient(0, y + i * step, 0, y + i * step + step * 0.6); s.addColorStop(0, P.light); s.addColorStop(1, P.shadow); g.fillStyle = s; g.fillRect(x + 3 * k, y + i * step + step * 0.2, w - 6 * k, step * 0.5); }
  g.strokeStyle = rgba(P.ink, 0.9); g.lineWidth = 1.8 * k; rrect(g, x, y, w, h, 4 * k); g.stroke();
}
/** Scratches and worn edges: short pale strokes, as the plates' steel is worn. */
export function scratches(g, P, w, h, rand, n, k, color = P.pale) {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i += 1) {
    const x = rand() * w, y = rand() * h, l = (8 + rand() * 30) * k, a = -0.9 + rand() * 0.5;
    g.strokeStyle = rgba(color, 0.18 + rand() * 0.3); g.lineWidth = (0.6 + rand() * 0.9) * k;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.restore();
}

/** The painted steel's ground in a palette: a gradient, mottled, brushed and crackled. */
export function ground(g, P, w, h, rand, { top = P.mid, bottom = mix(P.mid, P.shadow, 0.35), crackleAlpha = 0.08 } = {}) {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, top); grd.addColorStop(1, bottom);
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  mottle(g, w, h, rand, [P.light, P.shadow, mix(P.mid, P.light, 0.5), mix(P.mid, P.deep, 0.4)], 26, [w * 0.06, w * 0.22], [0.05, 0.16]);
  brush(g, w, h, rand, [P.light, P.pale, P.shadow, P.deep], 60, w * 0.16, w * 0.035, [0.05, 0.13]);
  crackle(g, w, h, rand, { cells: 9, color: P.shadow, alpha: crackleAlpha, grain: 4 });
}

/** A riveted steel panel: the ground, an ink edge, rivets at the corners and along the edges, an inset field. */
export function steelPanel(P, { w = 288, h = 365, seed = 1, field = true, rivets = 5, worn = 26 } = {}) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed), k = w / 320;
    ground(g, P, w, h, rand);
    scratches(g, P, w, h, rand, worn, k);
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; g.strokeRect(2 * k, 2 * k, w - 4 * k, h - 4 * k);
    g.strokeStyle = rgba(P.pale, 0.35); g.lineWidth = 1.4 * k; g.strokeRect(6 * k, 6 * k, w - 12 * k, h - 12 * k);
    if (field) inset(g, P, w * 0.12, h * 0.1, w * 0.76, h * 0.8, 10 * k, k, rgba(P.deep, 0.1));
    for (let i = 0; i < rivets; i += 1) {
      const t = (i + 0.5) / rivets;
      rivet(g, P, 11 * k, h * t, 3.6 * k); rivet(g, P, w - 11 * k, h * t, 3.6 * k);
      rivet(g, P, w * t, 11 * k, 3.6 * k); rivet(g, P, w * t, h - 11 * k, 3.6 * k);
    }
    const gr = g.createLinearGradient(0, h * 0.78, 0, h); gr.addColorStop(0, rgba(P.deep, 0)); gr.addColorStop(1, rgba(P.deep, 0.22)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

/** Deck plates: big riveted plates with ink seams and a pale lip, worn. */
export function deckPlates(P, { seed = 4, dark = 0.25 } = {}) {
  return canvasTexture(320, 320, (g, w, h) => {
    const rand = rng(seed), k = w / 320;
    ground(g, P, w, h, rand, { top: mix(P.mid, P.shadow, dark), bottom: mix(P.mid, P.shadow, dark + 0.2), crackleAlpha: 0.07 });
    scratches(g, P, w, h, rand, 34, k);
    g.strokeStyle = rgba(P.ink, 0.92); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(1.5 * k, 0); g.lineTo(1.5 * k, h); g.moveTo(0, 1.5 * k); g.lineTo(w, 1.5 * k); g.stroke();
    g.strokeStyle = rgba(P.pale, 0.32); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(4.5 * k, 0); g.lineTo(4.5 * k, h); g.moveTo(0, 4.5 * k); g.lineTo(w, 4.5 * k); g.stroke();
    for (const t of [0.04, 0.5, 0.96]) for (const u of [0.04, 0.96]) { rivet(g, P, t * w, u * h, 2.6 * k); rivet(g, P, u * w, t * h, 2.6 * k); }
  });
}

/** Ceiling panels: darker plates with a seam grid and rivets. */
export function ceilingPanels(P, { seed = 7 } = {}) {
  return canvasTexture(256, 256, (g, w, h) => {
    const rand = rng(seed), k = w / 256;
    ground(g, P, w, h, rand, { top: mix(P.shadow, P.mid, 0.3), bottom: mix(P.shadow, P.deep, 0.3), crackleAlpha: 0.06 });
    g.strokeStyle = rgba(P.ink, 0.9); g.lineWidth = 3 * k; g.strokeRect(1.5 * k, 1.5 * k, w - 3 * k, h - 3 * k);
    for (const t of [0.06, 0.5, 0.94]) { rivet(g, P, t * w, 8 * k, 2.6 * k); rivet(g, P, t * w, h - 8 * k, 2.6 * k); }
  });
}

/** A plain painted metal surface for props: ground, scratches, no panel lines. `tone` 0 is mid, 1 is light. */
export function propSteel(P, { seed = 9, tone = 0.2, w = 192, h = 192, worn = 30, edge = null } = {}) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed), k = w / 192;
    ground(g, P, w, h, rand, { top: mix(P.mid, P.light, tone), bottom: mix(P.mid, P.shadow, 0.25 - tone * 0.2), crackleAlpha: 0.06 });
    scratches(g, P, w, h, rand, worn, k, edge ?? P.pale);
  });
}

/** Hazard stripes on a door: pale bands, slanted, worn at their edges. */
export function hazardBands(P, { w = 256, h = 96, bands = 4, seed = 11, band = '#F3E7DA' } = {}) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed), k = w / 256;
    g.clearRect(0, 0, w, h);
    const step = w / bands;
    for (let i = 0; i < bands; i += 1) {
      const x = i * step + step * 0.1;
      g.fillStyle = band; g.beginPath(); g.moveTo(x + step * 0.35, 0); g.lineTo(x + step * 0.8, 0); g.lineTo(x + step * 0.45, h); g.lineTo(x, h); g.closePath(); g.fill();
      g.strokeStyle = rgba(P.ink, 0.6); g.lineWidth = 1.5 * k; g.stroke();
    }
    scratches(g, P, w, h, rand, 30, k, P.mid);
  }, { wrap: false, mips: false });
}

/** A paper note taped to a wall: off-white, a little curled and soiled, with tape at its top corners. */
export function paperNote({ seed = 13, w = 96, h = 120 } = {}) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed);
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#EDE6D4'; g.beginPath(); g.moveTo(6, 10); g.lineTo(w - 6, 8); g.lineTo(w - 10, h - 6); g.lineTo(8, h - 10); g.closePath(); g.fill();
    mottle(g, w, h, rand, ['#C9BFA6', '#F8F2E4'], 10, [8, 26], [0.15, 0.35]);
    g.strokeStyle = 'rgba(40,30,20,0.55)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = 'rgba(232,228,210,0.85)';
    g.save(); g.translate(14, 10); g.rotate(-0.5); g.fillRect(-10, -4, 20, 8); g.restore();
    g.save(); g.translate(w - 14, 9); g.rotate(0.45); g.fillRect(-10, -4, 20, 8); g.restore();
  }, { wrap: false, mips: false });
}

/** A soft round shadow for the floor under a person or a pedestal. */
export function blobShadow(color = '#000000') {
  return canvasTexture(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, rgba(color, 0.55)); grd.addColorStop(0.6, rgba(color, 0.3)); grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }, { wrap: false, mips: false });
}

/** A soft glow for a lamp or a lit screen: additive, centre to edge. */
export function haloTexture(color) {
  return canvasTexture(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, rgba(color, 0.9)); grd.addColorStop(0.35, rgba(color, 0.35)); grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }, { wrap: false, mips: false });
}

/**
 * Box UVs in metres: each face of a mesh mapped by the two axes it lies along, `tile` metres a repeat, so a texture
 * keeps its size on every part (the Food room's boxUV).
 */
export function boxUV(mesh, tile, offset = [0, 0]) {
  const geo = mesh.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i).multiply(mesh.scale).add(mesh.position);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let a, b;
    if (nx >= ny && nx >= nz) { a = v.z; b = v.y; } else if (ny >= nz) { a = v.x; b = v.z; } else { a = v.x; b = v.y; }
    uv.setXY(i, (a + offset[0]) / tile[0], (b + offset[1]) / tile[1]);
  }
  uv.needsUpdate = true;
}

/**
 * The ink round a part: its geometry drawn again a fixed `t` metres larger, from behind (the Food room's ink). Added to
 * the part's parent, beside it, with the part's own transform.
 */
export function inkShell(mesh, inkMaterial, t = 0.012) {
  const g = mesh.geometry; g.computeBoundingBox();
  const s = new THREE.Vector3(); g.boundingBox.getSize(s);
  const k = [s.x, s.y, s.z].map(d => (d > 1e-4 ? 1 + 2 * t / d : 1));
  const shell = new THREE.Mesh(g, inkMaterial);
  shell.position.copy(mesh.position); shell.quaternion.copy(mesh.quaternion);
  shell.scale.set(mesh.scale.x * k[0], mesh.scale.y * k[1], mesh.scale.z * k[2]);
  shell.name = `${mesh.name || 'part'} ink`; shell.renderOrder = mesh.renderOrder;
  mesh.parent?.add(shell);
  return shell;
}

/** The painted look's vignette over a drawn frame: the view darkens toward its edges, in the room's own deep tone. */
export function vignette(ctx, W, H, tone, strength = 0.5) {
  const vg = ctx.createRadialGradient(W / 2, H * 0.44, Math.min(W, H) * 0.3, W / 2, H * 0.46, Math.max(W, H) * 0.78);
  vg.addColorStop(0, rgba(tone, 0)); vg.addColorStop(1, rgba(tone, strength));
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

/** Disposes every geometry, material and texture under an object. */
export function disposeTree(root) {
  const seen = new Set();
  root.traverse(o => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    for (const m of [].concat(o.material ?? [])) {
      if (seen.has(m)) continue; seen.add(m);
      for (const v of Object.values(m)) if (v?.isTexture && !seen.has(v)) { seen.add(v); v.dispose(); }
      m.dispose();
    }
  });
}
