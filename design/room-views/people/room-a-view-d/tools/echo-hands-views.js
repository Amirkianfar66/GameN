(async () => {
  // Echo's hands on this stage against the painted places they are fitted to, in any view, and how near the stage's
  // edges the arms come through the work's cycle. Wrists from the drawing's own skeleton; arms from what is drawn.
  const b = window.built, person = b.people.c9, who = b.spec.stations.c9, h = person.handle, sk = h.drawn.sk, P = b.P, slot = person.slot;
  const ARMS = who.arms ?? (await import(new URL('../page/people/room-a-views/people-a.mjs', location.href).href)).ECHO_ARMS;
  const r1 = n => Math.round(n * 10) / 10;
  const toStage = r => [slot.feet[0] + (62 - r[0]) * slot.u, slot.feet[1] + (r[1] - 233) * slot.u];
  const toPainting = ([x, y]) => [x * P.k + P.slice.x0, y * P.k + P.slice.y0];
  const stageRect = document.getElementById('stage').getBoundingClientRect();
  const boxOf = el => { if (!el) return null; const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null; return [r1(r.left - stageRect.left), r1(r.top - stageRect.top), r1(r.right - stageRect.left), r1(r.bottom - stageRect.top)]; };
  const part = name => h.figure.querySelector(`[data-rb-part="${name}"]`);
  const left = sk.near === 'L' ? 'N' : 'F', right = left === 'N' ? 'F' : 'N';
  const wrists = {};
  for (const moment of ['cables', 'out', 'up']) {
    const target = who.fit[moment].wrist, at = toPainting(toStage(sk.cam.p2(ARMS[moment].wL)));
    wrists[moment] = {target, drawn: at.map(r1), off: r1(Math.hypot(at[0] - target[0], at[1] - target[1])), stage: toStage(sk.cam.p2(ARMS[moment].wL)).map(r1)};
  }
  const rw = toPainting(toStage(sk.cam.p2(who.pose.wR)));
  wrists.right = {target: who.fit.right.wrist, drawn: rw.map(r1), off: r1(Math.hypot(rw[0] - who.fit.right.wrist[0], rw[1] - who.fit.right.wrist[1])), stage: toStage(sk.cam.p2(who.pose.wR)).map(r1)};
  // Through the cycle, one drawing at a time: each arm's box on the stage, and the least room to the stage's edges.
  const names = [`arm${left}`, 'armOut', 'armUp', `arm${right}`, 'wireOut', 'wireUp'], boxes = {}, least = {left: {px: Infinity}, right: {px: Infinity}, top: {px: Infinity}};
  for (let k = 0; k * (1000 / 12) < 10400; k += 1) {
    const t = k * (1000 / 12);
    h.at(t === 0 ? 1 : t);
    for (const name of names) {
      const box = boxOf(part(name));
      if (!box) continue;
      boxes[name] = boxes[name] ? [Math.min(boxes[name][0], box[0]), Math.min(boxes[name][1], box[1]), Math.max(boxes[name][2], box[2]), Math.max(boxes[name][3], box[3])] : box;
      if (box[0] < least.left.px) least.left = {px: box[0], part: name, t: Math.round(t)};
      if (P.W - box[2] < least.right.px) least.right = {px: r1(P.W - box[2]), part: name, t: Math.round(t)};
      if (box[1] < least.top.px) least.top = {px: box[1], part: name, t: Math.round(t)};
    }
  }
  h.hold();
  return {near: sk.near, wrists, boxes, least, note: 'boxes in stage px, over the whole cycle: each arm from shoulder to hand as that moment draws it'};
})()
