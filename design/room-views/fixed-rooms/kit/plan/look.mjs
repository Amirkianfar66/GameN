// Writes one look per room (or the room named) at the phone and text size given, for checking by eye.
import { writeFileSync } from 'fs';
import { BUILD } from './rooms.mjs';
import { phoneView } from './view.mjs';
const [W, H, pct] = (process.argv[3] ?? '390x844x100').split('x').map(Number), only = process.argv[2] === 'all' ? null : process.argv[2];
for (const [id, make] of Object.entries(BUILD)) { if (only && id !== only) continue; const room = make(); const r = phoneView(room, { W, H, pct, viewer: room.people[0].id });
  writeFileSync(`look/${id}-${W}-${pct}.svg`, r.svg.replace(/href="standins\//g, 'href="../standins/')); console.log(id, r.issues.join('; ') || 'pass'); }
