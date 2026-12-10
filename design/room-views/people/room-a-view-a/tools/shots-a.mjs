// Room A view A: the pictures for the page, taken from the page itself (so they show what it draws): each stage held,
// each person's work at its moments, the food unit close up through a visit, and each visitor's visit in a few
// drawings. The room in every picture is the AI-generated picture RA-A-4; the people are drawn by code.
// Usage: node shots-a.mjs <root> <page html under page/> <out folder>
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, html, out] = process.argv.slice(2);
mkdirSync(out, {recursive: true});
const PHONES = ['390x844', '402x742', '430x932'];
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [];
/** A page of the built view at a pixel density: the pictures taken on it are that many pixels to a stage px. */
async function open(density) {
  const page = await browser.newPage({viewport: {width: 1200, height: 1100}, deviceScaleFactor: density});
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto(`${server.url}page/${html}`);
  await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000});
  const setPhone = async phone => { await page.evaluate(p => globalThis.roomA.set({phone: p, motion: 'held', pct: 100, squares: false}), phone); await page.waitForFunction(p => globalThis.roomA.built?.phone === p && document.getElementById('loading').hidden, phone, {timeout: 30000}); await page.waitForTimeout(250); };
  const stageRect = () => page.evaluate(() => { const el = document.getElementById('stage'); el.scrollIntoView({block: 'center'}); const r = el.getBoundingClientRect(); return {x: r.left, y: r.top, width: r.width, height: r.height}; });
  const overlay = on => page.evaluate(show => { document.getElementById('overlay').style.visibility = show ? '' : 'hidden'; }, on);
  return {page, density, setPhone, stageRect, overlay};
}
const tile = (files, to) => {
  const py = `import sys\nfrom PIL import Image\nims=[Image.open(f).convert('RGB') for f in sys.argv[2:]]\nw=sum(i.width for i in ims)+6*(len(ims)-1)\nsheet=Image.new('RGB',(w,max(i.height for i in ims)),(15,24,38))\nx=0\nfor i in ims:\n    sheet.paste(i,(x,0)); x+=i.width+6\nsheet.save(sys.argv[1], quality=86); print(sheet.size[0], sheet.size[1])`;
  writeFileSync(join(out, 'tile.py'), py);
  return execFileSync('python3', ['-I', join(out, 'tile.py'), to, ...files]).toString().trim().split(' ').map(Number);
};
const shots = {stages: [], strips: []};
const PART = {stop: 'the work stops', rise: 'getting up', there: 'walking there', at: 'at the food unit', back: 'walking back', settle: 'settling'};
const work = (id, t) => ({run: ([who, when]) => { const A = globalThis.roomA; if (A.step) A.stepOut(); const h = A.built.people[who].handle; if (when === null) h.hold(); else h.at(when); return null; }, arg: [id, t]});
const drawing = (id, i) => ({run: ([who, n]) => { const A = globalThis.roomA; A.stepTo(who, n); const v = A.director.visits.get(who), f = v.visit.frames[n]; return {n: n + 1, part: v.part, label: f.label ?? null}; }, arg: [id, i]});
/** One strip: a part of the 390 stage through some moments, side by side. shown: how many times the stage's size it is shown at on the page. */
async function strip(view, name, clipOn, steps, alt, shown) {
  const r = await view.stageRect(), files = [], notes = [];
  const clip = {x: r.x + clipOn[0], y: r.y + clipOn[1], width: clipOn[2] - clipOn[0], height: clipOn[3] - clipOn[1]};
  for (const [k, step] of steps.entries()) {
    const said = await view.page.evaluate(step.run, step.arg);
    await view.page.waitForTimeout(220);
    const file = join(out, `tmp-${name}-${k}.png`);
    await view.page.screenshot({path: file, clip});
    files.push(file);
    notes.push(step.note ?? (said ? `${said.n}: ${said.label ? said.label.replace(/\bcapsule\b/g, 'food unit').replace(/^./, c => c.toLowerCase()) : PART[said.part] ?? said.part}` : ''));
  }
  const size = tile(files, join(out, `${name}.jpg`));
  shots.strips.push({name, file: `${name}.jpg`, size, shownAt: shown, width: Math.round((size[0] / view.density) * shown), height: Math.round((size[1] / view.density) * shown), frames: notes, alt});
}

