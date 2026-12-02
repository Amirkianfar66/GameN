// Runs every view of the four rooms (3 phones x 2 text sizes x each viewer) and prints the issues and the margins.
import { BUILD } from './rooms.mjs';
import { phoneView } from './view.mjs';
const PHONES = [[402, 742], [390, 844], [430, 932]], only = process.argv[2];
for (const [id, make] of Object.entries(BUILD)) { if (only && id !== only) continue; const room = make();
  for (const [W, H] of PHONES) for (const pct of [100, 200]) { const all = new Set(); let ex = null;
    for (const v of room.people.map(p => p.id)) { const r = phoneView(room, { W, H, pct, viewer: v }); r.issues.forEach(i => all.add(i)); if (!ex) ex = r; }
    const per = Object.values(ex.per).map(c => `${c.name} ${c.heightPx}px m[${c.margins}] ${c.tagAt}`).join(' | ');
    console.log(`${id} ${W}x${H} ${pct}%: ${all.size ? [...all].join('; ') : 'pass'}\n    ${per}\n    clear: ${ex.clear.map(c => `${c.name} ${c.shownPct}%${Object.keys(c.covered).length ? ' cov ' + JSON.stringify(c.covered) : ''}`).join(', ')}`); } }
