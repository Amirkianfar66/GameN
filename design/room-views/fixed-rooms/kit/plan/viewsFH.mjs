// Sheet FH version 1.1: the six phone views (three phones x 100% and 200% text) with each patient as the viewer, the patients at
// the places fitted to FH-2c's beds and pillows (sheet/patients-fh-fitted.json). The plan's berth boxes are taken out of the model
// (FH-2c paints the berths elsewhere), so the model checks only what does not depend on them: whole figures, tags, press areas, the
// overlays, faces against faces and tags. What the painted layers cover (the blankets in front of the patients) and what the
// patients cover (the fitted openings) is measured on the picture by covers.py. Writes sheet/views-fh.json and the 402 view's SVG.
import { readFileSync, writeFileSync } from 'fs';
import { BUILD } from './rooms.mjs';
import { phoneView, PLATE, fovFor, stageOf } from './view.mjs';
const DIR = new URL('./', import.meta.url).pathname;
const FIT = JSON.parse(readFileSync(DIR + 'sheet/patients-fh-fitted.json', 'utf8')).patients;
const room = BUILD.hospital();
room.objects = room.objects.filter(o => !o.name.startsWith('berth '));
room.quads = room.quads.filter(q => !q.berth && !(q.name ?? '').startsWith('berth '));
room.clear = [];
room.people = room.people.map(p => { const f = FIT.find(q => q.berth === p.id); return { ...p, x: f.place.x, z: f.place.z, Y: f.place.y }; });
const PHONES = [[402, 742], [390, 844], [430, 932]], out = { views: [], slices: {} };
for (const [W, H] of PHONES) for (const pct of [100, 200]) {
  const { SH } = stageOf(room, W, H), fov = fovFor(W, SH), k = (2 * PLATE.f * Math.tan((fov / 2) * Math.PI / 180)) / W;
  const slice = { x0: +(PLATE.W / 2 - (W / 2) * k).toFixed(2), x1: +(PLATE.W / 2 + (W / 2) * k).toFixed(2), y0: +(PLATE.hy - (SH * 0.5 + (W / 2 / Math.tan((fov / 2) * Math.PI / 180)) * Math.tan(-5 * Math.PI / 180)) * k).toFixed(2), k: +k.toFixed(4) };
  slice.y1 = +(slice.y0 + SH * k).toFixed(2); out.slices[`${W}x${H}`] = slice;
  for (const p of room.people) {
    const r = phoneView(room, { W, H, pct, viewer: p.id });
    // each head and tag in plate px, through the slice
    const toPlate = ([x, y]) => [+(slice.x0 + x * k).toFixed(1), +(slice.y0 + y * k).toFixed(1)];
    const R0 = id => FIT.find(q => q.berth === id).onThePicture.headRadiusPx / k;   // the head's radius in phone px (30 units)
    const figs = r.figs.map(f => ({ id: f.id, name: f.name, head: toPlate(f.head), headR: +(R0(f.id) * k).toFixed(1), anchor: toPlate(f.anchor) }));
    const tags = r.tags.map(t => ({ id: t.id, x0: +t.x0.toFixed(1), x1: +t.x1.toFixed(1), y0: +t.y0.toFixed(1), y1: +t.y1.toFixed(1), at: t.at, inside: t.x0 >= 0 && t.x1 <= W && t.y0 >= 0 && t.y1 <= SH }));
    const heads = r.figs.map(f => { const R = R0(f.id) * 0.8; return { id: f.id, inside: f.head[0] - R >= 0 && f.head[0] + R <= W && f.head[1] - R >= 0 && f.head[1] + R <= SH, margins: [Math.round(f.head[0] - R), Math.round(W - f.head[0] - R), Math.round(f.head[1] - R), Math.round(SH - f.head[1] - R)] }; });
    out.views.push({ phone: `${W}x${H}`, pct, viewer: p.id, issues: r.issues, heads, tags, figs, per: Object.fromEntries(Object.entries(r.per).map(([id, c]) => [id, { whole: c.whole, margins: c.margins, press: c.press, pressInside: c.pressInside, tagAt: c.tagAt, faceCovered: c.faceCovered }])) });
    if (W === 402 && pct === 100 && p.id === 'H1') writeFileSync(DIR + 'sheet/fh2c/view-fh-402.svg', r.svg);
  }
}
writeFileSync(DIR + 'sheet/views-fh.json', JSON.stringify(out, null, 1));
const issues = [...new Set(out.views.flatMap(v => v.issues))];
console.log('views', out.views.length, '| issues', issues.length ? issues : 'none');
for (const v of out.views.filter(v => v.viewer === 'H1')) console.log(v.phone, v.pct + '%', 'heads inside', v.heads.every(h => h.inside), 'tags inside', v.tags.every(t => t.inside), JSON.stringify(v.heads.map(h => h.margins)), v.tags.map(t => t.at).join(','));
console.log('slices', JSON.stringify(out.slices));
console.log('figs 402', JSON.stringify(out.views[0].figs));
