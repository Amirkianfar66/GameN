// Juno's head in place in view C, for the Lead: the approved face with its eyes down on the laptop (as built), and
// the same face with its eyes up. Both are drawings the crew already has. A variant is drawn by serving the
// station's file with its head line swapped: the page's files stay as they are.
// Usage: node juno-heads.mjs <page folder> <out dir> [variant,variant]
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out, only = ''] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const FILE = '/people/room-b-views/stations-c.mjs', FROM = "head: {kind: 'traced', view: 'down', tilt: 10, from: [-4, -17]},";
const swapTo = to => ({[FILE]: text => { if (!text.includes(FROM)) throw new Error('the head line was not found'); return text.replace(FROM, to); }});
const VARIANTS = {
  down: {},
  up: swapTo("head: {kind: 'traced', view: 'front', tilt: 8, from: [-4, -18]},"),
};
const browser = await chromium.launch();
const record = [];
for (const [name, swap] of Object.entries(VARIANTS)) {
  if (only && !only.split(',').includes(name)) continue;
  const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html', swap});
  for (const phone of ['390x844', '430x932']) {
    const page = await browser.newPage({viewport: {width: 800, height: 1500}, deviceScaleFactor: 2});
    const problems = [];
    page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.evaluate(p => globalThis.roomB.set({view: 'C', phone: p, motion: 'held', pct: 100, capsule: 'stocked'}), phone);
    await page.waitForFunction(() => globalThis.roomB.built && globalThis.roomB.built.view === 'C' && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => {
      const b = globalThis.roomB.built, juno = b.people.c7, station = b.spec.stations.c7;
      return {stage: [b.P.W, b.P.SH], head: station.pose.head, slot: {feet: juno.slot.feet, unit: juno.slot.u}};
    });
    const file = `${out}/juno-${name}-${phone.split('x')[0]}.png`;
    await page.locator('#stage').screenshot({path: file});
    record.push({variant: name, phone, file, ...info, problems});
    await page.close();
  }
  server.close();
}
await browser.close();
writeFileSync(`${out}/record.json`, JSON.stringify(record, null, 1));
for (const r of record) console.log(r.variant, r.phone, JSON.stringify(r.head), JSON.stringify(r.slot), r.problems.length ? r.problems.join('; ') : 'no errors');
