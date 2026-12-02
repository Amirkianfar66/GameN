// Lyra's two heads in place in view E, for the Lead to rule on: her own side view, eyes on her console (as built),
// and the approved face with its eyes down, turned our way. Both are drawings the crew already has. The second is
// drawn by serving the station's file with its pose swapped: the page's files stay as they are.
// Usage: node lyra-heads.mjs <page folder> <out dir>
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, out] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const FILE = '/people/room-b-views/stations-e.mjs', FROM = 'pose: LYRA_POSE, props: {},', TO = 'pose: LYRA_POSE_FACE, props: {},';
const VARIANTS = {side: {}, face: {[FILE]: text => { if (!text.includes(FROM)) throw new Error('the station line was not found'); return text.replace(FROM, TO); }}};
const browser = await chromium.launch();
const record = [];
for (const [name, swap] of Object.entries(VARIANTS)) {
  const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html', swap});
  for (const phone of ['390x844', '430x932']) {
    const page = await browser.newPage({viewport: {width: 800, height: 1500}, deviceScaleFactor: 2});
    const problems = [];
    page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.evaluate(p => globalThis.roomB.set({view: 'E', phone: p, motion: 'held', pct: 100, capsule: 'stocked'}), phone);
    await page.waitForFunction(() => globalThis.roomB.built && globalThis.roomB.built.view === 'E' && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => {
      const b = globalThis.roomB.built, lyra = b.people.c3, station = b.spec.stations.c3;
      return {stage: [b.P.W, b.P.SH], head: station.pose.head, slot: {feet: lyra.slot.feet, unit: lyra.slot.unit}, boxes: lyra.boxes ? lyra.boxes() : null};
    });
    const file = `${out}/lyra-${name}-${phone.split('x')[0]}.png`;
    await page.locator('#stage').screenshot({path: file});
    record.push({variant: name, phone, file, ...info, problems});
    await page.close();
  }
  server.close();
}
await browser.close();
writeFileSync(`${out}/record.json`, JSON.stringify(record, null, 1));
for (const r of record) console.log(r.variant, r.phone, JSON.stringify(r.head), JSON.stringify(r.slot), r.problems.length ? r.problems.join('; ') : 'no errors');
