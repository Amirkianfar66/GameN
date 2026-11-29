// Where a walker's tag lies at chosen drawings of a visit, at a text size: the walker's box, the tag's box and what the
// layout says of it. For finding why a tag does not fit.
// Usage: node tag-probe.mjs <page folder> <view> <phone> <pct> <crew id> <a,b,c>
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, view, phone, pct, id, pick] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1100}});
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([v, p, s]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: Number(s), capsule: 'stocked'}), [view, phone, pct]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
for (const k of pick.split(',').map(Number)) {
  const info = await page.evaluate(([who, n]) => {
    const api = globalThis.roomB; api.stepTo(who, n);
    const m = api.overlay.measure(), w = api.director.walkers().find(x => x.id === who), st = api.step;
    return {part: st.part, inFrame: st.entry ? st.entry.inFrame : null, walker: w ? {box: w.box ? w.box.map(v => Math.round(v)) : null, feet: w.feet ? w.feet.map(v => Math.round(v)) : null} : null,
      tags: m.tags.map(t => ({id: t.id, box: t.box.map(v => Math.round(v)), where: t.where ?? null, issues: t.issues ?? null})), chips: (m.chips ?? []).map(c => ({id: c.id, chip: c.chip ? c.chip.map(v => Math.round(v)) : null})), walkerTags: (m.walkerTags ?? []).map(t => ({id: t.id, box: t.box.map(v => Math.round(v))})), issues: m.issues ?? null, stage: [api.built.P.W, api.built.P.SH]};
  }, [id, k]);
  console.log(k + 1, JSON.stringify(info));
}
await browser.close();
server.close();
