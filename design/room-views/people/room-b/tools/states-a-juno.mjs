const crop = [262, 268, 128, 200];
export default [
  {name: 'j-station', set: {view: 'A', phone: '390x844', motion: 'held', pct: 100}, crop},
  ...[2, 3, 4, 5, 6, 7, 8, 9].map(k => ({name: `j-${k}`, step: ['c7', k], crop})),
];
