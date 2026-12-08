// The Food room's painted look: cool violet painted steel in dark ink, warm light, orange machinery, a dark glossy
// deck. Everything is drawn in code (canvas textures, lights and small parts); nothing is loaded or generated.
//
// createPainter swaps the plain room's materials for painted ones by part name, adds detail and ink outlines, and moves
// each plain part it replaces to layer 1, which the cameras skip. It never moves a part the engine places or changes a
// time: painted parts have no raycast. Textures are seeded, so the same build draws the same frames.

import * as THREE from 'three';

// The palette.
const P = {
  ink: '#17122C', violet: '#7D73A8', violetLight: '#ABA1D4', violetDark: '#463E72', violetDeep: '#2B2550',
  slate: '#2A3655', slateLight: '#4E6C9E', slateDark: '#121830',
  orange: '#E8962A', orangeLight: '#FFC86A', orangeDark: '#99520F',
  copper: '#B87038', clamp: '#3C7CD0', amber: '#FFB040', navy: '#2A2442',
  cream: '#EEDFC2', creamDark: '#B89C74',
};

// Deterministic noise (mulberry32), so the textures are the same on every load.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

// A texture drawn in code at w x h (its drawing's units); `scale` draws it at a fraction of that size, `mips: false`
// keeps it without mipmaps (close-up parts).
function canvasTexture(w, h, draw, { wrap = true, scale = 1, mips = true } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d'); if (scale !== 1) g.scale(c.width / w, c.height / h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}
const CLOSE = { mips: false }, CLOSE_HALF = { scale: 0.5, mips: false };
// The Winch's arm consoles, in the frame at their eye (metres): each side's grip (under the hand), handle length, the
// lever's foot on the console's top (x, z), and the console's top, front, rear, inner and outer edges; edge: the front
// edge joining the two.
const SEAT = {
  L: { grip: [-0.271, -0.429, -0.335], handle: 0.106, base: [-0.345, -0.3], top: -0.69, front: -0.42, rear: 0.3, inner: -0.307, innerFoot: -0.385, outer: -0.64, wrist: [0, -0.014, 0.05], elbow: [-0.26, -0.74, -0.17] },
  R: { grip: [0.275, -0.561, -0.31], handle: 0.1, base: [0.42, -0.22], top: -0.9, front: -0.33, rear: 0.3, inner: 0.35, innerFoot: 0.37, outer: 0.66, wrist: [0.016, -0.004, 0.05], elbow: [0.3, -0.34, -0.14] },
  edge: [-1.22, -0.42],
};
// ── Texture drawing: mottling, brush strokes, a fine crackle, rivets, insets, slots and slats ──
function mottle(g, w, h, rand, colors, n, [r0, r1], [a0, a1]) {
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
function brush(g, w, h, rand, colors, n, len, wid, [a0, a1], slant = -0.5) {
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
function crackle(g, w, h, rand, { cells = 7, color = P.violetDark, alpha = 0.12, width = 0.08, grain = 5 } = {}) {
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
function rivet(g, x, y, r, base, light = '#E6E0FF') {
  g.fillStyle = 'rgba(12,8,30,0.55)'; g.beginPath(); g.arc(x + r * 0.35, y + r * 0.45, r * 1.05, 0, Math.PI * 2); g.fill();
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grd.addColorStop(0, light); grd.addColorStop(0.4, base); grd.addColorStop(1, '#1A1430');
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = rgba(P.ink, 0.8); g.lineWidth = Math.max(1, r * 0.22); g.stroke();
}
const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function inset(g, x, y, w, h, r, k, field = 'rgba(30,22,70,0.16)') {
  g.fillStyle = field; rrect(g, x, y, w, h, r); g.fill();
  g.save(); rrect(g, x, y, w, h, r); g.clip();
  g.strokeStyle = 'rgba(16,10,40,0.55)'; g.lineWidth = 5 * k; rrect(g, x - 2 * k, y - 2 * k, w + 1 * k, h + 1 * k, r); g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(225,218,255,0.55)'; g.lineWidth = 1.6 * k; rrect(g, x + 1.2 * k, y + 1.2 * k, w, h, r); g.stroke();
  g.strokeStyle = rgba(P.ink, 0.85); g.lineWidth = 1.8 * k; rrect(g, x, y, w, h, r); g.stroke();
}
function slot(g, x, y, w, h, k) {
  g.fillStyle = 'rgba(14,10,34,0.85)'; rrect(g, x, y, w, h, Math.min(w, h) / 2); g.fill();
  g.strokeStyle = 'rgba(225,218,255,0.45)'; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(x + 1 * k, y + h + 1 * k); g.lineTo(x + w - 1 * k, y + h + 1 * k); g.stroke();
}
function slats(g, x, y, w, h, k, n = 6) {
  g.fillStyle = 'rgba(14,10,34,0.9)'; rrect(g, x, y, w, h, 4 * k); g.fill();
  const step = h / n;
  for (let i = 0; i < n; i += 1) { const s = g.createLinearGradient(0, y + i * step, 0, y + i * step + step * 0.6); s.addColorStop(0, '#A79CD2'); s.addColorStop(1, '#4A4278'); g.fillStyle = s; g.fillRect(x + 3 * k, y + i * step + step * 0.2, w - 6 * k, step * 0.5); }
  g.strokeStyle = rgba(P.ink, 0.9); g.lineWidth = 1.8 * k; rrect(g, x, y, w, h, 4 * k); g.stroke();
}
// The painted steel's ground: a gradient, mottled, brushed and crackled.
function violetGround(g, w, h, rand, top = '#A49AD0', bottom = '#877DB6') {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, top); grd.addColorStop(1, bottom);
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  mottle(g, w, h, rand, [P.violetLight, P.violetDark, '#8A7CC0', '#6E78B4', '#9A86C8'], 26, [w * 0.06, w * 0.22], [0.05, 0.16]);
  brush(g, w, h, rand, [P.violetLight, '#C4BCE8', P.violetDark, '#5C5490'], 60, w * 0.16, w * 0.035, [0.05, 0.14]);
  crackle(g, w, h, rand, { cells: 9, color: P.violetDark, alpha: 0.08, grain: 4 });
}
// ── The room's textures ──
function wallPanel({ w = 288, h = 365, seed = 1 } = {}) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed), k = w / 320;
    violetGround(g, w, h, rand);
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; g.strokeRect(2 * k, 2 * k, w - 4 * k, h - 4 * k);
    const ix = w * 0.1, iy = h * 0.08, iw = w - 2 * ix, ih = h - 2 * iy;
    inset(g, ix, iy, iw, ih, 14 * k, k);
    g.strokeStyle = 'rgba(16,10,40,0.7)'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(ix, iy + ih * 0.62); g.lineTo(ix + iw, iy + ih * 0.62); g.stroke();
    g.strokeStyle = 'rgba(225,218,255,0.4)'; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(ix, iy + ih * 0.62 + 2.2 * k); g.lineTo(ix + iw, iy + ih * 0.62 + 2.2 * k); g.stroke();
    slot(g, ix + iw * 0.12, iy + ih * 0.12, iw * 0.05, ih * 0.16, k); slot(g, ix + iw * 0.22, iy + ih * 0.12, iw * 0.05, ih * 0.16, k);
    for (const [x, y] of [[ix * 0.5, iy * 0.5], [w - ix * 0.5, iy * 0.5], [ix * 0.5, h - iy * 0.5], [w - ix * 0.5, h - iy * 0.5]]) rivet(g, x, y, 4.5 * k, '#8E84BC');
    const gr = g.createLinearGradient(0, h * 0.82, 0, h); gr.addColorStop(0, 'rgba(20,14,50,0)'); gr.addColorStop(1, 'rgba(20,14,50,0.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
function cabinetTexture() {
  return canvasTexture(192, 176, (g, w, h) => {
    const rand = rng(21), k = w / 192;
    violetGround(g, w, h, rand, '#A097CC', '#857BB2');
    g.strokeStyle = P.ink; g.lineWidth = 4 * k; rrect(g, 2 * k, 2 * k, w - 4 * k, h - 4 * k, 10 * k); g.stroke();
    inset(g, w * 0.07, h * 0.08, w * 0.86, h * 0.84, 12 * k, k);
    slats(g, w * 0.14, h * 0.15, w * 0.46, h * 0.24, k, 6);
    inset(g, w * 0.66, h * 0.15, w * 0.2, h * 0.24, 6 * k, k, 'rgba(20,14,50,0.25)');
    g.fillStyle = '#2C2648'; g.beginPath(); g.arc(w * 0.76, h * 0.27, 7 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#C8C0EC'; g.beginPath(); g.arc(w * 0.755, h * 0.26, 3 * k, 0, Math.PI * 2); g.fill();
    inset(g, w * 0.14, h * 0.48, w * 0.72, h * 0.36, 10 * k, k, 'rgba(30,22,70,0.1)');
    slot(g, w * 0.2, h * 0.56, w * 0.04, h * 0.16, k); slot(g, w * 0.76, h * 0.56, w * 0.04, h * 0.16, k);
    for (const [x, y] of [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]]) rivet(g, x * k, y * k, 3.5 * k, '#8E84BC');
  }, { wrap: false });
}
function lockerTexture() {
  return canvasTexture(96, 184, (g, w, h) => {
    const rand = rng(22), k = w / 96;
    violetGround(g, w, h, rand, '#7C72A8', '#5F5690');
    g.strokeStyle = P.ink; g.lineWidth = 3.5 * k; rrect(g, 2 * k, 2 * k, w - 4 * k, h - 4 * k, 7 * k); g.stroke();
    inset(g, w * 0.12, h * 0.06, w * 0.76, h * 0.88, 8 * k, k);
    slot(g, w * 0.3, h * 0.12, w * 0.08, h * 0.1, k); slot(g, w * 0.62, h * 0.12, w * 0.08, h * 0.1, k);
    g.fillStyle = '#D8D0F0'; g.fillRect(w * 0.28, h * 0.3, w * 0.44, h * 0.04);
    g.strokeStyle = rgba(P.ink, 0.8); g.lineWidth = 1 * k; g.strokeRect(w * 0.28, h * 0.3, w * 0.44, h * 0.04);
  }, { wrap: false });
}
function deckTexture() {
  return canvasTexture(320, 320, (g, w, h) => {
    const rand = rng(4), k = w / 320;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#2E3B5C'); grd.addColorStop(1, P.slate);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    mottle(g, w, h, rand, [P.slateLight, P.slateDark, '#3A4E7A', '#5A5A9A'], 30, [w * 0.05, w * 0.2], [0.06, 0.18]);
    brush(g, w, h, rand, ['#6E88BC', '#8A9CD0', P.slateDark, '#2A2A54'], 70, w * 0.18, w * 0.03, [0.05, 0.14], -0.2);
    crackle(g, w, h, rand, { cells: 8, color: P.slateDark, alpha: 0.08, grain: 4 });
    for (const t of [0, 0.5]) {
      g.strokeStyle = rgba(P.ink, 0.9); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(t * w + 1.5 * k, 0); g.lineTo(t * w + 1.5 * k, h); g.moveTo(0, t * h + 1.5 * k); g.lineTo(w, t * h + 1.5 * k); g.stroke();
      g.strokeStyle = 'rgba(150,175,230,0.35)'; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(t * w + 4 * k, 0); g.lineTo(t * w + 4 * k, h); g.moveTo(0, t * h + 4 * k); g.lineTo(w, t * h + 4 * k); g.stroke();
    }
    for (const x of [0.06, 0.44, 0.56, 0.94]) for (const y of [0.06, 0.44, 0.56, 0.94]) rivet(g, x * w, y * h, 2.6 * k, '#4A5A86', '#B8C8F0');
  });
}
function ceilingTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const rand = rng(5);
    g.fillStyle = '#2E2852'; g.fillRect(0, 0, w, h);
    mottle(g, w, h, rand, ['#40396E', '#1E1A3A'], 14, [10, 40], [0.08, 0.2]);
    g.strokeStyle = rgba(P.ink, 0.9); g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  });
}
function frameTexture() {
  return canvasTexture(128, 64, (g, w, h) => {
    const rand = rng(6);
    violetGround(g, w, h, rand, '#7A6FAC', '#5E5490');
    g.fillStyle = 'rgba(225,218,255,0.45)'; g.fillRect(0, 2, w, 3);
    g.fillStyle = 'rgba(16,10,40,0.55)'; g.fillRect(0, h - 6, w, 5);
    for (let x = 16; x < w; x += 32) rivet(g, x, h / 2, 3.2, '#8E84BC');
  });
}
function orangeTexture() {
  return canvasTexture(256, 80, (g, w, h) => {
    const rand = rng(9);
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#F5AE40'); grd.addColorStop(1, '#D9842A');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    mottle(g, w, h, rand, [P.orangeLight, P.orangeDark, '#F0B050'], 24, [8, 40], [0.08, 0.22]);
    brush(g, w, h, rand, [P.orangeLight, '#FFE0A0', P.orangeDark], 40, 30, 4, [0.06, 0.16], -0.3);
    for (let i = 0; i < 14; i += 1) { const x = rand() * w, y = rand() < 0.5 ? rand() * 8 : h - rand() * 8; g.fillStyle = 'rgba(110,100,150,0.55)'; g.beginPath(); g.ellipse(x, y, 4 + rand() * 9, 1.5 + rand() * 2.5, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = P.ink; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    for (let x = 14; x < w; x += 28) { rivet(g, x, 11, 4, '#E8A040', '#FFF0C8'); rivet(g, x, h - 11, 4, '#E8A040', '#FFF0C8'); }
  });
}
function consoleTexture() {
  return canvasTexture(192, 256, (g, w, h) => {
    const rand = rng(7), k = w / 192;
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#F5AE40'); grd.addColorStop(1, '#D57E26');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    mottle(g, w, h, rand, [P.orangeLight, P.orangeDark], 20, [10, 50], [0.08, 0.2]);
    brush(g, w, h, rand, [P.orangeLight, P.orangeDark], 30, 40, 5, [0.06, 0.14], -0.3);
    const band = w * 0.13;
    for (const x of [0, w - band]) { g.fillStyle = '#5A5288'; g.fillRect(x, 0, band, h); g.fillStyle = 'rgba(225,218,255,0.35)'; g.fillRect(x + 2 * k, 0, 2 * k, h); }
    g.fillStyle = '#5A5288'; g.fillRect(0, 0, w, h * 0.06); g.fillRect(0, h * 0.94, w, h * 0.06);
    for (const x of [band / 2, w - band / 2]) for (let y = 20 * k; y < h; y += 34 * k) rivet(g, x, y, 4 * k, '#8E84BC');
    for (let i = 0; i < 4; i += 1) slot(g, w * 0.3 + i * w * 0.11, h * 0.8, w * 0.06, h * 0.1, k);
    g.strokeStyle = P.ink; g.lineWidth = 3.5 * k; g.strokeRect(1.75 * k, 1.75 * k, w - 3.5 * k, h - 3.5 * k);
  }, { wrap: false });
}
function steelTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const rand = rng(8);
    violetGround(g, w, h, rand, '#9E98C4', '#7E78A8');
    g.strokeStyle = P.ink; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    for (const t of [10, 64, 118]) { rivet(g, t, 10, 3.2, '#9890C0'); rivet(g, t, h - 10, 3.2, '#9890C0'); rivet(g, 10, t, 3.2, '#9890C0'); rivet(g, w - 10, t, 3.2, '#9890C0'); }
  });
}
function trimTexture() {
  return canvasTexture(128, 32, (g, w, h) => {
    const rand = rng(10);
    violetGround(g, w, h, rand, '#8A80B6', '#6A6098');
    g.fillStyle = '#EE9E30'; g.fillRect(0, 3, w, h * 0.32);
    g.fillStyle = 'rgba(255,230,170,0.5)'; g.fillRect(0, 3, w, 2);
    g.strokeStyle = P.ink; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.beginPath(); g.moveTo(0, 3 + h * 0.32); g.lineTo(w, 3 + h * 0.32); g.stroke();
    for (let x = 12; x < w; x += 24) rivet(g, x, h * 0.7, 2.4, '#9890C0');
  });
}
function hazard(w, h, stripe, seed) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed);
    g.fillStyle = '#F0A830'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2E2848';
    const band = stripe * 0.6;
    for (let x = -h; x < w + h; x += stripe * 2) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + band, 0); g.lineTo(x + band, h); g.closePath(); g.fill(); }
    mottle(g, w, h, rand, [P.orangeDark, '#FFFFFF'], 30, [h * 0.08, h * 0.5], [0.05, 0.16]);
    g.strokeStyle = P.ink; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
}
// A stop's number plate, and the seven in one atlas.
function numberPlate(n) {
  return canvasTexture(128, 96, (g, w, h) => {
    const rand = rng(100 + n);
    g.save(); g.scale(w / 256, h / 192); w = 256; h = 192;
    g.fillStyle = P.ink; rrect(g, 0, 0, w, h, 22); g.fill();
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#F6EAD2'); grd.addColorStop(1, '#D9C29C');
    g.fillStyle = grd; rrect(g, 10, 10, w - 20, h - 20, 15); g.fill();
    g.save(); rrect(g, 10, 10, w - 20, h - 20, 15); g.clip();
    mottle(g, w, h, rand, [P.creamDark, '#8A6A48', '#FFFFFF'], 40, [10, 60], [0.05, 0.18]);
    g.restore();
    g.strokeStyle = rgba(P.ink, 0.55); g.lineWidth = 2; rrect(g, 18, 18, w - 36, h - 36, 10); g.stroke();
    for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) rivet(g, x, y, 7, '#B89070', '#FFF0D8');
    g.fillStyle = P.ink; g.font = '900 128px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), w / 2, h / 2 + 8);
    g.restore();
  }, { wrap: false });
}
function plateAtlas() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 144;
  const g = c.getContext('2d'); g.fillStyle = P.ink; g.fillRect(0, 0, 384, 144);
  for (let n = 1; n <= 7; n += 1) g.drawImage(numberPlate(n).image, ((n - 1) % 4) * 96, Math.floor((n - 1) / 4) * 72, 96, 72);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const atlasCell = n => [((n - 1) % 4) / 4, 1 - (Math.floor((n - 1) / 4) + 1) / 2, 1 / 4, 1 / 2];
