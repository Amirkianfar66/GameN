// What the stage draws at a point: the stack of elements there, top first, with the part each belongs to.
// Usage: node what-at.mjs <page folder> <view> <phone> <x,y> [x,y ...]   (stage px)
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [rootArg, view, phone, ...points] = process.argv.slice(2);
const server = await serve(resolve(rootArg), {wrap: 'room-b-five-views.html'});
const browser = await chromium.launch();
const page = await browser.newPage({viewport: {width: 800, height: 1500}});
await page.goto(server.url);
await page.waitForFunction(() => globalThis.roomB && globalThis.roomB.built && document.getElementById('loading').hidden, null, {timeout: 60000});
await page.evaluate(([v, p]) => globalThis.roomB.set({view: v, phone: p, motion: 'held', pct: 100, capsule: 'stocked'}), [view, phone]);
await page.waitForFunction(v => globalThis.roomB.built && globalThis.roomB.built.view === v && document.getElementById('loading').hidden, view, {timeout: 60000});
for (const pt of points) {
  const [x, y] = pt.split(',').map(Number);
  const found = await page.evaluate(([sx, sy]) => {
    const stage = document.getElementById('stage'), r = stage.getBoundingClientRect(), k = r.width / stage.offsetWidth;
    for (const el of stage.querySelectorAll('*')) el.style.pointerEvents = 'auto';
    return document.elementsFromPoint(r.left + sx * k, r.top + sy * k).filter(el => stage.contains(el) && el !== stage).slice(0, 14).map(el => {
      let part = null, layer = null;
      for (let p = el; p && p !== stage; p = p.parentElement) { if (!part && p.dataset && p.dataset.rbPart) part = p.dataset.rbPart; if (p.parentElement && p.parentElement.id === 'world' || p.parentElement === stage.firstElementChild) layer = `${p.tagName.toLowerCase()}${p.dataset ? Object.keys(p.dataset).map(q => `[${q}=${p.dataset[q]}]`).join('') : ''}${p.getAttribute('src') ? ` ${p.getAttribute('src').split('/').pop()}` : ''}`; }
      return `${el.tagName.toLowerCase()}${el.getAttribute('fill') ? ` fill ${el.getAttribute('fill')}` : ''}${el.getAttribute('stroke') ? ` stroke ${el.getAttribute('stroke')}` : ''}${el.getAttribute('src') ? ` ${el.getAttribute('src').split('/').pop()}` : ''} | part ${part} | in ${layer}`;
    });
  }, [x, y]);
  console.log(`at ${x}, ${y}:\n  ${found.join('\n  ')}`);
}
await browser.close();
server.close();
