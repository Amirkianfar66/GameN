// The head sketch sheet's pictures: each chosen drawing with today's head and with the sketched one.
const pair = (who, view, id, way, k) => ['today', 'sketch'].map(head => ({name: `${who}-${view}-${way}-${k}-${head}`, view, id, way, k, head}));
export default [
  ...pair('atlas', 'E', 'c4', 'back', 10),
  ...pair('atlas', 'B', 'c4', 'back', 17),
  ...pair('atlas', 'E', 'c4', 'back', 19),
  ...pair('atlas', 'C', 'c4', 'back', 12),
  ...pair('lyra', 'E', 'c3', 'there', 11),
  ...pair('lyra', 'B', 'c3', 'there', 13),
  ...pair('lyra', 'D', 'c3', 'back', 7),
];
