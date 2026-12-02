// The page's own checks, run on both phones, and the page played as a person plays it: each visit live, a match
// for a while, Held, the capsule's state not known, and the system's reduced motion.
// Usage: node five-check.mjs <page folder> <record json> <view> [quick]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, record, view = 'A', quick] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const problems = [], out = {what: 'the page\'s own checks on both phones, and the page played', view, phones: {}, play: {}};
const open = async (options = {}) => {
  const context = await browser.newContext({viewport: {width: 1100, height: 1000}, ...options});
  const page = await context.newPage();
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()}: ${r.url()}`); });
  await page.goto(server.url);
  await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
  await page.evaluate(v => globalThis.roomB.set({view: v}), view);
  await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
  return page;
};

// 1. The checks, on both phones.
{
  const page = await open();
  for (const phone of ['390x844', '430x932']) {
    await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'live', pct: 100, capsule: 'stocked'}), [view, phone]);
    const result = await page.evaluate(() => globalThis.roomB.checks());
    // Where the tags of the people at their stations lie at 100% text, and which of them the page nudged.
    result.stationTags = await page.evaluate(() => globalThis.roomB.overlay.measure().tags.map(t => ({id: t.id, box: t.box.map(v => Math.round(v * 100) / 100), nudged: t.nudged ?? null})));
    out.phones[phone] = result;
    console.log(`${phone}: ${result.ok ? 'within the brief' : 'NOT within the brief'}; planted foot at most ${result.worst.slideX} / ${result.worst.slideY} px a drawing; ends ${result.worst.end} px; joins ${result.worst.join} px`);
    for (const p of result.people) console.log(`  ${p.name.padEnd(5)} ${p.frames} drawings, ${p.shown} in the frame, foot ${p.feet.slideX} / ${p.feet.slideY} px over ${p.feet.pairs} steps, ends ${p.ends}, joins ${p.joins}, behind ${JSON.stringify(p.behind)}, under ${JSON.stringify(p.under)}`);
    for (const [pct, t] of Object.entries(result.tags)) console.log(`  tags at ${pct}%: ${t.drawings} drawings, ${Object.keys(t.issues).length ? JSON.stringify(t.issues) : 'no issue'}`);
  }
  await page.context().close();
}

// 2. Played live.
if (!quick) {
  const page = await open();
  const state = () => page.evaluate(() => { const api = globalThis.roomB; return {visits: [...api.director.visits.keys()], now: document.getElementById('now').textContent, detail: document.getElementById('detail').textContent, chips: api.overlay.measure().chips.map(c => c.id), walkerTags: api.overlay.measure().walkerTags.map(t => t.id), gone: Object.values(api.built.people).filter(p => p.gone).map(p => p.id), made: [...api.built.walkers.values()].map(w => w.made())}; });
  // Each visit, by its button, to its end.
  out.play.visits = {};
  // Everyone who walks in this view, by the tags' numbers; and two of them who have a station here.
  const {ids, seated} = await page.evaluate(() => { const api = globalThis.roomB, num = id => api.built.crew[id].num; return {ids: Object.keys(api.built.walks).sort((a, b) => num(a) - num(b)), seated: Object.keys(api.built.people).sort((a, b) => num(a) - num(b))}; });
  const [one, two] = seated;
  for (const id of ids) {
    const t0 = Date.now();
    await page.click(`[data-visit="${id}"]`);
    await page.waitForTimeout(700);
    const during = await state();
    // Frame gaps while it plays: the longest stretch between two frames.
    const gaps = await page.evaluate(() => new Promise(done => { const api = globalThis.roomB; let last = performance.now(), worst = 0, n = 0, sum = 0; const step = now => { const g = now - last; last = now; worst = Math.max(worst, g); sum += g; n += 1; if (api.director.visits.size) requestAnimationFrame(step); else done({worst: Math.round(worst), mean: Math.round((sum / n) * 10) / 10, frames: n}); }; requestAnimationFrame(step); }));
    const after = await state();
    out.play.visits[id] = {seconds: (Date.now() - t0) / 1000, during, gaps, after};
    console.log(`visit ${id}: ${((Date.now() - t0) / 1000).toFixed(1)} s; during: ${during.now} | walking ${during.visits}; after: gone ${JSON.stringify(after.gone)}, drawings kept ${JSON.stringify(after.made)}, chips ${after.chips}; frame gaps mean ${gaps.mean} ms, worst ${gaps.worst} ms`);
  }
  // Held in the middle of a visit: the person is back at once; then no visit starts.
  await page.click(`[data-visit="${one}"]`);
  await page.waitForTimeout(1500);
  await page.click('[data-set="motion"] [data-value="held"]');
  await page.waitForTimeout(200);
  const heldState = await state();
  const refused = await page.evaluate(id => globalThis.roomB.visit(id), two);
  out.play.held = {state: heldState, startsVisit: refused, disabled: await page.evaluate(() => [...document.querySelectorAll('[data-visit]')].every(b => b.disabled))};
  console.log(`held mid-visit: visits ${JSON.stringify(heldState.visits)}, gone ${JSON.stringify(heldState.gone)}; "${heldState.now}"; a visit starts: ${refused}; buttons off: ${out.play.held.disabled}`);
  await page.click('[data-set="motion"] [data-value="live"]');
  // Not known: no visit.
  await page.click('[data-set="capsule"] [data-value="unknown"]');
  const unknown = await page.evaluate(id => ({starts: globalThis.roomB.visit(id), now: document.getElementById('now').textContent, disabled: [...document.querySelectorAll('[data-visit]')].every(b => b.disabled)}), two);
  out.play.unknown = unknown;
  console.log(`not known: a visit starts: ${unknown.starts}; "${unknown.now}"; buttons off: ${unknown.disabled}`);
  // A match, not known: the log says why nothing plays.
  await page.click('#match');
  await page.waitForTimeout(2500);
  out.play.matchUnknown = await page.evaluate(() => ({log: [...document.querySelectorAll('#log li')].map(li => li.textContent), visits: globalThis.roomB.director.visits.size}));
  console.log(`match, not known: ${out.play.matchUnknown.visits} visits; ${out.play.matchUnknown.log.slice(-2).join(' | ')}`);
  await page.click('#match');
  await page.click('[data-set="capsule"] [data-value="stocked"]');
  // A match, stocked, for a while.
  await page.click('#match');
  const seen = new Set();
  let most = 0;
  for (let i = 0; i < 184; i += 1) {
    await page.waitForTimeout(500);
    const s = await state();
    most = Math.max(most, s.visits.length);
    for (const id of s.visits) seen.add(id);
  }
  out.play.match = await page.evaluate(() => ({log: [...document.querySelectorAll('#log li')].map(li => li.textContent)}));
  out.play.match.walked = [...seen];
  out.play.match.mostAtOnce = most;
  console.log(`match, stocked, 92 s: walked ${[...seen]}; at most ${most} at once; last lines:\n  ${out.play.match.log.slice(-6).join('\n  ')}`);
  await page.click('#match');
  await page.waitForTimeout(600);
  const end = await state();
  out.play.afterMatch = end;
  console.log(`after the match: visits ${JSON.stringify(end.visits)}, gone ${JSON.stringify(end.gone)}, drawings kept ${JSON.stringify(end.made)}`);
  await page.context().close();

  // The system's reduced motion: the page is held, whatever its own switch says.
  const calm = await open({reducedMotion: 'reduce'});
  out.play.reduced = await calm.evaluate(id => ({starts: globalThis.roomB.visit(id), now: document.getElementById('now').textContent, motion: document.getElementById('stage').dataset.motion, disabled: [...document.querySelectorAll('[data-visit]')].every(b => b.disabled)}), two);
  console.log(`system reduced motion: a visit starts: ${out.play.reduced.starts}; stage ${out.play.reduced.motion}; "${out.play.reduced.now}"`);
  await calm.context().close();
}
await browser.close();
server.close();
out.problems = problems;
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no errors');
