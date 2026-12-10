// Room A, views B to E: what the page lays over the stage (the room's label and controls as stand-ins, the name
// tags, the chip of whoever is out of view), read from the page itself: at rest on each phone, and in each still of
// a review plan on the plan's phone. Each thing's own box on the stage, px.
// Usage: node tools/review-tags.mjs <root> <out json> <view> <plan json> [the stills' phone] [text %]
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, out, view, planFile, STILLS_PHONE = '390x844', pct = '100'] = process.argv.slice(2);
const plan = JSON.parse(readFileSync(planFile, 'utf8')), PHONES = ['390x844', '402x742', '430x932'];
const server = await serve(resolve(root));
const browser = await chromium.launch();
const record = {view, pct: Number(pct), rest: {}, stillsPhone: STILLS_PHONE, stills: {}}, problems = [];
const read = () => {
  const ov = document.getElementById('overlay'), stage = document.getElementById('stage').getBoundingClientRect(), r1 = n => Math.round(n * 10) / 10;
  return [...ov.children].filter(e => getComputedStyle(e).display !== 'none').map(e => {
    const r = e.getBoundingClientRect(), n = e.querySelector('.n'), t = e.querySelector('.t');
    return {cls: e.className, ...(n ? {n: n.textContent, t: t.textContent} : {text: e.textContent}), box: [r1(r.left - stage.left), r1(r.top - stage.top), r1(r.right - stage.left), r1(r.bottom - stage.top)]};
  });
};
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  // View A keeps its own page (dev.html, which takes its phone from the page's state); the other views share one.
  await page.goto(view === 'A' ? `${server.url}page/dev.html` : `${server.url}page/views.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  await page.evaluate(([p, ph]) => globalThis.roomA.set({phone: ph, motion: 'held', pct: Number(p)}), [pct, phone]);
  await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
  record.rest[phone] = await page.evaluate(read);
  if (phone === STILLS_PHONE) {
    await page.evaluate(() => globalThis.roomA.set({motion: 'live'}));
    for (const m of plan.moments) {
      if (!m.visit) continue;
      await page.evaluate(v => globalThis.roomA.set({unit: v.kind === 'empty' ? 'empty' : 'stocked'}), m.visit);
      const tag = await page.evaluate(v => {
        const A = globalThis.roomA;
        A.stepTo(v.id, v.frame);
        const t = A.overlay.measure().walkerTags.find(q => q.id === v.id) ?? null;
        return t ? {where: t.where, hidden: Boolean(t.hidden), held: Boolean(t.held), kept: t.kept ?? null} : null;
      }, m.visit);
      await page.waitForTimeout(120);
      record.stills[m.name] = {tag, over: await page.evaluate(read)};
      await page.evaluate(() => globalThis.roomA.stepOut());
    }
  }
  await page.close();
}
await browser.close();
server.close();
writeFileSync(out, JSON.stringify(record, null, 1));
for (const [phone, list] of Object.entries(record.rest)) console.log(`${phone} at rest: ${list.map(e => `${e.cls}${e.n ? ` ${e.n} ${e.t}` : ` "${e.text}"`} [${e.box.join(', ')}]`).join(' | ')}`);
for (const [name, s] of Object.entries(record.stills)) console.log(`${name}: the walker's tag ${s.tag ? (s.tag.hidden ? 'not shown' : s.tag.where) : 'none (at the station)'}; ${s.over.filter(e => /walker|ooc/.test(e.cls)).map(e => `${e.cls} ${e.n} ${e.t} [${e.box.join(', ')}]`).join(' | ')}`);
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
