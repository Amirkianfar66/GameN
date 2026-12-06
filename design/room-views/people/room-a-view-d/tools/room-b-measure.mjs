// Room B, measured only (nothing of Room B is changed: the Lead, 30 November 2026). Two things found on Room A's
// view D are looked for on Room B's accepted page, in all five views, on its two stages, drawing by drawing through
// each visitor's stocked visit:
//   1. The frame's edge. While a walker comes into the frame or leaves it: the drawings where the walker's tag shows
//      with nothing of the walker drawn on the stage yet (the tag is ahead of the drawing); where the tag shows while
//      the feet's point is still past the stage's side, and how far the tag's top then is under the lowest drawn
//      pixel on the stage; and the drawings where part of the walker is drawn on the stage with neither the tag nor
//      the out-of-view chip.
//   2. A station's tag over a walker's body: the drawings in which a tenth or more of a station's tag has the
//      walker's drawing under it (Room A's rule (e) hides the tag then; Room B's page has no such rule).
// The walker's figure is shown alone on nothing, as the view shows it; a pixel counts when it is more than 3% there.
// Getting up and settling, Room B's page keeps the person's own station tag: those drawings are counted apart
// (ownStationTag), not as drawings with neither tag nor chip, and a person's own station tag is not counted as a
// station's tag over a walker.
// The page is Room B's own built page (its tools/build-five.mjs writes room-b-five-views.html into the page folder),
// served as its own check tools serve it.
// Usage: node tools/room-b-measure.mjs <Room B's laid-out folder, with its page built> <out json> [text %] [views, e.g. A,B]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out = '-', pct = '100', viewsArg = 'A,B,C,D,E'] = process.argv.slice(2);
const DPR = 2, r1 = n => Math.round(n * 10) / 10, r3 = n => Math.round(n * 1000) / 1000;
const server = await serve(resolve(root, 'page'), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const record = {what: `Room B's accepted page, measured only: the frame's edge and a station's tag over a walker's drawing, at ${pct}% text (stage px; captures at ${DPR} device pixels to a px)`, pct: Number(pct), rows: [], problems: []};
const page = await browser.newPage({viewport: {width: 1200, height: 1100}, deviceScaleFactor: DPR});
page.on('pageerror', e => record.problems.push(e.message));
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB?.built && document.getElementById('loading').hidden, null, {timeout: 60000});
const phones = await page.evaluate(async () => (await import('/people/room-b-views/camera.mjs')).PHONES);
for (const view of viewsArg.split(',')) for (const phone of phones) {
  await page.evaluate(([v, ph, p]) => globalThis.roomB.set({view: v, phone: ph, motion: 'live', pct: Number(p), capsule: 'stocked'}), [view, phone, pct]);
  await page.waitForFunction(([v, ph]) => globalThis.roomB.built?.view === v && globalThis.roomB.built?.phone === ph && document.getElementById('loading').hidden, [view, phone], {timeout: 60000});
  await page.evaluate(() => {
    /** Shows the walker's figure alone, or everything again. */
    globalThis.__show = (who, on) => {
      const B = globalThis.roomB, stage = document.getElementById('stage');
      if (!on) { const b = globalThis.__back; if (!b) return; for (const [el, was] of b.hidden) el.style.visibility = was; for (const [el, was] of b.grounds) el.style.background = was; globalThis.__back = null; return; }
      if (globalThis.__back) return;
      const fig = B.director.visits.get(who).w.figure, hidden = [], grounds = [];
      for (const child of fig.parentElement.children) if (child !== fig) { hidden.push([child, child.style.visibility]); child.style.visibility = 'hidden'; }
      const ov = document.getElementById('overlay');
      hidden.push([ov, ov.style.visibility]); ov.style.visibility = 'hidden';
      for (let el = stage; el; el = el.parentElement) { grounds.push([el, el.style.background]); el.style.background = 'transparent'; }
      globalThis.__back = {hidden, grounds};
    };
  });
  const ids = await page.evaluate(() => Object.keys(globalThis.roomB.built.walks));
  for (const id of ids) {
    const count = await page.evaluate(who => { const B = globalThis.roomB; B.stepTo(who, 0); return B.director.visits.get(who)?.visit.frames.length ?? 0; }, id);
    const row = {view, phone, id, name: await page.evaluate(who => globalThis.roomB.built.crew[who].name, id), drawings: count, inFrame: 0, tagAhead: [], tagBeforeFeet: [], neither: [], ownStationTag: 0, chipWithDrawing: [], overTag: [], mostOfATag: null};
    for (let n = 0; n < count; n += 1) {
      const said = await page.evaluate(([who, n]) => {
        const B = globalThis.roomB;
        B.stepTo(who, n);
        const v = B.director.visits.get(who), f = v.visit.frames[n], m = B.overlay.measure();
        // The walker's own layer has the person in this drawing (in the frame or not).
        if (!f.entry) return null;
        const s = document.getElementById('stage').getBoundingClientRect(), t = m.walkerTags.find(q => q.id === who) ?? null, w = B.director.walkers().find(q => q.id === who) ?? null;
        const el = document.querySelector(`#overlay .tag.walker[data-rb-tag="${who}"]`), seen = Boolean(t) && Boolean(el) && getComputedStyle(el).display !== 'none';
        const shown = getComputedStyle(v.w.figure).display !== 'none';
        if (shown) globalThis.__show(who, true);
        return {part: f.part, inFrame: Boolean(f.entry.inFrame), shown, tag: seen ? t.box : null, chip: m.chips.some(c => c.id === who), feet: w?.feet ?? null, W: B.built.P.W, H: B.built.P.SH,
          stations: m.tags.map(q => ({id: q.id, of: B.built.crew[q.id].name, box: q.box})), clip: {x: s.left, y: s.top, width: B.built.P.W, height: B.built.P.SH}};
      }, [id, n]);
      if (!said) continue;
      let px = 0, low = null, im = null;
      if (said.shown) {
        im = pixels(await page.screenshot({omitBackground: true, clip: said.clip}));
        await page.evaluate(who => globalThis.__show(who, false), id);
        for (let y = 0; y < im.height; y += 1) for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) { px += 1; low = (y + 1) / DPR; }
        px /= DPR * DPR;
      }
      if (said.inFrame) row.inFrame += 1;
      const feetOn = said.feet ? said.feet[0] >= 0 && said.feet[0] <= said.W : null;
      if (said.tag && px < 0.5) row.tagAhead.push({drawing: n + 1, part: said.part});
      if (said.tag && px >= 0.5 && feetOn === false) row.tagBeforeFeet.push({drawing: n + 1, part: said.part, tagUnderTheLowestPixelOnStage: low === null ? null : r1(said.tag[1] - low)});
      if (!said.tag && !said.chip && px >= 0.5) { if (said.stations.some(st => st.id === id)) row.ownStationTag += 1; else row.neither.push({drawing: n + 1, part: said.part, px: r1(px)}); }
      if (said.chip && px >= 0.5) row.chipWithDrawing.push({drawing: n + 1, part: said.part, px: r1(px), tagToo: Boolean(said.tag)});
      if (im) for (const st of said.stations) {
        if (st.id === id) continue;
        const X0 = st.box[0] * DPR, Y0 = st.box[1] * DPR, X1 = st.box[2] * DPR, Y1 = st.box[3] * DPR;
        let k = 0;
        for (let y = Math.max(0, Math.floor(Y0)); y < Math.min(im.height, Math.ceil(Y1)); y += 1) { const hy = Math.min(Y1, y + 1) - Math.max(Y0, y); for (let x = Math.max(0, Math.floor(X0)); x < Math.min(im.width, Math.ceil(X1)); x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) k += hy * (Math.min(X1, x + 1) - Math.max(X0, x)); }
        const share = k / (DPR * DPR) / ((st.box[2] - st.box[0]) * (st.box[3] - st.box[1]));
        if (!row.mostOfATag || share > row.mostOfATag.share) row.mostOfATag = {share: r3(share), of: st.of, drawing: n + 1};
        if (share >= 0.1) row.overTag.push({drawing: n + 1, part: said.part, of: st.of, share: r3(share)});
      }
    }
    await page.evaluate(() => globalThis.roomB.stepOut());
    record.rows.push(row);
    const spans = list => { const o = []; for (const x of list) { if (o.length && x === o[o.length - 1][1] + 1) o[o.length - 1][1] = x; else o.push([x, x]); } return o.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', '); };
    const by = {}; for (const q of row.overTag) (by[q.of] ??= []).push(q.drawing);
    console.log(`view ${view} ${phone} ${row.name}, ${pct}%: ${row.drawings} drawings, ${row.inFrame} in the frame; tag ahead of the drawing in ${row.tagAhead.length}${row.tagAhead.length ? ` (${spans(row.tagAhead.map(q => q.drawing))})` : ''}; tag before the feet's point is on the stage in ${row.tagBeforeFeet.length}${row.tagBeforeFeet.length ? ` (${spans(row.tagBeforeFeet.map(q => q.drawing))}; the tag ${Math.min(...row.tagBeforeFeet.map(q => q.tagUnderTheLowestPixelOnStage))} to ${Math.max(...row.tagBeforeFeet.map(q => q.tagUnderTheLowestPixelOnStage))} px under the lowest pixel on the stage)` : ''}; part of the walker on the stage with neither tag nor chip in ${row.neither.length}${row.neither.length ? ` (${spans(row.neither.map(q => q.drawing))})` : ''}; under their own station's tag in ${row.ownStationTag}; with the chip in ${row.chipWithDrawing.length}${row.chipWithDrawing.length ? ` (${spans(row.chipWithDrawing.map(q => q.drawing))}; the tag too in ${row.chipWithDrawing.filter(q => q.tagToo).length})` : ''}; another's station tag over the walker's drawing by a tenth or more in ${row.overTag.length}${row.overTag.length ? ` (${Object.entries(by).map(([of, list]) => `${of}'s ${spans(list)}`).join('; ')})` : ''}${row.mostOfATag ? `, most ${r1(row.mostOfATag.share * 100)}% (${row.mostOfATag.of}'s, drawing ${row.mostOfATag.drawing})` : ''}`);
  }
}
await browser.close();
server.close();
const sum = key => record.rows.reduce((n, r) => n + r[key].length, 0);
record.summary = {walks: record.rows.length, tagAhead: sum('tagAhead'), tagBeforeFeet: sum('tagBeforeFeet'), neither: sum('neither'), ownStationTag: record.rows.reduce((n, r) => n + r.ownStationTag, 0), chipWithDrawing: sum('chipWithDrawing'), chipAndTag: record.rows.reduce((n, r) => n + r.chipWithDrawing.filter(q => q.tagToo).length, 0), overTag: sum('overTag'), walksWithATagOverTheWalker: record.rows.filter(r => r.overTag.length).length};
console.log(`over ${record.summary.walks} walks: tag ahead of the drawing in ${record.summary.tagAhead} drawings; tag before the feet's point is on the stage in ${record.summary.tagBeforeFeet}; neither tag nor chip with part of the walker on the stage in ${record.summary.neither}; the chip with part of the walker on the stage in ${record.summary.chipWithDrawing} (the tag too in ${record.summary.chipAndTag}); another person's station tag over a walker's drawing by a tenth or more in ${record.summary.overTag} drawings of ${record.summary.walksWithATagOverTheWalker} walks`);
console.log(record.problems.length ? `PROBLEMS: ${[...new Set(record.problems)].join(' | ')}` : 'no errors');
if (out !== '-') writeFileSync(out, JSON.stringify(record, null, 1));
