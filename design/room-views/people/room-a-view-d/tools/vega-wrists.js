(() => {
  // Vega at the desk on this stage: where the wrists, the knees and the ankles are drawn, on the stage and in the
  // painting, from the drawing's own skeleton (the held pose).
  const b = window.built, person = b.people.c1, sk = person.handle.drawn.sk, P = b.P, slot = person.slot;
  const r1 = n => Math.round(n * 10) / 10;
  const on = r => { const x = slot.feet[0] + (62 - r[0]) * slot.u, y = slot.feet[1] + (r[1] - 233) * slot.u; return {stage: [r1(x), r1(y)], painting: [r1(x * P.k + P.slice.x0), r1(y * P.k + P.slice.y0)]}; };
  const L = sk.near === 'L' ? 'N' : 'F', R = L === 'N' ? 'F' : 'N';
  return {near: sk.near, wrists: {left: on(sk[`w${L}`]), right: on(sk[`w${R}`])}, knees: {left: on(sk[`k${L}`]), right: on(sk[`k${R}`])}, ankles: {left: on(sk[`a${L}`]), right: on(sk[`a${R}`])}};
})()
