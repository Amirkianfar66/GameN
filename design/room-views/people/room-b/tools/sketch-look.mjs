// A look at view D's sketches, each in the crew's plain ink (as a sketch page shows it) and with the lit finish (to
// judge how it will read in the room): for the builder's eye.
// Usage: node sketch-look.mjs <out png> [keys, comma separated] [scale]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ink, crew} from '../module/room-b-people/lib.mjs';
import {makeView, skeleton, drawTurned} from '../module/room-b-people/turn.mjs';
import {TURNED_HEADS} from '../module/room-b-people/heads.mjs';
import {litCanvas} from '../module/room-b-people/lit.mjs';
import {lightingOf, VIEW} from '../module/room-b-people/draw.mjs';
import {SKETCHED_HEADS} from '../module/room-b-views/heads-more.mjs';
import {SKETCHES_D, REPORT_D, seenInD} from '../module/room-b-views/people-d.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [out, keysArg = 'miraApproved,miraSide,lyraBehind,vegaFront', scaleArg = '2'] = process.argv.slice(2);
const keys = keysArg.split(','), scale = Number(scaleArg);
const HEADS = {...TURNED_HEADS, ...SKETCHED_HEADS};
const BOX = [-70, -30, 264, 280];

export function drawSketch(s, prefix, {finish = false, props = true} = {}) {
  const c = crew.CREW[s.id], seen = seenInD(s.id), who = REPORT_D[s.id];
  const cam = makeView(seen.angle), scene = makeView(seen.angle, {distance: seen.distance});
  const pose = props ? s.pose : {...s.pose, order: s.pose.order.filter(part => !/^(console|bench)/.test(part))};
  const lighting = finish ? lightingOf({id: s.id, lamps: who.lamps, edge: {band: 2.6, inside: 1.4}, glow: null, weight: 1}, skeleton(pose, cam, scene), cam) : null;
  const cv = finish ? litCanvas(prefix, lighting) : ink.inkCanvas(prefix);
  const sk = drawTurned(cv, c, pose, cam, {heads: HEADS, props: s.props, scene, live: finish});
  return {defs: cv.defs(), body: cv.layer('body'), sk, seen};
}

const cell = (key, finish) => {
  const s = SKETCHES_D[key], d = drawSketch(s, `${key}-${finish ? 'l' : 'i'}`, {finish});
  return `<div class="cell ${finish ? 'lit' : 'ink'}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.join(' ')}"><defs>${d.defs}</defs><g transform="${VIEW.mirror}">${d.body}</g></svg><span>${s.name}: ${s.title} (${d.seen.angle.toFixed(1)}°, ${finish ? 'lit' : 'ink'})</span></div>`;
};
const html = `<!doctype html><meta charset="utf-8"><body><style>
body{margin:0;font:13px sans-serif;padding:8px;background:#777}
.row{display:flex;gap:6px;margin-bottom:6px}.cell{width:${BOX[2] * scale}px;text-align:center}.cell svg{width:${BOX[2] * scale}px;height:${BOX[3] * scale}px;display:block}
.ink{background:#cfc8d6;color:#222}.lit{background:#3B3147;color:#fff}.cell span{display:block;padding:3px 0 6px}
</style>${keys.map(key => `<div class="row">${cell(key, false)}${cell(key, true)}</div>`).join('')}</body>`;
writeFileSync(`${out}.html`, html);
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 2 * BOX[2] * scale + 30, height: 400}, deviceScaleFactor: 1});
page.on('pageerror', e => console.log('PAGE ERROR', String(e)));
await page.goto(pathToFileURL(resolve(`${out}.html`)).href);
await page.screenshot({path: out, fullPage: true});
await browser.close();
console.log('written', out, keys.map(k => `${k} ${JSON.stringify(Object.fromEntries(Object.entries(seenInD(SKETCHES_D[k].id)).map(([a, b]) => [a, Math.round(b * 10) / 10])))}`).join(' | '));