// Each stage, held, with the name tags and the room's controls as they stand; and the visits, at the stage's own size.
const two = await open(2);
for (const phone of PHONES) {
  await two.setPhone(phone);
  const r = await two.stageRect(), file = `stage-${phone}.jpg`;
  await two.page.screenshot({path: join(out, file), clip: r, type: 'jpeg', quality: 86});
  shots.stages.push({phone, file, stage: [Math.round(r.width), Math.round(r.height)]});
}
// The strips are taken on the 390 stage, without the overlay, so nothing stands over what is shown.
await two.setPhone('390x844');
await two.overlay(false);
await strip(two, 'lyra-visit', [0, 250, 300, 653], [3, 5, 9, 12, 15, 18, 30, 44].map(i => drawing('c3', i)), 'Lyra’s visit: getting up, round the lid, at the food unit', 1);
await two.page.evaluate(() => globalThis.roomA.stepOut());
await strip(two, 'mira-visit', [20, 240, 390, 500], [3, 4, 9, 16, 22, 30, 36, 60].map(i => drawing('c8', i)), 'Mira’s visit: the checklist let down, the walk, at the food unit', 1);
await two.page.evaluate(() => globalThis.roomA.stepOut());
await strip(two, 'echo-visit', [20, 240, 300, 500], [3, 6, 10, 14, 20, 26, 40, 70].map(i => drawing('c9', i)), 'Echo’s visit: from the cabinet to the food unit and back', 1);
await two.page.evaluate(() => globalThis.roomA.stepOut());
// Atlas is out of view in this view: the visit comes in by the picture's right edge, close to the camera.
await strip(two, 'atlas-visit', [20, 240, 390, 653], [10, 12, 15, 18, 22, 28, 40, 84].map(i => drawing('c4', i)), 'Atlas’s visit: in by the right edge, past Mira and Echo, at the food unit, and back', 1);
await two.page.evaluate(() => globalThis.roomA.stepOut());
await two.page.close();
// The work at the stations, at twice the stage's size.
const four = await open(4);
await four.setPhone('390x844');
await four.overlay(false);
await strip(four, 'echo-work', [120, 280, 232, 472], [{...work('c9', null), note: 'held'}, {...work('c9', 1300), note: 'over the cables'}, {...work('c9', 4400), note: 'the wire half out'}, {...work('c9', 5300), note: 'the connector held up'}, {...work('c9', 6100), note: 'turned a little'}, {...work('c9', 7700), note: 'going back'}], 'Echo at the cabinet through one cycle of the work', 2);
await strip(four, 'mira-work', [288, 272, 390, 478], [{...work('c8', null), note: 'held'}, {...work('c8', 1500), note: 'reading'}, {...work('c8', 4550), note: 'a glance toward the others'}, {...work('c8', 5250), note: 'the other way'}, {...work('c8', 7800), note: 'letting it down'}, {...work('c8', 8200), note: 'away, on its cord'}, {...work('c8', 9100), note: 'looking about'}, {...work('c8', 10400), note: 'taking it up'}], 'Mira with the checklist through one cycle of the work', 2);
await strip(four, 'lyra-work', [0, 350, 160, 600], [{...work('c3', null), note: 'held'}, {...work('c3', 1200), note: 'the wrench turned one way'}, {...work('c3', 2600), note: 'and the other'}, {...work('c3', 4200), note: 'a look at the fitting'}, {...work('c3', 6000), note: 'resting'}], 'Lyra at the hatch with the wrench on the pipe’s collar', 2);
await four.page.close();
// The food unit close up, at three times the stage's size.
const six = await open(6);
await six.setPhone('390x844');
await six.overlay(false);
await strip(six, 'unit-close', [40, 288, 128, 384], [26, 29, 31, 34, 36, 40, 76].map(i => drawing('c8', i)), 'The food unit close up through Mira’s visit', 3);
await six.page.close();
await browser.close();
server.close();
writeFileSync(join(out, 'shots.json'), JSON.stringify(shots, null, 1));
console.log(`${shots.stages.length} stages, ${shots.strips.length} strips: ${shots.strips.map(s => `${s.name} ${s.size.join('x')}`).join(', ')}`);
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
