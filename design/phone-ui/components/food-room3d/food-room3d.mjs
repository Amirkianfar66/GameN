// The Food Task's 3D room: Designer's runtime component (design/phone-ui/components/food-room3d).
//
// One player's view of the Supply Room in 3D, painted, from their own seat: the Winch's from the crane's cab, the
// Panel's from their station under the crate's path at 5. The Food component (design/phone-ui/components/food, food-0.2.0 and later)
// mounts it behind its controls when the app gives it as the room3d input. The first successful render replaces the
// seat's opening still. If the room cannot start, fails or loses its WebGL context, the component shows the 2D room.
//
//   const room = await createFoodRoom3d({ canvas, characters: { winch, panel }, reducedMotion, onLost });
//   room.update(participantTask, now);                // this seat's own participant view, at the match time (ms)
//   room.render({ width, height, dpr, below });       // CSS px, device pixels per px, the share the controls cover
//   room.setReducedMotion(reduced);                   // the endings' end states, crossfaded, and no shake
//   room.dispose();                                   // frees the GPU's memory; the canvas is left empty
//   await room.idle();                                // tests and captures: the figures' arms for this frame drawn
//
// What it reads: the seat's own participant view as the server sends it for the Food Task (its panel, crate, broken
// crates, events, people, seats and stages), the match time, and the two participants' characters, which are public.
// It never reads the warning window, a hazard, a roll, the outcome or the gesture, and it sends nothing: every press is
// the Food component's. The engine decides everything; the room draws where the engine has things at that moment.
//
// It draws into the given 2D canvas: the room, drawn by its own WebGL renderer, then the painted look's vignette and
// the endings' screen effects. A missing WebGL throws from here; a lost context calls onLost.

import { createFoodRoom } from './room.mjs';
import { drawEndings, lastEnding } from './endings.mjs';

/** The reduced-motion crossfade from the last frame drawn before an ending's event to its end state, ms. */
const CROSS_MS = 400;

export async function createFoodRoom3d({ canvas, characters, reducedMotion = false, onLost = () => {} } = {}) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) throw new TypeError('Food room 3D: a canvas with a 2D context is needed');
  if (!characters?.winch || !characters?.panel) throw new TypeError('Food room 3D: characters must name the Winch\'s and the Panel\'s');
  const room = await createFoodRoom({ characters });
  const gl = room.renderer.domElement;
  let reduced = !!reducedMotion, task = null, now = 0, role = 'winch', drew = null, disposed = false;
  let crossAt = null, before = null, prev = null, firstPaint = true;
  const lost = event => { event.preventDefault(); if (!disposed) onLost(); };
  gl.addEventListener('webglcontextlost', lost);

  /** Reduced motion: an ending's end state fades in over the last frame drawn before its event. */
  function crossfade(W, H) {
    const t = lastEnding(drew.endings, now);
    if (t === null) crossAt = null;
    else if (t !== crossAt) { crossAt = t; before = prev?.width === W && prev?.height === H ? prev : null; prev = null; }
    if (t !== null && now - t < CROSS_MS && before) {
      ctx.save(); ctx.globalAlpha = 1 - Math.max(0, (now - t) / CROSS_MS); ctx.drawImage(before, 0, 0); ctx.restore();
      return;
    }
    if (!prev || prev.width !== W || prev.height !== H) { prev = canvas.ownerDocument.createElement('canvas'); prev.width = W; prev.height = H; }
    const g = prev.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(canvas, 0, 0);
  }

  return {
    update(participantTask, at) {
      if (disposed || !participantTask) return;
      task = participantTask; now = at; role = task.selfControl === 'PANEL' ? 'panel' : 'winch';
      drew = room.setTask(task, now, { reduced });
    },
    render({ width, height, dpr = 1, below = 0 }) {
      if (disposed || !drew || width < 2 || height < 2) return false;
      const W = Math.round(width * dpr), H = Math.round(height * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const frame = room.render(role, { width, height, dpr, below });
      if (firstPaint && room.renderer.getContext().isContextLost()) throw new Error('Food room lost its WebGL context before the first frame');
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(frame, 0, 0, W, H);
      // The painted look darkens toward the view's edges.
      const vg = ctx.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.78);
      vg.addColorStop(0, 'rgba(10,8,28,0)'); vg.addColorStop(1, 'rgba(10,8,28,0.5)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      // The endings' screen effects: the Panel crushed, the Winch crushed, the delivery.
      drawEndings(ctx, W, H, role, drew.endings, now, reduced);
      if (reduced) crossfade(W, H);
      firstPaint = false;
      return true;
    },
    setReducedMotion(value) { reduced = !!value; },
    /** For tests and captures: resolves once the figures' arms for the current frame are drawn. */
    idle: () => room.figuresIdle(),
    dispose() {
      if (disposed) return;
      disposed = true;
      gl.removeEventListener('webglcontextlost', lost);
      room.dispose();
      prev = before = null;
    },
  };
}
