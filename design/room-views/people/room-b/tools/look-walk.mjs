// A look at walkers seen from chosen angles, with the heads the crew has: for the builder's eye.
// Usage: node look-walk.mjs <out png> <ids, comma separated> <angles, comma separated> [phase]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {drawStanding, walkPose3} from '../module/room-b-visit/walk.mjs';
import {STAND_IN_LIGHT} from '../module/room-b-visit/stage.mjs';
import {VIEW} from '../module/room-b-people/draw.mjs';
import {crew} from '../module/room-b-people/lib.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [out, idsArg = 'c3,c1,c4,c8', anglesArg = '-40,-75,-90,105,140', phaseArg = '0'] = process.argv.slice(2);
const ids = idsArg.split(','), angles = anglesArg.split(',').map(Number), phase = Number(phaseArg);
const BOX = '-28 -36 180 280';
const cell = (id, angle) => {
  const d = drawStanding(id, angle, {prefix: `l-${id}-${String(angle).replace('-', 'm')}`, light: STAND_IN_LIGHT, pose: walkPose3(phase).pose, distance: 1.6 * 139.36});
  return `<div class="cell"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX}"><defs>${d.defs}</defs><g transform="${VIEW.mirror}">${d.body}</g></svg><span>${crew.CREW[id].sign} at ${angle}°</span></div>`;
};
const html = `<!doctype html><meta charset="utf-8"><body><style>
body{margin:0;background:#3B3147;color:#fff;font:13px sans-serif;padding:8px}
.row{display:flex}.cell{width:200px;text-align:center}.cell svg{width:200px;height:311px;display:block}.cell span{display:block;padding-bottom:8px}
</style>${ids.map(id => `<div class="row">${angles.map(a => cell(id, a)).join('')}</div>`).join('')}</body>`;
writeFileSync(`${out}.html`, html);
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: angles.length * 200 + 16, height: ids.length * 340 + 16}, deviceScaleFactor: 1});
page.on('pageerror', e => console.log('PAGE ERROR', String(e)));
await page.goto(pathToFileURL(resolve(`${out}.html`)).href);
await page.screenshot({path: out, fullPage: true});
await browser.close();
console.log('written', out);
