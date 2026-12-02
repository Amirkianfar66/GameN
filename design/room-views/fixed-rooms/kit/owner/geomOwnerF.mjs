// The four fixed rooms' owner page, step 1: each room's phone views, from the plan page's own view code (view.mjs, as the sheets'
// view runs used it): three phones (402 x 742, 390 x 844, 430 x 932), 100% and 200% text, each person in turn the viewer. The plan's
// furniture is taken out of the model (the paintings put it elsewhere): the model checks whole figures, tags, press areas, the
// overlays and faces against faces and tags; what the painted layers cover, and what the people cover, is measured on the picture
// (layersF.py). The Hospital's patients stand at the places fitted to FH-2c's beds (patients-fh-fitted.json), as sheet FH's runs.
// Writes geom.json. Generates nothing. Usage: node geomOwnerF.mjs
import { writeFileSync } from 'fs';
import { BUILD } from '../rooms.mjs';
import { phoneView, TOP, BOT } from '../view.mjs';
import { ROOMS, ORDER, PLATE, PATHS, openingPolys } from './roomsOwnerF.mjs';
const PHONES = [[402, 742], [390, 844], [430, 932]], PCTS = [100, 200];
const r2 = n => +(+n).toFixed(2), r1 = n => +(+n).toFixed(1);
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const out = { note: 'step 1 of the four fixed rooms’ owner page (geomOwnerF.mjs): the phone views from the plan’s view code, in stage px; the people and the openings in plate px', plate: PLATE, top: TOP, bot: BOT, rooms: {} };
for (const code of ORDER) {
  const C = ROOMS[code], room = BUILD[C.id]();
  room.objects = []; room.quads = room.quads.filter(q => !q.front && !q.berth); room.clear = [];
  if (code === 'FH') room.people = room.people.map(p => { const f = C.fitted.find(q => q.berth === p.id); return { ...p, x: f.place.x, z: f.place.z, Y: f.place.y }; });
  const ids = room.people.map(p => p.id), phones = {};
  let people = null;
  for (const [W, H] of PHONES) {
    const key = `${W}x${H}`, byPct = {};
    let map = null;
    for (const pct of PCTS) {
      const byViewer = {};
      let base = null;
      for (const viewer of ids) {
        const v = phoneView(room, { W, H, pct, viewer, squares: false, ink: false });
        const k = PLATE.f / v.f, m = { left: W / 2 - PLATE.cx / k, top: v.hy - PLATE.hy / k, k };
        if (!map) map = m; else if (Math.abs(map.k - m.k) > 1e-9 || Math.abs(map.top - m.top) > 1e-9) throw new Error('the camera changed within a phone');
        const toStage = ([x, y]) => [m.left + x / m.k, m.top + y / m.k];
        // what the tags cover of the things kept clear (in stage px, sampled every 0.5 px)
        const tagCover = {};
        for (const [name, list] of Object.entries(C.keptClear)) {
          const polys = list.flatMap(n => openingPolys(C.openings[n])).map(pp => pp.map(toStage)), pts = polys.flat();
          const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
          let n = 0, under = 0; const by = {};
          for (let y = y0 + 0.25; y < y1; y += 0.5) for (let x = x0 + 0.25; x < x1; x += 0.5) { if (!polys.some(pp => inPoly(pp, x, y))) continue; n += 1;
            const t = v.tags.find(t2 => x >= t2.x0 && x <= t2.x1 && y >= t2.y0 && y <= t2.y1); if (t) { under += 1; by[t.id] = (by[t.id] ?? 0) + 1; } }
          if (under) tagCover[name] = { pct: Math.round((100 * under) / Math.max(1, n)), by: Object.fromEntries(Object.entries(by).map(([id, c]) => [id, Math.round((100 * c) / n)])) };
        }
        byViewer[viewer] = { issues: v.issues, tags: v.tags.map(t => ({ id: t.id, x0: r2(t.x0), y0: r2(t.y0), x1: r2(t.x1), y1: r2(t.y1), at: t.at })), squares: v.squares.map(s => ({ id: s.id, x0: r2(s.x0), y0: r2(s.y0), x1: r2(s.x1), y1: r2(s.y1) })), tagCover,
          per: Object.fromEntries(Object.entries(v.per).map(([id, c]) => [id, { whole: c.whole, margins: c.margins, press: c.press, pressInside: c.pressInside, tagAt: c.tagAt, faceCovered: c.faceCovered }])) };
        if (!base) base = { SH: v.SH, fov: v.fov, f: r2(v.f), hy: r1(v.hy), chrome: Object.fromEntries(Object.entries(v.chrome).map(([n, b]) => [n, { x0: r2(b.x0), y0: r2(b.y0), x1: r2(b.x1), y1: r2(b.y1) }])),
          figs: v.figs.map(fg => ({ id: fg.id, anchor: fg.anchor, head: fg.head, u: fg.u, box: fg.box })) };
        if (!people && W === 402 && pct === 100) people = room.people.map(p => { const fg = v.figs.find(q => q.id === p.id), toPlate = ([x, y]) => [r2((x - m.left) * m.k), r2((y - m.top) * m.k)];
          return { id: p.id, name: p.name, num: p.num, pose: p.pose, mirror: !!p.mirror, status: p.status ?? null, office: p.office ?? null, plate: { anchor: toPlate(fg.anchor), u: +(fg.u * m.k).toFixed(4), head: toPlate(fg.head), headR: r2(30 * fg.u * m.k) } }; });
      }
      byPct[pct] = { ...base, byViewer };
    }
    phones[key] = { W, H, talk: !!room.talk, SH: byPct[100].SH, top: TOP, bot: room.talk ? 0 : BOT, plate: { left: +map.left.toFixed(3), top: +map.top.toFixed(3), k: +map.k.toFixed(6) }, byPct };
  }
  // the people stand where their camera report (the Hospital: the fitted places) puts them: within half a pixel on the plate
  for (const p of people) {
    const ref = code === 'FH' ? C.fitted.find(q => q.berth === p.id).onThePicture : C.report.people[p.id].painting, refU = ref.unitPx;
    const d = Math.hypot(p.plate.anchor[0] - ref.anchor[0], p.plate.anchor[1] - ref.anchor[1]);
    p.plate.fromReportPx = +d.toFixed(2); p.plate.unitVsReport = +(p.plate.u / refU).toFixed(4);
    if (d > 0.75 || Math.abs(p.plate.u / refU - 1) > 0.002) throw new Error(`${code} ${p.id} is ${d.toFixed(2)} px from its report's place (unit ${p.plate.u} vs ${refU})`);
  }
  out.rooms[code] = { code, id: C.id, name: C.name, people, phones, order: C.order,
    layers: C.layers.map(l => ({ ...l, from: PATHS.SH + `pub-${C.x}/_dry/${l.file}`, recordFile: PATHS.SH + `pub-${C.x}/_dry/${l.record}` })),
    plate: C.plate, keptClear: Object.fromEntries(Object.entries(C.keptClear).map(([name, list]) => [name, list.flatMap(n => openingPolys(C.openings[n]))])) };
  const issues = [...new Set(Object.values(phones).flatMap(ph => Object.values(ph.byPct).flatMap(b => Object.values(b.byViewer).flatMap(v => v.issues))))];
  console.log(code, C.name, '| people', people.map(p => `${p.id} ${p.name} ${p.plate.fromReportPx}px`).join(', '), '| model issues', issues.length ? issues : 'none',
    '| tags over kept-clear', JSON.stringify([...new Set(Object.entries(phones).flatMap(([k, ph]) => Object.entries(ph.byPct).flatMap(([pct, b]) => Object.values(b.byViewer).flatMap(v => Object.entries(v.tagCover).map(([n, c]) => `${k}@${pct}: ${n} ${c.pct}% (${Object.keys(c.by).join(',')})`)))))]));
}
writeFileSync(PATHS.DIR + 'geom.json', JSON.stringify(out));
console.log('geom.json written');
