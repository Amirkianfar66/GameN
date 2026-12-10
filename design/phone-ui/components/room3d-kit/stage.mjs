// The stage of a painted 3D room: its own WebGL renderer, drawn into the host's 2D canvas as the Food room is, only when
// something has changed. A room that stays on screen for minutes draws a frame when its view, its size or its light
// changes, and otherwise nothing: no loop runs, so nothing runs while the page is hidden either.
//
//   const stage = createStage({ canvas, onLost });          // throws if there is no WebGL
//   stage.draw(scene, camera, { width, height, dpr }, after) // after(ctx, W, H): the painted look's overlay
//   stage.dispose();                                         // frees the GPU's memory; the canvas is left empty

import * as THREE from 'three';

export function createStage({ canvas, onLost = () => {} }) {
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) throw new TypeError('A painted room needs a canvas with a 2D context');
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('No WebGL: the room keeps its 2D picture');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const gl = renderer.domElement;
  let disposed = false;
  const lost = event => { event.preventDefault(); if (!disposed) onLost(); };
  gl.addEventListener('webglcontextlost', lost);
  return {
    renderer, ctx,
    draw(scene, camera, { width, height, dpr = 1 }, after = null) {
      if (disposed) return false;
      const W = Math.round(width * dpr), H = Math.round(height * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(gl, 0, 0, W, H);
      after?.(ctx, W, H);
      return true;
    },
    clear() { ctx.clearRect(0, 0, canvas.width, canvas.height); },
    dispose() {
      if (disposed) return;
      disposed = true;
      gl.removeEventListener('webglcontextlost', lost);
      renderer.dispose(); renderer.forceContextLoss?.();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
