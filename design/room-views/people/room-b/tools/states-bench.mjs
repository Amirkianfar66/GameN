const crop = [120, 250, 180, 250];
export default [
  {name: 'b-station', set: {phone: '390x844', motion: 'held', pct: 100}, crop},
  ...[2, 3, 4, 5, 6, 7, 8, 9].map(k => ({name: `b-vega-${k}`, step: ['c1', k], crop})),
];
