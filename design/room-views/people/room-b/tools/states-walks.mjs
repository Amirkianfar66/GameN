// Several drawings of each visit on the 390 phone, then the stations on the 430 phone and at 200% text.
const pick = (id, list) => list.map(k => ({name: `w-${id}-${String(k).padStart(3, '0')}`, step: [id, k]}));
export default [
  {name: 'w-held-390', set: {phone: '390x844', motion: 'held', pct: 100}},
  ...pick('c8', [3, 5, 7, 9, 11, 13, 15, 17]),
  ...pick('c3', [3, 5, 7, 10, 14, 18, 22, 26, 30, 33]),
  ...pick('c7', [14, 17, 20, 23, 26, 29, 32, 35]),
  ...pick('c1', [5, 9, 13, 17, 21, 24, 26, 27]),
];
