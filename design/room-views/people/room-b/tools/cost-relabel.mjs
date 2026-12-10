// View D's cost record, measured before the tool carried its rows' labels: the same numbers, with the labels the
// tool now writes. Nothing is measured here.
// Usage: node cost-relabel.mjs <old record> <new record>
import {readFileSync, writeFileSync} from 'node:fs';
import {VARIANTS} from './five-cost.mjs';
const [from, to] = process.argv.slice(2), old = JSON.parse(readFileSync(from, 'utf8'));
const rows = old.rows.map(r => { const v = VARIANTS.D.find(q => q.key === r.key); if (!v || v.who !== r.set.who || v.from !== r.set.from || v.own !== r.set.own) throw new Error(`row ${r.key} is not the tool's`); const {set, label, ...rest} = r; return {...v, ...rest}; });
writeFileSync(to, JSON.stringify({...old, view: 'D', rows}, null, 1));
console.log(rows.map(r => `${r.key} ${r.ratio}`).join(', '));
