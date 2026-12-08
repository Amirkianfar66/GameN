// The tags through the walks, on both phones and at both text sizes.
const pick = (tag, id, list) => list.map(k => ({name: `${tag}-${id}-${String(k).padStart(3, '0')}`, step: [id, k]}));
const walks = tag => [...pick(tag, 'c8', [7, 9, 11, 13]), ...pick(tag, 'c3', [10, 18, 24, 28, 32]), ...pick(tag, 'c7', [17, 21, 25, 29, 32]), ...pick(tag, 'c1', [9, 15, 18, 21, 24])];
export default [
  {name: 'a390-held', set: {phone: '390x844', motion: 'held', pct: 100}},
  ...walks('a390'),
  {name: 'b390-200-held', set: {phone: '390x844', motion: 'held', pct: 200}},
  ...walks('b390-200'),
  {name: 'c430-held', set: {phone: '430x932', motion: 'held', pct: 100}},
  ...walks('c430'),
  {name: 'd430-200-held', set: {phone: '430x932', motion: 'held', pct: 200}},
  ...walks('d430-200'),
];
