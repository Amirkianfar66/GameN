(async () => {
  // Echo's hands on this stage against the painted places they are fitted to (RA-A-4), and how far right any hand
  // goes through the work's cycle. Wrists from the drawing's own skeleton; hands from what is drawn (the page's boxes).
  const b = window.built, person = b.people.c9, who = b.spec.stations.c9, h = person.handle, sk = h.drawn.sk, P = b.P, slot = person.slot;
  const {ECHO_ARMS} = await import(new URL('../page/people/room-a-views/people-a.mjs', location.href).href);
  const r1 = n => Math.round(n * 10) / 10;
  const toStage = r => [slot.feet[0] + (62 - r[0]) * slot.u, slot.feet[1] + (r[1] - 233) * slot.u];
  const toPainting = ([x, y]) => [x * P.k + P.slice.x0, y * P.k + P.slice.y0];
  const stageRect = document.getElementById('stage').getBoundingClientRect();
  const boxOf = el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null; const a = toPainting([r.left - stageRect.left, r.top - stageRect.top]), c = toPainting([r.right - stageRect.left, r.bottom - stageRect.top]); return [r1(a[0]), r1(a[1]), r1(c[0]), r1(c[1])]; };
  const part = name => h.figure.querySelector(`[data-rb-part="${name}"]`);
  const wrists = {};
  for (const [moment, target] of [['cables', who.fit.cables.wrist], ['out', who.fit.out.wrist], ['up', who.fit.up.wrist]]) {
    const at = toPainting(toStage(sk.cam.p2(ECHO_ARMS[moment].wL)));
    wrists[moment] = {target, drawn: at.map(r1), off: r1(Math.hypot(at[0] - target[0], at[1] - target[1])), stage: toStage(sk.cam.p2(ECHO_ARMS[moment].wL)).map(r1)};
  }
  const right = toPainting(toStage(sk.cam.p2(who.pose.wR)));
  wrists.right = {target: who.fit.right.wrist, drawn: right.map(r1), off: r1(Math.hypot(right[0] - who.fit.right.wrist[0], right[1] - who.fit.right.wrist[1])), stage: toStage(sk.cam.p2(who.pose.wR)).map(r1)};
  // Through the cycle, one drawing at a time: the boxes of the left hand (in its arm as each moment draws it) and the right hand.
  const far = {left: {x: -1, t: 0, moment: ''}, right: {x: -1, t: 0}}, boxes = {};
  for (let k = 0; k * (1000 / 12) < 10400; k += 1) {
    const t = k * (1000 / 12);
    h.at(t === 0 ? 1 : t);
    for (const [name, key] of [['handN', 'cables'], ['armOut', 'out'], ['armUp', 'up']]) {
      const box = boxOf(part(name));
      if (!box) continue;
      if (!boxes[key]) boxes[key] = box; else boxes[key] = [Math.min(boxes[key][0], box[0]), Math.min(boxes[key][1], box[1]), Math.max(boxes[key][2], box[2]), Math.max(boxes[key][3], box[3])];
      if (box[2] > far.left.x) far.left = {x: box[2], t: Math.round(t), moment: key};
    }
    const rb = boxOf(part('handF'));
    if (rb) { boxes.rightHand = boxes.rightHand ? [Math.min(boxes.rightHand[0], rb[0]), Math.min(boxes.rightHand[1], rb[1]), Math.max(boxes.rightHand[2], rb[2]), Math.max(boxes.rightHand[3], rb[3])] : rb; if (rb[2] > far.right.x) far.right = {x: rb[2], t: Math.round(t)}; }
  }
  h.hold();
  return {wrists, boxes, far, note: 'boxes in painting px: handN is the left hand alone; armOut and armUp are the whole left arm in that moment (shoulder to hand), so their right edge is the shoulder'};
})()
