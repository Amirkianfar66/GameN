// Renders the four fixed rooms' stand-ins (standins/*.svg) to PNG with their alpha (a 300 x 300 mask, for the face checks) and
// their painted box; and measures, with the room scene's own styles (design/phone-ui/components/room-scene/room-scene.css at PR
// #284's head) at 100% and 200% text, every tag the test draws (each name and "You", with the Captain's badge and the Hospital's
// "· Injured"), each room's name label, and its own control: "Captain console" and "Hospital panel" (buttons) and the Jail's
// status pill. The talk screen's buttons are measured with the pack's own kit (kit.css). Writes measured.json and alpha.json.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const D = __dirname, RS = path.resolve(D, '../pr284/design/phone-ui/components/room-scene/room-scene.css'), KIT = path.resolve(D, '../pr284/design/phone-ui/prototype/kit.css');
(async () => {
  const { ALL, CAST, ROOM_NAME } = await import('./cast.mjs');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
  const alpha = {}, boxes = {};
  for (const s of ALL) {
    const svg = fs.readFileSync(path.join(D, 'standins', s.key + '.svg'), 'utf8');
    await p.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg}`); await p.waitForTimeout(120);
    await p.screenshot({ path: path.join(D, 'standins', s.key + '.png'), omitBackground: true, clip: { x: 0, y: 0, width: 900, height: 900 } });
    // the alpha, read back in the page: 300 x 300, 1 where the drawing paints (alpha over half)
    const out = await p.evaluate(async src => { const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = 300; c.height = 300; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 300, 300);
      const d = g.getImageData(0, 0, 300, 300).data, a = new Uint8Array(300 * 300); let x0 = 300, y0 = 300, x1 = -1, y1 = -1;
      for (let i = 0; i < 300 * 300; i += 1) if (d[i * 4 + 3] > 127) { a[i] = 1; const x = i % 300, y = (i / 300) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      let bin = ''; for (let i = 0; i < a.length; i += 1) bin += String.fromCharCode(a[i]); return { a: btoa(bin), box: [x0, y0, x1 + 1, y1 + 1] }; }, 'data:image/png;base64,' + fs.readFileSync(path.join(D, 'standins', s.key + '.png')).toString('base64'));
    alpha[s.key] = out.a; boxes[s.key] = out.box;   // in the 300 box: x - 90, y - 40 gives figure units
  }
  fs.writeFileSync(path.join(D, 'alpha.json'), JSON.stringify(alpha));
  const measured = { boxes, note: 'boxes: each stand-in painted box in the 300 x 300 frame (figure units + [90, 40]); sizes in CSS px [width, height]' };
  const css = fs.readFileSync(RS, 'utf8'), icon = n => `<span style="display:inline-block;width:${n}px;height:${n}px"></span>`;
  for (const pct of [100, 200]) {
    const m = (measured[pct] = {});
    const tagHtml = (id, num, text, status, office) => `<span class="ms-rs-tag" id="${id}" style="left:200px;top:0"><b class="ms-rs-tag__num">${num}</b>${office ? `<i class="ms-rs-tag__office">${icon(14)}</i>` : ''}<span class="ms-rs-tag__name">${text}</span>${status ? `<span class="ms-rs-tag__status">· ${status}</span>` : ''}</span>`;
    let html = '';
    for (const [room, ps] of Object.entries(CAST)) for (const s of ps) { html += tagHtml(`t-${room}-${s.id}`, s.num, s.name, s.status, s.office) + tagHtml(`y-${room}-${s.id}`, s.num, 'You', s.status, s.office); }
    for (const [room, name] of Object.entries(ROOM_NAME)) html += `<div class="ms-rs-label" id="l-${room}"><span class="ms-rs-label__text">${name}</span></div>`;
    html += `<button class="ms-rs-control" id="c-command-room" type="button"><span class="ms-rs-control__icon">${icon(22)}</span><span class="ms-rs-control__label">Captain console</span></button>`;
    html += `<button class="ms-rs-control" id="c-hospital" type="button"><span class="ms-rs-control__icon">${icon(22)}</span><span class="ms-rs-control__label">Hospital panel</span></button>`;
    html += `<span class="ms-rs-control" data-kind="status" id="c-jail"><span class="ms-rs-control__icon">${icon(18)}</span><span class="ms-rs-control__label">Detained · you can still vote</span></span>`;
    await p.setViewportSize({ width: 1400, height: 900 });
    await p.setContent(`<style>${css} html{font-size:${16 * pct / 100}px} .ms-room-scene{width:1400px;height:900px} .ms-room-scene > *{position:absolute!important}</style><div class="ms-room-scene">${html}</div>`);
    await p.waitForTimeout(150);
    const sizes = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[id]')].map(n => [n.id, [n.offsetWidth, n.offsetHeight]])));
    Object.assign(m, sizes);
    // the talk screen's two buttons (the pack's kit): one row of two, 16 px from each side, the safe area plus 18 px from the foot
    await p.setContent(`<style>${fs.readFileSync(KIT, 'utf8')} html{font-size:${16 * pct / 100}px}</style><div style="position:absolute;left:16px;width:358px;display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn btn-secondary" id="b1" type="button">${icon(22)}<span>Promises</span></button><button class="btn btn-secondary" id="b2" type="button">${icon(22)}<span>My card</span></button></div>`);
    await p.waitForTimeout(150);
    m.talkButtons = await p.evaluate(() => { const a = document.getElementById('b1'), c = document.getElementById('b2'); return [Math.max(a.offsetHeight, c.offsetHeight), a.scrollWidth > a.clientWidth || c.scrollWidth > c.clientWidth]; });
  }
  // the Board chip, as Rooms A and B's tests measured it (roomb/ring/measured.json)
  const MB = JSON.parse(fs.readFileSync(path.resolve(D, '../roomb/ring/measured.json'), 'utf8'));
  for (const pct of [100, 200]) measured[pct].chip = MB[pct].chip;
  fs.writeFileSync(path.join(D, 'measured.json'), JSON.stringify(measured, null, 1));
  console.log(JSON.stringify({ 100: Object.fromEntries(Object.entries(measured[100]).filter(([k]) => !k.startsWith('y-'))), 200: { label: measured[200]['l-command-room'], ctl: measured[200]['c-command-room'], jail: measured[200]['c-jail'], tag: measured[200]['t-hospital-H3'], btn: measured[200].talkButtons } }));
  await b.close();
})();
