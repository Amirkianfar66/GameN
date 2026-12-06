(async () => {
  // The visitor's working hand at the food unit against the painted unit (RA-A-4), for each of those who visit
  // (the three at their stations, and Atlas, who walks in from out of view):
  // where the hand is when it takes the handle, when the hatch is up, and when it is at the tray. The hand's point is
  // the drawing's own (4.4 units past the wrist along the forearm); its box is what the page draws.
  const b = window.built, P = b.P, d = window.director;
  const {skeleton} = await import(new URL('../page/people/room-b-people/turn.mjs', location.href).href);
  const {hatchPlaces} = await import(new URL('../page/people/room-b-views/capsule-parts.mjs', location.href).href);
  const r1 = n => Math.round(n * 10) / 10;
  const toPainting = ([x, y]) => [x * P.k + P.slice.x0, y * P.k + P.slice.y0];
  const stageRect = document.getElementById('stage').getBoundingClientRect();
  const places = b.capsule.parts.places;
  void hatchPlaces;
  const target = {handleShut: toPainting(places.handleShut).map(r1), handleOpen: toPainting(places.handleOpen).map(r1), tray: toPainting(places.tray).map(r1)};
  const out = {target, visitors: {}};
  for (const id of Object.keys(b.walks)) {
    const first = d.stepTo(id, 'stocked', 0), v = d.visits.get(id), rows = [];
    for (let i = 0; i < first.count; i += 1) {
      const f = v.visit.frames[i];
      if (f.part !== 'at') continue;
      d.stepTo(id, 'stocked', i);
      const at = v.w.placed, e = f.entry, sk = skeleton(e.v.pose, e.v.view), side = e.seen >= 0 ? 'N' : 'F';
      const w = sk[`w${side}`], el = sk[`e${side}`], l = Math.hypot(w[0] - el[0], w[1] - el[1]) || 1, hand = [w[0] + ((w[0] - el[0]) / l) * 4.4, w[1] + ((w[1] - el[1]) / l) * 4.4];
      const stage = [at.feet[0] + (62 - hand[0]) * at.unit, at.feet[1] + (hand[1] - 233) * at.unit];
      const g = v.w.figure.querySelector(`[data-rb-part="hand${side}"]`), r = g ? g.getBoundingClientRect() : null;
      const box = r && r.width ? [...toPainting([r.left - stageRect.left, r.top - stageRect.top]), ...toPainting([r.right - stageRect.left, r.bottom - stageRect.top])].map(r1) : null;
      rows.push({i, label: f.label ?? null, open: f.capsule ? f.capsule.open : null, portion: f.capsule ? f.capsule.portion : null, seen: r1(e.seen), hand: toPainting(stage).map(r1), box});
    }
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const nearest = (rowsIn, q) => rowsIn.reduce((best, row) => (dist(row.hand, q) < dist(best.hand, q) ? row : best), rowsIn[0]);
    const side = rows.filter(row => Math.abs(row.seen - rows[Math.floor(rows.length / 2)].seen) < 1);
    const shut = nearest(side.filter(row => row.open !== null && row.open < 0.02), target.handleShut), up = nearest(side.filter(row => row.open > 0.98), target.handleOpen), tray = nearest(side, target.tray);
    out.visitors[id] = {
      frames: rows.length, seenAtUnit: side[0]?.seen, feet: v.w.placed ? toPainting(v.w.placed.feet).map(r1) : null,
      grip: {frame: shut.i, hand: shut.hand, off: r1(dist(shut.hand, target.handleShut)), box: shut.box},
      hatchUp: {frame: up.i, hand: up.hand, off: r1(dist(up.hand, target.handleOpen)), box: up.box},
      atTray: {frame: tray.i, hand: tray.hand, off: r1(dist(tray.hand, target.tray)), box: tray.box},
      leftmost: Math.min(...rows.filter(row => row.box).map(row => row.box[0])), labels: [...new Set(rows.map(row => row.label).filter(Boolean))],
    };
    d.cancel(id);
  }
  return out;
})()
