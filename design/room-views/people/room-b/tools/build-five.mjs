// Builds the page from its template: the written sections, with the numbers of the records the check tools left.
// Usage: node build-five.mjs <page folder> <records folder>
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [pageArg, recordsArg] = process.argv.slice(2);
const page = resolve(pageArg), records = resolve(recordsArg);
const record = name => (existsSync(join(records, name)) ? JSON.parse(readFileSync(join(records, name), 'utf8')) : null);
const {default: body} = await import(pathToFileURL(join(page, '..', 'tools', 'body-five.mjs')).href);
// The views built on the page, where each stands, and what the Lead has accepted (the version it was accepted as).
const views = ['A', 'B', 'C', 'D', 'E'], state = {A: 'accepted', B: 'accepted', C: 'new', D: 'accepted', E: 'accepted'}, accepted = {A: '(version 1795016511-67f0)', B: '(version 1795019144-da3a)', D: '(version 1795013394-73c3)', E: '(version 1795027793-88d6)'};
const by = name => Object.fromEntries(views.map(view => [view, record(`${name}-${view}.json`)]));
const html = readFileSync(join(page, 'template.html'), 'utf8').replace('{{body}}', body({views, state, accepted, checks: by('checks'), costs: by('cost'), furniture: by('furniture'), kept: record('kept.json'), match: by('match'), walks: record('walks.json'), heads: record('heads.json'), capsules: by('capsule'), capsuleShots: by('shots'), sky: record('sky.json'), skyKept: record('sky-kept.json'), skyShots: record('sky-shots.json'), ink: by('strip-ink'), matchTags: by('match-tags'), screen: record('screen.json'), screenShots: record('screen-shots.json'), screenCost: by('cost-screen')}));
if (html.includes('{{')) throw new Error('A slot of the template is not filled');
writeFileSync(join(page, 'room-b-five-views.html'), html);
console.log(`room-b-five-views.html: ${(html.length / 1024).toFixed(1)} KB`);
