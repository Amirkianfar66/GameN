// The stage of a painted 3D room: its own WebGL renderer, drawn into the host's 2D canvas as the Food room is, only when
// something has changed. A room that stays on screen for minutes draws a frame when its view, its size or its light
// changes, and otherwise nothing: no loop runs, so nothing runs while the page is hidden either.
//
//   const stage = createStage({ canvas, onLost });          // throws if there is no WebGL (support.mjs)
//   stage.draw(scene, camera, { width, height, dpr }, after) // after(ctx, W, H): the painted look's overlay
//   stage.dispose();                                         // frees the GPU's memory; the canvas is left empty

import * as THREE from 'three';
import { assertCanPaint } from './support.mjs';

export function createStage({ canvas, onLost = () => {} }) {
  const ctx = assertCanPaint(canvas);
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
    /**
     * What a scene holds, for review: its meshes, triangles, distinct textures and their memory (with mipmaps), and the
     * draw calls of the last frame, and the shaders compiled. Read only; it draws nothing.
     */
    cost(scene) {
      const seen = new Set();
      let meshes = 0, triangles = 0, textureBytes = 0;
      scene.traverse(o => {
        if (!o.isMesh) return;
        meshes += 1;
        const g = o.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          const t = m?.map;
          if (!t || seen.has(t) || !t.image?.width) continue;
          seen.add(t);
          textureBytes += t.image.width * t.image.height * 4 * (t.generateMipmaps === false ? 1 : 4 / 3);
        }
      });
      return Object.freeze({ meshes, triangles: Math.round(triangles), textures: seen.size, textureBytes: Math.round(textureBytes), calls: renderer.info.render.calls, programs: renderer.info.programs?.length ?? null });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      gl.removeEventListener('webglcontextlost', lost);
      renderer.dispose(); renderer.forceContextLoss?.();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
