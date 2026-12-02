// The drawings at each edge of the turned heads' band (about 100 to 118 degrees), as the page draws them now.
const row = (who, view, id, way, list) => list.map(k => ({name: `${who}-${view}-${way}-${k}`, view, id, way, k, head: 'today', pad: 10}));
export default [
  ...row('atlas', 'B', 'c4', 'there', [11, 12, 13]),
  ...row('atlas', 'B', 'c4', 'back', [16, 17, 18]),
  ...row('lyra', 'D', 'c3', 'back', [3, 4, 9, 10]),
  ...row('lyra', 'B', 'c3', 'there', [9, 10, 15, 16]),
];
