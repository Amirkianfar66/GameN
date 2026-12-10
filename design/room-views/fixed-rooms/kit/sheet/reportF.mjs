// A fixed room's camera report (sheets FC, FH, FJ, FP): the shared camera, each phone's slice of the painting, each place where the
// approved layout puts it (in the room, in the painting, and on each phone with its height, margins and tag), what each view keeps
// clear, and each person's light (from the chest, 1.2 m up: azimuth 0 straight into the picture, +90 screen right, -90 screen left,
// 180 toward the camera; elevation above the horizontal; share by 1/d², the lamps as points). Reads ../page/views.json (the plan
// page's checks) and the layout. Usage: node reportF.mjs <FC|FH|FJ|FP>; writes camera-report-<x>.json. Generates nothing.
import { readFileSync, writeFileSync } from 'fs';
import { guides, slice, PHONES, FP, GHY, GCX, GW, GH } from './guideF.mjs';
import { UNIT_M } from '../../roomb/ring/ring4b.mjs';
import { EYE } from '../rooms.mjs';
const DIR = new URL('./', import.meta.url).pathname, code = process.argv[2], G = guides(code), { S, room, cam, lights } = G, x = S.file;
const V = JSON.parse(readFileSync(DIR + '../page/views.json', 'utf8')), D = a => +a.toFixed(1), r2 = n => +n.toFixed(2);
const views = PHONES.map(([W, H]) => ({ W, H, s: slice(room, [W, H]) }));
const people = Object.fromEntries(room.people.map(p => {
  const z = p.z - cam.C[2], xx = p.x - cam.C[0], u = (FP * UNIT_M) / z, at = [GCX + (FP * xx) / z, GHY + (FP * (EYE - p.Y)) / z], chest = [p.x, p.Y + 1.2 * (p.pose === 'bedLying' ? 0.3 : p.pose === 'sit' || /Sit|Hunched|bed/.test(p.pose) ? 0.6 : 1), p.z];
  const L = lights.map(c => { const d = [c[0] - chest[0], c[1] - chest[1], c[2] - chest[2]], dist = Math.hypot(...d); return { at: c.map(r2), distM: r2(dist), azimuthDeg: D((Math.atan2(d[0], d[2]) * 180) / Math.PI), elevationDeg: D((Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / Math.PI), w: 1 / (dist * dist) }; });
  const tot = L.reduce((s, l) => s + l.w, 0); for (const l of L) { l.share = r2(l.w / tot); delete l.w; }
  const phones = Object.fromEntries(views.map(({ W, H }) => { const v = V.views[`${room.id}-${W}-100`], c = v.per[p.id], v2 = V.views[`${room.id}-${W}-200`].per[p.id];
    return [`${W}x${H}`, { heightPx: c.heightPx, marginsPx: { left: c.margins[0], right: c.margins[1], top: c.margins[2], foot: c.margins[3] }, press: c.press, tagAt100: c.tagAt, tagAt200: v2.tagAt, faceCovered: c.faceCovered }]; }));
  return [p.id, { name: p.name, crew: p.crew, standIn: true, pose: p.pose, mirror: !!p.mirror, about: p.about, at: [r2(p.x), r2(p.z)], on: p.Y ? `${r2(p.Y)} m up` : 'the floor', distM: r2(Math.hypot(xx, z)),
    painting: { anchor: at.map(D), unitPx: +u.toFixed(4), standingCrewPx: Math.round(239.7 * u) }, phones, lights: L }];
}));
const clear = Object.fromEntries(views.map(({ W, H }) => [`${W}x${H}`, V.views[`${room.id}-${W}-100`].clear.map(c => ({ name: c.name, shownPct: c.shownPct, covered: c.covered }))]));
const report = { sheet: S.name, room: room.name, roomId: room.id, version: { FP: 2 }[code] ?? 1, date: { FC: '2026-11-29', FP: '2026-11-29' }[code] ?? '2026-11-28',
  layout: { page: 'Fixed Rooms at Eye Level', version: '1795876364-6a19', approved: 'the owner, about 18:29 UTC on 28 November: "Ok as you recommend" (the shared third-person view kept; the layouts as the page shows them; #280 at 1d9ad63a)' },
  camera: { painting: [GW, GH], lens: 'straight lines, level, every vertical upright', acrossDeg: 80, focalPx: +FP.toFixed(1), horizonY: GHY, eyeM: EYE, at: cam.C, yaw: 'straight in, toward the back wall (0)', where: "in the room's open front, in the middle",
    phones: { downDeg: 5, how: room.talk ? `the talk screen's stage, under its top bar: 70 degrees across where the painting covers the stage's height, else as much of the painting's height as stays inside it (${views.filter(v => v.s.fov < 70).map(v => `${v.s.fov.toFixed(1)} at ${v.W} x ${v.H}`).join(', ')})` : "the room view's stage between the app's bars: 70 degrees across, 5 down, a centred crop of the painting",
      slices: Object.fromEntries(views.map(({ W, H, s }) => [`${W}x${H}`, { stage: [W, s.SH], fovDeg: s.fov, paintingRect: [D(s.rect.x0), D(s.rect.y0), D(s.rect.x1), D(s.rect.y1)], scale: +s.k.toFixed(4) }])) } },
  room: { size: { W: room.W, D: room.D, H: room.H }, colours: G.T, lights: lights.map(c => c.map(r2)) },
  people, keptClear: clear,
  checks: Object.fromEntries(views.flatMap(({ W, H }) => [100, 200].map(pct => { const v = V.views[`${room.id}-${W}-${pct}`]; return [`${W}x${H} ${pct}%`, v.issues.length ? v.issues : 'pass, each person as the viewer in turn']; }))) };
writeFileSync(DIR + `camera-report-${x}.json`, JSON.stringify(report, null, 1));
console.log(S.name, 'camera report:', Object.entries(people).map(([id, p]) => `${id} ${p.name} anchor ${p.painting.anchor} ${p.painting.standingCrewPx} px, light ${p.lights.map(l => `${l.azimuthDeg}°/${l.elevationDeg}° ${l.share}`).join(', ')}`).join(' | '));
