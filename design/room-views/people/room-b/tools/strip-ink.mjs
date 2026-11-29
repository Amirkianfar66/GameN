// Where a walker's drawn feet and listed point disagree on what hides them (the furniture check's strips): how much
// of the figure's own drawn pixels the piece hides in each reading. The page's own stage is put at that drawing and
// captured with the walker's hiding and without it, twice over: as the page draws them (at the drawn feet, hidden by
// what is nearer than the drawn feet), and as the listed path would have them (the same drawing put at the listed
// point, hidden by what is nearer than it). The pixels that differ clearly between a capture with the piece hiding
// and one in which that piece alone hides nothing are the figure's pixels that the piece hides. A strip outside the
// figure's ink hides none.
// Usage: node strip-ink.mjs <page folder> <furniture record> <view> <out json> [pictures dir]
import {createRequire} from 'node:module';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const {PNG} = (() => { try { return createRequire(import.meta.url)('pngjs'); } catch { return {PNG: null}; } })();
const [rootArg, furnitureFile, view, outFile, picsDir = null] = process.argv.slice(2);
const furniture = JSON.parse(readFileSync(furnitureFile, 'utf8'));
const IDS = {Vega: 'c1', Lyra: 'c3', Atlas: 'c4', Juno: 'c7', Mira: 'c8'};
const strips = furniture.rows.flatMap(r => (r.hidingStrips ?? []).map(s => ({who: r.who, id: IDS[r.who], way: r.way, ...s})));
const out = {what: 'the furniture check\'s strips: the figure\'s own pixels that the piece hides, as the page draws the walker and as the listed path would have them', view, strips: [], problems: []};
if (picsDir) mkdirSync(picsDir, {recursive: true});
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
for (const phone of ['390x844', '430x932']) {
  if (!strips.length) break;
  const page = await browser.newPage({viewport: {width: 800, height: 1500}, deviceScaleFactor: 1});
  page.on('pageerror', e => out.problems.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') out.problems.push(`console: ${m.text()}`); });
  await page.goto(server.url);
  await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
  await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: 100, capsule: 'stocked'}), [view, phone]);
  await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
  // The page's own diff of two captures, in the browser: no picture library is needed here.
  const differ = async (a, b) => page.evaluate(async ([one, two]) => {
    const load = src => new Promise((done, fail) => { const im = new Image(); im.onload = () => done(im); im.onerror = fail; im.src = src; });
    const [p, q] = await Promise.all([load(one), load(two)]);
    const data = im => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    const A = data(p), B = data(q);
    let any = 0, clear = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let i = 0; i < A.data.length; i += 4) {
      const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
      if (d > 0) { any += 1; const n = i / 4, x = n % A.width, y = (n - x) / A.width; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (d > 24) clear += 1;
    }
    return {any, clear, box: any ? [x0, y0, x1 + 1, y1 + 1] : null, size: [A.width, A.height]};
  }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`]);
  const stage = page.locator('#stage');
  const byId = new Map();
  for (const s of strips) {
    // The visit's drawings, once for each person: which index is which drawing of which way.
    if (!byId.has(s.id)) {
      const frames = await page.evaluate(who => {
        const api = globalThis.roomB, list = [];
        api.stepTo(who, 0);
        const count = api.step.count;
        for (let i = 0; i < count; i += 1) { api.stepTo(who, i); const e = api.step.entry; list.push({index: i, part: api.step.part, m: e ? e.m : null, depth: e ? e.depth : null, drawnDepth: e ? e.drawnDepth : null, inFrame: e ? e.inFrame : null}); }
        return list;
      }, s.id);
      byId.set(s.id, frames);
    }
    const ofWay = byId.get(s.id).filter(f => f.part === s.way && f.m !== null);
    const at = ofWay.reduce((best, f) => (Math.abs(f.m - s.m) < Math.abs(best.m - s.m) ? f : best));
    if (Math.abs(at.m - s.m) > 0.02) { out.problems.push(`${s.who} ${s.way} drawing ${s.drawing}: no drawing of the visit at ${s.m} m (nearest ${at.m})`); continue; }
    await page.evaluate(([who, index]) => globalThis.roomB.stepTo(who, index), [s.id, at.index]);
    await page.waitForTimeout(120);
    // As the page draws them.
    const drawn = await stage.screenshot();
    const again = await stage.screenshot();
    await page.evaluate(([who, piece]) => { const api = globalThis.roomB; api.built.stand(api.built.walkers.get(who), api.step.entry, {leaveOut: piece}); }, [s.id, s.piece]);
    await page.waitForTimeout(80);
    const drawnBare = await stage.screenshot();
    // As the listed path would have them: the same drawing at the listed point, hidden by what is nearer than it.
    await page.evaluate(who => {
      const api = globalThis.roomB, w = api.built.walkers.get(who), e = api.step.entry, onPath = {...e, at: e.true, drawnDepth: e.depth};
      w.show(onPath, 0);
      api.built.stand(w, onPath);
    }, s.id);
    await page.waitForTimeout(120);
    const listed = await stage.screenshot();
    await page.evaluate(([who, piece]) => { const api = globalThis.roomB, e = api.step.entry; api.built.stand(api.built.walkers.get(who), {...e, at: e.true, drawnDepth: e.depth}, {leaveOut: piece}); }, [s.id, s.piece]);
    await page.waitForTimeout(80);
    const listedBare = await stage.screenshot();
    // Back as the page had it.
    await page.evaluate(who => { const api = globalThis.roomB, w = api.built.walkers.get(who), e = api.step.entry; w.show(e, 0); api.built.stand(w, e); }, s.id);
    await page.waitForTimeout(80);
    const back = await stage.screenshot();
    const still = await differ(drawn, again), restored = await differ(drawn, back), asDrawn = await differ(drawn, drawnBare), onPath = await differ(listed, listedBare);
    out.strips.push({phone, who: s.who, way: s.way, drawing: s.drawing, m: s.m, piece: s.piece, behindAs: s.behindAs, widthPx: s.widthPx, boxWidthPx: s.boxWidthPx, index: at.index, depth: at.depth, drawnDepth: at.drawnDepth, sameTwice: still.any === 0, putBack: restored.any === 0, hiddenAsDrawn: asDrawn.clear, hiddenOnThePath: onPath.clear, boxAsDrawn: asDrawn.clear ? asDrawn.box : null, boxOnThePath: onPath.clear ? onPath.box : null});
    console.log(`${view} ${phone} ${s.who} ${s.way} drawing ${s.drawing} (${s.piece}, as ${s.behindAs}, strip ${s.widthPx} px of ${Math.round(s.boxWidthPx)}): of the figure's pixels, hidden as drawn ${asDrawn.clear}, on the listed path ${onPath.clear}; the same capture twice ${still.any === 0 ? 'identical' : `${still.any} px differ`}; put back ${restored.any === 0 ? 'as it was' : `${restored.any} px differ`}`);
    if (picsDir) { const name = `${view}-${phone.split('x')[0]}-${s.who}-${s.way}-${s.drawing}`; writeFileSync(`${picsDir}/${name}-drawn.png`, drawn); writeFileSync(`${picsDir}/${name}-drawn-bare.png`, drawnBare); writeFileSync(`${picsDir}/${name}-listed.png`, listed); writeFileSync(`${picsDir}/${name}-listed-bare.png`, listedBare); }
  }
  await page.close();
}
await browser.close();
server.close();
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(out.problems.length ? `PROBLEMS: ${out.problems.join(' | ')}` : 'no errors', `; ${out.strips.length} measured`);
