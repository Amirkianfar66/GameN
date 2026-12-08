// Room A: what a station keeps while its person is away, drawing by drawing through a visit: is it drawn once?
// Lyra's wrench is in the hand in the first drawing of getting up and the last of settling, and on the hatch's rim
// in between; Vega's chair stays at the desk from the first drawing of getting up. For every drawing of each
// visitor's visit, on the three stages: where each kept thing is drawn (with the person, in the hand; at the station,
// kept; both; or neither), read from the page's own layers as they are shown.
// Usage: node tools/kept-once.mjs <root folder> <view> <out json or -> [kind]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, out = '-', kind = 'stocked'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const record = {what: `Room A view ${view}: what a station keeps while its person is away, drawing by drawing through the ${kind} visit`, view, kind, rows: [], problems: []};
for (const phone of ['390x844', '402x742', '430x932']) {
  const page = await browser.newPage({viewport: {width: 700, height: 1100}});
  page.on('pageerror', e => record.problems.push(`${phone}: ${e.message}`));
  await page.goto(view === 'A' ? `${server.url}tools/look-a.html?phone=${phone}` : `${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  const rows = await page.evaluate(([what]) => {
    const d = window.director, built = window.built, out = [];
    const shown = el => { for (let e = el; e && e.id !== 'world'; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; } return Boolean(el); };
    for (const id of Object.keys(built.walks)) {
      const person = built.people[id];
      if (!person?.kept) continue;
      const first = d.stepTo(id, what, 0), row = {id, name: built.crew[id].name, drawings: first.count, list: []};
      for (let i = 0; i < first.count; i += 1) {
        const s = d.stepTo(id, what, i), v = d.visits.get(id), f = v.visit.frames[i];
        // At the station: the kept layer, or one of its steps, or the part laid over the walker; with the person: a part of the walker's own drawing that the station's pose has too (a prop of the station).
        const layers = [person.kept, ...(person.kept.raSteps ?? []), person.kept.raOver].filter(Boolean), atStation = layers.filter(shown).length;
        const props = Object.keys(built.spec.stations[id].props ?? {}), inHand = f.entry ? props.filter(name => f.entry.v.pose.order.includes(name) && shown(v.w.figure.querySelector(`[data-rb-part="${name}"]`))).length : 0;
        const withStation = !f.entry && shown(person.handle.figure);
        row.list.push({n: i + 1, part: f.part, key: f.entry?.key ?? null, atStation, inHand, stationFigure: withStation});
      }
      d.cancel(id, {atOnce: true});
      out.push(row);
    }
    return out;
  }, [kind]);
  for (const row of rows) {
    // Once: the station's own figure has it (the work only stops), or it is kept at the station, or it is with the person; never two of them, never none.
    const count = q => (q.stationFigure ? 1 : 0) + (q.atStation ? 1 : 0) + (q.inHand ? 1 : 0);
    const twice = row.list.filter(q => count(q) > 1), never = row.list.filter(q => count(q) < 1), up = row.list.filter(q => q.part === 'rise' || q.part === 'settle');
    record.rows.push({phone, ...row, twice: twice.map(q => q.n), never: never.map(q => q.n)});
    console.log(`${phone} ${row.name}: ${row.drawings} drawings; getting up and settling: ${up.map(q => `${q.n} ${q.inHand ? 'with the person' : q.atStation ? 'at the station' : 'nowhere'}${q.inHand && q.atStation ? ' AND at the station' : ''}`).join(', ')}; drawn twice in ${twice.length}${twice.length ? ` (${twice.map(q => q.n).join(', ')})` : ''}; not drawn in ${never.length}${never.length ? ` (${never.map(q => q.n).join(', ')})` : ''}`);
  }
  await page.close();
}
await browser.close();
server.close();
record.ok = record.rows.every(r => !r.twice.length && !r.never.length) && !record.problems.length;
console.log(record.problems.length ? `PROBLEMS: ${record.problems.join(' | ')}` : record.ok ? 'every kept thing is drawn once in every drawing' : 'NOT ONCE EVERYWHERE');
if (out !== '-') writeFileSync(out, JSON.stringify(record, null, 1));
