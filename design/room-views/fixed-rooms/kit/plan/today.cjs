// Renders today's room pictures (the room-drawing release, PR #284's head) for the four fixed rooms, for reference on the plan page.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const A = path.resolve(__dirname, '../pr284/design/room-drawing/assets');
const ROOMS = { 'command-room': ['command-room.back.svg', 'command-room.table.svg'], hospital: ['hospital.back.svg', 'hospital.berth-four-h3.svg', 'hospital.berth-four-h4.svg', 'hospital.berth-four-h1-head.svg', 'hospital.berth-four-h2-head.svg', 'hospital.berth-four-h1.svg', 'hospital.berth-four-h2.svg'], jail: ['jail.back.svg'], capsule: ['capsule.back.svg', 'capsule.door-0.svg'] };
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  for (const [room, files] of Object.entries(ROOMS)) {
    const imgs = files.map(f => `<img src="data:image/svg+xml;base64,${fs.readFileSync(path.join(A, f)).toString('base64')}" style="position:absolute;left:0;top:0;width:1024px;height:768px">`).join('');
    await p.setContent(`<style>html,body{margin:0;background:#111}</style><div style="position:relative;width:1024px;height:768px">${imgs}</div>`); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(__dirname, 'today', room + '.png'), clip: { x: 0, y: 0, width: 1024, height: 768 } }); console.log(room, files.length); }
  await b.close(); })();
