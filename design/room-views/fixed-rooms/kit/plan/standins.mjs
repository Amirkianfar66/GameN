// The four fixed rooms' stand-ins: the approved crew drawing (crew-drawing-1.0.0, as the game draws it) of each place's person in
// that place's own pose and the room's own outfit (outfitFor: the gown in the Hospital, the prison clothes in the Jail, the crew's
// clothes elsewhere). Writes standins/<room>-<place>.svg at 900 x 900 (viewBox -90 -40 300 300: the feet at 152, 273 of the 300 box,
// the framing of Rooms A and B's stand-ins). Generates no picture.
import { mkdirSync, writeFileSync } from 'fs';
import { CREW } from '../pr284/apps/game/hosted/crew-drawing/crew.mjs';
import { dressedFigureSvg, outfitFor } from '../pr284/apps/game/hosted/crew-drawing/wardrobe.mjs';
import { skeletonOf } from '../pr284/apps/game/hosted/scene-drawing/gestures.mjs';
import { sittingPose } from '../pr284/design/board-v2/figures/capsule.mjs';
import { ALL } from './cast.mjs';

const DIR = new URL('./standins/', import.meta.url).pathname;
mkdirSync(DIR, { recursive: true });
const LOCATION = { 'command-room': 'Command Room', hospital: 'Hospital', jail: 'Jail', capsule: 'Private Room' };
export const skeletonFor = p => (p.pose === 'sit' ? sittingPose('sit') : skeletonOf(p.pose));
for (const p of ALL) {
  const inner = dressedFigureSvg(CREW[p.crew], skeletonFor(p), { outfit: outfitFor(LOCATION[p.room]), prefix: `fx${p.key.replace(/[^a-z0-9]/gi, '')}`, inline: true });
  const body = inner.startsWith('<svg') ? inner.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '') : inner;
  writeFileSync(DIR + p.key + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="-90 -40 300 300">${body}</svg>`);
  console.log(p.key, p.name, p.pose, outfitFor(LOCATION[p.room]));
}