// Cream crate planks; `icon` draws the food bowl in ink on the face.
function cratePlanks({ w = 512, h = 384, planks = 4, icon = false, dark = false, seed }) {
  return canvasTexture(w, h, (g) => {
    const rand = rng(seed);
    g.fillStyle = dark ? '#B7A386' : P.cream; g.fillRect(0, 0, w, h);
    mottle(g, w, h, rand, [P.creamDark, '#FFFFFF', '#C8B08A'], 50, [20, 120], [0.06, 0.22]);
    g.strokeStyle = rgba('#8A6A48', 0.35); g.lineWidth = 1;
    for (let i = 0; i < 70; i += 1) { const y = rand() * h, x = rand() * w; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 40, y + (rand() - 0.5) * 6, x + 90, y + (rand() - 0.5) * 6, x + 140, y); g.stroke(); }
    g.strokeStyle = rgba(P.ink, 0.7); g.lineWidth = 3;
    for (let i = 1; i < planks; i += 1) { const y = (i * h) / planks; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = P.ink; g.lineWidth = Math.max(4, w / 64); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
    const grd = g.createLinearGradient(0, h * 0.6, 0, h); grd.addColorStop(0, 'rgba(90,60,30,0)'); grd.addColorStop(1, 'rgba(90,60,30,0.28)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    if (icon) {
      const cx = w / 2, cy = h * 0.54, R = h * 0.2;
      g.fillStyle = P.ink;
      g.beginPath(); g.moveTo(cx - R * 1.25, cy - R * 0.15); g.lineTo(cx + R * 1.25, cy - R * 0.15); g.quadraticCurveTo(cx + R * 1.15, cy + R * 1.05, cx, cy + R * 1.05); g.quadraticCurveTo(cx - R * 1.15, cy + R * 1.05, cx - R * 1.25, cy - R * 0.15); g.fill();
      g.fillRect(cx - R * 0.45, cy + R * 1.05, R * 0.9, R * 0.16);
      g.lineWidth = R * 0.16; g.lineCap = 'round'; g.strokeStyle = P.ink;
      g.beginPath(); g.moveTo(cx + R * 0.15, cy - R * 0.35); g.lineTo(cx + R * 0.95, cy - R * 1.2); g.stroke();
      g.beginPath(); g.ellipse(cx + R * 0.02, cy - R * 0.2, R * 0.2, R * 0.12, -0.8, 0, Math.PI * 2); g.fill();
    }
  });
}
// The view through the end window: a plane 8.4 m wide and 7.6 m tall seen from inside, its right-hand side the viewer's
// right.
function spaceTexture() {
  return canvasTexture(320, 290, (g, w, h) => {
    const rand = rng(91);
    const sky = g.createLinearGradient(0, 0, w, h); sky.addColorStop(0, '#070A1E'); sky.addColorStop(0.6, '#0C1030'); sky.addColorStop(1, '#060818');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    mottle(g, w * 0.6, h * 0.55, rand, ['#5A2C8A', '#2A3A9A', '#8A3A8A'], 30, [14, 60], [0.06, 0.2]);
    for (let i = 0; i < 380; i += 1) { const x = rand() * w, y = rand() * h, r = rand() < 0.93 ? 0.3 + rand() * 0.6 : 0.9 + rand() * 0.8; g.fillStyle = `rgba(230,${235 + rand() * 20 | 0},255,${0.4 + rand() * 0.6})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 7; i += 1) { const x = rand() * w * 0.6, y = rand() * h * 0.6, r = 3 + rand() * 4, s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, 'rgba(255,255,255,0.95)'); s.addColorStop(1, 'rgba(170,190,255,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const px = w * 0.774, py = h * 0.842, pr = h * 0.553;
    const ring = (front) => { g.save(); g.translate(px, py); g.rotate(-0.42); g.scale(1, 0.17); g.beginPath(); g.arc(0, 0, pr * 1.55, front ? 0.05 : Math.PI, front ? Math.PI - 0.05 : Math.PI * 2); g.lineWidth = pr * 0.05; g.strokeStyle = 'rgba(255,170,70,0.5)'; g.stroke(); g.lineWidth = pr * 0.018; g.strokeStyle = 'rgba(255,215,150,0.95)'; g.stroke(); g.restore(); };
    ring(false);
    const atm = g.createRadialGradient(px, py, pr * 0.95, px, py, pr * 1.12); atm.addColorStop(0, 'rgba(120,220,255,0.55)'); atm.addColorStop(1, 'rgba(120,220,255,0)');
    g.fillStyle = atm; g.beginPath(); g.arc(px, py, pr * 1.12, 0, Math.PI * 2); g.fill();
    const body = g.createRadialGradient(px - pr * 0.35, py - pr * 0.45, pr * 0.1, px, py, pr);
    body.addColorStop(0, '#8FE0FF'); body.addColorStop(0.45, '#3A9AD8'); body.addColorStop(0.85, '#1A4A8A'); body.addColorStop(1, '#0E2450');
    g.fillStyle = body; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.clip();
    for (let i = 0; i < 26; i += 1) {
      const cx = px + (rand() - 0.5) * pr * 1.8, cy = py - pr + rand() * pr * 0.9, rx = 18 + rand() * 40, ry = 3 + rand() * 6;
      g.fillStyle = `rgba(240,250,255,${0.25 + rand() * 0.4})`; g.beginPath(); g.ellipse(cx, cy, rx, ry, -0.35 + (rand() - 0.5) * 0.3, 0, Math.PI * 2); g.fill();
    }
    const night = g.createLinearGradient(px - pr * 0.2, py - pr * 0.8, px + pr * 0.6, py + pr * 0.2); night.addColorStop(0, 'rgba(6,10,30,0)'); night.addColorStop(0.55, 'rgba(6,10,30,0.4)'); night.addColorStop(1, 'rgba(6,10,30,0.85)');
    g.fillStyle = night; g.fillRect(px - pr, py - pr, 2 * pr, 2 * pr); g.restore();
    g.strokeStyle = 'rgba(170,235,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, pr, -Math.PI * 0.98, -Math.PI * 0.52); g.stroke();
    ring(true);
  }, { wrap: false });
}
function ventTexture() {
  return canvasTexture(128, 64, (g, w, h) => { slats(g, 2, 2, w - 4, h - 4, 1, 7); }, { wrap: false });
}
function lightPanelTexture() {
  return canvasTexture(64, 32, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.55); grd.addColorStop(0, '#FFFBF0'); grd.addColorStop(0.7, '#FFEFD0'); grd.addColorStop(1, '#F4C88A');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1E1838'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
  }, { wrap: false });
}
function haloTexture() {
  return canvasTexture(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.4)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  }, { wrap: false });
}
function shaftTexture() {
  return canvasTexture(32, 64, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const u = (x + 0.5) / w - 0.5, v = (y + 0.5) / h, a = Math.max(0, 1 - (2 * u) ** 2) ** 1.2 * Math.sin(Math.PI * v) ** 0.8, k = (y * w + x) * 4;
      img.data[k] = 255; img.data[k + 1] = 255; img.data[k + 2] = 255; img.data[k + 3] = Math.round(255 * a);
    }
    g.putImageData(img, 0, 0);
  }, { wrap: false });
}
function sheenTexture() {
  return canvasTexture(64, 128, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const u = (x + 0.5) / w - 0.5, v = (y + 0.5) / h, a = Math.max(0, 1 - (2 * u) ** 2) ** 1.5 * (1 - v) ** 1.6, k = (y * w + x) * 4;
      img.data[k] = 255; img.data[k + 1] = 255; img.data[k + 2] = 255; img.data[k + 3] = Math.round(255 * a);
    }
    g.putImageData(img, 0, 0);
  }, { wrap: false });
}
function glintTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (const [x, wd, a] of [[30, 14, 0.5], [52, 5, 0.35], [92, 22, 0.25]]) { g.fillStyle = `rgba(200,225,255,${a})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + wd, 0); g.lineTo(x + wd - 60, h); g.lineTo(x - 60, h); g.closePath(); g.fill(); }
  }, { wrap: false });
}
function sleeveTexture() {
  return canvasTexture(32, 64, (g, w, h) => {
    g.fillStyle = '#E6D6B8'; g.fillRect(0, 0, w, h);
    for (const y of [0.2, 0.42, 0.64]) { g.fillStyle = '#B8A07E'; g.fillRect(0, y * h, w, h * 0.06); g.fillStyle = 'rgba(255,250,235,0.6)'; g.fillRect(0, y * h + h * 0.06, w, 1.5); }
  });
}
// ── The consoles' screens, gauges, panels and the cab's walls ──
function screenTexture(seed, trace = '#7CF4FF') {
  return canvasTexture(128, 80, (g, w, h) => {
    const rand = rng(seed);
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#0F4656'); grd.addColorStop(1, '#062430');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,225,255,0.16)'; g.lineWidth = 1;
    for (let x = 8; x < w; x += 12) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, h - 4); g.stroke(); }
    for (let y = 8; y < h; y += 12) { g.beginPath(); g.moveTo(4, y); g.lineTo(w - 4, y); g.stroke(); }
    g.strokeStyle = trace; g.lineWidth = 2.4; g.beginPath();
    for (let x = 6; x <= w - 40; x += 4) { const y = h * 0.58 + Math.sin(x * 0.08 + seed) * h * 0.15 + (rand() - 0.5) * 5; if (x === 6) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    for (let i = 0; i < 5; i += 1) { const bh = h * (0.15 + rand() * 0.45); g.fillStyle = i === 3 ? '#FFB040' : '#45D6F4'; g.fillRect(w - 33 + i * 6, h - 9 - bh, 4, bh); }
    g.fillStyle = '#C8FAFF'; for (let i = 0; i < 3; i += 1) { g.fillRect(8 + i * 10, 8, 7, 2); g.fillRect(8 + i * 10, 8, 2, 11); g.fillRect(13 + i * 10, 8, 2, 11); g.fillRect(8 + i * 10, 17, 7, 2); }
    g.fillStyle = 'rgba(200,250,255,0.08)'; g.fillRect(0, 0, w, h * 0.35);
    g.strokeStyle = 'rgba(160,240,255,0.7)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }, { wrap: false, ...CLOSE });
}
function gaugeTexture(needle = 1.35) {
  return canvasTexture(96, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = w * 0.47;
    g.fillStyle = '#2A2448'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    const face = g.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.1, cx, cy, r * 0.8); face.addColorStop(0, '#F4FBFF'); face.addColorStop(1, '#BFE6F2');
    g.fillStyle = face; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, Math.PI * 2); g.fill();
    const arc = (a0, a1, col) => { g.strokeStyle = col; g.lineWidth = r * 0.13; g.beginPath(); g.arc(cx, cy, r * 0.64, a0, a1); g.stroke(); };
    arc(Math.PI * 0.75, Math.PI * 1.6, '#30B888'); arc(Math.PI * 1.6, Math.PI * 1.95, '#F0A830'); arc(Math.PI * 1.95, Math.PI * 2.25, '#E04848');
    g.strokeStyle = '#1A1430'; g.lineWidth = 2;
    for (let i = 0; i <= 10; i += 1) { const a = Math.PI * 0.75 + (i * Math.PI * 1.5) / 10; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.48); g.lineTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74); g.stroke(); }
    const a = Math.PI * needle; g.strokeStyle = '#D83838'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7); g.stroke();
    g.fillStyle = '#1A1430'; g.beginPath(); g.arc(cx, cy, r * 0.11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = P.ink; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, Math.PI * 2); g.stroke();
  }, { wrap: false, ...CLOSE_HALF });
}
function deskPanelTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const rand = rng(21);
    violetGround(g, w, h, rand, '#6C64A0', '#564E86');
    inset(g, 9, 9, w - 18, h - 18, 7, 1, 'rgba(20,14,52,0.22)');
    g.strokeStyle = rgba(P.ink, 0.75); g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, 12); g.lineTo(w / 2, h - 12); g.stroke();
    for (const t of [5, w - 5]) for (const u of [5, w / 2, w - 5]) { rivet(g, t, u, 2.4, '#9A90C8'); rivet(g, u, t, 2.4, '#9A90C8'); }
    for (let i = 0; i < 4; i += 1) for (const y of [h * 0.3, h * 0.7]) { g.fillStyle = 'rgba(14,10,34,0.75)'; g.beginPath(); g.arc(w * 0.18 + i * 10, y, 3.2, 0, Math.PI * 2); g.fill(); }
  }, CLOSE_HALF);
}
function panelTopTexture() {
  return canvasTexture(320, 160, (g, w, h) => {
    const rand = rng(31), k = w / 320;
    violetGround(g, w, h, rand, '#5E5694', '#4A4280');
    inset(g, 12 * k, 12 * k, w - 24 * k, h - 24 * k, 10 * k, k, 'rgba(18,12,48,0.28)');
    g.strokeStyle = rgba(P.ink, 0.7); g.lineWidth = 2 * k; g.beginPath(); g.moveTo(w * 0.52, 16 * k); g.lineTo(w * 0.52, h - 16 * k); g.stroke();
    for (let x = 8 * k; x < w; x += 22 * k) { rivet(g, x, 6 * k, 2.6 * k, '#9A90C8'); rivet(g, x, h - 6 * k, 2.6 * k, '#9A90C8'); }
    for (const y of [h * 0.35, h * 0.65]) { rivet(g, 6 * k, y, 2.6 * k, '#9A90C8'); rivet(g, w - 6 * k, y, 2.6 * k, '#9A90C8'); }
    for (let i = 0; i < 5; i += 1) { g.fillStyle = 'rgba(12,8,30,0.8)'; rrect(g, w * 0.58 + i * 18 * k, h * 0.72, 12 * k, 12 * k, 3 * k); g.fill(); g.fillStyle = 'rgba(200,190,240,0.5)'; g.fillRect(w * 0.58 + i * 18 * k, h * 0.72 + 15 * k, 12 * k, 3 * k); }
    g.fillStyle = 'rgba(200,190,240,0.4)'; for (let i = 0; i < 3; i += 1) g.fillRect(w * 0.08, h * (0.25 + i * 0.12), w * (0.12 - i * 0.03), 3 * k);
    g.strokeStyle = 'rgba(240,168,48,0.85)'; g.lineWidth = 2.5 * k; rrect(g, w * 0.06, h * 0.56, w * 0.2, h * 0.3, 6 * k); g.stroke();
  }, { wrap: false });
}
function stopScreenTexture() {
  return canvasTexture(160, 96, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#0F4656'); grd.addColorStop(1, '#062430'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,225,255,0.15)'; g.lineWidth = 1; for (let x = 8; x < w; x += 12) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, h - 4); g.stroke(); }
    for (let i = 0; i < 7; i += 1) { g.fillStyle = i === 5 ? '#FFB040' : i === 6 ? '#E86060' : '#45D6F4'; g.globalAlpha = i === 5 ? 1 : 0.7; g.fillRect(10 + i * 20, h * 0.62, 15, 14); }
    g.globalAlpha = 1; g.strokeStyle = '#7CF4FF'; g.lineWidth = 2.2; g.beginPath(); for (let x = 8; x < w - 8; x += 4) { const y = h * 0.32 + Math.sin(x * 0.07) * h * 0.12; if (x === 8) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    g.fillStyle = 'rgba(200,250,255,0.08)'; g.fillRect(0, 0, w, h * 0.3);
    g.strokeStyle = 'rgba(160,240,255,0.7)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }, { wrap: false, ...CLOSE });
}
function cabWallTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const rand = rng(23);
    violetGround(g, w, h, rand, '#776FA8', '#5E5690');
    inset(g, 6, 6, w - 12, h * 0.5 - 9, 6, 1, 'rgba(24,16,60,0.14)'); inset(g, 6, h * 0.5 + 3, w - 12, h * 0.5 - 9, 6, 1, 'rgba(24,16,60,0.14)');
    g.strokeStyle = rgba(P.ink, 0.85); g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    for (let x = 10; x < w; x += 18) { rivet(g, x, 4, 2.2, '#9A90C8'); rivet(g, x, h * 0.5 - 1, 2.2, '#9A90C8'); }
    slats(g, w * 0.62, h * 0.78, w * 0.26, h * 0.12, 1, 4);
  });
}
function ropeTexture() {
  return canvasTexture(64, 128, (g, w, h) => {
    g.fillStyle = '#2E2850'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) { const s = g.createLinearGradient(0, y, 0, y + 7); s.addColorStop(0, '#E2C08A'); s.addColorStop(0.5, '#B88E58'); s.addColorStop(1, '#6E5030'); g.fillStyle = s; g.fillRect(0, y + 1, w, 6); }
    g.strokeStyle = rgba(P.ink, 0.6); g.lineWidth = 1; for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); }
  });
}
// A box's UVs in metres (tile, offset), so a texture keeps its scale across parts of any size.
function boxUV(mesh, tile, offset = [0, 0]) {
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
const _m3 = new THREE.Matrix3(), _v = new THREE.Vector3();
// Many parts as one geometry (one draw call): each part's geometry placed by its matrix; `cell` maps its UVs into an
// atlas cell.
function merge(parts) {
  let nv = 0, ni = 0;
  for (const { geometry: g } of parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const { geometry: g, matrix, cell = null } of parts) {
    _m3.getNormalMatrix(matrix);
    const Pp = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < Pp.count; i += 1) {
      _v.fromBufferAttribute(Pp, i).applyMatrix4(matrix); pos[(ov + i) * 3] = _v.x; pos[(ov + i) * 3 + 1] = _v.y; pos[(ov + i) * 3 + 2] = _v.z;
      _v.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize(); nor[(ov + i) * 3] = _v.x; nor[(ov + i) * 3 + 1] = _v.y; nor[(ov + i) * 3 + 2] = _v.z;
      if (U) { uv[(ov + i) * 2] = cell ? cell[0] + U.getX(i) * cell[2] : U.getX(i); uv[(ov + i) * 2 + 1] = cell ? cell[1] + U.getY(i) * cell[3] : U.getY(i); }
    }
    if (g.index) for (let k = 0; k < g.index.count; k += 1) idx[oi + k] = g.index.getX(k) + ov;
    else for (let k = 0; k < Pp.count; k += 1) idx[oi + k] = ov + k;
    ov += Pp.count; oi += g.index ? g.index.count : Pp.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}
// The ink of merged boxes or cylinders: each a fixed `t` metres larger about its own centre (one draw call for them
// all).
function mergedInk(parts, t) {
  return merge(parts.map(({ geometry: g, matrix, scale = [1, 1, 1] }) => {
    const p = g.parameters, cyl = g.type === 'CylinderGeometry', d = cyl ? 2 * Math.max(p.radiusTop, p.radiusBottom) : 0;
    const k = cyl ? [1 + 2 * t / (d * scale[0]), 1 + 2 * t / (p.height * scale[1]), 1 + 2 * t / (d * scale[2])]
      : [1 + 2 * t / (p.width * scale[0]), 1 + 2 * t / (p.height * scale[1]), 1 + 2 * t / (p.depth * scale[2])];
    return { geometry: g, matrix: matrix.clone().multiply(new THREE.Matrix4().makeScale(...k)) };
  }));
}
// A rectangle's outline with rounded corners (upper radius r, lower rb), as points.
function roundedPath(x0, x1, y0, y1, r, rb, n = 6, closed = true) {
  const pts = [], arc = (cx, cy, rad, a0, a1, m) => { for (let i = 0; i <= m; i += 1) { const a = a0 + (a1 - a0) * i / m; pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); } };
  arc(x1 - rb, y0 + rb, rb, -Math.PI / 2, 0, Math.max(2, n >> 1));
  arc(x1 - r, y1 - r, r, 0, Math.PI / 2, n);
  arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, n);
  arc(x0 + rb, y0 + rb, rb, Math.PI, Math.PI * 1.5, Math.max(2, n >> 1));
  if (closed) pts.push(pts[0]);
  return pts;
}
// Paints the room in `scene` (food-room3d's room.mjs calls paint, cab and seat once, and prepare before each view).
export function createPainter({ scene, renderer, L }) {
  // ── Textures, drawn once (about 5 MB with their mipmaps) ──
  const T = {
    wall: wallPanel({ seed: 1 }), cabinet: cabinetTexture(), locker: lockerTexture(), deck: deckTexture(), ceiling: ceilingTexture(),
    frame: frameTexture(), orange: orangeTexture(), console: consoleTexture(), steel: steelTexture(), trim: trimTexture(),
    hazardLong: hazard(256, 48, 16, 10), hazardSquare: hazard(64, 64, 12, 11),
    crateFront: cratePlanks({ w: 384, h: 288, icon: true, seed: 14 }), crateSide: cratePlanks({ w: 192, h: 144, seed: 15 }), crateTop: cratePlanks({ w: 192, h: 168, planks: 5, seed: 16 }), crateBottom: cratePlanks({ w: 192, h: 144, dark: true, seed: 17 }),
    space: spaceTexture(), plates: plateAtlas(), vent: ventTexture(), lightPanel: lightPanelTexture(), halo: haloTexture(), shaft: shaftTexture(),
    sheen: sheenTexture(), glint: glintTexture(), sleeve: sleeveTexture(),
    screenA: screenTexture(3), screenB: screenTexture(8, '#FFC870'), gauge: gaugeTexture(), gaugeB: gaugeTexture(1.85), deskPanel: deskPanelTexture(),
    cabWall: cabWallTexture(), rope: ropeTexture(), panelTop: panelTopTexture(), stopScreen: stopScreenTexture(),
  };
  const numbers = new Map(), numberTex = n => { if (!numbers.has(n)) numbers.set(n, numberPlate(n)); return numbers.get(n); };
  // ── Materials ──
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.08, ...o });
  const glow = (map, color, opacity = 1) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const ink = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.ink), side: THREE.BackSide });
  const inkFor = planes => planes?.length ? new THREE.MeshBasicMaterial({ color: new THREE.Color(P.ink), side: THREE.BackSide, clippingPlanes: planes }) : ink;
  const M = {
    deck: std({ map: T.deck, roughness: 0.2, metalness: 0.22 }),
    wall: std({ map: T.wall }), end: std({ map: T.wall, color: new THREE.Color('#DCD6F0') }), corner: std({ map: T.wall, color: new THREE.Color('#CCC4EA'), roughness: 0.5 }),
    ceiling: std({ map: T.ceiling, roughness: 0.8 }), frame: std({ map: T.frame, roughness: 0.45 }),
    cabinet: std({ map: T.cabinet, roughness: 0.5 }), locker: std({ map: T.locker, roughness: 0.5 }),
    orange: std({ map: T.orange, roughness: 0.45, metalness: 0.2 }), console: std({ map: T.console, roughness: 0.5, metalness: 0.2 }),
    steel: std({ map: T.steel, roughness: 0.45 }), trim: std({ map: T.trim, roughness: 0.45 }),
    hazardLong: std({ map: T.hazardLong, roughness: 0.55 }), hazardSquare: std({ map: T.hazardSquare, roughness: 0.55 }),
    iron: std({ color: new THREE.Color('#3A3560'), roughness: 0.45, metalness: 0.2 }),
    copper: std({ color: new THREE.Color(P.copper), roughness: 0.32, metalness: 0.3 }),
    clamp: std({ color: new THREE.Color(P.clamp), roughness: 0.4, metalness: 0.3 }),
    conduit: std({ color: new THREE.Color('#4A4680'), roughness: 0.45, metalness: 0.2 }),
    handle: std({ color: new THREE.Color('#C4BCE4'), roughness: 0.3, metalness: 0.3 }),
    amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(P.amber) }),
    lightPanel: new THREE.MeshBasicMaterial({ map: T.lightPanel }),
    halo: glow(T.halo, '#FFE2B8', 0.55),
    amberHalo: glow(T.halo, '#FF9A30', 0.7),
    shaftCyan: glow(T.shaft, '#1C4A62'),
    bandCyan: glow(T.sheen, '#3A82B4'),
    sheen: glow(T.sheen, '#355E92'),
    pit: new THREE.MeshBasicMaterial({ color: new THREE.Color('#120E22') }),
    bars: std({ color: new THREE.Color('#3E3862'), roughness: 0.5, metalness: 0.2 }),
    plates: new THREE.MeshLambertMaterial({ map: T.plates }),
    plank: new THREE.MeshLambertMaterial({ map: T.crateSide }),
    crate: [T.crateSide, T.crateSide, T.crateTop, T.crateBottom, T.crateFront, T.crateFront].map(map => new THREE.MeshLambertMaterial({ map })),
    crateIron: std({ color: new THREE.Color('#2E2848'), roughness: 0.45, metalness: 0.25 }),
    rope: new THREE.MeshLambertMaterial({ color: new THREE.Color('#B89058') }),
    hook: new THREE.MeshBasicMaterial({ color: new THREE.Color('#141026') }),
    space: new THREE.MeshBasicMaterial({ map: T.space, fog: false }),
    glass: new THREE.MeshBasicMaterial({ map: T.glint, transparent: true, opacity: 0.2, depthWrite: false, fog: false }),
    vent: new THREE.MeshLambertMaterial({ map: T.vent }),
    guide: std({ color: new THREE.Color('#F09A2A'), emissive: new THREE.Color('#6A2E00'), roughness: 0.4, metalness: 0.1 }),
    windowGlass: std({ color: new THREE.Color('#2A3458'), emissive: new THREE.Color('#141E3C'), roughness: 0.12, metalness: 0.6 }),
    cabLight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFE6C0') }),
    knob: std({ color: new THREE.Color('#15121F'), roughness: 0.25, metalness: 0.4 }),
    tablet: std({ color: new THREE.Color('#1C2236'), emissive: new THREE.Color('#0E2A3A'), roughness: 0.2, metalness: 0.3 }),
    glove: std({ color: new THREE.Color('#7A3A22'), roughness: 0.6, metalness: 0.05 }),
    gloveHand: std({ color: new THREE.Color('#A2582E'), roughness: 0.55, metalness: 0.04 }), gloveCuff: std({ color: new THREE.Color('#5E2C18'), roughness: 0.6, metalness: 0.04 }),
    sleeve: std({ map: T.sleeve, roughness: 0.8, metalness: 0 }),
    deskTop: std({ map: T.deskPanel, roughness: 0.4, metalness: 0.25 }),
    screenA: new THREE.MeshBasicMaterial({ map: T.screenA, toneMapped: false }), screenB: new THREE.MeshBasicMaterial({ map: T.screenB, toneMapped: false }),
    gauge: new THREE.MeshBasicMaterial({ map: T.gauge, transparent: true, alphaTest: 0.5, toneMapped: false }),
    gaugeB: new THREE.MeshBasicMaterial({ map: T.gaugeB, transparent: true, alphaTest: 0.5, toneMapped: false }),
    screenGlow: glow(T.halo, '#3CCFF0', 0.4),
    knobRed: std({ color: new THREE.Color('#D8383C'), emissive: new THREE.Color('#3A0608'), roughness: 0.3, metalness: 0.2 }),
    knobYellow: std({ color: new THREE.Color('#F2B232'), emissive: new THREE.Color('#3A2404'), roughness: 0.3, metalness: 0.2 }),
    ledRed: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF5A4A'), toneMapped: false }),
    ledGreen: new THREE.MeshBasicMaterial({ color: new THREE.Color('#5AF0A0'), toneMapped: false }),
    ledAmber: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFC050'), toneMapped: false }),
    cable: std({ color: new THREE.Color('#2C2650'), roughness: 0.5, metalness: 0.1 }),
    cabWall: std({ map: T.cabWall, roughness: 0.5, metalness: 0.15 }),
    drum: std({ map: T.rope, roughness: 0.6, metalness: 0.05 }),
    wheel: std({ color: new THREE.Color('#2A2446'), roughness: 0.35, metalness: 0.45 }),
    cabGlass: new THREE.MeshBasicMaterial({ map: T.glint, color: new THREE.Color('#BFE4FF'), transparent: true, opacity: 0.32, depthWrite: false }),
    panelTop: std({ map: T.panelTop, roughness: 0.4, metalness: 0.25 }),
    stopScreen: new THREE.MeshBasicMaterial({ map: T.stopScreen, toneMapped: false }),
    rubber: std({ color: new THREE.Color('#1E1A30'), roughness: 0.8, metalness: 0 }),
  };
  // A material's copy with the clipping planes of the part it replaces (the cab's roof), shared per plane set.
  const clipCache = new Map();
  const clippedCopy = (m, planes) => {
    if (!planes?.length) return m;
    const key = m.uuid + planes.map(p => p.normal.toArray().join(',') + p.constant).join('|');
    if (!clipCache.has(key)) { const c = m.clone(); c.clippingPlanes = planes; clipCache.set(key, c); }
    return clipCache.get(key);
  };
  // ── How the painter changes the room ──
  const hulls = [];
  const noHit = o => { o.traverse(x => { x.raycast = () => {}; }); return o; };
  function swap(mesh, painted) { mesh.material = painted; }
  function swapDepth(mesh, painted) { mesh.customDepthMaterial = painted; }
  function extra(obj, parent) { noHit(obj); obj.visible = true; parent.add(obj); return obj; }

  // A plain part the painted look replaces: moved to layer 1, which the cameras do not draw.
  function hide(obj) { obj.layers.set(1); }
  // Parts baked into one mesh (and one ink mesh) under `parent`; the plain parts hidden unless `hidePlain` is false.
  function bake(meshes, material, parent, { matrix = m => m.matrixWorld, ink: t = 0, hidePlain = true, order = 0 } = {}) {
    if (!meshes.length) return null;
    const parts = meshes.map(m => ({ geometry: m.geometry, matrix: matrix(m), scale: m.scale.toArray() }));
    const one = new THREE.Mesh(merge(parts), material); one.receiveShadow = true; one.renderOrder = order; extra(one, parent);
    if (t) { const h = new THREE.Mesh(mergedInk(parts, t), ink); h.renderOrder = -1; extra(h, parent); }
    if (hidePlain) for (const m of meshes) hide(m);
    return one;
  }
  // A new part: geometry placed in its parent's space, collected for a bake.
  const part = (geometry, [x, y, z], rot = null, scale = null) => {
    const m = new THREE.Mesh(geometry); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale); m.updateMatrix(); m.matrixWorld.copy(m.matrix); return m;
  };
  // The ink: the mesh's own shape, back faces only, a little larger; its width follows the viewer's distance (prepare).
  function inkLine(mesh, planes) {
    const p = mesh.geometry.parameters ?? {}, type = mesh.geometry.type;
    let dims;
    if (type === 'BoxGeometry') dims = [p.width, p.height, p.depth];
    else if (type === 'CylinderGeometry') dims = [2 * Math.max(p.radiusTop, p.radiusBottom), p.height, 2 * Math.max(p.radiusTop, p.radiusBottom)];
    else { mesh.geometry.computeBoundingSphere(); const d = 2 * mesh.geometry.boundingSphere.radius; dims = [d, d, d]; }
    const hull = new THREE.Mesh(mesh.geometry, inkFor(planes)); hull.userData.hull = true; hull.castShadow = false; hull.receiveShadow = false;
    hull.raycast = () => {}; hull.renderOrder = -1; mesh.add(hull);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    hulls.push({ hull, mesh, dims });
  }
  const S = new THREE.Vector3(), B = new THREE.Box3();
  // Before each view: each ink line about 1.6 px wide at its nearest point.
  function prepare(camera) {
    const px = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.max(1, camera.userData.pxHeight ?? 700);
    for (const { hull, mesh, dims } of hulls) {
      if (!mesh.parent) continue;
      B.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      const d = Math.max(0.35, B.distanceToPoint(camera.position)), t = Math.min(0.06, 1.6 * px * d);
      mesh.getWorldScale(S);
      hull.scale.set(1 + 2 * t / Math.max(1e-3, dims[0] * S.x), 1 + 2 * t / Math.max(1e-3, dims[1] * S.y), 1 + 2 * t / Math.max(1e-3, dims[2] * S.z));
    }
  }
  // ── The corridor's shape: rounded bulkheads. RIG raises the ceiling and the upper fittings with the crane ──
  const W = L.room.wallX, Hc = L.room.ceilingY, [zA, zB] = L.room.endZ, len = zA - zB, zMid = (zA + zB) / 2;
  const RIG = L.rig ?? 0;
  const R = 1.0, RB = 0.35;
  const MID = [0, 2.9];
  // A straight piece from (ax, ay) to (bx, by) across the corridor, `t` thick, `d` long along the rail, centred at z,
  // pushed `inset` toward the corridor's middle.
  const piece = (ax, ay, bx, by, z, t, d, inset = 0, mid = MID) => {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    const cx = (ax + bx) / 2, cy = (ay + by) / 2, sgn = Math.sign((mid[0] - cx) * nx + (mid[1] - cy) * ny) || 1;
    return part(new THREE.BoxGeometry(l + 0.004, t, d), [cx + sgn * nx * inset, cy + sgn * ny * inset, z], [0, 0, Math.atan2(dy, dx)]);
  };
  const corridor = roundedPath(-W, W, 0, Hc, R, RB, 6, false);
  const pieces = (pts, z, t, d, inset = 0, mid = MID) => pts.slice(0, -1).map((p, i) => piece(p[0], p[1], pts[i + 1][0], pts[i + 1][1], z, t, d, inset, mid));
  // The room's lamps, ribs and cross beams give way to light panels in the bays' upper corners; orange guide lines run
  // along the crate's path on the deck.
  function room(root) {
    root.traverse(o => { if (o.name === 'wall lamp' || o.name === 'rib' || o.name === 'cross beam') hide(o); });
    for (const x of [-0.98, 0.98]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 18.6), M.guide); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.004, -6.75); m.receiveShadow = true;
      extra(m, scene);
    }
    spaceship();
  }
  // The bay's fittings: curved corner panels, arches, light panels with their halos, cabinets, lockers, copper pipes
  // with clamps and amber lights, conduits, vents, the end window and its light.
  function spaceship() {
    const corners = [], ups = corridor.filter(([x, y]) => y > Hc - R - 0.01), lows = corridor.filter(([x, y]) => y < RB + 0.01);
    for (const run of [ups.filter(p => p[0] > 0), ups.filter(p => p[0] < 0), lows.filter(p => p[0] > 0), lows.filter(p => p[0] < 0)]) corners.push(...pieces(run, zMid, 0.05, len, 0.025));
    for (const m of corners) boxUV(m, [1.15, 1.15]);
    bake(corners, M.corner, scene, { hidePlain: false });
    const arches = [], ribsZ = [];
    for (let z = 2.25; z > zB + 0.2; z -= 2.3) ribsZ.push(z);
    for (const z of [...ribsZ, zB + 0.14]) arches.push(...pieces(corridor, z, 0.36, 0.24));
    for (const m of arches) boxUV(m, [1.2, 0.3]);
    bake(arches, M.frame, scene, { ink: 0.014, hidePlain: false });
    const lights = [], lightFrames = [], halos = [], cabinets = [], lockers = [], handles = [], ambers = [], amberGlows = [];
    const pipes = [], clamps = [], conduits = [];
    const mid45 = (s) => { const c = [s * (W - R), Hc - R], a = s > 0 ? Math.PI / 4 : Math.PI * 3 / 4; return { p: [c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)], t: [-Math.sin(a), Math.cos(a)] }; };
    ribsZ.forEach((z0, k) => {
      const zc = z0 - 1.15;
      for (const s of [-1, 1]) {
        const { p, t } = mid45(s), ax = p[0] - t[0] * 0.2, ay = p[1] - t[1] * 0.2, bx = p[0] + t[0] * 0.2, by = p[1] + t[1] * 0.2;
        lightFrames.push(piece(ax - t[0] * 0.06, ay - t[1] * 0.06, bx + t[0] * 0.06, by + t[1] * 0.06, zc, 0.06, 1.25, 0.05));
        lights.push(piece(ax, ay, bx, by, zc, 0.03, 1.1, 0.085));
        halos.push(piece(ax - t[0] * 0.35, ay - t[1] * 0.35, bx + t[0] * 0.35, by + t[1] * 0.35, zc, 0.002, 2.1, 0.1));
        const x = s * W;
        cabinets.push(part(new THREE.BoxGeometry(0.08, 1.55, 1.7), [x - s * 0.06, 3.55 + RIG, zc]));
        for (const dz of [-0.42, 0.42]) {
          lockers.push(part(new THREE.BoxGeometry(0.07, 1.5, 0.78), [x - s * 0.065, 1.2, zc + dz]));
          handles.push(part(new THREE.TorusGeometry(0.06, 0.012, 4, 6, Math.PI), [x - s * 0.1, 1.15, zc + dz + (dz < 0 ? 0.27 : -0.27)], [0, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2]));
        }
        ambers.push(part(new THREE.BoxGeometry(0.03, 0.05, 0.1), [x - s * 0.045, 2.08, zc - 0.62]));
        amberGlows.push(part(new THREE.PlaneGeometry(0.36, 0.36), [x - s * 0.07, 2.08, zc - 0.62], [0, -s * Math.PI / 2, 0]));
        ambers.push(part(new THREE.BoxGeometry(0.03, 0.05, 0.1), [x - s * 0.045, 0.5, z0 - 0.3]));
        if (k % 2 === 0) {
          pipes.push(part(new THREE.CylinderGeometry(0.04, 0.04, 4.4 + RIG, 8), [x - s * 0.09, 2.55 + RIG / 2, z0 - 0.26]));
          for (let y = 0.8; y <= 4.4 + RIG + 0.01; y += 1.2) clamps.push(part(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 6), [x - s * 0.09, y, z0 - 0.26]));
        }
      }
      for (const s of [-1, 1]) for (const dz of [0, -1.15]) for (const [y, rad] of [[2.3, 0.06], [2.46, 0.05]]) clamps.push(part(new THREE.CylinderGeometry(rad, rad, 0.06, 6), [s * (W - 0.09), y, z0 + dz - 0.3], [Math.PI / 2, 0, 0]));
      for (const x of [-1.75, 1.75]) conduits.push(part(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 6), [x, Hc - 0.11, z0 - 0.5], [Math.PI / 2, 0, 0]));
    });
    for (const s of [-1, 1]) for (const [y, rad] of [[2.3, 0.045], [2.46, 0.035]]) pipes.push(part(new THREE.CylinderGeometry(rad, rad, len, 8), [s * (W - 0.09), y, zMid], [Math.PI / 2, 0, 0]));
    const conduitRuns = [-1.75, 1.75].map(x => part(new THREE.CylinderGeometry(0.05, 0.05, len, 8), [x, Hc - 0.11, zMid], [Math.PI / 2, 0, 0]));
    bake(lightFrames, M.iron, scene, { hidePlain: false }); bake(lights, M.lightPanel, scene, { hidePlain: false }); bake(halos, M.halo, scene, { hidePlain: false, order: 3 });
    bake(cabinets, M.cabinet, scene, { ink: 0.012, hidePlain: false }); bake(lockers, M.locker, scene, { ink: 0.012, hidePlain: false });
    bake(handles, M.handle, scene, { hidePlain: false }); bake(ambers, M.amber, scene, { hidePlain: false }); bake(amberGlows, M.amberHalo, scene, { hidePlain: false, order: 3 });
    bake(pipes, M.copper, scene, { ink: 0.01, hidePlain: false }); bake(clamps, M.clamp, scene, { hidePlain: false });
    bake([...conduitRuns, ...conduits], M.conduit, scene, { ink: 0.01, hidePlain: false });
    const zE = zB + 0.04, endVents = [], endPipes = [], endClamps = [], endAmbers = [];
    endVents.push(part(new THREE.PlaneGeometry(1.5, 0.75), [-1.9, 1.5, zE]), part(new THREE.PlaneGeometry(0.9, 0.5), [2.1, 3.1 + RIG, zE]));
    for (const x of [0.95, 1.12]) { endPipes.push(part(new THREE.CylinderGeometry(0.045, 0.045, 4.6 + RIG, 8), [x, 2.45 + RIG / 2, zE + 0.06])); for (let y = 0.9; y <= 3.5 + RIG + 0.01; y += 1.3) endClamps.push(part(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), [x, y, zE + 0.06])); }
    endAmbers.push(part(new THREE.BoxGeometry(0.12, 0.05, 0.03), [-0.7, 0.95, zE + 0.02]), part(new THREE.BoxGeometry(0.12, 0.05, 0.03), [2.4, 0.95, zE + 0.02]), part(new THREE.BoxGeometry(0.12, 0.05, 0.03), [-2.3, 2.4, zE + 0.02]));
    bake(endVents, M.vent, scene, { hidePlain: false }); bake(endPipes, M.copper, scene, { ink: 0.01, hidePlain: false }); bake(endClamps, M.clamp, scene, { hidePlain: false }); bake(endAmbers, M.amber, scene, { hidePlain: false });
    const WX = 2.55, WY0 = 0.75, WY1 = 5.15 + RIG, WR = 0.6;
    const shape = new THREE.Shape(); shape.moveTo(-W, 0); shape.lineTo(W, 0); shape.lineTo(W, Hc); shape.lineTo(-W, Hc); shape.closePath();
    const hole = new THREE.Path(), path = roundedPath(-WX, WX, WY0, WY1, WR, WR * 0.5, 6);
    hole.moveTo(...path[0]); for (const p of path.slice(1)) hole.lineTo(...p);
    shape.holes.push(hole);
    const endGeo = new THREE.ShapeGeometry(shape, 6), euv = endGeo.attributes.uv;
    for (let i = 0; i < euv.count; i += 1) euv.setXY(i, euv.getX(i) / 1.15, euv.getY(i) / 1.4575);
    const endPanel = new THREE.Mesh(endGeo, M.end); endPanel.position.set(0, 0, zA - 0.03); endPanel.rotation.y = Math.PI; extra(endPanel, scene);
    const rim = pieces(path, zA - 0.1, 0.2, 0.26, 0, [0, (WY0 + WY1) / 2]);
    rim.push(part(new THREE.BoxGeometry(0.12, WY1 - WY0, 0.2), [0, (WY0 + WY1) / 2, zA - 0.1]));
    rim.push(part(new THREE.BoxGeometry(2 * WX + 0.3, 0.08, 0.34), [0, WY0 - 0.02, zA - 0.2]));
    for (const m of rim) boxUV(m, [1.2, 0.3]);
    bake(rim, M.frame, scene, { ink: 0.016, hidePlain: false });
    const sillLights = [-1, 1].map(s => part(new THREE.BoxGeometry(0.16, 0.06, 0.05), [s * (WX - 0.25), WY0 + 0.07, zA - 0.36]));
    bake(sillLights, M.amber, scene, { hidePlain: false });
    bake([-1, 1].map(s => part(new THREE.PlaneGeometry(0.6, 0.6), [s * (WX - 0.25), WY0 + 0.07, zA - 0.4], [0, Math.PI, 0])), M.amberHalo, scene, { hidePlain: false, order: 3 });
    const sk = (7.6 + RIG) / 7.6;
    const space = new THREE.Mesh(new THREE.PlaneGeometry(8.4 * sk, 7.6 * sk), M.space); space.position.set(0.3, 2.8 + RIG / 2, zA + 2.5); space.rotation.y = Math.PI; extra(space, scene);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * WX, WY1 - WY0), M.glass); glass.position.set(0, (WY0 + WY1) / 2, zA + 0.04); glass.rotation.y = Math.PI; glass.renderOrder = 2; extra(glass, scene);
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 9), M.sheen); sheen.rotation.set(-Math.PI / 2, 0, Math.PI); sheen.position.set(0, 0.008, zA - 4.5); extra(sheen, scene);
    const bands = [], phi = 0.32, bl = 8.5;
    for (const [x0, wd] of [[2.3, 0.8], [1.35, 0.55], [0.35, 0.85], [-0.6, 0.5]]) {
      bands.push(part(new THREE.PlaneGeometry(wd, bl), [x0 - Math.sin(phi) * bl / 2, 0.01, zA - 0.25 - Math.cos(phi) * bl / 2], [-Math.PI / 2, 0, Math.PI + phi]));
    }
    bake(bands, M.bandCyan, scene, { hidePlain: false, order: 3 });
    const shafts = [];
    for (const [z, h] of [[-11.2, 5.4], [-12.9, 6], [-15.2, 5.2], [-8.6, 4.6]]) shafts.push(part(new THREE.PlaneGeometry(1.15, h), [W - 0.025, 2.6, z], [0, -Math.PI / 2, 0.62]));
    for (const [z, h] of [[-12.2, 5], [-14.9, 5.6]]) shafts.push(part(new THREE.PlaneGeometry(1.0, h), [-W + 0.025, 2.6, z], [0, Math.PI / 2, -0.62]));
    for (const [x, h] of [[-0.6, 4.6], [2.3, 4.8]]) shafts.push(part(new THREE.PlaneGeometry(0.9, h), [x, 2.4, zB + 0.03], [0, 0, 0.62]));
    bake(shafts, M.shaftCyan, scene, { hidePlain: false, order: 3 });
  }
  // The grate as a dark pit under a lattice of bars.
  function grateBars(m) {
    swap(m, M.pit);
    const p = m.geometry.parameters, g = new THREE.Group(); g.position.copy(m.position); g.position.y += p.height / 2;
    const n = 11;
    for (let i = 0; i <= n; i += 1) {
      const x = -p.width / 2 + (i * p.width) / n, z = -p.depth / 2 + (i * p.depth) / n;
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, p.depth)); a.position.set(x, -0.02, 0); g.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(p.width, 0.05, 0.026)); b.position.set(0, -0.02, z); g.add(b);
    }
    g.updateMatrixWorld(true);
    bake(g.children, M.bars, m.parent, { hidePlain: false });
  }
  // The Panel's console top: an orange slab with its panel, a stop screen, two levers, lamps, the 5 plate and the big
  // buttons.
  function consoleTop(top) {
    const p = top.geometry.parameters, long = p.width >= p.depth, U = long ? p.width : p.depth, V = long ? p.depth : p.width;
    const K = kit(), { M4 } = K, cyl = (r0, r1, hh, n = 14) => new THREE.CylinderGeometry(r0, r1, hh, n);
    const slab = new THREE.BoxGeometry(U + 0.03, 0.03, V + 0.03);
    K.add(slab, M.orange, M4([0, 0.016, 0]), 0.004);
    K.add(new THREE.PlaneGeometry(U, V), M.panelTop, M4([0, 0.032, 0], [-Math.PI / 2, 0, 0]));
    K.add(new THREE.BoxGeometry(U + 0.03, 0.026, 0.006), M.hazardLong, M4([0, 0.016, V / 2 + 0.017]), 0.002);
    const sx = U * 0.24, sz = -V * 0.12;
    const at = (dz = 0) => M4([sx, 0.11, sz], [-0.8, 0, 0]).multiply(M4([0, 0, dz]));
    K.add(new THREE.BoxGeometry(0.06, 0.08, 0.05), M.iron, M4([sx, 0.07, sz - 0.03]), 0.003);
    K.add(new THREE.BoxGeometry(0.26, 0.17, 0.025), M.iron, at(), 0.004);
    K.add(new THREE.PlaneGeometry(0.225, 0.135), M.stopScreen, at(0.0135));
    K.add(new THREE.PlaneGeometry(0.29, 0.2), M.screenGlow, at(0.017));
    for (const [x, z, big] of [[-U * 0.3, V * 0.26, 0.55], [-U * 0.42, V * 0.06, 0.48]]) {
      K.add(cyl(0.022 * big, 0.05 * big, 0.05 * big), M.rubber, M4([x, 0.057, z]), 0.003);
      K.add(cyl(0.009, 0.011, 0.1 * big), M.iron, M4([x, 0.08 + 0.05 * big, z]), 0.003);
      K.add(cyl(0.022 * big, 0.019 * big, 0.065 * big), M.knob, M4([x, 0.08 + 0.13 * big, z]), 0.003);
      K.add(new THREE.SphereGeometry(0.025 * big, 12, 8), M.knobRed, M4([x, 0.08 + 0.165 * big, z]), 0.003);
    }
    for (const [i, mat] of [M.ledGreen, M.ledGreen, M.ledAmber, M.ledRed, M.ledAmber].entries()) K.add(cyl(0.013, 0.013, 0.012), mat, M4([U * (0.08 + i * 0.053), 0.038, V * 0.25]), 0.002);
    K.add(cyl(0.05, 0.055, 0.02, 18), M.knobYellow, M4([U * 0.42, 0.042, V * 0.2]), 0.003);
    K.add(cyl(0.035, 0.037, 0.035, 18), M.knobRed, M4([U * 0.42, 0.06, V * 0.2]), 0.003);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.13), new THREE.MeshLambertMaterial({ map: numberTex(5) }));
    const g = new THREE.Group(); g.position.copy(top.position); g.position.y += p.height / 2;
    g.rotation.y = long ? 0 : -Math.PI / 2;
    K.build(g, 'console top');
    pl.position.set(-U * 0.02, 0.034, V * 0.3); pl.rotation.set(-Math.PI / 2, 0, 0); g.add(pl);
    extra(g, top.parent); noHit(g);
  }
  // Paints whatever is under `root`, by part name: swaps materials, sets UVs, adds detail, and bakes the static parts
  // into few meshes.
  function paint(root) {
    const list = [], crateIron = new Map(), crateSeams = new Map(), statics = new Map();
    const group = (map, parent, kind, o) => { const k = map.get(parent) ?? map.set(parent, {}).get(parent); (k[kind] ??= []).push(o); };
    root.traverse(o => list.push(o));
    for (const o of list) {
      if (o.userData.painted || o.userData.hull) continue;
      o.userData.painted = true;
      const planes = o.material?.clippingPlanes;
      switch (o.name) {
        case 'deck': swap(o, M.deck); boxUV(o, [2.3, 2.3], [1.15, 1.15]); break;
        case 'wall': swap(o, M.wall); boxUV(o, [1.15, 1.4575], [-2.25, 0]); break;
        case 'end wall': if (o.position.z > 0) hide(o); else { swap(o, M.end); boxUV(o, [1.15, 1.4575], [0.575, 0]); } break;
        case 'ceiling': swap(o, M.ceiling); boxUV(o, [2.3, 2.3]); break;
        case 'rib': case 'cross beam': break;
        case 'web': case 'flange': case 'cab hanger': case 'cab hanger arm':
          boxUV(o, [1.2, 0.3]); group(statics, o.parent, 'rail', o); break;
        case 'hook block': swap(o, M.steel); inkLine(o); break;
        case 'hatch': swap(o, M.orange); inkLine(o); break;
        case 'hatch plate': swap(o, M.deck); boxUV(o, [2.3, 2.3]); break;
        case 'grate base': swap(o, [M.orange, M.orange, M.orange, M.orange, M.hazardLong, M.orange]); inkLine(o); break;
        case 'grate bars': grateBars(o); break;
        case 'jaw': swap(o, M.orange); inkLine(o); break;
        case 'desk': case 'side desk': swap(o, M.console); inkLine(o); break;
        case 'desk top': case 'side desk top': swap(o, M.steel); inkLine(o); consoleTop(o); break;
        case 'stool': swap(o, M.steel); inkLine(o); break;
        case 'desk lamp': swap(o, M.iron); inkLine(o); break;
        case 'carriage': swap(o, M.orange); inkLine(o); break;
        case 'shutter': swap(o, M.hazardSquare); inkLine(o); break;
        case 'crate body': swap(o, M.crate); inkLine(o); break;
        case 'crate iron': case 'crate strap': (crateIron.get(o.parent) ?? crateIron.set(o.parent, []).get(o.parent)).push(o); break;
        case 'crate seam': (crateSeams.get(o.parent) ?? crateSeams.set(o.parent, []).get(o.parent)).push(o); break;
        case 'hook': swap(o, M.hook); break;
        case 'cable': swap(o, M.rope); break;
        case 'crate eye': swap(o, M.iron); break;
        case 'wreck': case 'wreck plank': swap(o, M.plank); inkLine(o); break;
        case 'plate':
          if (o.parent?.parent === scene) group(statics, scene, 'plates', o);
          else swap(o, new THREE.MeshLambertMaterial({ map: numberTex(o.userData.n) }));
          break;
        case 'pipe': hide(o); break;
        case 'glove': swap(o, M.glove); inkLine(o); break;
        case 'sleeve': swap(o, M.sleeve); inkLine(o); break;
        case 'porthole': hide(o); break;
        case 'person': {
          const map = o.userData.paintedMap ?? o.material.map; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
          const m = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false, clippingPlanes: planes ?? null });
          m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -0.80 )')); };
          m.customProgramCacheKey = () => 'person sharper -0.80';
          swap(o, m);
          if (map !== o.material.map && o.customDepthMaterial) swapDepth(o, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.4, clippingPlanes: o.customDepthMaterial.clippingPlanes ?? null }));
          break;
        }
        default:
          if (!o.isMesh || !o.name.startsWith('cab ')) break;
          if (o.name.startsWith('cab front sill') || o.name === 'cab inboard sill') { swap(o, clippedCopy(M.trim, planes)); inkLine(o, planes); }
          else if (o.name.startsWith('cab floor')) { swap(o, clippedCopy(M.orange, planes)); inkLine(o, planes); }
          else if (o.name === 'cab back' || o.name === 'cab outer wall') { swap(o, M.cabWall); boxUV(o, [0.73, 0.73]); inkLine(o, planes); }
          else { swap(o, clippedCopy(M.steel, planes)); boxUV(o, [0.73, 0.73]); inkLine(o, planes); }
      }
    }
    for (const [g, parts] of crateIron) bake(parts, M.crateIron, g, { matrix: m => m.matrix, ink: 0.01 });
    for (const [g, parts] of crateSeams) bake(parts, M.hook, g, { matrix: m => m.matrix });
    for (const [parent, kinds] of statics) {
      const local = m => { m.updateMatrix(); return m.matrix; };
      if (kinds.rail) bake(kinds.rail, M.orange, parent, { matrix: local, ink: 0.014 });
      if (kinds.plates) {
        scene.updateMatrixWorld(true);
        const parts = kinds.plates.map(m => ({ geometry: m.geometry, matrix: m.matrixWorld, cell: atlasCell(m.userData.n) }));
        const one = new THREE.Mesh(merge(parts), M.plates); extra(one, scene); for (const m of kinds.plates) hide(m);
      }
    }
    if (root === scene) room(scene);
  }
  // ── Small parts: a bevelled prism from a footprint, a plate on it, and a kit that merges parts by material with
  // their ink ──
  function prism(pts, h, bev = 0.012) {
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, h - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 3 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, bev, 0); geo.clearGroups(); return geo;
  }
  function plateOn(pts, y, inset = 0.02) {
    const c = pts.reduce((a, [x, z]) => [a[0] + x / pts.length, a[1] + z / pts.length], [0, 0]);
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(c[0] + (x - c[0]) * (1 - inset * 4), -(c[1] + (z - c[1]) * (1 - inset * 4)))));
    const geo = new THREE.ShapeGeometry(shape); geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 0.3, uv.getY(i) / 0.3);
    return geo;
  }
  function kit() {
    const items = [];
    const M4 = (p = [0, 0, 0], r = [0, 0, 0], sc = [1, 1, 1], order = 'XYZ') => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, order)), new THREE.Vector3(...sc));
    return {
      M4,
      add(geometry, material, matrix = M4(), ink = 0) { items.push({ geometry, material, matrix, ink }); },
      build(parent, name) {
        const byMat = new Map(), inked = [];
        for (const it of items) { (byMat.get(it.material) ?? byMat.set(it.material, []).get(it.material)).push(it); if (it.ink) inked.push(it); }
        for (const [material, list] of byMat) { const m = new THREE.Mesh(merge(list), material); m.name = name; m.receiveShadow = true; extra(m, parent); }
        if (inked.length) {
          const box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
          const parts = inked.map(({ geometry, matrix, ink: t }) => {
            if (!geometry.boundingBox) geometry.computeBoundingBox();
            box.copy(geometry.boundingBox); box.getCenter(c); box.getSize(sz);
            const k = [sz.x, sz.y, sz.z].map(v => 1 + (2 * t) / Math.max(v, 0.004));
            return { geometry, matrix: matrix.clone().multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)).multiply(new THREE.Matrix4().makeScale(...k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)) };
          });
          const h = new THREE.Mesh(merge(parts), ink); h.renderOrder = -1; h.name = `${name} ink`; extra(h, parent);
        }
      },
    };
  }
  // The cab's desk stations (seen by the Panel; the Winch has the arm consoles): the winch station in a bay out past
  // the cab's front on the left, part of the cab's floor with a knee brace and a guard rail, and the brake station on
  // the right with its lever. Each faces the Winch's eye (E).
  function winchDesk(cabParts, floorTop) {
    const K = kit(), { M4 } = K, E = new THREE.Vector3(0.357, 1.495, 0.138);
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);
    const pod = (P, tilt) => { const yaw = Math.atan2(E.x - P[0], E.z - P[2]); return (x = 0, y = 0, z = 0, r = [0, 0, 0]) => M4(P, [-tilt, yaw, 0], [1, 1, 1], 'YXZ').multiply(M4([x, y, z], r)); };
    const podBody = (f, w, h, d) => K.add(prism([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, 0.01), M.steel, f(0, 0, -d / 2, [Math.PI / 2, 0, 0]), 0.005);
    const BAY = [[0.67, 0.6], [0.92, 0.6], [0.92, 1.06], [0.7, 1.06]], LH = 0.56;
    K.add(prism(BAY, LH), M.orange, M4(), 0.006); K.add(plateOn(BAY, LH + 0.003), M.deskTop);
    const POST = [0.73, 0.465];
    const EX = [[0.72, 0.5], [0.945, 0.5], [0.945, 1.09], [0.75, 1.09]], FT = 0.15;
    K.add(prism(EX, FT, 0.01), M.orange, M4([0, -FT, 0]), 0.006);
    const band = (len) => { const g = box(len, 0.1, 0.012), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * len / 1.46); return g; };
    const edge = (a, b, out) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), nx = dz / len * out, nz = -dx / len * out;
      K.add(band(len), M.hazardLong, M4([(a[0] + b[0]) / 2 + nx * 0.016, -FT / 2, (a[1] + b[1]) / 2 + nz * 0.016], [0, Math.atan2(-dz, dx), 0]), 0.003);
    };
    edge(EX[0], EX[3], -1); edge(EX[3], EX[2], -1); edge(EX[1], EX[2], 1);
    K.add(prism([[-0.035, -0.035], [0.035, -0.035], [0.035, 0.035], [-0.035, 0.035]], 0.28, 0.022), M.orange, M4([POST[0], -FT - 0.28, POST[1]]), 0.006);
    const strut = (a, b, s) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      K.add(prism([[-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]], len, 0.01), M.orange, new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)), 0.005);
    };
    strut([POST[0] + 0.01, -FT - 0.25, POST[1] + 0.02], [0.85, -FT - 0.01, 1.03], 0.05);
    K.add(box(0.1, 0.012, 0.12), M.iron, M4([0.85, -FT - 0.006, 1.0]), 0.003);
    K.add(box(0.012, 0.1, 0.1), M.iron, M4([POST[0], -FT - 0.21, POST[1] + 0.041]), 0.003);
    const rail = new THREE.CurvePath(), v3 = (x, y, z) => new THREE.Vector3(x, y, z), RY = LH + 0.14, RX = 0.94, RZ = 1.08, rr = 0.05;
    for (const [a, c, b] of [[v3(POST[0], RY, 0.5), null, v3(RX - rr, RY, 0.5)], [v3(RX - rr, RY, 0.5), v3(RX, RY, 0.5), v3(RX, RY, 0.5 + rr)], [v3(RX, RY, 0.5 + rr), null, v3(RX, RY, RZ - rr)], [v3(RX, RY, RZ - rr), v3(RX, RY, RZ), v3(RX, RY - rr, RZ)], [v3(RX, RY - rr, RZ), null, v3(RX, 0.005, RZ)]]) {
      rail.add(c ? new THREE.QuadraticBezierCurve3(a, c, b) : new THREE.LineCurve3(a, b));
    }
    K.add(new THREE.TubeGeometry(rail, 40, 0.014, 8), M.guide, M4(), 0.003);
    K.add(cyl(0.024, 0.024, 0.02, 12), M.iron, M4([POST[0] + 0.067, RY, 0.5], [0, 0, Math.PI / 2]), 0.002); K.add(cyl(0.024, 0.024, 0.02, 12), M.iron, M4([RX, 0.01, RZ]), 0.002);
    K.add(box(0.22, 0.04, 0.012), M.hazardLong, M4([0.77, LH - 0.035, 1.066]), 0.003);
    const ix = 0.7 - 0.67, iz = 1.06 - 0.6;
    K.add(box(0.012, 0.03, Math.hypot(ix, iz)), M.hazardLong, M4([0.679, LH - 0.02, 0.83], [0, Math.atan2(ix, iz), 0]), 0.003);
    const pl = pod([0.65, LH + 0.15, 0.87], 0.55);
    K.add(box(0.06, 0.12, 0.05), M.iron, M4([0.7, LH + 0.05, 0.88]), 0.004);
    podBody(pl, 0.24, 0.17, 0.08);
    K.add(new THREE.PlaneGeometry(0.14, 0.09), M.screenA, pl(0.04, 0.0, 0.042));
    K.add(new THREE.PlaneGeometry(0.18, 0.13), M.screenGlow, pl(0.04, 0.0, 0.046));
    K.add(new THREE.CircleGeometry(0.028, 20), M.gauge, pl(-0.075, 0.04, 0.042)); K.add(new THREE.CircleGeometry(0.028, 20), M.gaugeB, pl(-0.075, -0.04, 0.042));
    K.add(box(0.23, 0.02, 0.012), M.hazardLong, pl(0, -0.078, 0.042), 0.003);
    K.add(cyl(0.009, 0.011, 0.07, 8), M.iron, pl(0.09, -0.06, 0.075, [Math.PI / 2 - 0.5, 0, 0]), 0.003);
    K.add(new THREE.SphereGeometry(0.026, 14, 10), M.knobYellow, pl(0.09, -0.03, 0.105), 0.003);
    for (const [i, mat] of [M.ledGreen, M.ledAmber, M.ledRed].entries()) K.add(cyl(0.012, 0.012, 0.012, 10), mat, M4([0.78 + i * 0.033, LH + 0.008, 0.98]), 0.003);
    const x0 = -0.42, x1 = 0.02, x2 = -0.045;
    const R = [[x0, -0.05], [x1, -0.05], [x2, 0.49], [x0, 0.49]], RH = 0.72;
    K.add(prism(R, RH), M.orange, M4(), 0.006); K.add(plateOn(R, RH + 0.003), M.deskTop);
    K.add(box(0.05, 0.012, 0.11), M.iron, M4([-0.075, RH + 0.006, 0.36]), 0.003);
    K.add(cyl(0.011, 0.014, 0.1, 8), M.iron, M4([-0.075, RH + 0.05, 0.37], [0.25, 0, 0]), 0.004);
    K.add(new THREE.SphereGeometry(0.033, 14, 10), M.knobRed, M4([-0.075, RH + 0.1, 0.383]), 0.004);
    const px = -0.26, pr = pod([px, RH + 0.2, 0.43], 0.4);
    K.add(box(0.07, 0.18, 0.06), M.iron, M4([px, RH + 0.08, 0.44]), 0.004);
    podBody(pr, 0.22, 0.2, 0.08);
    K.add(new THREE.PlaneGeometry(0.15, 0.09), M.screenB, pr(0, 0.05, 0.042));
    K.add(new THREE.PlaneGeometry(0.19, 0.13), M.screenGlow, pr(0, 0.05, 0.046));
    K.add(new THREE.CircleGeometry(0.03, 20), M.gauge, pr(-0.05, -0.055, 0.042)); K.add(new THREE.CircleGeometry(0.03, 20), M.gaugeB, pr(0.05, -0.055, 0.042));
    K.add(cyl(0.034, 0.038, 0.02, 16), M.knobYellow, M4([px + 0.13, RH + 0.01, 0.12]), 0.003);
    K.add(cyl(0.026, 0.028, 0.03, 16), M.knobRed, M4([px + 0.13, RH + 0.035, 0.12]), 0.003);
    const ex = x2 - x1, ez = 0.49 + 0.05;
    K.add(box(0.012, 0.03, Math.hypot(ex, ez)), M.hazardLong, M4([(x1 + x2) / 2 - 0.006, RH - 0.02, 0.22], [0, Math.atan2(ex, ez), 0]), 0.003);
    for (const pts of [[[0.7, LH + 0.08, 0.93], [0.87, LH - 0.15, 1.0], [0.88, 0.15, 0.9], [0.86, 0.02, 0.66]], [[px - 0.06, RH + 0.12, 0.42], [x0 - 0.01, RH - 0.25, 0.3], [x0 - 0.02, 0.15, 0.1], [x0 + 0.02, 0.02, -0.05]]]) {
      K.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 14, 0.01, 5), M.cable, M4(), 0.003);
    }
    const g = new THREE.Group(); g.position.y = floorTop; g.name = 'winch desk'; cabParts.add(g);
    K.build(g, 'winch desk');
  }
  // The cab: its inside light, its orange top frame (cut as the roof is), its side window; then the crane cab and the
  // desk stations.
  function cab(cabParts) {
    paint(cabParts);
    let back = null, outer = null; const roofs = [];
    cabParts.traverse(o => { if (o.name === 'cab back') back = o; if (o.name === 'cab outer wall') outer = o; if (o.name.startsWith('cab roof')) roofs.push(o); });
    if (!back || !outer) return;
    const roofY = back.position.y + back.geometry.parameters.height / 2;
    const fw = back.geometry.parameters.width, fd = outer.geometry.parameters.depth, h = back.geometry.parameters.height;
    const lightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.2), M.cabLight); lightPanel.position.set(0.43, roofY - 0.05, -0.1); lightPanel.name = 'cab light panel'; extra(lightPanel, cabParts);
    const l = new THREE.PointLight(new THREE.Color('#FFD9A8'), 2.4, 3.2, 1.6); l.position.set(0.15, roofY - 0.2, -0.1); l.name = 'cab light'; extra(l, cabParts);
    const sills = [], floors = []; cabParts.traverse(o => { if (o.name.startsWith('cab front sill')) sills.push(o); if (o.name.startsWith('cab floor')) floors.push(o); });
    for (const r of roofs) {
      const planes = r.material?.clippingPlanes;
      const rimPiece = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.04, 0.13, 0.11), clippedCopy(M.orange, planes));
      rimPiece.position.set(0, roofY - 0.01, fd / 2 - 0.035); rimPiece.name = 'cab top frame'; extra(rimPiece, cabParts); inkLine(rimPiece, planes);
    }
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.62, 0.56), M.windowGlass);
    w.position.set(outer.position.x + 0.035, outer.position.y + 0.25, 0); extra(w, cabParts); inkLine(w);
    craneCab(cabParts, { roofY, fw, fd, h, floorTop: roofY - h, sills, floors });
    winchDesk(cabParts, roofY - h);
  }
  // The crane cab over the plain one, which keeps every surface the shadows use: a thick rounded orange frame (corner
  // posts, the top frame, the floor's edge with a hazard band), glass in the front and the inboard side (one-sided,
  // seen from outside, so the Winch's own view is clear), panelled walls, a warm lit inside, on the roof a winch (its
  // drum between two frames, a motor and the cable up to the trolley), and on the beam the trolley.
  function craneCab(cabParts, { roofY, fw, fd, h, floorTop, sills, floors }) {
    const K = kit(), { M4 } = K, box = (w, hh, d) => new THREE.BoxGeometry(w, hh, d), cyl = (r0, r1, hh, n = 16) => new THREE.CylinderGeometry(r0, r1, hh, n);
    const bev = (w, hh, d, b = 0.022) => prism([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], hh, b);
    for (const [x, z, t] of [[-fw / 2, fd / 2 - 0.035, 0.07], [fw / 2, fd / 2 - 0.035, 0.07], [-fw / 2 + 0.05, -fd / 2 + 0.05, 0.1], [fw / 2 - 0.05, -fd / 2 + 0.05, 0.1]]) K.add(bev(t, h, t), M.orange, M4([x, floorTop, z]), 0.006);
    for (const x of [-fw / 2 + 0.05, fw / 2 - 0.05]) K.add(bev(0.11, 0.13, fd), M.orange, M4([x, roofY - 0.075, 0]), 0.006);
    K.add(bev(fw, 0.13, 0.11), M.orange, M4([0, roofY - 0.075, -fd / 2 + 0.055]), 0.006);
    for (const x of [-fw / 2 - 0.006, fw / 2 + 0.006]) K.add(box(0.012, 0.1, fd), M.hazardLong, M4([x, floorTop - 0.075, 0]), 0.003);
    const wx = 0.52, top = roofY + 0.045, wz = 0.14;
    K.add(bev(0.4, 0.07, 0.66, 0.015), M.steel, M4([wx, top, wz - 0.05]), 0.005);
    K.add(box(0.38, 0.05, 0.012), M.hazardLong, M4([wx, top + 0.035, wz + 0.286]), 0.003);
    const dy = top + 0.5;
    for (const z of [-0.29, 0.23]) K.add(bev(0.3, dy - top - 0.07 + 0.08, 0.05, 0.012), M.orange, M4([wx, top + 0.07, wz + z]), 0.005);
    K.add(cyl(0.13, 0.13, 0.47, 20), M.drum, M4([wx, dy, wz - 0.03], [Math.PI / 2, 0, 0]), 0.005);
    for (const z of [-0.27, 0.21]) K.add(cyl(0.165, 0.165, 0.025, 20), M.iron, M4([wx, dy, wz + z], [Math.PI / 2, 0, 0]), 0.004);
    K.add(bev(0.22, 0.22, 0.18, 0.015), M.steel, M4([wx, top + 0.07, wz - 0.42]), 0.005);
    K.add(cyl(0.045, 0.045, 0.3, 12), M.iron, M4([wx, top + 0.2, wz - 0.34], [0.5, 0, 0]), 0.004);
    K.add(box(0.012, 0.06, 0.5), M.hazardLong, M4([wx - 0.156, top + 0.1, wz - 0.03]), 0.003);
    const cable = [[wx - 0.08, dy + 0.12, wz - 0.06], [wx - 0.12, dy + 0.3, wz - 0.3], [wx - 0.16, 5.2, -0.52]].map(p => new THREE.Vector3(...p));
    K.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cable), 12, 0.012, 6), M.rope, M4(), 0.003);
    const g = new THREE.Group(); g.name = 'crane cab'; cabParts.add(g); K.build(g, 'crane cab');
    for (const s of sills) {
      const planes = s.material?.clippingPlanes ?? null, sillTop = floorTop + 0.24;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(fw - 0.2, roofY - 0.075 - sillTop), planes?.length ? clippedCopy(M.cabGlass, planes) : M.cabGlass);
      glass.position.set(0, (roofY - 0.075 + sillTop) / 2, fd / 2 - 0.02); glass.name = 'cab glass'; extra(glass, cabParts);
    }
    for (const f of floors) {
      const planes = f.material?.clippingPlanes ?? null;
      const band = new THREE.Mesh(box(fw, 0.1, 0.012), planes?.length ? clippedCopy(M.hazardLong, planes) : M.hazardLong); band.position.set(0, floorTop - 0.075, fd / 2 + 0.008); extra(band, cabParts);
    }
    const side = new THREE.Mesh(new THREE.PlaneGeometry(fd - 0.2, roofY - 0.075 - (floorTop + 0.5)), M.cabGlass);
    side.position.set(-fw / 2 - 0.004, (roofY - 0.075 + floorTop + 0.5) / 2, 0); side.rotation.y = -Math.PI / 2; side.name = 'cab glass'; extra(side, cabParts);
    const T2 = kit(), m4 = T2.M4, yb = L.rail.flangeY;
    for (const x of [-0.32, 0.32]) T2.add(bev(0.07, 0.08, 1.3, 0.015), M.orange, m4([x, yb[1] + 0.06, 0]), 0.005);
    for (const z of [-0.58, 0, 0.58]) T2.add(bev(0.98, 0.08, 0.08, 0.015), M.orange, m4([0, yb[1] + 0.06, z]), 0.005);
    for (const z of [-0.58, 0.58]) {
      for (const x of [-0.27, 0.27]) T2.add(bev(0.03, yb[1] - yb[0] + 0.24, 0.3, 0.008), M.steel, m4([x, yb[0] - 0.1, z]), 0.004);
      for (const x of [-0.16, 0.16]) for (const dz of [-0.09, 0.09]) {
        T2.add(cyl(0.06, 0.06, 0.035, 16), M.wheel, m4([x, yb[0] + 0.065, z + dz], [0, 0, Math.PI / 2]), 0.004);
        T2.add(cyl(0.02, 0.02, 0.045, 8), M.orange, m4([x, yb[0] + 0.065, z + dz], [0, 0, Math.PI / 2]));
      }
    }
    for (const x of [-0.45, 0.45]) T2.add(bev(0.05, yb[1] + 0.06 - L.rail.webY, 0.05, 0.01), M.orange, m4([x, L.rail.webY, 0]), 0.004);
    const tg = new THREE.Group(); tg.name = 'crane trolley';
    cabParts.updateWorldMatrix(true, false);
    const at = cabParts.worldToLocal(new THREE.Vector3(0, 0, L.cab.mount[2])); tg.position.set(at.x, 0, at.z); tg.rotation.y = -THREE.MathUtils.degToRad(L.cab.yawDeg);
    cabParts.add(tg); T2.build(tg, 'crane trolley');
    frontWall(cabParts, { fw, floorTop });
  }
  // The cab's solid front wall, in the Panel's view only (room.mjs): from the Panel's console the Winch shows from the
  // waist up, hands on the levers at its top edge. A sheet of the cab's metal with rivet rows, a darker bevelled frame
  // and a raised striped centre panel, on the sill's front, behind the 7 plate. WALL.top: its height over the cab's
  // floor.
  const WALL = Object.freeze({ top: 0.62, face: 0.5325, depth: 0.06, proud: 0.009, panel: [0.84, 0.2], panelProud: 0.02 });
  function frontWall(cabParts, { fw, floorTop }) {
    const K = kit(), { M4 } = K, W = fw - 0.07, H = WALL.top, zf = WALL.face, d = WALL.depth;
    const block = (w, hh, dd, x, y, zFront, b = 0.008) => K.add(prism([[-(w / 2 - b), -(dd / 2 - b)], [w / 2 - b, -(dd / 2 - b)], [w / 2 - b, dd / 2 - b], [-(w / 2 - b), dd / 2 - b]], hh, b), dark, M4([x, y, zFront - dd / 2]), 0.004);
    const dark = M.orange.clone(); dark.color = new THREE.Color(0.5, 0.36, 0.33); dark.name = 'cab front wall frame';
    K.add(new THREE.BoxGeometry(W, H, d), M.orange, M4([0, floorTop + H / 2, zf - d / 2]), 0.004);
    const fz = zf + WALL.proud, fdd = d + WALL.proud;
    block(W, 0.065, fdd, 0, floorTop + H - 0.065, fz);
    block(W, 0.06, fdd, 0, floorTop, fz);
    for (const sx of [-1, 1]) block(0.06, H, fdd, sx * (W / 2 - 0.03), floorTop, fz);
    const [pw, ph] = WALL.panel, py = floorTop + 0.3, px = -0.06, pz = zf + WALL.panelProud;
    block(pw + 0.05, ph + 0.05, WALL.panelProud + 0.004, px, py - 0.025, pz);
    K.add(new THREE.PlaneGeometry(pw, ph), M.hazardLong, M4([px, py + ph / 2, pz + 0.0015]));
    const g = new THREE.Group(); g.name = 'cab front wall'; cabParts.add(g); K.build(g, 'cab front wall');
  }
  // The Winch's arm consoles, in their own view: the two arms of a crane operator's seat, the winch lever under the
  // left hand and the brake lever under the right, with grips, gloved hands and sleeves; a front edge joins them under
  // the controls.
  function seat(group) {
    const K = kit(), KH = kit(), { M4 } = K, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
    const V = (x, y, z) => new THREE.Vector3(x, y, z), BOT = -1.5;
    for (const side of ['L', 'R']) {
      const c = SEAT[side], s = side === 'L' ? -1 : 1, x0 = Math.min(c.inner, c.outer), x1 = Math.max(c.inner, c.outer);
      const fp = [[x0, c.rear], [x1, c.rear], [x1, c.front], [x0, c.front]];
      const bv = 0.025, xb = c.innerFoot;
      const shp = new THREE.Shape([[c.inner + s * bv, c.top - bv], [c.outer - s * bv, c.top - bv], [c.outer - s * bv, BOT], [xb + s * bv, BOT]].map(([x, y]) => new THREE.Vector2(x, y)));
      const body = new THREE.ExtrudeGeometry(shp, { depth: c.rear - c.front - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 3 });
      body.translate(0, 0, c.front + bv); body.clearGroups();
      K.add(body, M.orange, M4(), 0.004);
      K.add(plateOn(fp, c.top + 0.004, 0.01), M.deskTop);
      const pw = x1 - x0 - 0.06, px = (x0 + x1) / 2;
      K.add(prism([[-pw / 2, -0.17], [pw / 2, -0.17], [pw / 2, 0.17], [-pw / 2, 0.17]], 0.05, 0.02), M.rubber, M4([px, c.top, c.rear - 0.2]), 0.003);
      { const xo = c.outer + s * 0.015; K.add(box(Math.abs(xo - c.inner), 0.045, 0.012), M.hazardLong, M4([(xo + c.inner) / 2, c.top - 0.055, c.front - 0.006]), 0.002); }
      K.add(box(0.012, 0.045, c.rear - c.front + 0.015), M.hazardLong, M4([c.inner - s * 0.008, c.top - 0.055, (c.rear + c.front + 0.015) / 2]), 0.002);
      for (const [i, mat] of [M.ledGreen, M.ledAmber, M.ledRed].entries()) K.add(cyl(0.008, 0.008, 0.008, 10), mat, M4([c.inner + s * 0.035 + s * i * 0.026, c.top + 0.006, c.front + 0.035]), 0.002);
      const ts = M4([c.inner + s * 0.11, c.top + 0.03, c.front + 0.075], [-1.05, 0, 0]);
      K.add(box(0.13, 0.085, 0.024), M.iron, ts.clone().multiply(M4([0, 0, -0.012])), 0.003);
      K.add(new THREE.PlaneGeometry(0.112, 0.068), side === 'L' ? M.screenA : M.screenB, ts.clone().multiply(M4([0, 0, 0.0005])));
      const sm = M4([c.inner + (xb - c.inner) * 0.6 / (c.top - BOT) * 0.17 - s * 0.012, c.top - 0.17, c.front + 0.13], [0, -s * Math.PI / 2, Math.atan2(xb - c.inner, c.top - BOT) * -s]);
      K.add(box(0.13, 0.09, 0.02), M.iron, sm.clone().multiply(M4([0, 0, -0.008])), 0.003);
      K.add(new THREE.PlaneGeometry(0.112, 0.072), side === 'L' ? M.screenA : M.screenB, sm.clone().multiply(M4([0, 0, 0.0035])));
      const G = V(...c.grip), B = V(c.base[0], c.top, c.base[1]), a = G.clone().sub(B), q0 = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a.clone().normalize());
      K.add(cyl(0.028, 0.052, 0.055), M.rubber, M4([B.x, B.y + 0.027, B.z]), 0.003);
      const KL = kit(), onLever = m => new THREE.Matrix4().makeTranslation(-B.x, -B.y, -B.z).multiply(m);
      KL.add(cyl(0.015, 0.019, a.length()), M.iron, onLever(new THREE.Matrix4().compose(B.clone().addScaledVector(a, 0.5), q0, V(1, 1, 1))), 0.003);
      const H = M4([G.x, G.y, G.z]), at = (p, r = [0, 0, 0], sc = [1, 1, 1], o = 'XYZ') => H.clone().multiply(M4(p, r, sc, o));
      const hl = c.handle, gm = side === 'L' ? M.knobYellow : M.knobRed;
      KL.add(cyl(0.021, 0.021, hl, 18), gm, onLever(at([0, 0, 0], [0, 0, Math.PI / 2])), 0.003);
      for (const e of [-1, 1]) {
        KL.add(new THREE.SphereGeometry(0.026, 18, 12), gm, onLever(at([e * (hl / 2 + 0.004), 0, 0], [0, 0, 0], [0.62, 1, 1])), 0.003);
        KL.add(cyl(0.024, 0.024, 0.006, 18), M.iron, onLever(at([e * (hl / 2 - 0.004), 0, 0], [0, 0, Math.PI / 2])));
      }
      KL.add(cyl(0.026, 0.02, 0.04, 14), M.iron, onLever(at([0, -0.03, 0])), 0.003);
      const lever = new THREE.Group(); lever.name = `arm console lever ${side}`; lever.position.copy(B); lever.userData.grip = G.clone().sub(B);
      group.add(lever); KL.build(lever, 'arm consoles');
      KH.add(new THREE.SphereGeometry(1, 22, 14), M.gloveHand, at([0, 0.021, 0.046], [0.22, 0, 0], [0.05, 0.02, 0.047]), 0.003);
      for (const [i, x] of [-0.0315, -0.0105, 0.0105, 0.0315].entries()) {
        const pinky = (side === 'R' ? i === 3 : i === 0), t = pinky ? 0.0104 : 0.0119, R = 0.021 + t + 0.0006;
        KH.add(new THREE.SphereGeometry(t * 1.08, 12, 10), M.gloveHand, at([x, R * Math.cos(0.15), R * Math.sin(0.15)]), 0.002);
        KH.add(new THREE.TorusGeometry(R, t, 8, 18, Math.PI + 0.45), M.gloveHand, at([x, 0, 0], [0, Math.PI / 2, -Math.PI / 2 - 0.3], [1, 1, 1], 'YXZ'), 0.0022);
      }
      KH.add(new THREE.CapsuleGeometry(0.0128, 0.04, 4, 10), M.gloveHand, at([-s * 0.047, -0.016, 0.014], [Math.PI / 2 - 0.35, 0, -s * 0.2]), 0.0025);
      const wrist = G.clone().add(V(...c.wrist)), elbow = V(...c.elbow), arm = elbow.clone().sub(wrist), dir = arm.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
      KH.add(cyl(0.057, 0.044, 0.026, 18), M.glove, new THREE.Matrix4().compose(wrist.clone().addScaledVector(dir, 0.013), q, V(1, 1, 1)), 0.003);
      const sl = arm.length() - 0.012;
      KH.add(cyl(0.062, 0.045, sl, 18), M.sleeve, new THREE.Matrix4().compose(wrist.clone().addScaledVector(dir, 0.012 + sl / 2), q, V(1, 1, 1)), 0.003);
    }
    const [ey, ez] = SEAT.edge, Lc = SEAT.L, Rc = SEAT.R;
    const fe = new THREE.CubicBezierCurve3(V(Lc.innerFoot + 0.03, ey, Lc.front + 0.04), V(Lc.innerFoot + 0.14, ey, ez), V(Rc.innerFoot - 0.14, ey, ez), V(Rc.innerFoot - 0.03, ey, Rc.front + 0.04));
    K.add(new THREE.TubeGeometry(fe, 24, 0.03, 10), M.cable, M4(), 0.004);
    K.add(new THREE.TubeGeometry(fe, 24, 0.011, 6), M.ledAmber, M4([0, 0.026, 0]));
    K.build(group, 'arm consoles');
    const hands = new THREE.Group(); hands.name = 'arm consoles hands'; group.add(hands); KH.build(hands, 'arm consoles hands');
  }
  // ── The light: a cool violet fill, the shadow light, and two of the wall lamps' lights kept as the warm spill of the
  // corner panels nearest the action (left at 5, right by the cab); the other lamps' lights off ──
  scene.traverse(o => {
    if (!o.isLight) return;
    o.visible = true;
    if (o.name === 'hemi') { o.color.set('#D6D0FA'); o.groundColor.set('#2C2650'); o.intensity = 1.75; }
    else if (o.name === 'lamp light') { const keep = (o.position.x < 0 && Math.abs(o.position.z + 8.1) < 0.1) || (o.position.x > 0 && Math.abs(o.position.z + 12.7) < 0.1); o.visible = keep; o.color.set('#FFE2C0'); o.intensity = 8; o.distance = 10; }
    else if (o.isDirectionalLight) { o.color.set('#EEEAFF'); o.intensity = 0.95; }
  });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene.fog = new THREE.Fog(new THREE.Color('#120E26'), 16, 38);
  scene.background = new THREE.Color('#0A0818');
  renderer.shadowMap.needsUpdate = true;
  return { paint, cab, seat, prepare };
}
