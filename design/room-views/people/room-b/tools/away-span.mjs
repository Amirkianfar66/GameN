// When a person on a visit is out of the frame: the span of the visit (ms) in which nothing of them is drawn.
// Usage: node away-span.mjs <view> <crew id>
import {planWalk} from '../module/room-b-views/walker.mjs';
import {planVisit} from '../module/room-b-views/visit-plan.mjs';
import {ROOM_VIEWS} from '../module/room-b-views/views.mjs';
const [view, id] = process.argv.slice(2);
const walker = {view, id, plans: {there: planWalk(view, id, 'there'), back: planWalk(view, id, 'back')}}, station = ROOM_VIEWS[view].stations?.[id] ?? null;
const visit = planVisit(walker, station, 'stocked');
const out = visit.frames.map((f, i) => ({i, part: f.part, shown: Boolean(f.entry?.inFrame) || !f.entry && (f.part === 'stop' || f.part === 'settle')}));
const parts = []; for (const f of visit.frames) { const last = parts[parts.length - 1]; if (last && last.part === f.part) last.n += 1; else parts.push({part: f.part, n: 1}); }
console.log(view, id, visit.frames.length, 'drawings;', parts.map(p => `${p.part} ${p.n}`).join(', '));
const gone = visit.frames.map((f, i) => ((f.part === 'there' || f.part === 'back' || f.part === 'at') && !(f.entry && f.entry.inFrame) ? i : -1)).filter(i => i >= 0);
console.log('out of the frame: drawings', gone[0] + 1, 'to', gone[gone.length - 1] + 1, '=', Math.round((gone[0] / 12) * 1000), 'ms to', Math.round(((gone[gone.length - 1] + 1) / 12) * 1000), 'ms');
