// Run in the look page: where each person's joints are drawn, in painting pixels.
(() => {
  const {P, people} = window.built, out = {};
  const toPainting = ([sx, sy]) => [Math.round((P.slice.x0 + sx * P.k) * 10) / 10, Math.round((P.slice.y0 + sy * P.k) * 10) / 10];
  for (const [id, person] of Object.entries(people)) {
    const sk = person.handle.drawn.sk, {feet, u} = person.slot, row = {};
    const on = p => toPainting([feet[0] + (62 - p[0]) * u, feet[1] + (p[1] - 233) * u]);
    for (const key of ['head', 'headC', 'neck', 'sN', 'sF', 'eN', 'eF', 'wN', 'wF', 'pelvis', 'kN', 'kF', 'aN', 'aF']) if (sk[key]) row[key] = on(sk[key]);
    row.near = sk.near;
    row.feet = toPainting(feet);
    out[person.slot.name] = row;
  }
  return out;
})()
