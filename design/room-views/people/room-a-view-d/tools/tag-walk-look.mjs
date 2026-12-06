// Room A: a visit's name tags, drawing by drawing, as text. For each drawing of a visitor's visit on one stage: the
// walker's own tag (where it is, or why it is not shown), whether the out-of-view chip shows, each station's tag that
// is hidden and why, and anything the page's own checks say.
// Usage: node tools/tag-walk-look.mjs <root folder> <view> <phone> <crew id, or all> [text %] [kind]
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, phone, idArg = 'all', pct = '100', kind = 'stocked'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 1200, height: 1100}});
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(view === 'A' ? `${server.url}page/dev.html` : `${server.url}page/views.html?view=${view}&phone=${phone}`);
await page.waitForFunction(() => globalThis.roomA?.built && document.getElementById('loading').hidden, null, {timeout: 30000}).catch(() => {});
if (problems.length) { console.log(`PROBLEMS: ${problems.join(' | ')}`); await browser.close(); server.close(); process.exit(1); }
await page.evaluate(([p, ph, k]) => globalThis.roomA.set({phone: ph, motion: 'live', pct: Number(p), unit: k}), [pct, phone, kind]);
await page.waitForFunction(ph => globalThis.roomA?.built?.phone === ph && document.getElementById('loading').hidden, phone, {timeout: 30000});
const ids = idArg === 'all' ? await page.evaluate(() => Object.keys(globalThis.roomA.built.walks)) : idArg.split(',');
for (const id of ids) {
  const rows = await page.evaluate(([who, k]) => {
    const A = globalThis.roomA, r1 = n => Math.round(n * 10) / 10, out = [];
    const count = A.director.stepTo(who, k, 0).count, name = q => A.built.crew[q].name;
    for (let i = 0; i < count; i += 1) {
      const s = A.director.stepTo(who, k, i), m = A.overlay.measure(), v = A.director.visits.get(who), f = v.visit.frames[i];
      const t = m.walkerTags.find(q => q.id === who), w = A.director.walkers().find(q => q.id === who);
      const el = document.querySelector(`#overlay .tag.walker[data-rb-tag="${who}"]`), seen = Boolean(el) && getComputedStyle(el).display !== 'none';
      const chipEl = document.querySelector(`#overlay .tag.ooc[data-rb-chip="${who}"]`), chip = Boolean(chipEl) && getComputedStyle(chipEl).display !== 'none';
      out.push({n: i + 1, part: f.part, inFrame: Boolean(f.entry && f.entry.inFrame), walking: Boolean(w), feetOn: w?.feetOn ?? null,
        tag: t ? (t.hidden ? `no tag (${t.why})` : `${t.where} [${r1(t.box[0])}, ${r1(t.box[1])}]${t.inPlaceOf.length ? ` in the place of ${t.inPlaceOf.map(name).join('+')}` : ''}${t.kept ? ` kept (${t.kept})` : ''}; from own low ${r1(t.box[1] - t.lowOwn)}, from own head ${r1(t.headOwn - t.box[3])}, beside the feet's point ${r1(t.box[1] - w.feet[1])}`) : '-',
        seen, chip, stationTag: m.tags.some(q => q.id === who && !q.hidden),
        hides: m.tags.filter(q => q.hidden).map(q => `${name(q.id)} (${q.why})`).join(', '), issues: m.issues.join('; ')});
    }
    A.director.cancel(who, {atOnce: true});
    return out;
  }, [id, kind]);
  console.log(`\n== ${id}, view ${view}, ${phone}, ${pct}% text, the ${kind} visit: ${rows.length} drawings`);
  let last = '';
  for (const r of rows) {
    const line = `${r.part.padEnd(6)} ${r.inFrame ? 'in ' : 'out'} ${r.walking ? (r.feetOn === false ? 'feet off' : 'feet on ') : 'station '} | ${r.tag}${r.seen ? '' : ' (not seen)'}${r.chip ? ' | CHIP' : ''}${r.stationTag ? ' | own station tag' : ''}${r.hides ? ` | hidden: ${r.hides}` : ''}${r.issues ? ` | ISSUES: ${r.issues}` : ''}`;
    console.log(`${String(r.n).padStart(3)} ${line}`);
  }
}
if (problems.length) console.log(`PROBLEMS: ${[...new Set(problems)].join(' | ')}`);
await browser.close();
server.close();
