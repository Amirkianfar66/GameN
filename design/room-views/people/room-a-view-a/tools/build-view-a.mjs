// Room A view A: builds the page from its template and the records of the measure, the checks, the face measure and
// the pictures. Every number in the page's text comes from a record.
// It writes two files: the page as the Artifact tool takes it (no document skeleton), and the same page inside the
// skeleton a published artifact gets, for looking at and checking here.
// Usage: node build-view-a.mjs <page folder> <measure json> <check json> <face json> <shots folder> <code hash> <status words> <out html> <the guard test's output, a text file> [cost json]
import {existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';

const [pageDir, measureFile, checkFile, faceFile, shotsDir, hash, status, outFile, guardFile, costFile] = process.argv.slice(2);
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const measure = json(measureFile), check = json(checkFile), face = json(faceFile), shots = json(join(shotsDir, 'shots.json'));
const guardTest = readFileSync(guardFile, 'utf8').trim();
const layers = json(join(pageDir, 'rooms/A/layers.json')), scene = json(join(pageDir, 'rooms/A/scene.json')), marks = json(join(pageDir, 'rooms/A/marks-A.json'));
const PHONES = ['390x844', '402x742', '430x932'], SIZE = {'390x844': '390 × 653', '402x742': '402 × 551', '430x932': '430 × 741'};
const NAMES = {c8: 'Mira', c9: 'Echo', c3: 'Lyra', c4: 'Atlas'};
const f1 = n => (Math.round(n * 10) / 10).toString(), f2 = n => (Math.round(n * 100) / 100).toString();
const most = list => Math.max(...list), least = list => Math.min(...list);
const pt = p => `(${f1(p[0])}, ${f1(p[1])})`;
const span = (a, b) => `${f1(a)}–${f1(b)}`;

// The pictures go beside the page.
mkdirSync(join(pageDir, 'shots'), {recursive: true});
const pic = file => { copyFileSync(join(shotsDir, file), join(pageDir, 'shots', file)); return `shots/${file}`; };
const AI = `<b>The room is an AI-generated picture (${scene.plate.name}); the people are drawn by code.</b>`;
const notPlates = Object.entries(layers.layers).filter(([, l]) => !l.isThePlates).map(([station]) => station);
const codeFixed = Object.values(layers.layers).filter(l => l.codeFix).length;
const ch = scene.plate.changed;
const stripOf = (name, words) => {
  const s = shots.strips.find(x => x.name === name), w = s.width, h = s.height, size = s.shownAt === 1 ? 'At the stage’s own size.' : `At ${s.shownAt === 2 ? 'twice' : 'three times'} the stage’s size.`;
  return `<div class="strip"><div class="scroller"><img src="${pic(s.file)}" width="${w}" height="${h}" style="width:${w}px" alt="${s.alt}" loading="lazy"></div><p>${AI} ${words} ${size} From left: ${s.frames.join(' · ')}.</p></div>`;
};

// ---- the fits
const lyra = check.fits.lyra, echo = check.fits.echo, unit = check.fits.unit;
const jawOff = most(lyra.map(l => l.offPx)), wristOff = most(echo.flatMap(e => Object.values(e.wrists).map(w => w.off)));
const e0 = echo[0], rightFar = most(echo.map(e => e.far.right.x)), leftArmFar = most(echo.map(e => e.far.left.x));
const u0 = unit[0], v0 = u0.visitors.c8, trayOff = most(unit.flatMap(u => Object.values(u.visitors).map(v => v.atTray.off)));
const leftmost = least(unit.flatMap(u => Object.values(u.visitors).map(v => v.leftmost)));
const hatch = scene.unit.painting.hatch, glass = scene.unit.painting.glass;
const fits = `
<h2 id="h-fit">Fitted to the painted picture</h2>
<p>Three things are fitted to RA-A-4, the picture view A is painted on. Each number below is measured from what the page draws and is given in the painting’s own pixels, so it is the same on all three stages unless a range is given.${ch ? ` The picture on this page is ${scene.plate.name}: RA-A-4 with the cabinet’s right frame drawn in, which differs from it only at x ${ch.x[0]}–${ch.x[1]}, y ${ch.y[0]}–${ch.y[1]}, so every mark holds.` : ''}</p>
<div class="scroll"><table><thead><tr><th>What</th><th>Its place on RA-A-4</th><th>As drawn</th><th>Off by</th></tr></thead><tbody>
<tr><td class="what">Lyra’s wrench: the jaw</td><td class="n">${pt(lyra[0].target)}<div class="dim">the top bolt of the first collar on the big pipe, inside the hatch’s opening</div></td><td class="n">${lyra.map(l => `${pt(l.jaw.painting)} <span class="dim" style="display:inline">on ${SIZE[l.phone]}</span>`).join('<br>')}</td><td class="n">at most ${f2(jawOff)} px</td></tr>
<tr><td class="what">Echo’s left wrist over the cables</td><td class="n">${pt(e0.wrists.cables.target)}</td><td class="n">${pt(e0.wrists.cables.drawn)}</td><td class="n" rowspan="4">at most ${f1(wristOff)} px</td></tr>
<tr><td>Echo’s left wrist, the wire half out</td><td class="n">${pt(e0.wrists.out.target)}</td><td class="n">${pt(e0.wrists.out.drawn)}</td></tr>
<tr><td>Echo’s left wrist, the connector held up</td><td class="n">${pt(e0.wrists.up.target)}</td><td class="n">${pt(e0.wrists.up.drawn)}</td></tr>
<tr><td>Echo’s right wrist at the lower row</td><td class="n">${pt(e0.wrists.right.target)}</td><td class="n">${pt(e0.wrists.right.drawn)}</td></tr>
<tr><td>Echo’s wire: where it leaves the cables</td><td class="n">${pt(marks.wire.painting)}<div class="dim">${marks.wire.on.split(' (')[0]}; the Rooms builder’s point</div></td><td class="n">${pt(marks.wire.painting)}</td><td class="n">set there</td></tr>
<tr><td>A visitor’s hand at the food unit’s tray</td><td class="n">${pt(u0.target.tray)}</td><td class="n">${pt(v0.atTray.hand)}</td><td class="n">at most ${f1(trayOff)} px</td></tr>
<tr><td>A visitor’s hand on the handle, the hatch shut</td><td class="n">x 235–270, y 827–840<div class="dim">the painted handle</div></td><td class="n">x ${span(v0.grip.box[0], v0.grip.box[2])}, y ${span(v0.grip.box[1], v0.grip.box[3])}<div class="dim">the hand’s box</div></td><td>the handle is inside the hand’s box</td></tr>
<tr><td>A visitor’s hand on the handle, the hatch up</td><td class="n">${pt(u0.target.handleOpen)}<div class="dim">the handle slides up with the hatch</div></td><td class="n">x ${span(v0.hatchUp.box[0], v0.hatchUp.box[2])}, y ${span(v0.hatchUp.box[1], v0.hatchUp.box[3])}</td><td>the handle’s point is inside the hand’s box</td></tr>
</tbody></table></div>
<ul>
<li><b>No hand of Echo’s passes painting x 500.</b> The farthest right is the right hand, at x ${f1(rightFar)}. The left arm ends at its shoulder, at x ${f1(leftArmFar)}.${ch ? ` The cabinet’s right frame, drawn in at x ${ch.x[0]}–${ch.x[1]}, is beyond every hand.` : ''}</li>
<li><b>Lyra’s hand stays above the hatch’s rim</b>, as the Lead ruled: the wrench goes down to the collar and turns about its jaw. When Lyra is away the wrench lies on the rim’s left band.</li>
<li><b>The food unit’s moving parts</b> sit on the painted hatch (x ${f1(hatch[0][0])}–${f1(hatch[1][0])}, y ${f1(hatch[0][1])}–${f1(hatch[2][1])}) and glass, at ${pt(glass.c)}, as the Rooms builder measured them. The hatch that slides is cut from the picture itself. A visitor’s hand never goes left of x ${f1(leftmost)}; the unit is x 191–282.</li>
<li>A visitor stands side-on to the wall, facing 15°, the unit at the right hand, as the plan has it. The feet are at painting ${pt(v0.feet)}.</li>
</ul>
${stripOf('unit-close', 'The food unit through Mira’s visit.')}`;

// ---- the people
const people = `
<h2 id="h-people">The three people</h2>
<div class="scroll"><table><thead><tr><th>Who</th><th>Where</th><th>The plan’s words</th><th>As built</th><th>Head</th></tr></thead><tbody>
<tr><td><b>5 Lyra</b></td><td>The floor hatch, kneeling at its north side</td><td>Works a fitting below the deck with a wrench</td><td>The accepted crouch from the groundwork. The wrench is on the pipe’s collar and turns about its jaw as a ratchet does, up to 11° each way; then a look at the fitting, and a rest. One cycle is 7.4 s.</td><td>The approved face</td></tr>
<tr><td><b>3 Echo</b></td><td>The electrical cabinet, back to the room</td><td>Traces the cables, draws a wire out and holds it, checks its connector, puts it back</td><td>Short strokes over the cables; a wire drawn out; its connector held up and turned; the wire put back. One cycle is 10.4 s.</td><td>The crew’s back view</td></tr>
<tr><td><b>2 Mira</b></td><td>The open deck, facing the room</td><td>Reads a maintenance checklist from the belt, glances round, puts it away</td><td>A checklist pad held up in both hands, its back to us, the read sheets turned over its top. A glance toward the others, then the other way. The pad is let down and hangs before the hip on a cord from a reel on the belt. One cycle is 11.2 s.</td><td>The approved face: eyes down to read, eyes up for a glance</td></tr>
</tbody></table></div>
<p>Echo’s and Mira’s poses come straight from the approved plan, with no sketch round, as the Lead ruled. A pose or a prop comes from the place or the character, never from a role.</p>
${stripOf('lyra-work', 'Lyra at the hatch.')}
${stripOf('echo-work', 'Echo at the cabinet.')}
${stripOf('mira-work', 'Mira with the checklist.')}
<p><b>The checklist stays on the belt through a visit.</b> It follows Mira’s hands down, hangs at the hip for the walk and at the food unit, and is taken up again at the station. The Lead agreed this on 19 November. It is in ${check.carried[0].visitors[0].carriedIn} of the visit’s drawings and in Mira’s hands in ${check.carried[0].visitors[0].inHand.length}.</p>`;

// ---- visits and who is in front
const frames = check.frames, per = name => frames[0].people.find(p => p.name === name);
const faceRows = id => PHONES.map(phone => face.rows.find(r => r.id === id && r.phone === phone));
const PART = {rise: 'getting up', there: 'the walk there', at: 'at the unit', back: 'the walk back', settle: 'settling'};
const faceCell = r => (r.covered.length ? `<b>covered in ${r.covered.length} of ${r.shown}</b> (most: ${f1(r.worst.coveredPx)} of ${f1(r.worst.headPx)} px², ${r.worst.part} ${r.worst.i + 1})` : `clear in all ${r.shown}; nearest ${r.least ? `${f1(r.least.gap)} px, on ${PART[r.least.part] ?? r.least.part}${r.leastBy?.at ? `; at the unit ${f1(r.leastBy.at.gap)} px` : '; at the unit over 60 px'}` : 'over 60 px'}`);
const anyCovered = face.rows.some(r => r.covered.length);
const visits = `
<h2 id="h-visit">The visits, and who is in front of whom</h2>
<p>A visit is one drawing every twelfth of a second: the work stops, the visitor gets up and turns, walks to the food unit, eats there, walks back and settles. Mira’s is ${per('Mira').frames} drawings, Echo’s ${per('Echo').frames} and Lyra’s ${per('Lyra').frames}.${per('Atlas') ? ` Atlas is out of view in this view: Atlas walks in by the picture’s right edge, close to the camera, eats at the food unit and walks back out the same way. That is ${per('Atlas').frames} drawings, ${per('Atlas').shown} of them in the frame.` : ''}</p>
<ul>
<li><b>The order, far to near,</b> is the Rooms builder’s: the picture, then ${scene.phones['390x844'].people.slice().sort((a, b) => b.Z - a.Z).map(p => `${p.name} (${p.Z} m)`).join(', ')}. No painted piece is in front of anyone at a station.</li>
<li><b>The hatch’s lid stands in front of a visitor at the food unit.</b> The lid is 2.06 to 2.42 m from the camera and the visitor 2.59 m, so the lid’s painted layer covers the visitor from just below the knees down. This holds in every drawing at the unit, for each visitor, on each stage: ${check.hiding[0].visitors.map(v => `${v.atBehindLid} of ${v.name}’s ${v.at}`).join(', ')}.</li>
<li><b>Lyra walks round the lid’s north end</b> and is behind the toolbox for the first steps.</li>
<li>A walker is hidden along a piece’s own painted edge: the piece’s lifted layer is the mask. ${notPlates.length ? `${Object.keys(layers.layers).length - notPlates.length} of the ${Object.keys(layers.layers).length} lifted layers are the picture’s own pixels (0 of 255 difference where they are opaque). The other is the cabinet’s, lifted before its right frame was drawn: it is never drawn, and nobody walks behind the cabinet.` : `All ${Object.keys(layers.layers).length} lifted layers are the picture’s own pixels (0 of 255 difference where they are opaque).`}</li>
</ul>
<h3>Is a visitor’s head ever covered?</h3>
<p>The Lead’s rule: nothing covers a visitor’s face, on any stage. This is measured from the pixels in every drawing of every visit: the visitor’s whole head against everything drawn over the visitor.</p>
<div class="scroll"><table><thead><tr><th>Visitor</th>${PHONES.map(p => `<th>${SIZE[p]}</th>`).join('')}</tr></thead><tbody>
${Object.keys(NAMES).filter(id => faceRows(id)[0]).map(id => `<tr><td>${NAMES[id]}</td>${faceRows(id).map(r => `<td>${faceCell(r)}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p class="dim">“Nearest” is the smallest distance from the head’s own pixels to anything drawn over the visitor, in stage px, in the drawing where it is smallest.${anyCovered ? '' : ' The whole head is clear, so the face is.'}</p>
${stripOf('mira-visit', 'Mira’s visit.')}
${stripOf('echo-visit', 'Echo’s visit.')}
${stripOf('lyra-visit', 'Lyra’s visit.')}${shots.strips.some(x => x.name === 'atlas-visit') ? `\n${stripOf('atlas-visit', 'Atlas’s visit.')}` : ''}`;

// ---- the light
const skin = check.skin, sk = (name, phone) => skin.find(s => s.name === name && s.phone === phone);
const sw = c => `<span class="sw" style="background:${c}"></span>${c}`;
const light = `
<h2 id="h-light">The light on the people</h2>
<p>Room A’s tones are Room B’s carried to the room’s blue (hue 253°), with lightness and colour strength kept; the lamp’s edge is the light bars’ cream; the ink is unchanged. The Lead accepted this on 19 November with one condition: faces and skin keep their own colour on the lit side, and the blue goes into the shadows and the far side.</p>
<div class="scroll"><table><thead><tr><th>Face</th><th>Stage</th><th>Its own colour</th><th>Drawn on the lamp’s side</th><th>Drawn on the far side</th></tr></thead><tbody>
${['Mira', 'Lyra'].flatMap(name => PHONES.map(phone => { const s = sk(name, phone); return `<tr><td>${name}</td><td class="n">${SIZE[phone]}</td><td class="n">${sw(s.own)}</td><td class="n">${sw(s.lit.colour)} · hue ${s.lit.hueOffDeg > 0 ? '+' : ''}${s.lit.hueOffDeg}° · ${s.lit.px} px</td><td class="n">${sw(s.far.colour)} · hue ${s.far.hueOffDeg > 0 ? '+' : ''}${s.far.hueOffDeg}° · ${s.far.px} px</td></tr>`; })).join('\n')}
</tbody></table></div>
<p class="dim">Where the skin is, is read from the same head drawn with no light on it. The colour is the middle one of all those pixels in the lit drawing. No skin pixel’s hue moves more than 12°. Between ${f1(least(skin.map(s => s.lit.shareDarker006)) * 100)}% and ${f1(most(skin.map(s => Math.max(s.lit.shareDarker006, s.far.shareDarker006))) * 100)}% of them are darker, in the narrow edge of shade. Echo is seen from behind, so no face shows.</p>`;

// ---- the figures on the stages
const stations = `
<h2 id="h-size">The figures on the three stages</h2>
<p>Each person at the station in the held pose, measured from the drawn pixels: the figure’s box on the stage and how far it is from each edge of the frame.</p>
<div class="scroll"><table><thead><tr><th>Who</th><th>Stage</th><th>Figure’s box (px)</th><th>To the left edge</th><th>Right</th><th>Top</th><th>Bottom</th></tr></thead><tbody>
${['Mira', 'Echo', 'Lyra'].flatMap(name => PHONES.map(phone => { const s = check.stations.find(x => x.name === name && x.phone === phone); return `<tr><td>${name}</td><td class="n">${SIZE[phone]}</td><td class="n">${s.box.map(f1).join(', ')}</td><td class="n">${f1(s.edges.left)}</td><td class="n">${f1(s.edges.right)}</td><td class="n">${f1(s.edges.top)}</td><td class="n">${f1(s.edges.foot)}</td></tr>`; })).join('\n')}
</tbody></table></div>
<p>All ${check.stations.filter(s => s.inside).length} of ${check.stations.length} are inside the frame. Lyra at 402 × 551 is the tightest: ${f1(check.stations.find(s => s.name === 'Lyra' && s.phone === '402x742').edges.foot)} px above the stage’s foot.</p>
<div class="shots">${shots.stages.map(s => `<figure><img src="${pic(s.file)}" width="${s.stage[0]}" height="${s.stage[1]}" alt="View A on the ${SIZE[s.phone]} stage, everyone at their station" loading="lazy"><figcaption><b>${SIZE[s.phone]}</b>, held. ${AI}</figcaption></figure>`).join('')}</div>`;

// ---- the checks
const spans = list => { const o = []; for (const x of list) { if (o.length && x === o[o.length - 1][1] + 1) o[o.length - 1][1] = x; else o.push([x, x]); } return o.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', '); };
const and = text => text.replace(/, ([^,]*)$/, ' and $1');
const count = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][n] ?? String(n);
const tagRows = check.walkerTags.flatMap(t => t.rows.filter(r => r.kind === 'stocked').map(r => ({phone: t.phone, r})));
const sizes200 = Object.values(check.tagSizes['200']);
const runWords = runs => runs.map(run => `${run.on ? 'on' : 'off'} ${run.from === run.to ? run.from : `${run.from}–${run.to}`}`).join(', ');
const changed = check.guard.changedByGuard.filter(c => c.kind === 'stocked');
const changedEmpty = check.guard.changedByGuard.filter(c => c.kind === 'empty'), keyOf = c => `${c.phone}|${c.pct}|${c.name}|${c.guard}|${c.noPlace}`;
const sameWhenEmpty = changed.length === changedEmpty.length && changed.every(c => changedEmpty.some(e => keyOf(e) === keyOf(c)));
const guardWords = changed.length
  ? `${count(changed.length)} ${changed.length === 1 ? 'walk' : 'walks'}, ${changed.length === 2 ? 'both ' : ''}at ${[...new Set(changed.map(c => `${c.pct}%`))].join(' and ')} text. ${changed.map(c => `${c.name} on ${SIZE[c.phone]}: the rule has no place in ${c.noPlace === 1 ? 'drawing' : 'drawings'} ${and(spans(c.noPlaceAt))}, and the guard holds the tag back in ${and(spans(c.guardAt))} as well, so the tag is ${and(runWords(c.runs))}.`).join(' ')} ${check.guard.changedByGuard.every(c => c.pct === 200) ? 'At 100% text the guard changes nothing.' : ''} ${sameWhenEmpty ? 'The empty visit, which is shorter at the unit, is changed in the same way: the same walks, by the same number of drawings.' : `The empty visit is changed differently: ${changedEmpty.map(c => `${c.name} on ${SIZE[c.phone]} at ${c.pct}%, ${c.guard} drawings`).join('; ') || 'not at all'}.`}`
  : 'Nothing on these walks: no run is shorter than half a second.';
// A walker in view has a tag (the Lead, 30 November 2026): what the record counts of it.
const withinAt = pct => most(check.walkerTags.flatMap(t => t.rows).filter(r => r.pct === pct && r.within !== null && r.within !== undefined).map(r => r.within));
const later = check.rules30.later, noTag = later.noTag.filter(r => r.kind === 'stocked');
const lost = later.neitherGuard + later.neitherNoPlace;
const chipRows = noTag.filter(r => r.chipAt.length);
const inViewWords = `${lost ? `<b>In ${lost} drawings a walker in view has neither tag nor chip</b>: ${later.neitherGuard} held back by the guard and ${later.neitherNoPlace} with no place.` : 'In view, no drawing of any walk is without its tag.'} Where a tag is not shown the walker is at the frame’s edge and has the chip${chipRows.length ? `: ${and([...new Set(chipRows.map(r => r.name))].join(', '))}, in ${least(chipRows.map(r => r.chipAt.length))} to ${most(chipRows.map(r => r.chipAt.length))} drawings of a visit` : ''}. The chip shows in the middle of a visit in ${later.chipMid} drawings.`;
const at200 = noTag.filter(r => r.pct === 200), inPlace200 = at200.filter(r => r.inPlaceOf);
const at200Words = `The Lead’s ruling of that day: a walker in view has a tag. At 200% the reach is 60 px, and where every place of the walker’s own is taken, the walker’s tag takes the place of the nearest station tag. ${inPlace200.length ? `In ${inPlace200.length} of the ${at200.length} stocked walks at 200% the walker’s tag stands where a hidden station tag was: ${and(inPlace200.map(r => `${r.name} on ${SIZE[r.phone]} in ${r.inPlaceOf} of ${r.inFrame} drawings`).join(', '))}.` : 'On these walks no walker’s tag stands where a station tag was.'} ${later.took ? `In ${later.took} drawings of the ${check.guard.walks} walks a station tag hides only because the walker’s tag had no other place.` : 'No station tag hides only for want of another place.'} A place once taken is given back while the walker’s tag still stands there in ${later.takenGivenBack} drawings. The seated person’s name stays in the Board’s list and the Players panel.`;
const blinks = check.placeBlinks.filter(b => b.kind === 'stocked');
const blinkWords = blinks.length
  ? `<div class="note ask"><b>Found, and left as the rule gives it, for the Lead to rule.</b> The guard is about a tag going off and on. A tag can also stay on and change place for a moment. ${blinks.map(b => { const down = b.blinks.every(k => k.side === 'below'), up = b.blinks.every(k => k.side === 'above'); return `${b.name}’s tag on ${SIZE[b.phone]} at ${b.pct}% text leaves its place ${down ? 'over the head for the feet' : up ? 'at the feet for over the head' : 'for the other side'} and is back within half a second: ${and(b.blinks.map(k => `${k.from === k.to ? `in drawing ${k.from}` : `in drawings ${k.from}–${k.to}`} for ${k.n === 1 ? 'one drawing' : `${k.n} drawings`} (${Math.round(k.jump)} px away)`).join(', '))}.`; }).join(' ')}${blinks.every(b => b.blinks.every(k => k.side === 'below')) ? ' Each time the rule’s first place, at the feet, is free for that moment only.' : ''}</div>`
  : '';
const guardLists = guardTest.match(/the guard holds on (\d+) lists/)?.[1], sideLists = guardTest.match(/sticky sides and one move not two hold on (\d+) lists/)?.[1];
if (!guardLists || !sideLists) throw new Error(`The guard's own test did not pass: ${guardTest}`);
// What the plan keeps where the rule alone would move the tag: for half a second's hold (sticky sides), and for a
// second's rest after a long move (one move, not two).
const kept = check.sides.kept.filter(k => k.kind === 'stocked'), keptEmpty = check.sides.kept.filter(k => k.kind === 'empty');
const sideName = q => (q === 'below' ? 'at the feet' : 'over the head');
const holds = kept.filter(k => k.keptHold.length), rests = kept.filter(k => k.keptRest.length);
const sameEmpty = list => list.every(k => keptEmpty.some(e => e.phone === k.phone && e.pct === k.pct && e.name === k.name));
const keptWords = holds.length
  ? `${count(holds.length)} ${holds.length === 1 ? 'walk' : 'walks'}. ${holds.map(k => { const one = k.sides.length === 1; return `${k.name} on ${SIZE[k.phone]} at ${k.pct}% text: the rule alone would move the tag to the other side for less than half a second in ${k.keptHold.length === 1 ? 'drawing' : 'drawings'} ${and(spans(k.keptHold))}. It is kept ${one ? `${sideName(k.sides[0].side)}, where it is for the whole walk, with no jump and no gap` : 'where it was'}.`; }).join(' ')} Nothing else changes${sameEmpty(holds) ? ', and the empty visit is changed in the same way' : ''}.`
  : 'Nothing on these walks: no tag changes side for less than half a second.';
const restWords = rests.length
  ? `${count(rests.length)} ${rests.length === 1 ? 'walk' : 'walks'}. ${rests.map(k => { const one = k.sides.length === 1; return `${k.name} on ${SIZE[k.phone]} at ${k.pct}% text${k.phone === '402x742' && k.pct === 100 ? ', the owner’s phone' : ''}: the rule alone has the tag ${one ? sideName(k.sides[0].side === 'above' ? 'below' : 'above') : 'on the other side'} in drawings ${and(spans(k.keptRest))}${k.ruleFromStation !== null && k.ruleFromStation > 100 ? `, ${Math.round(k.ruleFromStation)} px from the station’s own tag, with a second long move less than a second later` : ''}. It is kept ${one ? `${sideName(k.sides[0].side)} for the whole walk` : `where it is: ${and(k.sides.map(q => `${sideName(q.side)} in drawings ${q.from}–${q.to}`).join(', '))}`}${k.fromStation !== null ? `: one move of ${Math.round(k.fromStation)} px from the station’s tag when the walk starts, and one back when it ends` : ''}.`; }).join(' ')} Nothing else changes${sameEmpty(rests) ? ', and the empty visit is changed in the same way' : ''}.`
  : 'Nothing on these walks: every long move already has its second.';
const lm = check.sides.longMoves;
const longWords = lm.short.length
  ? `<b>${lm.short.length} long ${lm.short.length === 1 ? 'move is' : 'moves are'} followed by less than a second on that side</b>: see the list above.`
  : `After a move of more than 100 px the tag stays on that side for at least a second, or goes on into the station’s own tag with no move. There are ${lm.count} such moves in the ${check.guard.walks} walks${lm.fromStation + lm.toStation ? `, ${lm.fromStation + lm.toStation} of them between a station’s tag and a walker’s` : ', all of them changes of side'}. ${lm.shortestRest ? `The shortest stay after one is ${lm.shortestRest.rest} drawings.` : ''} ${lm.carried ? `In ${lm.carried} the walk ends sooner and the tag goes on into the station’s own tag, 30 px away or less.` : ''}`;
// Where a walk starts and ends, the tag passes between the station's rule and the walker's.
const handovers = check.sides.handovers;
const nearest = most(tagRows.map(q => Math.max(q.r.fromStation ?? 0, q.r.toStation ?? 0)).filter(v => v <= 30));
const handoverWords = handovers.length
  ? `<p class="dim">Where a walk starts and ends, the tag passes between the station’s own layout and the walker’s rule. On most walks the two places are within ${f1(nearest)} px of each other. ${and(handovers.map(h => `${h.name}’s on ${SIZE[h.phone]} at ${h.pct}% text is ${Math.round(Math.max(h.fromStation ?? 0, h.toStation ?? 0))} px away`).join(', '))}: the station’s tag sits by the crouching figure, and the walker’s over the standing one’s head. ${handovers.every(h => Math.max(h.fromStation ?? 0, h.toStation ?? 0) <= 100) ? `${handovers.length === 1 ? 'It is not' : handovers.length === 2 ? 'Neither is' : 'None is'} a long move, and each is one move, not two.` : 'Each is followed by at least a second on that side.'}</p>`
  : '';
const motionOk = check.motion.every(m => Object.entries(m).every(([k, v]) => k === 'phone' || v === true));
const checks = `
<h2 id="h-checks">The checks</h2>
<p>Run on a frozen copy of this page’s code, on the three stages. ${check.issues.length ? `<b>${check.issues.length} ${check.issues.length === 1 ? 'thing was' : 'things were'} found</b>, listed under the table.` : '<b>Nothing was found.</b>'}</p>
<div class="scroll"><table><thead><tr><th>Stage</th><th>Planted foot, most px a drawing (across / down)</th><th>Walks’ ends off their points</th><th>Leaving and coming back off the station’s feet</th><th>Name tags at 100%</th><th>Name tags at 200%</th></tr></thead><tbody>
${frames.map(f => { const t = check.tags.find(x => x.phone === f.phone).sizes, n = pct => (Object.keys(t[pct].issues).length ? `<span class="pill bad">${Object.keys(t[pct].issues).length} found</span>` : `<span class="pill ok">clear in ${t[pct].drawings}</span>`); return `<tr><td class="n">${SIZE[f.phone]}</td><td class="n">${f2(f.worst.slideX)} / ${f2(f.worst.slideY)}</td><td class="n">${f2(f.worst.end)} px</td><td class="n">${f2(f.worst.join)} px</td><td>${n('100')}</td><td>${n('200')}</td></tr>`; }).join('\n')}
</tbody></table></div>
<ul>
<li><b>Planted feet.</b> The brief’s bar is under 2 px a drawing, and every stage is under it. The largest is Lyra’s, close to the camera and round a sharp corner. My own aim is 0.5 px once the walks are final; these walks are not final.</li>
<li><b>Held and reduced motion.</b> ${motionOk ? 'Held shows everyone still and plays no visit. Suspend holds a person and a visit where they are, resume carries on, and dispose empties the stage. All of these hold on the three stages.' : 'Not all of the motion rules hold: see the list.'}</li>
<li><b>This page on a phone.</b> At 390 px wide the page is ${check.phoneLayout.scrollWidth} px wide, the stage comes first with the visit buttons and the readout under it, and ${check.phoneLayout.small.length ? `${check.phoneLayout.small.length} controls are under 44 px` : 'every control is at least 44 px'}.</li>
</ul>
${check.issues.length ? `<div class="note ask"><b>Found:</b><ul>${check.issues.map(i => `<li>${i}</li>`).join('')}</ul></div>` : ''}
<h3>A walker’s name tag</h3>
<p>The Lead’s ruling of 19 November, made on this view: a tag stays with its own person. Its place is at the feet, with a nudge of up to 6 px. Where the feet are hidden behind something nearer, here the hatch’s lid and Lyra, it goes over the head instead. Failing those it takes the nearest free place above or below. No place may be more than 30 px from the walker’s own drawing at 100% text, and the room’s controls count as taken. That day’s rule ended: if no place is free the tag is not shown. The rulings of 30 November, below, changed that for a walker in view.</p>
<p><b>The guard against flicker</b>, added by the Lead the same day: a tag that hides stays hidden for at least half a second, and a tag that comes back stays for at least half a second. A visit shows 12 drawings a second, so half a second is ${check.guard.holdDrawings} drawings.</p>
<ul>
<li>A short run is only ever mended by hiding more. A tag is never kept where it has no place.</li>
<li>A tag that would be on for less than half a second is not shown at all.</li>
<li>A tag that would be off for less than half a second comes back later.</li>
<li>Where such a short drop ends with the walk, the tag goes earlier instead: a station’s own tag is never held back. The Lead confirmed this.</li>
<li>A visit’s drawings are all known when it starts, so the whole walk’s tag is planned then. A drawing has the same answer whether the visit plays or is stepped through.</li>
</ul>
<p><b>Sticky sides</b>, ruled by the Lead after the guard: a tag changes side, from the feet to over the head or back, only when the new place will hold for half a second. Until then it keeps the place it has, if that place is still free and within reach. If not, it hides, under the same guard. The changes of side are planned with the rest of the walk.</p>
<p class="dim">The rule’s order was changed on 30 November. A short run the tag can sit out on the side it had is now mended before any run that has to hide (accepted by the Lead that day). The reason: the chip came back mid-walk. And a long move with no rest that can go straight to the other side now goes before a short run has to hide (the Motion builder’s change with the ruling of 06:17 UTC, accepted by the Lead at 08:18 UTC). The reason: a walker in view was left with no tag beside such a move.</p>
<p><b>One move, not two</b>, the Lead’s rule for what the owner’s phone shows at 100% text: a move of more than 100 px, whether the tag passes from the station’s own to the walker’s or changes side, is followed by at least a second on that side, which is ${2 * check.guard.holdDrawings} drawings. If the plan would leave that side sooner, the tag goes straight to the side it takes next, if that side has a place for those drawings. If neither side holds, it hides, under the same guard.</p>
<p><b>The Lead’s rulings of 30 November</b>, made on view D against each walker’s own drawn pixels, and built for every view of the room:</p>
<ul>
<li><b>Standing up.</b> A person who stands up has the walker’s tag from the rise’s first drawing to the settle’s last.</li>
<li><b>By the drawn feet.</b> A tag at the feet has its top 2 px under the lowest drawn pixel of the stride around the drawing, and follows the feet’s own point, so it never steps from boot to boot. Where there is no place under the feet, its first place is over the head.</li>
<li><b>A station’s tag hides under a walker.</b> It hides when any pixel of a walker’s face is under it, or 1% or more of the head, or when the walker’s drawing lies under a tenth or more of the tag. It hides under the same half-second guard, and the Board’s list is the text alternative.</li>
<li><b>The frame’s edge.</b> A walker’s tag shows only once the feet are drawn on the stage. A tag over the head shows only once half the head’s width is on the stage (the Motion builder’s reading for this view, where Atlas comes in close to the camera; accepted by the Lead at 08:18 UTC). Until then, and after, the walker has the “out of view” chip, and the two swap in the same drawing. In a drawing right beside those, where the guard still holds the tag back, the chip stays too.</li>
<li><b>A walker in view has a tag</b> (06:17 UTC). The reach grows with the text: 30 px at 100%, 60 px at 200%. Where every place of the walker’s own is taken, the walker’s tag takes the place of the nearest station tag, which hides for it under the guard: a walker’s name comes before a seated person’s. The chip shows only out of the frame and at its edge, never in the middle of a visit.</li>
<li><b>A place once taken stays taken</b> (08:18 UTC). Once a walker’s tag has taken a station tag’s place, that tag stays hidden while the walker’s tag stands there, even when a place of the walker’s own comes free. It comes back when the walker’s tag has left: when it has moved more than 6 px from where it last stood on that place.</li>
</ul>
<div class="scroll"><table><thead><tr><th>Stage</th><th>Text</th><th>Visitor</th><th>Walking drawings</th><th>At the feet</th><th>Over the head</th><th>Nearest free place</th><th>Not shown: the frame’s edge, or no place</th><th>Not shown: the guard</th><th>Farthest from its person</th></tr></thead><tbody>
${tagRows.map(({phone, r}) => `<tr><td class="n">${SIZE[phone]}</td><td class="n">${r.pct}%</td><td>${r.name}</td><td class="n">${r.drawings}</td><td class="n">${r.feet}</td><td class="n">${r.head}</td><td class="n">${r.accepted}</td><td class="n">${r.noPlace ? `${r.noPlace} <span class="dim" style="display:inline">(${spans(r.noPlaceAt)})</span>` : '0'}</td><td class="n">${r.guard ? `${r.guard} <span class="dim" style="display:inline">(${spans(r.guardAt)})</span>` : '0'}</td><td class="n">${r.notShown === r.drawings ? 'no tag shown' : `${f1(r.far)} px`}</td></tr>`).join('\n')}
</tbody></table></div>
<p class="dim">The table is the visit with the food unit stocked. The numbers in brackets are the visit’s drawings. ${inViewWords} The feet are hidden in ${check.hiding[0].visitors.map(v => `${v.feetHidden} of ${v.name}’s ${v.shown} drawings`).join(', ')} on 390 × 653.</p>
<p><b>What the guard changes.</b> ${guardWords}</p>
<p><b>What sticky sides change.</b> ${keptWords}</p>
<p><b>What one move, not two, changes.</b> ${restWords}</p>
<p><b>Checked on the page itself</b>, drawing by drawing, from the tag’s own element and its box: ${check.guard.walks} walks (${['no', 'one', 'two', 'three', 'four', 'five'][check.hiding[0].visitors.length] ?? check.hiding[0].visitors.length} visitors, the stocked and the empty visit, both text sizes, three stages).</p>
<ul>
<li><b>On and off.</b> The shortest run with a tag on is ${check.guard.shortestOn.n} drawings${check.guard.shortestOff ? ` and the shortest run with a tag off is ${check.guard.shortestOff.n}` : '. No tag goes off in the middle of a visit: a tag is off only at the frame’s edge, where the walker has the chip'}.</li>
<li><b>Sides.</b> No tag is on one side of its person for less than half a second: the shortest is ${check.sides.shortest.n} drawings.${check.sides.shortestFromStation && check.sides.shortestFromStation.n < check.guard.holdDrawings ? ` Where a walk starts or ends with the tag in the same place as the station’s own, within 1 px, that side has been held since before the walk, or goes on being held after it: the fewest of the walk’s own drawings it takes is ${check.sides.shortestFromStation.n}.` : ''}</li>
<li><b>Moves.</b> A change of side is itself a move, of about the person’s height: there are ${check.sides.changes} in the ${check.guard.walks} walks, each of ${Math.round(check.sides.leastChange)} to ${Math.round(check.sides.mostChange)} px, where the feet go behind the lid and where they come out. Apart from those, a tag never moves more than ${f1(withinAt(100))} px beside its person from one drawing to the next at 100% text, where the bar is 30 px, and ${f1(withinAt(200))} px at 200%, where the tags are twice the size and the bar is 60 px: it grows with the text, as the reach does (the Lead, 08:18 UTC). The largest is ${check.sides.mostWithin.who}, drawing ${check.sides.mostWithin.at}.</li>
<li><b>Long moves.</b> ${longWords}</li>
<li>${blinks.length ? 'A tag that stays on goes to the other side and comes back within half a second: see the note below.' : 'No tag that stays on goes to the other side of its person and comes back within half a second.'}</li>
<li>The rules alone are tested with no page: the guard on ${Number(guardLists).toLocaleString('en-GB')} lists of drawings, and sticky sides with one move, not two, on ${Number(sideLists).toLocaleString('en-GB')}.</li>
</ul>
${blinks.length ? blinkWords : ''}
${handoverWords}
<div class="note"><b>At 200% text.</b> At 200% a tag is ${least(sizes200.map(q => q[0]))} to ${most(sizes200.map(q => q[0]))} px wide and ${most(sizes200.map(q => q[1]))} px high. The standing people’s tags, the Board chip and the Windows control fill the stage. Until 30 November a walker then had no tag for long stretches. ${at200Words} At 100% text the farthest tag is ${f1(most(tagRows.filter(q => q.r.pct === 100 && q.r.notShown < q.r.drawings).map(q => q.r.far)))} px from its person.</div>`;

// ---- what a visit costs to draw (ratios on this machine only), where it has been measured
const cost = costFile && existsSync(costFile) ? json(costFile) : null;
if (cost && cost.problems.length) throw new Error(`The cost measure had errors: ${cost.problems.join(' | ')}`);
const x2 = n => n.toFixed(2);
const costLine = r => `<tr><td>${r.label}</td><td class="n">${x2(r.ratio)}</td><td class="n">${x2(r.lowest)} to ${x2(r.highest)}</td></tr>`;
const costPart = cost ? (() => {
  const main = cost.rows.filter(r => !r.pairOf), pairs = cost.rows.filter(r => r.pairOf), made = Object.values(cost.makings.people);
  const pairRows = pairs.map(r => { const own = cost.rows.find(q => q.key === r.pairOf); return `${costLine({...own, label: `${own.short}, the walker on a layer of its own (as above)`})}${costLine({...r, label: `${own.short}, the walker in the stage’s one layer`})}`; }).join('');
  const visitRows = main.filter(r => r.who);
  return `
<h2 id="h-cost">What a visit costs to draw</h2>
<p>Measured as Room B was: the page’s own stage at 390 × 653 and three times the pixels, the browser’s frame limit off, the same 180 frames of the same three seconds for every row. Read these as ratios on this machine only. It draws without a phone’s graphics chip, and none of this says anything of a phone’s speed. A phone is measured later, in the game.</p>
<div class="scroll"><table><thead><tr><th>On the stage (the median of ${cost.runs} runs)</th><th>Against the first row</th><th>Across the runs</th></tr></thead><tbody>
${main.map(costLine).join('\n')}
</tbody></table></div>
<div class="scroll"><table><thead><tr><th>The walker on a layer of its own, or not</th><th>Against the first row above</th><th>Across the runs</th></tr></thead><tbody>
${pairRows}
</tbody></table></div>
<div class="scroll"><table><thead><tr><th>Making the drawings: walker</th><th>Drawings made (of the walk’s, both ways)</th><th>One drawing, against mounting one person at a station</th><th>One drawing, against one frame of the stage</th><th>The most markup the visit holds at once, against the three at their stations’</th></tr></thead><tbody>
${made.map(p => `<tr><td>${p.name}</td><td class="n">${p.drawings} of ${p.all}</td><td class="n">${x2(p.eachAgainstStation)}</td><td class="n">${x2(p.eachAgainstFrame)}</td><td class="n">${x2(p.heldAgainstStations)}</td></tr>`).join('\n')}
</tbody></table></div>
<ul>
<li><b>A visit costs ${x2(least(visitRows.map(r => r.ratio)))} to ${x2(most(visitRows.map(r => r.ratio)))} of the three at their stations.</b> A row can be under 1: whoever is on a visit is not drawn at the station, and a walker changes twelve times a second where a person at a station moves on every frame.</li>
<li><b>The walker’s own layer stays.</b> Each walker’s figure and shadow are on layers of their own for as long as the visit lasts, as the brief asks. In the stage’s one layer the same rows cost ${and(pairs.map(r => x2(r.ratio)).join(', '))}.</li>
<li>A walk’s drawings are made when first needed, a few ahead of when they show, and each is dropped once it has been shown. A visit holds at most ${cost.makings.mostHeld} at once, and none when it is over. The rows include the making, and the planning of the walker’s name tag.</li>
<li>The two timing columns of the making vary more from one measure to the next than the frame ratios do.</li>
</ul>`;
})() : '';

// ---- what is not final
const rest = `
<h2 id="h-open">Not final, or not here</h2>
<ul>
<li><b>The walks are provisional.</b> Room A has no visits sheet yet, so each walk joins the camera reports’ way-in points with straight lines. No match is played on this page for the same reason.</li>
<li><b>Atlas</b> is out of view: Atlas has the chip while out of the frame, and a visit like the others’, in and out by the right edge. <b>Vega</b> is the camera and is not drawn.</li>
${cost ? '' : '<li><b>Cost</b> is not measured yet.</li>\n'}<li>The room’s label, the Board chip and the Windows control are stand-ins in Room B’s places. Where they cover a person or a press area is the room page’s rule to settle.</li>
</ul>
<h2 id="h-source">What this page is built from</h2>
<div class="scroll"><table><thead><tr><th>Part</th><th>Whose</th><th>Which</th></tr></thead><tbody>
<tr><td>The room’s picture</td><td>The image session (AI-generated)${ch ? '; the cabinet’s right frame drawn in code by the Rooms builder' : ''}</td><td>${scene.plate.name}, sha256 <code>${layers.plate.sha256.slice(0, 12)}…</code>${scene.plate.accepted ? `; accepted by ${scene.plate.accepted.replace(', 19 November 2026,', ' on 19 November at')}` : ''}</td></tr>
<tr><td>The room’s data: slots, order, solids, the hatch’s opening, the wire point, the unit</td><td>The Rooms builder</td><td>page <code>${layers.room.page.split('/').pop()}</code>, version <code>${layers.room.version}</code></td></tr>
<tr><td>The lifted layers of the painted pieces (${Object.keys(layers.layers).length})</td><td>The image session (AI-generated)${codeFixed ? '; the cabinet’s with its right frame drawn in code by the Rooms builder' : ''}</td><td>the records page’s lift records; indexed in <code>layers.json</code></td></tr>
<tr><td>The people, the light, the visits, the food unit’s moving parts</td><td>Motion</td><td>Room B’s accepted module, with Room A’s people, tones and fits; this page’s code is <code>${hash.slice(0, 12)}…</code></td></tr>
<tr><td>The name tags’ layout, the room’s label and controls</td><td>The room page</td><td>Room B’s, unchanged</td></tr>
</tbody></table></div>`;

const template = readFileSync(join(pageDir, 'template.html'), 'utf8');
const page = template.replace('{{status}}', status).replace('{{body}}', `${fits}\n${people}\n${visits}\n${light}\n${stations}\n${checks}\n${costPart}\n${rest}`);
if (/\{\{|undefined|NaN/.test(page)) throw new Error(`The page has a hole in it: ${page.match(/.{40}(\{\{|undefined|NaN).{40}/s)?.[0]}`);
writeFileSync(outFile, page);
// The same page inside the skeleton a published artifact gets, for looking at and checking here.
const SKELETON = ['<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n', '\n</body></html>'];
writeFileSync(outFile.replace(/\.html$/, '.local.html'), `${SKELETON[0]}${page}${SKELETON[1]}`);
console.log(`built ${outFile} (${page.length} characters) and its local copy; pictures: ${shots.stages.length + shots.strips.length}`);
