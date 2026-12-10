// The name tags while a match plays: on both phones, at 100% and 200% text, the match fixture is played live and
// the overlay's own findings are read on every frame. (The page's checks step one visit at a time; in a match two
// people can be out of the frame at once, with a chip each.)
// Usage: node match-tags.mjs <page folder> <record json> <view> [seconds]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, record, view, secondsArg = '95'] = process.argv.slice(2);
const seconds = Number(secondsArg);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const out = {what: 'name tags while a match plays, read on every frame', view, seconds, runs: [], problems: []};
for (const phone of ['390x844', '430x932']) {
  for (const pct of [100, 200]) {
    const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
    page.on('pageerror', e => out.problems.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') out.problems.push(`console: ${m.text()}`); });
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.evaluate(([v, p, s]) => globalThis.roomB.set({view: v, phone: p, motion: 'live', pct: s, capsule: 'stocked'}), [view, phone, pct]);
    await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
    await page.evaluate(() => globalThis.roomB.startMatch());
    const found = await page.evaluate(length => new Promise(done => {
      const api = globalThis.roomB, seen = new Map(), t0 = performance.now();
      let samples = 0, mostChips = 0, mostWalkers = 0, mostOut = 0;
      const step = now => {
        const m = api.overlay.measure(), walkers = api.director.walkers();
        const chips = (m.chips ?? []).map(c => c.id), walking = walkers.map(w => w.id);
        samples += 1;
        mostChips = Math.max(mostChips, chips.length);
        mostWalkers = Math.max(mostWalkers, walking.length);
        mostOut = Math.max(mostOut, walkers.filter(w => !w.box).length);
        for (const issue of m.issues ?? []) {
          const key = `${issue}|${chips.join(',')}|${walking.join(',')}`;
          const e = seen.get(key) ?? {issue, chips, walking, samples: 0, first: Math.round((now - t0) / 100) / 10, tags: m.tags.map(t => ({id: t.id, box: t.box.map(v => Math.round(v))})), walkerTags: (m.walkerTags ?? []).map(t => ({id: t.id, box: t.box.map(v => Math.round(v))}))};
          e.samples += 1;
          seen.set(key, e);
        }
        if (now - t0 < length * 1000) requestAnimationFrame(step);
        else done({samples, mostChips, mostWalkers, mostOut, rounds: api.match ? api.match.rounds : null, issues: [...seen.values()]});
      };
      requestAnimationFrame(step);
    }), seconds);
    out.runs.push({phone, pct, ...found});
    console.log(`${view} ${phone} ${pct}%: ${found.samples} frames, ${found.rounds} rounds, most chips ${found.mostChips}, most walking ${found.mostWalkers}, most out of the frame ${found.mostOut}; ${found.issues.length ? found.issues.map(i => `${i.issue} [chips ${i.chips.join(',')}; walking ${i.walking.join(',')}] in ${i.samples} frames from ${i.first} s`).join(' | ') : 'no issue'}`);
    await page.close();
  }
}
await browser.close();
server.close();
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(out.problems.length ? `PROBLEMS: ${out.problems.join(' | ')}` : 'no errors');
