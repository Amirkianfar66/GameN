// The shots for the sketch page: view D with its three at their stations on both phones, and every walking-away
// drawing between 100 and 118 degrees round for Lyra, Vega and Atlas (out/away.json), each on its own stage.
import {readFileSync} from 'node:fs';

const away = JSON.parse(readFileSync(new URL('./out/away.json', import.meta.url), 'utf8')).rows;
/** Who is at a station in each view that has its room here: the slot to empty while that person walks. */
const SLOT = {A: {c7: 'B2', c3: 'B3', c1: 'B5'}, D: {c8: 'B1', c3: 'B3', c1: 'B5'}};
const shots = [
  {name: 'D-390-stations', view: 'D', phone: '390x844'},
  {name: 'D-430-stations', view: 'D', phone: '430x932'},
];
for (const r of away) {
  if (!['c3', 'c1', 'c4'].includes(r.id)) continue;
  const slot = SLOT[r.view]?.[r.id];
  shots.push({name: `away-${r.view}-${r.who}-${r.way}-${String(r.k).padStart(2, '0')}`, view: r.view, phone: '390x844', away: slot ? [slot] : [], walker: {id: r.id, way: r.way, k: r.k}, row: r});
}
export default shots;
