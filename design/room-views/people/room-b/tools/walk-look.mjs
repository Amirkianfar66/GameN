// One walk of a view, drawing by drawing: where the walker is, the way they face, the angle they are seen at and the
// head each drawing has. For finding a wobble at a corner.
// Usage: node walk-look.mjs <view> <crew id>
import {VISITS} from '../module/room-b-views/visits-data.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
const [view, id] = process.argv.slice(2);
const walk = VISITS.views[view].walks[id];
console.log('points', JSON.stringify(walk.points), 'length', walk.lengthM);
for (const way of ['there', 'back']) {
  const plan = planWalk(view, id, way);
  console.log(way, plan.drawings.length, 'drawings');
  plan.drawings.forEach((d, k) => console.log(String(k + 1).padStart(3), 'm', d.m.toFixed(2), 'point', d.point.map(v => v.toFixed(2)).join(','), 'faces', String(Math.round(d.faces)).padStart(4), 'seen', String(Math.round(d.seen)).padStart(4), d.head.padEnd(4), d.inFrame ? '' : 'out of frame', d.drawing ?? ''));
}
