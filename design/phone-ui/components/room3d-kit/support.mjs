// Whether a painted 3D room can be drawn here, checked before Three.js is loaded: a room needs the host's 2D canvas,
// which it draws its frames into, and WebGL. Without WebGL the room throws NoWebGLError and the app keeps its 2D
// picture. This module loads nothing: the rooms' entries check here first, then load their Three.js scene on demand.

/** Thrown where there is no WebGL: the app keeps its 2D room. */
export class NoWebGLError extends Error {
  constructor() { super('No WebGL: the room keeps its 2D picture'); this.name = 'NoWebGLError'; }
}

/**
 * The host canvas's 2D context, once WebGL is known to be there. Throws TypeError without a 2D canvas and NoWebGLError
 * without WebGL. The probe's WebGL context is let go at once.
 */
export function assertCanPaint(canvas) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) throw new TypeError('A painted room needs a canvas with a 2D context');
  const doc = canvas.ownerDocument ?? globalThis.document;
  const probe = doc?.createElement?.('canvas');
  const gl = probe?.getContext?.('webgl2') || probe?.getContext?.('webgl');
  if (!gl) throw new NoWebGLError();
  gl.getExtension?.('WEBGL_lose_context')?.loseContext?.();
  return ctx;
}
