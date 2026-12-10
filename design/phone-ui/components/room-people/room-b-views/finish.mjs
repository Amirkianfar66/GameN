// finishAt, the lamp's edge and the ink's weight at a depth, with its rounding: lines 27 and 92 to 96 of #335's
// room-b-views/walker.mjs, as they are. The walker itself is the second version's, and is not ported.
// Ported into room-people-0.1.0 from #335 at 670c6f12: sources.json lists every line that differs.

const r2 = n => Math.round(n * 100) / 100;

/** The lamp's edge and the ink's weight for a figure at a depth, as the accepted people have them at theirs. */
export function finishAt(depthM) {
  const d = Math.max(0.7, Math.min(3.6, depthM));
  return {edge: {band: r2(2.5 + (d - 1.64) * 0.53), inside: r2(1.3 + (d - 1.64) * 0.41)}, weight: r2(Math.max(0.88, Math.min(1.05, 1 - (d - 1.64) * 0.06)))};
}
