(() => {
  // Where Lyra's wrench shows on this stage, and in the painting: the wrist, and the end of the jaw as it is drawn
  // (from the drawn wrench's own box: the end farthest from the wrist), held and through the work's cycle.
  const b = window.built, person = b.people.c3, who = b.spec.stations.c3, sk = person.handle.drawn.sk, P = b.P, slot = person.slot;
  const r1 = n => Math.round(n * 10) / 10;
  const on = r => { const x = slot.feet[0] + (62 - r[0]) * slot.u, y = slot.feet[1] + (r[1] - 233) * slot.u; return {stage: [r1(x), r1(y)], painting: [r1(x * P.k + P.slice.x0), r1(y * P.k + P.slice.y0)]}; };
  const pose = who.pose, held = pose.wrench.to ? on(sk.cam.p2(pose.wrench.to)) : null;
  const stageRect = person.handle.figure.ownerDocument.getElementById('stage').getBoundingClientRect();
  const el = person.handle.figure.querySelector('[data-rb-part="wrench"]');
  const box = () => { const r = el.getBoundingClientRect(); return [r1(r.left - stageRect.left), r1(r.top - stageRect.top), r1(r.right - stageRect.left), r1(r.bottom - stageRect.top)]; };
  const out = {wrist: pose.wR.map(r1), reach: r1(Math.hypot(pose.wR[0] - pose.sR[0], pose.wR[1] - pose.sR[1], pose.wR[2] - pose.sR[2])), wristAt: on(sk.cam.p2(pose.wR)), heldAt: held, target: who.fit ? who.fit.jaw.painting : null, wrenchBoxHeld: box()};
  return out;
})()
