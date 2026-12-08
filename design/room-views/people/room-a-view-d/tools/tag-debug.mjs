// For looking: the overlay's boxes with one drawing of a visit on the stage.
// Usage: node tools/tag-debug.mjs <root> <view> <phone> <crew id> <text %> <drawing>
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, id, pct, nArg] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
page.on('pageerror', e => console.log('PAGE ERROR', e.message));
await page.goto(`${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
await page.evaluate(([p, ph]) => globalThis.roomA.set({phone: ph, motion: 'live', pct: Number(p), unit: 'stocked'}), [pct, phone]);
await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
const said = await page.evaluate(([who, n]) => {
  const A = globalThis.roomA, r1 = v => Math.round(v * 10) / 10;
  A.stepTo(who, n);
  const m = A.overlay.measure(), w = A.director.walkers().find(q => q.id === who);
  const out = {stage: [A.built.P.W, A.built.P.SH], walker: w ? {box: w.box?.map(r1), feet: w.feet?.map(r1), low: r1(w.low), head: w.head?.map(r1), part: w.part} : null,
    walkerTag: m.walkerTags.map(t => ({...t, box: t.box?.map(r1)})), tags: m.tags.map(t => ({name: A.built.crew[t.id].name, box: t.box.map(r1), hidden: t.hidden})), chips: m.chips.map(c => c.chip.map(r1)), press: m.press.map(p => ({id: p.id, box: p.box.map(r1), walker: p.walker})),
    people: Object.entries(A.built.people).map(([pid, p]) => ({pid, walking: p.walking, figure: p.boxes().figure.map(r1), face: (p.boxes().face ?? p.boxes().head)?.map(r1)}))};
  A.stepOut();
  return out;
}, [id, Number(nArg)]);
console.log(JSON.stringify(said, null, 1));
await browser.close();
server.close();
