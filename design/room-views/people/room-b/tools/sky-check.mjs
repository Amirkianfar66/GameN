// The skylight's sky, checked on the page itself in each built view on both phones:
//   - live, every animation of the sky runs, and stands at the ship's one clock (the time since the voyage's start);
//   - Held, and under the system's reduced motion, none runs and the sky stands at the voyage's start;
//   - held at a chosen moment, none runs and the sky stands at that moment; back on the clock it runs again, in time;
//   - the mask is laid, and the sky's box is the part of the opening that this stage shows;
//   - where a view has a wall window too: it runs on the same clock, a fixed time ahead; it is still when the
//     skylight is; it has its own mask; it shows no home world; and that time ahead is the least whole number of
//     seconds for which nothing the ship passes is in both openings at once.
// Usage: node sky-check.mjs <page folder> <record json> <view>[,<view>...]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {clearOfEachOther} from '../module/room-b-views/skylight.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, record, viewsArg] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const problems = [], rows = [];
// Every opening's animations, each one's time put back on the ship's clock (an opening may run a fixed time ahead).
const read = page => page.evaluate(() => {
  const sky = globalThis.roomB.built.sky, parts = sky.parts ?? [sky];
  const EPOCH = Date.UTC(2026, 10, 1), now = Date.now();
  const each = parts.map(part => { const list = part.el.firstChild.getAnimations({subtree: true}), times = list.map(a => a.currentTime - (part.ahead ?? 0) * 1000); return {animations: list.length, running: list.filter(a => a.playState === 'running').length, least: Math.min(...times), most: Math.max(...times)}; });
  return {animations: each.reduce((n, q) => n + q.animations, 0), running: each.reduce((n, q) => n + q.running, 0), least: Math.min(...each.map(q => q.least)), most: Math.max(...each.map(q => q.most)), clock: now - EPOCH, each};
});
for (const view of viewsArg.split(',')) {
  for (const phone of ['390x844', '430x932']) {
    const context = await browser.newContext({viewport: {width: 1100, height: 1000}});
    const page = await context.newPage();
    page.on('pageerror', e => problems.push(`${view} ${phone} pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(`${view} ${phone} console: ${m.text()}`); });
    page.on('response', r => { if (r.status() >= 400) problems.push(`${view} ${phone} ${r.status()}: ${r.url()}`); });
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
    await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'live', pct: 100, capsule: 'stocked'}), [view, phone]);
    await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
    const pick = at => page.evaluate(v => { const sel = document.getElementById('sky-at'); sel.value = String(v); sel.dispatchEvent(new Event('change')); }, at);
    const about = await page.evaluate(() => {
      const b = globalThis.roomB.built, sky = b.sky, st = getComputedStyle(sky.el);
      const maskOf = el => { const q = getComputedStyle(el); return {mask: (q.maskImage || q.webkitMaskImage || '').replace(/^.*\//, '').replace(/"\)$/, ''), shown: q.visibility === 'visible'}; };
      const parts = sky.parts ?? [sky];
      // A wall window: its box, its clock, what crosses it and when, and whether a home world could show in its glass.
      const pane = parts[1] ? {box: parts[1].box, units: parts[1].units, ahead: parts[1].ahead, ...maskOf(parts[1].el), crossings: parts[1].crossings, moments: parts[1].moments,
        homeInGlass: [...parts[1].el.querySelectorAll('[class$="-home"]')].some(g => { const r = g.getBoundingClientRect(), h = parts[1].el.getBoundingClientRect(); return r.width > 0 && r.top < h.bottom && r.bottom > h.top && r.left < h.right && r.right > h.left; })} : null;
      return {box: sky.box, stage: [b.P.W, b.P.SH], moments: sky.moments, period: sky.period, mask: (st.maskImage || st.webkitMaskImage || '').replace(/^.*\//, '').replace(/"\)$/, ''), shown: st.visibility === 'visible',
        after: sky.el.previousElementSibling?.dataset.rbRoom ?? null, options: document.getElementById('sky-at').options.length,
        units: parts[0].units, crossings: parts[0].crossings, pane};
    });
    const live = await read(page);
    await page.evaluate(() => globalThis.roomB.set({motion: 'held'}));
    const held = await read(page);
    await page.evaluate(() => globalThis.roomB.set({motion: 'live'}));
    const chosen = about.moments[2];
    await pick(chosen.at);
    const at = await read(page);
    await pick('clock');
    await page.waitForTimeout(400);
    const again = await read(page);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.waitForTimeout(150);
    const reduced = await read(page);
    await context.close();
    const ok = {
      live: live.running === live.animations && live.animations > 0 && Math.abs(live.most - live.clock) < 250 && Math.abs(live.least - live.clock) < 250,
      held: held.running === 0 && held.least === 0 && held.most === 0,
      chosen: at.running === 0 && at.least === chosen.at * 1000 && at.most === chosen.at * 1000,
      again: again.running === again.animations && Math.abs(again.most - again.clock) < 250,
      reduced: reduced.running === 0 && reduced.most === 0,
      mask: about.shown && about.mask.startsWith('mask-skylight'), under: about.after !== null,
    };
    if (about.pane) {
      // Nothing the ship passes is in both openings at once: no passer's two crossings share a moment of the loop.
      const P = about.period, span = c => { const from = ((c.from % P) + P) % P; return [from, from + c.lasts]; };
      const meet = (a, b) => [-P, 0, P].some(shift => a[0] < b[1] + shift && b[0] + shift < a[1]);
      const sky = about.crossings.map(span), pane = about.pane.crossings.map(span);
      const least = clearOfEachOther(about.units, about.pane.units);
      about.pane.least = least;
      about.pane.together = sky.map((q, i) => (meet(q, pane[i]) ? about.crossings[i].kind : null)).filter(Boolean);
      ok.pane = about.pane.shown && about.pane.mask.startsWith('mask-window') && !about.pane.homeInGlass && about.pane.together.length === 0 && about.pane.ahead === least
        && live.each[1].animations > 0 && live.each[1].running === live.each[1].animations && held.each[1].running === 0 && held.each[1].most === 0;
    }
    rows.push({view, phone, ...about, live, held, chosen: {...chosen, ...at}, again, reduced, ok});
    if (about.pane) console.log(`${view} ${phone}: wall window box ${about.pane.box.join(', ')}; ${live.each[1].animations} animations; ${about.pane.ahead} s ahead (least ${about.pane.least}); in both at once: ${about.pane.together.join(', ') || 'nothing'}; a home world in its glass: ${about.pane.homeInGlass ? 'YES' : 'no'}; mask ${about.pane.mask}`);
    console.log(`${view} ${phone}: box ${about.box.join(', ')}; ${live.animations} animations; ${Object.entries(ok).map(([k, v]) => `${k} ${v ? 'ok' : 'NOT OK'}`).join(', ')}; live ${Math.round(live.most - live.clock)} ms off the clock; mask ${about.mask}`);
  }
}
await browser.close();
server.close();
const allOk = rows.every(r => Object.values(r.ok).every(Boolean)) && !problems.length;
writeFileSync(record, JSON.stringify({what: 'the skylight\'s sky on the page: the clock, Held, a chosen moment, reduced motion, the mask', ok: allOk, rows, problems}, null, 1));
console.log(allOk ? 'ALL OK' : 'NOT ALL OK', problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'no errors');
if (!allOk) process.exitCode = 1;
