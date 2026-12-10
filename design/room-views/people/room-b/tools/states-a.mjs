// View A: the stations, then drawings of each visit, on the 390 phone.
const pick = (id, list) => list.map(k => ({name: `a-${id}-${String(k).padStart(3, '0')}`, step: [id, k]}));
export default [
  {name: 'a-held-390', set: {view: 'A', phone: '390x844', motion: 'held', pct: 100}},
  ...pick('c7', [2, 3, 4, 5, 6, 7, 9, 12, 16, 20, 24, 27]),
  ...pick('c3', [3, 4, 5, 6, 8, 12, 16, 20, 23]),
  ...pick('c4', [8, 10, 12, 14, 16, 18]),
  ...pick('c1', [3, 4, 5, 7, 10, 14, 18, 21]),
];
