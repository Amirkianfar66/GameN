// Writes every view the plan page shows (4 rooms x 3 phones x 2 text sizes, press areas shown and hidden) as SVG for shots.cjs,
// and views.json: every view's checks, each viewer in turn, and the numbers the page quotes. Generates no picture.
import { writeFileSync, copyFileSync, readdirSync } from 'fs';
import { BUILD, FAMILY, EYE } from './rooms.mjs';
import { phoneView, PLATE, stageOf } from './view.mjs';
import { UNIT_M } from '../roomb/ring/ring4b.mjs';
const PHONES = [[402, 742], [390, 844], [430, 932]], out = { rooms: {}, views: {} };
for (const f of readdirSync('standins')) if (f.endsWith('.png')) copyFileSync('standins/' + f, 'page/standins/' + f);
for (const [id, make] of Object.entries(BUILD)) { const room = make(), viewer = room.people[0].id;
  // the places in the room and on the plate (1024 x 1536, 80° across, the horizon at 714.6 px)
  const places = room.people.map(p => { const z = p.z - room.camera.C[2], x = p.x - room.camera.C[0], u = (PLATE.f * UNIT_M) / z;
    return { id: p.id, name: p.name, pose: p.pose, mirror: !!p.mirror, about: p.about, x: +p.x.toFixed(2), z: +p.z.toFixed(2), on: p.Y ? `${p.Y.toFixed(2)} m up` : 'the floor', distM: +Math.hypot(x, z).toFixed(2),
      plate: { at: [+(PLATE.W / 2 + (PLATE.f * x) / z).toFixed(1), +(PLATE.hy + (PLATE.f * (EYE - p.Y)) / z).toFixed(1)], unit: +u.toFixed(4), standingPx: Math.round(239.7 * u) } }; });
  out.rooms[id] = { id, name: room.name, size: { W: room.W, D: room.D, H: room.H }, family: FAMILY[id], camera: room.camera, control: room.control, talk: !!room.talk, items: room.items, places,
    objects: room.objects.map(o => ({ name: o.name, kind: o.kind, b: o.bounds })), flats: room.quads.filter(q => q.name && !['floor', 'ceiling', 'wall', 'seam'].includes(q.kind)).map(q => ({ name: q.name, kind: q.kind, group: q.group ?? null, pts: q.pts })), viewer };
  for (const [W, H] of PHONES) for (const pct of [100, 200]) { const key = `${id}-${W}-${pct}`, all = [];
    for (const v of room.people.map(p => p.id)) { const r = phoneView(room, { W, H, pct, viewer: v }); all.push({ viewer: v, issues: r.issues }); }
    const r = phoneView(room, { W, H, pct, viewer }), r0 = phoneView(room, { W, H, pct, viewer, squares: false });
    writeFileSync(`page/shots/${key}.svg`, r0.svg); writeFileSync(`page/shots/${key}-sq.svg`, r.svg);
    out.views[key] = { room: id, W, H, pct, SH: r.SH, fov: r.fov, slice: r.slice, viewer, eachViewer: all, issues: [...new Set(all.flatMap(a => a.issues))], per: r.per, clear: r.clear, tags: r.tags.map(t => ({ id: t.id, at: t.at })), chrome: r.chrome }; } }
writeFileSync('page/views.json', JSON.stringify(out, null, 1));
const vs = Object.values(out.views); console.log(`${vs.filter(v => !v.issues.length).length} of ${vs.length} views pass, each viewer in turn (${vs.reduce((s, v) => s + v.eachViewer.length, 0)} checks)`);
