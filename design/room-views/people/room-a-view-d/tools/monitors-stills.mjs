// Room A, views B to E: the workstation's monitors as still drawings at chosen moments, for a review file.
// The monitors are the module's own SVG markup on the stage. At each moment every mark's motion is held at that
// many seconds (0: the held picture), and the value the stylesheet gives it then is read back: how much of a line
// is typed, whether the cursor shows, how far the trace has scrolled. The record holds the markup once, with each
// moving mark numbered, and those values for each moment: a review file can draw every moment from them, with no
// stylesheet and nothing moving.
// Usage: node tools/monitors-stills.mjs <root folder> <view> <phone> <out json> <seconds> [<seconds> ...]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, out, ...moments] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 600, height: 1000}});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => window.lookReady, null, {timeout: 20000});
const said = await page.evaluate(async seconds => {
  const {monitors: mon, P} = window.built, r2 = n => Math.round(n * 100) / 100;
  await mon.ready;
  mon.settle({live: false});
  const KINDS = ['amb-type', 'amb-cursor', 'amb-trace'], marks = [...mon.el.querySelectorAll(KINDS.map(k => '.' + k).join(', '))];
  const kindOf = el => KINDS.find(k => el.classList.contains(k)).slice(4);
  const anims = mon.el.getAnimations({subtree: true});
  const heldAtStart = anims.every(a => a.playState === 'paused' && a.currentTime === 0);
  const read = () => marks.map(el => {
    const cs = getComputedStyle(el), kind = kindOf(el);
    if (kind === 'type') return r2(parseFloat(cs.strokeDashoffset) || 0);
    if (kind === 'cursor') return Number(cs.opacity);
    return r2(new DOMMatrixReadOnly(cs.transform === 'none' ? undefined : cs.transform).e);
  });
  const stills = seconds.map(s => { for (const a of anims) { a.pause(); a.currentTime = s * 1000; } return {seconds: s, values: read()}; });
  mon.settle({live: false});
  // The markup once: each moving mark numbered, with no class and no style of its own, as it is when nothing moves it.
  const copy = mon.el.cloneNode(true), list = [...copy.querySelectorAll(KINDS.map(k => '.' + k).join(', '))];
  const about = list.map((el, i) => {
    const kind = kindOf(el), row = {kind, monitor: el.closest('[data-ra-monitor]').dataset.raMonitor};
    if (kind === 'type') row.length = Number(el.style.getPropertyValue('--len').replace('px', ''));
    if (kind === 'trace') row.period = -Number(el.style.getPropertyValue('--dx').replace('px', ''));
    row.outOfStepS = -Number(el.style.getPropertyValue('--d').replace('s', ''));
    el.removeAttribute('class'); el.removeAttribute('style'); el.setAttribute('data-m', String(i));
    return row;
  });
  const prefix = copy.querySelector('clipPath').id.replace(/-\d+$/, '');
  const periods = Object.fromEntries(KINDS.map(k => [k.slice(4), (() => { const el = mon.el.querySelector('.' + k); return el ? r2(parseFloat(getComputedStyle(el).animationDuration)) : null; })()]));
  return {stage: [P.W, P.SH], screens: mon.screens.map(s => ({name: s.name, corners: s.corners})), heldAtStart, marks: about, periodsS: periods, markup: copy.innerHTML.split(prefix).join('MON'), stills};
}, moments.map(Number));
await browser.close();
server.close();
// The held picture: every line whole, every cursor showing.
const held = said.stills.find(s => s.seconds === 0);
const heldWhole = Boolean(held) && said.marks.every((m, i) => (m.kind === 'type' ? held.values[i] === 0 : m.kind === 'cursor' ? held.values[i] === 1 : true));
for (const s of said.stills) {
  const by = {};
  said.marks.forEach((m, i) => { const row = by[m.monitor] ??= {lines: [], cursor: null, trace: null}; if (m.kind === 'type') row.lines.push(Math.round((1 - s.values[i] / m.length) * 100)); else if (m.kind === 'cursor') row.cursor = s.values[i]; else row.trace = Math.round((-s.values[i] / m.period) * 100); });
  s.reads = by;
  console.log(`${s.seconds} s: ` + Object.entries(by).map(([name, r]) => `${name}: lines ${r.lines.join('%, ')}% typed, cursor ${r.cursor ? 'on' : 'off'}, trace ${r.trace}% of its scroll`).join('; '));
}
const ok = !problems.length && said.heldAtStart && heldWhole;
console.log(`${phone}: ${said.marks.length} moving marks; the markup is ${said.markup.length} characters; held at the start ${said.heldAtStart}; held, every line whole and every cursor on ${heldWhole}`);
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : ok ? 'no issues' : 'ISSUES');
writeFileSync(out, JSON.stringify({what: `Room A view ${view}: the monitors as still drawings on the ${phone} phone. The module's own markup, each moving mark numbered (data-m), and for each moment the value the room scene's stylesheet gives each mark with its motion held at that many seconds (0: the held picture): a line's stroke-dashoffset (px; 0 is whole), a cursor's opacity, a trace's move along its screen (px)`, view, phone, ok, ...said, problems}, null, 1));
