// What a played match holds in memory, view against view, on this machine: the browser's processes' resident memory
// (all of them together) and the page's script heap, read once a second, at the stations and while a match plays.
// Ratios between views on this machine only: nothing here says what a phone holds.
// Usage: node match-mem.mjs <page folder> <views> <phone> <seconds> <record json>
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, viewsArg, phone, secondsArg, record] = process.argv.slice(2);
const seconds = Number(secondsArg);
/** Every browser process on the machine, in MB (only this tool's browser runs while it measures). */
const rss = () => execSync('ps -eo rss=,args=').toString().split('\n').filter(line => /chrom|headless_shell/i.test(line)).reduce((sum, line) => sum + Number(line.trim().split(/\s+/)[0] || 0), 0) / 1024;
const median = list => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)], r1 = v => Math.round(v * 10) / 10;
if (rss() > 0) throw new Error('Another browser is running: the measure needs the machine to itself');
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const out = {what: 'resident memory of the browser\'s processes and the page\'s script heap, MB, once a second', phone, seconds, views: {}, problems: []};
for (const view of viewsArg.split(',')) {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 1100, height: 1000}});
  page.on('pageerror', e => out.problems.push(`${view} pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') out.problems.push(`${view} console: ${m.text()}`); });
  page.on('crash', () => out.problems.push(`${view}: the page crashed`));
  await page.goto(server.url);
  await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
  await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'live', pct: 100, capsule: 'stocked'}), [view, phone]);
  await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
  const heap = () => page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null));
  const sample = async (n, into) => { for (let i = 0; i < n; i += 1) { await page.waitForTimeout(1000); into.push({rss: rss(), heap: await heap()}); } };
  const stations = [], match = [];
  await sample(6, stations);
  await page.evaluate(() => globalThis.roomB.startMatch());
  await sample(seconds, match);
  const walked = await page.evaluate(() => ({rounds: globalThis.roomB.match ? globalThis.roomB.match.rounds : null}));
  await browser.close();
  const of = (list, key) => list.map(q => q[key]).filter(v => v !== null);
  out.views[view] = {
    stations: {rss: r1(median(of(stations, 'rss'))), heap: r1(median(of(stations, 'heap')))},
    match: {rssMedian: r1(median(of(match, 'rss'))), rssMost: r1(Math.max(...of(match, 'rss'))), heapMedian: r1(median(of(match, 'heap'))), heapMost: r1(Math.max(...of(match, 'heap')))},
    ...walked,
  };
  const q = out.views[view];
  console.log(`${view} ${phone}: at the stations ${q.stations.rss} MB (heap ${q.stations.heap}); in a match of ${seconds} s: median ${q.match.rssMedian}, most ${q.match.rssMost} MB (heap median ${q.match.heapMedian}, most ${q.match.heapMost}); rounds ${q.rounds}`);
}
server.close();
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(out.problems.length ? `PROBLEMS: ${out.problems.join(' | ')}` : 'no errors');
