// The station tags and the chips with chosen people held out of the frame at once, at a text size: for seeing what
// a second or third chip does to the tags.
// Usage: node chips-probe.mjs <page folder> <view> <phone> <pct> <id,id,...> [out png]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, view, phone, pct, idsArg, shot = null] = process.argv.slice(2);
const ids = idsArg ? idsArg.split(',').filter(Boolean) : [];
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 800, height: 1500}, deviceScaleFactor: 2});
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([v, p, s]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: Number(s), capsule: 'stocked'}), [view, phone, pct]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
const read = () => page.evaluate(() => { const m = globalThis.roomB.overlay.measure(), r = b => b.map(v => Math.round(v)); return {tags: m.tags.map(t => ({id: t.id, box: r(t.box), nudged: t.nudged ?? null})), chips: m.chips.map(c => ({id: c.id, chip: r(c.chip), press: r(c.press)})), walkerTags: m.walkerTags.map(t => ({id: t.id, box: r(t.box)})), issues: m.issues}; });
console.log('at the stations', JSON.stringify(await read()));
const held = [];
for (const id of ids) {
  // The first drawing of the visit's time away: the walker is out of the frame.
  const at = await page.evaluate(who => {
    const api = globalThis.roomB, d = api.director, first = d.stepTo(who, 'stocked', 0);
    for (let i = 0; i < first.count; i += 1) { const s = d.stepTo(who, 'stocked', i); if (s.part === 'at' && !s.entry) return {index: i, part: s.part}; if ((s.part === 'there' || s.part === 'at') && s.entry && !s.entry.inFrame) return {index: i, part: s.part}; }
    return null;
  }, id);
  held.push(id);
  await page.waitForTimeout(120);
  console.log(`with ${held.join(' and ')} out of the frame (${JSON.stringify(at)})`, JSON.stringify(await read()));
}
if (shot) await page.locator('#stage').screenshot({path: shot});
await browser.close();
server.close();
