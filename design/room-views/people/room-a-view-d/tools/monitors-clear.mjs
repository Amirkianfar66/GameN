// Room A, views B to E: on each monitor, how clear each of the three lines is of the trace's box (the Lead,
// 30 November 2026: keep the lines clear of the trace's box). Measured on the stage from the marks as they are
// placed: each line's two ends and its width, with its round ends, against the four-cornered box the trace is cut
// to. A line that crosses the box, or touches it, is a problem. Each line is also measured against the part of the
// box that the trace's own line can reach (its peaks and dips, with its width): what can be seen of the trace.
// Usage: node tools/monitors-clear.mjs <root folder> <view> <out json or ->
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, out = '-'] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], rows = [];
for (const phone of ['390x844', '402x742', '430x932']) {
  const page = await browser.newPage({viewport: {width: 600, height: 1000}});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 20000});
  const said = await page.evaluate(async () => {
    const mon = window.built.monitors, r2 = n => Math.round(n * 100) / 100;
    if (!mon) return null;
    const {TRACE_REACH: T} = await import('/page/people/room-a-views/monitors.mjs');
    const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const toSegment = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
    const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const crosses = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
    const inside = (p, shape) => { let s = 0; for (let i = 0; i < shape.length; i += 1) { const c = side(shape[i], shape[(i + 1) % shape.length], p); if (c && s && c !== s) return false; if (c) s = c; } return true; };
    return mon.screens.map(s => {
      const [tl, tr, br, bl] = s.corners, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], high = far(mid(tl, tr), mid(bl, br)), wide = far(mid(tl, bl), mid(tr, br));
      const stroke = Math.max(1, high * (3 / 36)), box = s.marks.chart;
      // A point u across and v down the face, as the module places its marks.
      const at = (u, v) => { const p = [tl[0] + (tr[0] - tl[0]) * u, tl[1] + (tr[1] - tl[1]) * u], q = [bl[0] + (br[0] - bl[0]) * u, bl[1] + (br[1] - bl[1]) * u]; return [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v]; };
      const reach = [at(T[0], T[1]), at(T[2], T[1]), at(T[2], T[3]), at(T[0], T[3])];
      const from = (a, b, shape) => {
        let least = Infinity, cut = inside(a, shape) || inside(b, shape);
        for (let i = 0; i < shape.length; i += 1) { const c = shape[i], d = shape[(i + 1) % shape.length]; if (crosses(a, b, c, d)) cut = true; least = Math.min(least, toSegment(c, a, b), toSegment(a, c, d), toSegment(b, c, d)); }
        return cut ? r2(-stroke / 2) : r2(least - stroke / 2);
      };
      const lines = s.marks.lines.map(([a, b], line) => ({line: line + 1, clearPx: from(a, b, box), fromTheTraceItselfPx: from(a, b, reach), strokePx: r2(stroke)}));
      return {name: s.name, widePx: r2(wide), highPx: r2(high), lines};
    });
  });
  await page.close();
  if (!said) { problems.push(`${phone}: no monitors in this view`); continue; }
  rows.push({phone, screens: said});
  for (const s of said) for (const l of s.lines) if (!(l.clearPx > 0)) problems.push(`${phone}, ${s.name}: line ${l.line} is not clear of the trace's box (${l.clearPx} px)`);
}
await browser.close();
server.close();
const all = rows.flatMap(r => r.screens.flatMap(s => s.lines.map(l => ({...l, phone: r.phone, screen: s.name}))));
const least = n => all.filter(l => l.line === n).reduce((m, l) => (!m || l.clearPx < m.clearPx ? l : m), null);
const leastOf = (n, key) => all.filter(l => l.line === n).reduce((m, l) => (m === null || l[key] < m ? l[key] : m), null);
const record = {what: `Room A view ${view}: each monitor line against the trace's box, and against the part of the box the trace's own line can reach, on the three stages (stage px: from the line's own edge, its width and round ends counted; under 0 is an overlap)`, view, rows, least: [1, 2, 3].map(n => least(n)), leastFromTheTraceItself: [1, 2, 3].map(n => ({line: n, px: leastOf(n, 'fromTheTraceItselfPx')})), ok: !problems.length, problems};
for (const r of rows) console.log(`${r.phone}: ${r.screens.map(s => `${s.name} ${s.widePx} x ${s.highPx} px: ${s.lines.map(l => `line ${l.line} ${l.clearPx} (the trace itself ${l.fromTheTraceItselfPx})`).join(', ')}`).join(' | ')}`);
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : `every line is clear of the trace's box: least ${record.least.map(l => `line ${l.line} ${l.clearPx} px`).join(', ')}`);
if (out !== '-') writeFileSync(out, JSON.stringify(record, null, 1));
