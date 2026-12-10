// Room A, views B to E: the monitors with the lights out. The module takes a lights-out flag; with it nothing is
// drawn, so the painted black face shows. This says what is in the layer with the flag and without it.
// Usage: node tools/monitors-dark.mjs <root folder> <view> [out json]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, out] = process.argv.slice(2);
const server = await serve(resolve(root));
const browser = await chromium.launch();
const rows = [], problems = [];
for (const phone of ['390x844', '402x742', '430x932']) {
  const page = await browser.newPage({viewport: {width: 600, height: 1000}});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 20000});
  rows.push(await page.evaluate(async phone => {
    const {mountMonitors} = await import('/page/people/room-a-views/monitors.mjs');
    const {P} = window.built, world = document.getElementById('world');
    const count = m => ({monitors: m.el.querySelectorAll('[data-ra-monitor]').length, marks: m.el.querySelectorAll('path, polygon').length, running: m.el.getAnimations({subtree: true}).length});
    const say = async dark => {
      const m = mountMonitors({size: [P.W, P.SH], screens: P.screens, dark});
      world.append(m.el);
      await m.ready;
      m.settle({live: true});
      const live = count(m);
      m.settle({live: false});
      const held = count(m);
      m.dispose();
      return {live, held, gone: !m.el.isConnected};
    };
    return {phone, screens: P.screens.length, lightsOn: await say(false), lightsOut: await say(true)};
  }, phone));
  await page.close();
}
await browser.close();
server.close();
const ok = !problems.length && rows.every(r => r.lightsOut.live.marks === 0 && r.lightsOut.live.running === 0 && r.lightsOut.held.marks === 0 && r.lightsOut.gone && r.lightsOn.live.monitors === r.screens && r.lightsOn.live.marks > 0);
for (const r of rows) console.log(`${r.phone}: lights on ${r.lightsOn.live.monitors} monitors, ${r.lightsOn.live.marks} shapes, ${r.lightsOn.live.running} moving; lights out ${r.lightsOut.live.monitors} monitors, ${r.lightsOut.live.marks} shapes, ${r.lightsOut.live.running} moving`);
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : ok ? 'no issues' : 'ISSUES');
if (out) writeFileSync(out, JSON.stringify({what: 'the monitors with the lights out: what the layer holds with the module\'s lights-out flag and without it', view, ok, rows, problems}, null, 1));
