// The wall screen's atom diagram, checked on the page's own stage in each view that shows the screen, on both phones:
// it is there, laid in the screen's black face with its mask; live, its orbits turn on the ship's clock; held, and
// under the system's reduced motion, nothing of it runs and it stands at its start. Also what the ambient source's
// entry for Room B holds afterwards (it must be as it was).
// Usage: node screen-check.mjs <page folder> <record json> <view,view>
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, record, viewsArg] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const out = {views: {}, problems: []};
let ok = true;
const probe = () => {
  const b = globalThis.roomB.built, s = b.screen;
  if (!s) return null;
  const svg = s.el.querySelector('svg'), anims = svg.getAnimations({subtree: true}), style = getComputedStyle(s.el);
  return {
    box: s.box, face: s.face.map(p => p.map(n => Math.round(n * 10) / 10)), animations: anims.length, running: anims.filter(a => a.playState === 'running').length,
    times: anims.map(a => Math.round(Number(a.currentTime))), mask: (style.maskImage || style.webkitMaskImage || '').replace(/^.*\//, '').replace(/"?\)$/, ''), shown: style.visibility === 'visible',
    under: (() => { const kids = [...s.el.parentElement.children], at = kids.indexOf(s.el); return kids.slice(0, at).every(el => el.dataset.rbRoom !== undefined || el.dataset.rbSky !== undefined); })(),
    marks: svg.querySelectorAll('text').length,
  };
};
for (const view of viewsArg.split(',')) {
  out.views[view] = {};
  for (const phone of ['390x844', '430x932']) {
    const page = await browser.newPage({viewport: {width: 800, height: 1500}});
    page.on('pageerror', e => out.problems.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') out.problems.push(m.text()); });
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
    const set = async motion => {
      await page.evaluate(([v, p, m]) => globalThis.roomB.set({view: v, phone: p, motion: m, pct: 100, capsule: 'stocked'}), [view, phone, motion]);
      await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
      await page.evaluate(() => globalThis.roomB.built.ready);
      await page.waitForTimeout(250);
    };
    await set('live');
    const live = await page.evaluate(probe), clock = await page.evaluate(() => Date.now() - Date.UTC(2026, 10, 1));
    const again = await page.evaluate(() => new Promise(done => setTimeout(() => done(globalThis.roomB.built.screen.el.querySelector('svg').getAnimations({subtree: true}).map(a => Math.round(Number(a.currentTime)))), 400)));
    await set('held');
    const held = await page.evaluate(probe);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await set('live');
    const reduced = await page.evaluate(probe);
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const entry = await page.evaluate(async () => { const m = await import('./people/repo/design/phone-ui/components/room-scene/ambient.mjs'); const r = m.AMBIENT_ROOMS['room-b']; return {keys: Object.keys(r).sort(), atoms: r.atoms, windows: r.windows.length}; });
    const row = {
      box: live.box, face: live.face, animations: live.animations, mask: live.mask, marks: live.marks,
      liveOk: live.shown && live.animations > 0 && live.running === live.animations && live.times.every(t => Math.abs(t - clock) < 400) && again.every((t, i) => t > live.times[i]),
      heldOk: held.running === 0 && held.times.every(t => t === 0),
      reducedOk: reduced.running === 0 && reduced.times.every(t => t === 0),
      underOk: live.under, entry,
    };
    row.entryOk = JSON.stringify(entry.atoms) === JSON.stringify([{x: 742, y: 126, w: 130, h: 46}]) && entry.windows === 1;
    out.views[view][phone] = row;
    const fine = row.liveOk && row.heldOk && row.reducedOk && row.underOk && row.entryOk && row.marks === 0;
    ok &&= fine;
    console.log(`${view} ${phone}: face box ${row.box.join(', ')}; ${row.animations} animations; live ${row.liveOk ? 'ok' : 'NOT'}, held ${row.heldOk ? 'ok' : 'NOT'}, reduced ${row.reducedOk ? 'ok' : 'NOT'}, under ${row.underOk ? 'ok' : 'NOT'}, the source's entry as it was ${row.entryOk ? 'ok' : 'NOT'}; written marks ${row.marks}; mask ${row.mask}`);
    await page.close();
  }
}
await browser.close();
server.close();
out.ok = ok && !out.problems.length;
writeFileSync(record, JSON.stringify(out, null, 1));
console.log(out.ok ? 'ALL OK' : 'NOT OK', out.problems.length ? out.problems.join('\n') : 'no errors');
process.exit(out.ok ? 0 : 1);
