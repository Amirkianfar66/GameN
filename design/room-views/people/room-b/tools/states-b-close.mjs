// View B close up: each person at their station, and the capsule.
const set = {view: 'B', phone: '390x844', motion: 'held', pct: 100, capsule: 'stocked'};
export default [
  {name: 'atlas', set, crop: [0, 295, 160, 240], wait: 300},
  {name: 'mira', crop: [140, 280, 120, 170]},
  {name: 'vega', crop: [270, 270, 120, 200]},
  {name: 'capsule-stocked', crop: [80, 320, 80, 90]},
  {name: 'capsule-empty', set: {capsule: 'empty'}, crop: [80, 320, 80, 90]},
  {name: 'capsule-unknown', set: {capsule: 'unknown'}, crop: [80, 320, 80, 90]},
];
