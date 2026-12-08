// Room A: the name tags against a walker's own drawing, measured from the drawn pixels.
// The tags lie over the stage. A walker's own tag is placed by numbers the page works out (the plan's), not by the
// drawn pixels; and a station's tag hides by what the page knows of the walker's drawing. On the page, each drawing
// of each visitor's stocked visit is put on the stage in turn. The walker's figure is shown alone on nothing (as the
// view shows it: what stands nearer the camera is already taken out of it; the deck's shadow is another layer and
// is not counted), then the walker's head alone, then the same head with no light on it and its skin shapes in one
// flat colour (tools/plain-head.mjs), and their pixels are counted under each tag:
//   own:     the walker's own tag, where it is shown: how much of the tag has the walker's drawing under it;
//   others:  each tag of someone at a station that is shown, and each chip: the walker's pixels under it (and the
//            share of the tag), the pixels of the walker's head under it (and the share of the head), and the pixels
//            of the walker's face under it. The Lead's rulings of 30 November 2026: a station's tag that shows has
//            under a tenth of it over a walker's drawing, under 1% of a walker's head under it, and no pixel of a
//            walker's face;
//   hides:   each station's tag that is hidden in that drawing, with the page's own reason (face, head, drawing, the
//            walker's tag in its place, or the guard), and the same counts;
//   gaps:    where the walker's own tag is at the feet: from the lowest drawn pixel of the walker in that drawing
//            (of what is on the stage) to the tag's top; where it is over the head: from the tag's bottom to the
//            highest drawn pixel of the head;
//   neither: a drawing in the frame with neither the walker's tag nor the out-of-view chip. By the Lead's ruling of
//            30 November 2026, 06:17 UTC, a walker in view has a tag, and the chip shows at the frame's edge: there
//            is none.
// A pixel counts when it is more than 3% there. The captures are two device pixels to a px, and a tag's box is
// counted to the fraction of a pixel it covers. Drawings are numbered from 1, in the record and in what is printed.
// Usage: node tools/tags-over-walker.mjs <root folder> <view> <out json or -> [text %] [phones, comma separated]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels} from './png.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, out = '-', pct = '100', phonesArg = '390x844,402x742,430x932'] = process.argv.slice(2);
const DPR = 2, r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100, r4 = n => Math.round(n * 10000) / 10000;
const server = await serve(resolve(root));
const browser = await chromium.launch();
const record = {what: `Room A view ${view}: a walker's own drawing under the name tags, drawing by drawing through the stocked visit, at ${pct}% text (stage px, squared; a pixel counts when it is more than 3% there; captures at ${DPR} device pixels to a px, a tag's box counted to the fraction of a pixel; the tags' boxes are the page's)`, view, pct: Number(pct), rows: [], problems: []};
for (const phone of phonesArg.split(',')) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1100}, deviceScaleFactor: DPR});
  page.on('pageerror', e => record.problems.push(`${phone}: ${e.message}`));
  // View A keeps its own page (dev.html, which takes its phone from the page's state); the other views share one.
  await page.goto(view === 'A' ? `${server.url}page/dev.html` : `${server.url}page/views.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  await page.evaluate(([p, ph]) => globalThis.roomA.set({phone: ph, motion: 'live', pct: Number(p), unit: 'stocked'}), [pct, phone]);
  await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
  await page.evaluate(async () => {
    const {skinHead} = await import('/tools/plain-head.mjs');
    const rule = document.createElement('style');
    document.head.append(rule);
    /** Shows the walker's figure alone ('figure'), the walker's head alone ('head'), the head's skin flat ('skin'), or everything again (null). */
    globalThis.__show = (who, what) => {
      const A = globalThis.roomA, stage = document.getElementById('stage');
      for (const el of document.querySelectorAll('[data-ra-plain-head]')) el.remove();
      if (!what) {
        const b = globalThis.__back;
        for (const [el, was] of b.hidden) el.style.visibility = was;
        for (const [el, was] of b.grounds) el.style.background = was;
        rule.textContent = '';
        globalThis.__back = null;
        return;
      }
      const v = A.director.visits.get(who), fig = v.w.figure;
      if (!globalThis.__back) {
        const hidden = [], grounds = [];
        for (const child of fig.parentElement.children) if (child !== fig) { hidden.push([child, child.style.visibility]); child.style.visibility = 'hidden'; }
        const ov = document.getElementById('overlay');
        hidden.push([ov, ov.style.visibility]); ov.style.visibility = 'hidden';
        hidden.push([fig, fig.style.visibility]);
        // Nothing behind the stage either: the stage and everything it sits in, clear for the capture.
        for (let el = stage; el; el = el.parentElement) { grounds.push([el, el.style.background]); el.style.background = 'transparent'; }
        globalThis.__back = {hidden, grounds};
      }
      fig.style.visibility = what === 'skin' ? 'hidden' : 'visible';
      rule.textContent = what === 'head' ? '[data-rb-walker] [data-rb-part]:not([data-rb-part="head"]) { visibility: hidden !important; } [data-rb-walker] [data-rb-over] { visibility: hidden !important; }' : '';
      if (what === 'skin') fig.parentElement.append(skinHead(v.w, v.visit.frames[v.frame].entry));
    };
  });
  const ids = await page.evaluate(() => Object.keys(globalThis.roomA.built.walks));
  for (const id of ids) {
    const count = await page.evaluate(who => { const A = globalThis.roomA; A.stepTo(who, 0); return A.director.visits.get(who).visit.frames.length; }, id);
    const row = {phone, id, name: await page.evaluate(who => globalThis.roomA.built.crew[who].name, id), drawings: count, shown: 0, tagShown: 0, where: {}, own: [], others: [], hides: [], gaps: [], headGaps: [], tagBeforeFeet: [], nothingOnTheStage: [], neither: [], chipInFrame: [], both: [], inPlaceOf: [], headPxLeast: null, headOn: []};
    for (let n0 = 0; n0 < count; n0 += 1) {
      // Drawings are numbered from 1.
      const n = n0 + 1;
      const said = await page.evaluate(([who, n]) => {
        const A = globalThis.roomA;
        A.stepTo(who, n);
        const m = A.overlay.measure(), v = A.director.visits.get(who), f = v.visit.frames[n];
        if (!f.entry || !f.entry.inFrame) return null;
        const s = document.getElementById('stage').getBoundingClientRect(), t = m.walkerTags.find(q => q.id === who) ?? null;
        const others = [...m.tags.filter(q => !q.hidden).map(q => ({of: A.built.crew[q.id].name, kind: 'tag', box: q.box})), ...m.chips.filter(c => c.id !== who).map(c => ({of: A.built.crew[c.id].name, kind: 'chip', box: c.chip}))];
        const hides = m.tags.filter(q => q.hidden).map(q => ({of: A.built.crew[q.id].name, box: q.box, why: q.why, by: q.under === who}));
        const w = A.director.walkers().find(q => q.id === who), head = w?.head ?? null;
        // The head is looked at only where a tag or chip comes near it (6 px), shown or hidden.
        const near = head ? [...others, ...hides].some(o => o.box[0] < head[2] + 6 && head[0] - 6 < o.box[2] && o.box[1] < head[3] + 6 && head[1] - 6 < o.box[3]) : true;
        const kind = f.entry.v.pose.head ?? {}, back = kind.kind !== 'turned' && kind.view === 'back';
        globalThis.__show(who, 'figure');
        return {part: f.part, own: t && !t.hidden && t.box ? {box: t.box, where: t.where, inPlaceOf: t.inPlaceOf.map(q => A.built.crew[q].name)} : null, why: t && t.hidden ? t.why : null, feetOn: w ? w.feetOn !== false : null, headBox: head,
          chip: m.chips.some(c => c.id === who), others, hides, near, back, clip: {x: s.left, y: s.top, width: A.built.P.W, height: A.built.P.SH}};
      }, [id, n0]);
      if (!said) continue;
      row.shown += 1;
      const shot = async what => { if (what) await page.evaluate(([who, w]) => globalThis.__show(who, w), [id, what]); return pixels(await page.screenshot({omitBackground: true, clip: said.clip})); };
      const figure = await shot(null);
      const head = said.near ? await shot('head') : null, skin = said.near && !said.back ? await shot('skin') : null;
      await page.evaluate(who => globalThis.__show(who, null), id);
      // The face: the skin, and what lies between the skin in a row.
      let face = null;
      if (skin) {
        face = new Uint8Array(skin.width * skin.height);
        for (let y = 0; y < skin.height; y += 1) {
          let x0 = -1, x1 = -1;
          for (let x = 0; x < skin.width; x += 1) { const i = (y * skin.width + x) * 4; if (skin.data[i + 3] >= 128 && skin.data[i + 1] >= 128 && skin.data[i] < 128 && skin.data[i + 2] < 128) { if (x0 < 0) x0 = x; x1 = x; } }
          for (let x = x0; x0 >= 0 && x <= x1; x += 1) face[y * skin.width + x] = 1;
        }
      }
      /** How much of a box (stage px) has a pixel under it (stage px, squared), each pixel by the part of it inside the box. */
      const under = (is, im, box) => {
        const X0 = box[0] * DPR, Y0 = box[1] * DPR, X1 = box[2] * DPR, Y1 = box[3] * DPR;
        let k = 0;
        for (let y = Math.max(0, Math.floor(Y0)); y < Math.min(im.height, Math.ceil(Y1)); y += 1) {
          const hy = Math.min(Y1, y + 1) - Math.max(Y0, y);
          for (let x = Math.max(0, Math.floor(X0)); x < Math.min(im.width, Math.ceil(X1)); x += 1) if (is(y * im.width + x)) k += hy * (Math.min(X1, x + 1) - Math.max(X0, x));
        }
        return k / (DPR * DPR);
      };
      const drawn = im => i => im.data[i * 4 + 3] > 8, whole = im => [0, 0, im.width / DPR, im.height / DPR];
      const figurePx = under(drawn(figure), figure, whole(figure)), headPx = head ? under(drawn(head), head, whole(head)) : null;
      if (headPx !== null && headPx > 0) row.headPxLeast = row.headPxLeast === null ? r1(headPx) : Math.min(row.headPxLeast, r1(headPx));
      // A drawing counted as on the stage of which no pixel is: the walker's box reaches in before the drawing does.
      if (figurePx < 0.5) row.nothingOnTheStage.push({drawing: n, part: said.part, tag: said.own ? said.own.where : null});
      const counted = o => {
        const px = under(drawn(figure), figure, o.box), area = (o.box[2] - o.box[0]) * (o.box[3] - o.box[1]), onHead = head ? under(drawn(head), head, o.box) : 0, onFace = face ? under(i => face[i] === 1 && head.data[i * 4 + 3] > 8, skin, o.box) : 0;
        return {px: r2(px), shareOfTheTag: r4(px / area), headPx: r2(onHead), shareOfTheHead: headPx ? r4(onHead / headPx) : 0, facePx: r2(onFace), box: o.box.map(r1)};
      };
      for (const h of said.hides) row.hides.push({drawing: n, part: said.part, of: h.of, why: h.why, byThisWalker: h.by, ...counted(h)});
      for (const o of said.others) { const c = counted(o); if (c.px >= 0.01 || c.headPx >= 0.01 || c.facePx >= 0.01) row.others.push({drawing: n, part: said.part, of: o.of, kind: o.kind, ...c}); }
      if (said.own && said.chip) row.both.push(n);
      if (!said.own && !said.chip) row.neither.push({drawing: n, part: said.part, why: said.why});
      if (!said.own && said.chip) row.chipInFrame.push({drawing: n, part: said.part, why: said.why});
      if (said.own && !said.feetOn) row.tagBeforeFeet.push(n);
      if (said.own && said.own.inPlaceOf.length) row.inPlaceOf.push({drawing: n, of: said.own.inPlaceOf});
      if (said.own) {
        row.tagShown += 1;
        row.where[said.own.where] = (row.where[said.own.where] ?? 0) + 1;
        const px = under(drawn(figure), figure, said.own.box), area = (said.own.box[2] - said.own.box[0]) * (said.own.box[3] - said.own.box[1]);
        if (px >= 0.01) row.own.push({drawing: n, part: said.part, where: said.own.where, px: r2(px), shareOfTheTag: r4(px / area), box: said.own.box.map(r1)});
        // From the lowest drawn pixel (of what is on the stage) to the tag's top; from the tag's bottom to the head's highest drawn pixel.
        const lowest = im => { for (let y = im.height - 1; y >= 0; y -= 1) for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) return (y + 1) / DPR; return null; };
        const highest = im => { for (let y = 0; y < im.height; y += 1) for (let x = 0; x < im.width; x += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) return y / DPR; return null; };
        if (/^feet/.test(said.own.where)) { const low = lowest(figure); if (low !== null) row.gaps.push({drawing: n, part: said.part, where: said.own.where, gap: r1(said.own.box[1] - low), atTheStageFoot: low >= figure.height / DPR}); }
        if (/^head/.test(said.own.where)) { const im = head ?? await (async () => { await page.evaluate(who => globalThis.__show(who, 'head'), id); const q = pixels(await page.screenshot({omitBackground: true, clip: said.clip})); await page.evaluate(who => globalThis.__show(who, null), id); return q; })(), top = highest(im); if (top !== null) row.headGaps.push({drawing: n, part: said.part, where: said.own.where, gap: r1(top - said.own.box[3]), atTheStageTop: top <= 0});
          // A tag over the head goes by the head: how wide the head's drawn pixels on the stage are (the columns that hold one), against the width of the head's box as the page has it.
          let cols = 0; for (let x = 0; x < im.width; x += 1) { for (let y = 0; y < im.height; y += 1) if (im.data[(y * im.width + x) * 4 + 3] > 8) { cols += 1; break; } }
          if (said.headBox) row.headOn.push({drawing: n, part: said.part, wide: r1(cols / DPR), boxWide: r1(said.headBox[2] - said.headBox[0]), share: r4(Math.min(1, cols / DPR / (said.headBox[2] - said.headBox[0])))}); }
      }
    }
    await page.evaluate(() => globalThis.roomA.stepOut());
    record.rows.push(row);
    const range = list => (list.length ? `${Math.min(...list.map(g => g.gap))} to ${Math.max(...list.map(g => g.gap))} px` : 'none');
    const own = row.own.reduce((a, b) => (!a || b.px > a.px ? b : a), null), ownBig = row.own.filter(o => o.shareOfTheTag >= 0.1);
    const tags = row.others.filter(o => o.kind === 'tag'), most = key => tags.reduce((a, b) => (!a || b[key] > a[key] ? b : a), null);
    const tagMost = most('shareOfTheTag'), headMost = most('shareOfTheHead'), faceMost = most('facePx');
    console.log(`${phone} ${row.name}, ${pct}% text, ${row.shown} drawings on the stage: own tag shown in ${row.tagShown} (${Object.entries(row.where).map(([k, v]) => `${k} ${v}`).join(', ')}); own tag over the walker's own drawing in ${row.own.length}, by a tenth of the tag or more in ${ownBig.length}${own ? ` (most ${r1(own.shareOfTheTag * 100)}% of the tag, drawing ${own.drawing}, ${own.where})` : ''}`);
    console.log(`      own tag at the feet in ${row.gaps.length} drawings: from the drawing's own lowest pixel to the tag's top ${range(row.gaps)}; over the head in ${row.headGaps.length}: from the tag's bottom to the head's highest pixel ${range(row.headGaps)}`);
    console.log(`      in the frame with no tag of their own in ${row.neither.length + row.chipInFrame.length} drawings: with the chip in ${row.chipInFrame.length}, with neither in ${row.neither.length}${row.neither.length ? ` (${[...new Set(row.neither.map(q => q.why))].join(', ')})` : ''}; chip and tag at once in ${row.both.length}; tag before the feet are on the stage in ${row.tagBeforeFeet.length}; in the place of a hidden station tag in ${row.inPlaceOf.length}`);
    { const least = row.headOn.reduce((a, b) => (!a || b.share < a.share ? b : a), null); if (least) console.log(`      with the tag over the head, the head's drawn pixels on the stage are at the least ${least.wide} px wide of the ${least.boxWide} px of its box (${r1(least.share * 100)}%, drawing ${least.drawing})`); }
    if (row.nothingOnTheStage.length) console.log(`      counted as on the stage with no pixel on it: drawings ${row.nothingOnTheStage.map(q => `${q.drawing} (tag ${q.tag ?? 'not shown'})`).join(', ')}`);
    if (row.hides.length) { const by = {}; for (const h of row.hides) (by[h.of] ??= []).push(h); console.log(`      hidden while this walker passes: ${Object.entries(by).map(([of, list]) => `${of}'s tag in ${list.length} drawings (${list[0].drawing} to ${list[list.length - 1].drawing}; the page's reason: ${Object.entries(list.reduce((q, h) => { q[h.why] = (q[h.why] ?? 0) + 1; return q; }, {})).map(([k, v]) => `${{face: 'the face', head: 'the head', drawing: 'the drawing', tag: 'the walker\'s tag in its place', guard: 'the guard alone'}[k] ?? k} in ${v}`).join(', ')}; by the pixels: a tenth of the tag in ${list.filter(h => h.shareOfTheTag >= 0.1).length}, 1% of the head in ${list.filter(h => h.shareOfTheHead >= 0.01).length}, the face in ${list.filter(h => h.facePx >= 0.5).length})`).join('; ')}`); }
    console.log(`      a station's tag that shows, over this walker: most of the tag ${tagMost ? `${r1(tagMost.shareOfTheTag * 100)}% (${tagMost.of}'s, drawing ${tagMost.drawing})` : 'nothing'}; most of the head ${headMost && headMost.shareOfTheHead > 0 ? `${r2(headMost.shareOfTheHead * 100)}% (${headMost.of}'s, drawing ${headMost.drawing})` : 'nothing'}; most of the face ${faceMost && faceMost.facePx > 0 ? `${faceMost.facePx} px (${faceMost.of}'s, drawing ${faceMost.drawing})` : 'nothing'}`);
  }
  await page.close();
}
await browser.close();
server.close();
// Over every walker and stage: what the rulings ask.
const all = record.rows, shownTags = all.flatMap(r => r.others.filter(o => o.kind === 'tag').map(o => ({...o, who: `${r.name}, ${r.phone}`})));
record.summary = {
  ownTagOverOwnDrawingByATenth: all.reduce((n, r) => n + r.own.filter(o => o.shareOfTheTag >= 0.1).length, 0),
  shownTagOverADrawingByATenth: shownTags.filter(o => o.shareOfTheTag >= 0.1).length,
  shownTagOverAHeadByOnePercent: shownTags.filter(o => o.shareOfTheHead >= 0.01).length,
  shownTagOverAFace: shownTags.filter(o => o.facePx >= 0.5).length,
  mostOfATagThatShows: shownTags.reduce((m, o) => Math.max(m, o.shareOfTheTag), 0), mostOfAHeadUnderATagThatShows: shownTags.reduce((m, o) => Math.max(m, o.shareOfTheHead), 0), mostFacePxUnderATagThatShows: shownTags.reduce((m, o) => Math.max(m, o.facePx), 0),
  chipAndTagAtOnce: all.reduce((n, r) => n + r.both.length, 0), tagBeforeTheFeet: all.reduce((n, r) => n + r.tagBeforeFeet.length, 0),
  leastOfAHeadsWidthOnTheStageUnderATagOverIt: all.flatMap(r => r.headOn.map(q => ({...q, who: `${r.name}, ${r.phone}`}))).reduce((a, b) => (!a || b.share < a.share ? b : a), null),
};
const S = record.summary;
console.log(`over all: own tag over its walker by a tenth ${S.ownTagOverOwnDrawingByATenth}; a station's tag that shows over a walker's drawing by a tenth ${S.shownTagOverADrawingByATenth} (most ${r1(S.mostOfATagThatShows * 100)}%), over 1% of a head ${S.shownTagOverAHeadByOnePercent} (most ${r2(S.mostOfAHeadUnderATagThatShows * 100)}%), over a face ${S.shownTagOverAFace} (most ${S.mostFacePxUnderATagThatShows} px); chip and tag at once ${S.chipAndTagAtOnce}; tag before the feet ${S.tagBeforeTheFeet}; the least of a head's width on the stage under a tag over it ${S.leastOfAHeadsWidthOnTheStageUnderATagOverIt ? `${r1(S.leastOfAHeadsWidthOnTheStageUnderATagOverIt.share * 100)}% (${S.leastOfAHeadsWidthOnTheStageUnderATagOverIt.who}, drawing ${S.leastOfAHeadsWidthOnTheStageUnderATagOverIt.drawing})` : 'none'}`);
console.log(record.problems.length ? `PROBLEMS: ${record.problems.join(' | ')}` : 'no errors');
if (out !== '-') writeFileSync(out, JSON.stringify(record, null, 1));
