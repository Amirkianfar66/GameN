// Two facts the page's text states, measured: where Mira's tag would lie at her feet against the Board chip, on
// both phones; and for how many drawings Vega, walking in front of Mira, covers Mira's face.
// Usage: node five-probe.mjs <page folder> <record json>
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, record] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
const out = {};
for (const phone of ['390x844', '430x932']) {
  await page.evaluate(p => globalThis.roomB.set({view: 'D', phone: p, motion: 'held', pct: 100, capsule: 'stocked'}), phone);
  out[phone] = await page.evaluate(() => {
    const api = globalThis.roomB, stage = document.getElementById('stage'), s = stage.getBoundingClientRect(), k = stage.offsetWidth / s.width;
    const rect = el => { const r = el.getBoundingClientRect(); return [(r.left - s.left) * k, (r.top - s.top) * k, (r.right - s.left) * k, (r.bottom - s.top) * k].map(v => Math.round(v * 100) / 100); };
    const mira = api.built.people.c8.boxes(), tag = api.overlay.measure().tags.find(t => t.id === 'c8').box, chip = rect(document.querySelector('#overlay .chip')), control = rect(document.querySelector('#overlay .control'));
    const width = tag[2] - tag[0], height = tag[3] - tag[1], top = mira.figure[3] + 3, left = mira.feet[0] - width / 2;
    const atFeet = [left, top, left + width, top + height].map(v => Math.round(v * 100) / 100);
    // Vega in front of Mira: the drawings of her walk there in which she is nearer the camera and her box is over Mira's face.
    const face = mira.face, w = api.built.walker('c1'), over = [];
    for (const way of ['there', 'back']) w.plans[way].drawings.forEach((d, i) => {
      if (!d.inFrame || d.drawnDepth >= api.built.people.c8.slot.Z) return;
      const at = w.placeOf(d), box = [at.feet[0] - 40 * at.unit, at.feet[1] - 243 * at.unit, at.feet[0] + 40 * at.unit, at.feet[1] + 3 * at.unit];
      if (box[0] < face[2] && face[0] < box[2] && box[1] < face[3] && face[1] < box[3]) over.push(`${way} ${i}`);
    });
    return {miraFeet: mira.feet, miraFigure: mira.figure.map(v => Math.round(v * 100) / 100), tagNow: tag.map(v => Math.round(v * 100) / 100), tagAtFeet: atFeet, chip, control,
      overlapDown: Math.round((Math.min(atFeet[3], chip[3]) - Math.max(atFeet[1], chip[1])) * 100) / 100, overlapAcross: Math.round((Math.min(atFeet[2], chip[2]) - Math.max(atFeet[0], chip[0])) * 100) / 100, vegaOverMiraFace: over};
  });
  console.log(phone, JSON.stringify(out[phone]));
}
await browser.close();
server.close();
writeFileSync(record, JSON.stringify(out, null, 1));
