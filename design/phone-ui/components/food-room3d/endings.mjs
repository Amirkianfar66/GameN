// The Food room's endings, drawn over a phone's 3D view by food-room3d.mjs. The room (room.mjs) draws what happens in
// the room; this draws what happens to the picture: one flash on the phone of the player who dies, ink cracks over the
// Panel's view, the drain to grey with a vignette, the shadow of the crate falling on the Panel, and the room's slow
// red pulse in the Winch's view once the Panel is crushed.
//
// The times are the engine's (the room's `endings`, from the Task's events); nothing here decides anything. One flash
// per ending, never a strobe. Reduced motion: no flash, shadow or pulse, the end state only (food-room3d.mjs crossfades
// to it).

const INK = '21, 25, 35';
const clamp = v => Math.max(0, Math.min(1, v));

// Ink cracks over the screen, out from a point left of centre: the same lines every time, grown to `k` of their length.
const CRACKS = (() => {
  let v = 977;
  const rnd = () => { v = (v * 16807) % 2147483647; return v / 2147483647; };
  const lines = [];
  for (let i = 0; i < 5; i += 1) {
    let a = -2.4 + i * 1.15 + (rnd() - 0.5) * 0.35, x = 0, y = 0;
    const pts = [[0, 0]], len = 0.28 + rnd() * 0.42, step = len / 6;
    for (let k = 0; k < 6; k += 1) { a += (rnd() - 0.5) * 0.55; x += Math.cos(a) * step; y += Math.sin(a) * step; pts.push([x, y]); }
    lines.push(pts);
    if (rnd() > 0.6) { const at = pts[2 + Math.floor(rnd() * 3)], b = a + (rnd() > 0.5 ? 0.9 : -0.9); lines.push([at, [at[0] + Math.cos(b) * step * 1.6, at[1] + Math.sin(b) * step * 1.6], [at[0] + Math.cos(b + 0.3) * step * 2.6, at[1] + Math.sin(b + 0.3) * step * 2.6]]); }
  }
  return lines;
})();
function cracks(ctx, W, H, k) {
  const S = Math.min(W, H), ox = W * 0.42, oy = H * 0.36;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [width, colour, dx] of [[0.007, `rgba(${INK}, 0.92)`, 0], [0.0022, 'rgba(235, 242, 255, 0.55)', 0.0015]]) {
    ctx.lineWidth = width * S; ctx.strokeStyle = colour; ctx.beginPath();
    for (const pts of CRACKS) {
      const n = Math.max(1, Math.round(k * (pts.length - 1)));
      pts.slice(0, n + 1).forEach(([x, y], i) => (i ? ctx.lineTo(ox + (x + dx) * S, oy + (y + dx) * S) : ctx.moveTo(ox + (x + dx) * S, oy + (y + dx) * S)));
    }
    ctx.stroke();
  }
  ctx.restore();
}
// One flash: lightens the whole picture, `a` of the way to the colour.
function flash(ctx, W, H, rgb, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`; ctx.fillRect(0, 0, W, H); ctx.restore();
}
// The drain: `g` of the way to grey, darkened, and a vignette (blend modes a phone's browser has, not a canvas filter).
function drain(ctx, W, H, g, dark, vignette) {
  if (g <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128, 128, 128, ${g.toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(6, 5, 10, ${(dark * g).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.22, W / 2, H * 0.45, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)'); vg.addColorStop(1, `rgba(0, 0, 0, ${(vignette * g).toFixed(3)})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
// The room's light, dim and red (multiplied in), at level `k`.
function redRoom(ctx, W, H, k) {
  if (k <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(255, 66, 60, ${(0.72 * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(110, 4, 8, ${(0.16 * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(24, 0, 4, ${(0.2 * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// The falling crate's shadow over the Panel's view, darker at the top: growing from the let-go to about 40% when the
// crate comes near their eye (A.near), where the room stops drawing it; from there to near black at the contact. With
// no near moment the same curve runs to the contact.
function shadow(ctx, W, H, A, now) {
  const near = A.near ?? A.fallFrom + 0.2 * (A.contact - A.fallFrom);
  let top, foot, reach;
  if (now < near) { const u = clamp((now - A.fallFrom) / Math.max(1, near - A.fallFrom)); top = 0.82 * u ** 1.5; foot = 0; reach = 0.3 + 0.7 * u; }
  else { const v = clamp((now - near) / Math.max(1, A.contact - near)), e = v * v * (3 - 2 * v); top = 0.82 + 0.13 * e; foot = 0.9 * e; reach = 1; }
  const sh = ctx.createLinearGradient(0, 0, 0, H * reach);
  sh.addColorStop(0, `rgba(8, 6, 16, ${top.toFixed(3)})`); sh.addColorStop(1, `rgba(8, 6, 16, ${foot.toFixed(3)})`);
  ctx.save(); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H); ctx.restore();
}
// Draws this view's endings over its picture. `e`: the room's endings ({ a, b, c }, each null or its times); `role`:
// 'winch' or 'panel'.
export function drawEndings(ctx, W, H, role, e, now, reduced) {
  if (!e) return;
  const A = e.a, B = e.b;
  // A, the Panel crushed, their own view: the crate's shadow covers it as it falls; then one flash, a jolt (the room's)
  // and ink cracks, and it drains to grey and darkens, with a vignette, over 0.6 s. The near-black of the shadow lifts
  // into the grey over 0.26 s, under the flash.
  if (A && role === 'panel') {
    if (!reduced && now >= A.fallFrom && now < A.contact) shadow(ctx, W, H, A, now);
    if (now >= A.contact) {
      const t = now - A.contact, g = reduced ? 1 : 1 - (1 - clamp(t / 600)) ** 2;
      drain(ctx, W, H, g, 0.5, 0.8);
      if (!reduced && t < 260) { ctx.save(); ctx.fillStyle = `rgba(8, 6, 16, ${(0.92 * (1 - t / 260) ** 2).toFixed(3)})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      cracks(ctx, W, H, reduced ? 1 : clamp(t / 80));
      if (!reduced && t < 120) flash(ctx, W, H, '255, 244, 228', 0.8 * (1 - t / 120) ** 2);
    }
  }
  // A, the Winch's view: the impact stays where it happens (the room's burst of light at the crate, its dust,
  // splinters, sparks and shake); then the room's light settles into a slow, dim red pulse (2.6 s; held still with
  // reduced motion).
  if (A && role === 'winch' && now >= A.contact) {
    const t = now - A.contact;
    const ramp = reduced ? 1 : clamp((t - 500) / 900);
    redRoom(ctx, W, H, ramp * (reduced ? 0.9 : 0.78 + 0.22 * Math.cos(((t - 500) / 2600) * 2 * Math.PI)));
  }
  // B, the Winch crushed, their own view: one flash at the contact (the cab's tilt and shake are the room's); then the
  // view drains to grey with a vignette over 0.6 s.
  if (B && role === 'winch' && now >= B.contact) {
    const t = now - B.contact, g = reduced ? 1 : 1 - (1 - clamp(t / 600)) ** 2;
    drain(ctx, W, H, g, 0.35, 0.85);
    if (!reduced && t < 150) flash(ctx, W, H, '255, 250, 240', 0.85 * (1 - t / 150) ** 2);
  }
}
// The latest ending event at or before `now` (where a reduced-motion crossfade starts), or null.
export function lastEnding(e, now) {
  let t = null;
  for (const k of ['a', 'b', 'c']) { const x = e?.[k]; if (x && x.at <= now && (t === null || x.at > t)) t = x.at; }
  return t;
}
