// The page's written sections. Numbers come from the records the check tools left; a section whose record is missing
// says so rather than guessing, and a sentence the records do not bear out stops the build.
import {STATIONS_B, REPORT_B} from '../module/room-b-views/stations-b.mjs';
import {STATIONS_E, REPORT_E} from '../module/room-b-views/stations-e.mjs';
import {STATIONS_C, REPORT_C} from '../module/room-b-views/stations-c.mjs';
import {PEOPLE} from '../module/room-b-people/poses.mjs';
const fmt = n => (Math.abs(n) < 0.005 ? '0' : n.toFixed(2));
const s1 = ms => (ms / 1000).toFixed(1);
const sec = s => (Number.isInteger(s) ? s.toFixed(1) : String(s));
const missing = what => `<p class="dim">Not measured in this version: ${what}.</p>`;
const NAMES = {c1: 'Vega', c3: 'Lyra', c4: 'Atlas', c7: 'Juno', c8: 'Mira'};
const WHOSE = {A: 'Mira’s', B: 'Juno’s', C: 'Lyra’s', D: 'Atlas’s', E: 'Vega’s'};
const list = items => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const phoneName = phone => phone.replace('x', ' × ');
const must = (truth, what) => { if (!truth) throw new Error(`The records do not bear out: ${what}`); };
/** A person's own seat, by view: it is behind them, as the room's order has it, and never hides them. */
const SEAT = {A: {Juno: 'Juno’s stool'}, C: {Juno: 'Juno’s stool'}, E: {Juno: 'Juno’s stool'}};

/**
 * Known issues, named exactly: a finding of the checks that the page lists and does not stop on. Each is a view, a
 * phone, a text size, the checks' own words for it, whose visit's drawings it is found in (who), and which chips show
 * then. Anything else a check finds stops the build.
 */
const KNOWN = [
  {view: 'E', phone: '390x844', pct: 200, issues: ['a tag does not fit inside'], who: 'Atlas', chips: ['c8', 'c4'], stepped: true,
    text: 'While Atlas is out of the frame on a visit, a second chip shows under Mira’s. It lies across the place Juno’s tag has at this text size, and the accepted layout finds no other free place: Juno’s tag falls to Juno’s feet, 14 px over Lyra’s figure box.'},
  {view: 'A', phone: '390x844', pct: 200, issues: ['c1: tag on the Windows control', 'a tag does not fit inside'], who: null, chips: ['c7', 'c3', 'c4'], stepped: false,
    text: 'In a match, while Juno and Lyra are both out of the frame, a third chip shows. It reaches 2 px into the place Vega’s tag has at this text size, and the accepted layout finds no other free place: Vega’s tag falls to Vega’s feet, on the Windows control.'},
];
/** A finding in the checks' own words, with the person's name for the crew's id. */
const plain = issue => issue
  .replace(/^(c\d+)\/(c\d+): tags touch/, (_, a, b) => `${NAMES[a]}’s and ${NAMES[b]}’s tags touch`)
  .replace(/^(c\d+): (tag|chip|press area) /, (_, id, what) => `${NAMES[id]}’s ${what} `);
const knownFor = (view, phone, pct) => KNOWN.filter(q => q.view === view && q.phone === phone && q.pct === Number(pct));

function checksPart(view, checks) {
  if (!checks) return missing(`the checks of view ${view} on both phones`);
  const phones = Object.entries(checks.phones);
  const rows = phones.flatMap(([phone, r]) => r.people.map((p, i) => `<tr>${i === 0 ? `<td rowspan="${r.people.length}">${phoneName(phone)}</td>` : ''}<td>${p.name}</td><td class="n">${p.frames}</td><td class="n">${p.shown}</td><td class="n">${fmt(p.feet.slideX)} / ${fmt(p.feet.slideY)}</td><td class="n">${fmt(p.ends)}</td><td class="n">${p.joins === null ? 'no station in this view' : fmt(p.joins)}</td></tr>`)).join('');
  const tagRows = phones.flatMap(([phone, r]) => Object.entries(r.tags).map(([pct, t]) => { const found = Object.entries(t.issues); return `<tr><td>${phoneName(phone)}</td><td class="n">${pct}%</td><td class="n">${t.drawings}</td><td>${found.length ? found.map(([issue, where]) => `${plain(issue)} (${where[0]})`).join('; ') : 'none'}</td></tr>`; })).join('');
  const worstX = Math.max(...phones.map(([, r]) => r.worst.slideX)), worstY = Math.max(...phones.map(([, r]) => r.worst.slideY)), worstJoin = Math.max(...phones.map(([, r]) => r.worst.join)), worstEnd = Math.max(...phones.map(([, r]) => r.worst.end));
  // Within the brief: the planted foot, the walks' ends, and no finding in the tags but a known one, found where it is known.
  for (const [phone, r] of phones) {
    must(r.worst.slideX < 2 && r.worst.slideY < 2, `view ${view}, ${phoneName(phone)}: a planted foot moves under 2 px a drawing`);
    for (const [pct, t] of Object.entries(r.tags)) {
      const known = knownFor(view, phone, pct).filter(q => q.stepped);
      for (const [issue, where] of Object.entries(t.issues)) {
        const q = known.find(k => k.issues.includes(issue));
        must(q && where.every(w => w.startsWith(`${q.who}, drawing `)), `view ${view}, ${phoneName(phone)}, ${pct}% text: no finding in the name tags but a known one (found: ${issue}, ${where[0]})`);
      }
    }
    const found = Object.values(r.tags).reduce((n, t) => n + Object.keys(t.issues).length, 0);
    must(r.ok || found > 0, `view ${view}, ${phoneName(phone)}: within the brief`);
  }
  must(worstEnd < 0.005, `view ${view}: every walk ends exactly on its listed points`);
  const play = checks.play ?? {};
  const visits = play.visits ? Object.entries(play.visits).map(([id, v]) => `${NAMES[id]} ${v.seconds.toFixed(1)} s`).join(', ') : null;
  if (play.visits) {
    must(Object.values(play.visits).every(v => v.after.gone.length === 0 && v.after.made.every(n => n === 0)), `view ${view}: after each visit everyone is back and no drawing is kept`);
    must(play.held && play.held.startsVisit === false && play.held.state.gone.length === 0, `view ${view}: held in the middle of a visit`);
    must(play.unknown && play.unknown.starts === false && play.matchUnknown.visits === 0, `view ${view}: not known plays nothing`);
    must(play.reduced && play.reduced.starts === false, `view ${view}: reduced motion holds the page`);
    must((checks.problems ?? []).length === 0, `view ${view}: no error while it played`);
  }
  return `
<p>A planted foot moves at most ${fmt(worstX)} px across and ${fmt(worstY)} px down the screen from one drawing to the next (the brief: under 2 px on both axes). Every walk starts and ends exactly on its listed points, and nobody is more than ${fmt(worstJoin)} px from their station’s feet when they leave it or come back.</p>
<div class="scroll mid"><table>
<thead><tr><th>Phone</th><th>Visitor</th><th>Drawings in a visit</th><th>Of them in the frame</th><th>Planted foot, most px a drawing (across / down)</th><th>Walk’s ends off the listed points, px</th><th>Leaving and coming back, off the station’s feet, px</th></tr></thead>
<tbody>${rows}</tbody></table></div>
<div class="scroll mid"><table>
<thead><tr><th>Name tags: phone</th><th>Text</th><th>Drawings checked</th><th>Found</th></tr></thead>
<tbody>${tagRows}</tbody></table></div>
${KNOWN.filter(q => q.view === view && q.stepped).map(q => `<p><strong>Known, at ${q.pct}% text on the ${phoneName(q.phone)} phone.</strong> ${q.text} At 100% text, and on the other phone at both sizes, nothing is found. The tag layout is the accepted one, unchanged; the Lead will settle this in the room scene’s tag rules.</p>`).join('')}
${play.visits ? `<p><strong>Played, not stepped.</strong> Each visit played from its button to its end (${visits}); afterwards everyone was at their station again and no walk drawing was kept. Held in the middle of a visit, the person was back at the station at once and no visit could be started. With the capsule’s state not known, no visit could be started and a match played none. With the system asking for reduced motion, the page was held whatever its own switch said. A match played for 92 seconds with no error${play.match ? `: ${list(play.match.walked.map(id => NAMES[id]))} walked, at most ${play.match.mostAtOnce} at once` : ''}.</p>` : ''}`;
}

/** A view that shows the capsule: what code draws of it, and each visitor's stay at it, from the plan's own check. */
function capsulePart(view, capsule, shots) {
  if (!capsule) return missing(`the visits at the capsule in view ${view}`);
  const fig = (q, alt, caption = q.caption) => `<figure><img src="${q.file}" width="${q.width}" height="${q.height}" alt="${alt}" loading="lazy"><figcaption>${caption}</figcaption></figure>`;
  const px = v => (Math.round(v * 10) / 10).toFixed(1);
  const pictures = !shots ? '' : `
<h3>The light’s three states</h3>
<div class="strip">${shots.lights.map(q => fig(q, `The capsule in view ${view}. ${q.caption}.`)).join('')}</div>
<div class="strip">${fig(shots.lens, `The painted lens of the capsule, enlarged ten times, with a ring round its glass and a cross on its middle.`, 'The painted lens at ten times its size')}</div>
<p>The light is drawn on the painted glass itself. Ring and cross: the glass as the room’s own data gives it, its middle at (${px(shots.lens.glass[0])}, ${px(shots.lens.glass[1])}) in the picture’s pixels and ${px(shots.lens.glass[2])} px in radius. It is the Rooms builder’s measure of the capsule’s own layer, and the page reads it from the room’s data.</p>
<h3>A visit at the capsule, drawing by drawing</h3>
<p>${shots.who ?? 'Vega'}’s visit on the 390 × 844 phone, with the capsule stocked. The number is the drawing’s place in the visit, for “Look at one drawing”.</p>
<div class="strip">${shots.visit.map(q => fig(q, `${shots.who ?? 'Vega'} at the capsule in view ${view}: ${q.caption.toLowerCase()}.`, `${q.k} · ${q.caption}`)).join('')}</div>
<p>With the capsule empty:</p>
<div class="strip">${shots.empty.map(q => fig(q, `${shots.who ?? 'Vega'} at the empty capsule in view ${view}: ${q.caption.toLowerCase()}.`, `${q.k} · ${q.caption}`)).join('')}</div>
<p class="dim">A brief visit happens only “as in a match”, when the visitor has waited more than a second and a half for the capsule: the round “Close together” has one.</p>
<h3>The numbers</h3>`;
  for (const r of capsule.rows) {
    must(r.feetMovedPx < 0.005, `view ${view}, ${r.who}: the visitor stands on the walk's last point at the capsule`);
    must(r.mostTurnADrawing <= 50, `view ${view}, ${r.who}: a turn on the spot is at most 50 degrees a drawing`);
    must(r.handAt.handle < 2 && r.handAt.handleUp < 2, `view ${view}, ${r.who}: the hand is on the painted handle`);
    must(Math.abs(r.seconds * 1000 - r.shipLifeMs) < 45, `view ${view}, ${r.who}: the stay lasts as long as ship-life's beats`);
  }
  const KIND = {stocked: 'Stocked', brief: 'Brief', empty: 'Empty'};
  const who = [...new Set(capsule.rows.map(r => r.who))];
  const rows = who.map(name => { const mine = capsule.rows.filter(r => r.who === name), s = mine.find(r => r.kind === 'stocked'); return `<tr><td>${name}</td><td class="n">${s.bites}</td><td class="n">${mine.map(r => `${KIND[r.kind].toLowerCase()} ${r.seconds.toFixed(1)} s`).join(', ')}</td><td class="n">${s.turnIn}° / ${s.turnOut}°</td><td class="n">${Math.max(...mine.map(r => r.mostTurnADrawing))}°</td><td class="n">${fmt(Math.max(...mine.map(r => r.handAt.handle)))} / ${fmt(Math.max(...mine.map(r => r.handAt.handleUp)))}</td></tr>`; }).join('');
  const seen = [...new Set(capsule.rows.map(r => r.seen))];
  // Seen from the front, the head is the approved face for everyone. Seen from the side, it still is up to about 100
  // degrees round, but for Juno, whose own head at that angle is the accepted side face.
  const sideOn = seen.every(a => Math.abs(a) > 90), juno = capsule.rows.some(r => r.who === 'Juno');
  must(seen.every(a => Math.abs(a) <= 100), `view ${view}: at the capsule a visitor is seen at most 100 degrees round, where the approved face is still kept`);
  const headLine = sideOn
    ? `is seen side-on, ${seen.map(a => `${Math.abs(a)}°`).join(' or ')} round. The head is the crew’s approved face, which is kept up to about 100° round: its eyes down while the hands work, up while eating.${juno ? ' Juno, whose own head at that angle is the accepted side face, keeps it, bowed to the hands in the same beats.' : ''}`
    : `is seen from ${seen.map(a => `${Math.abs(a)}°`).join(' or ')} round, so the head is the crew’s approved face throughout: its eyes down while the hands work, up while eating.`;
  return `
<p>The room paints the capsule shut, with its lens dark. Code lays over it only what changes, fitted to the hatch and the lens as the picture paints them, not to the sheet’s projection (the Lead, 18 November):</p>
<ul>
<li><strong>The light.</strong> Stocked: the lens lit warm. Empty: nothing is drawn, and the painted lens is dark glass. Not known: a steel shutter down over the lens, so that not known never looks empty.</li>
<li><strong>The hatch</strong> that slides up is the painted one, cut from the capsule’s own layer; its handle stays in sight at the top of the opening. Behind it code draws the dark compartment, the tray, the portion, and the wrapper that goes back on the tray.</li>
<li><strong>The visitor</strong> walks to the listed eating spot, turns to the capsule on the spot, and ${headLine} The hand goes to the painted handle and lifts the hatch; a hand at the capsule is drawn in front of it. The beats and their lengths are ship-life’s.</li>
<li><strong>Stocked:</strong> a portion taken, two bites (one after a long walk), the wrapper put back, the hatch shut. <strong>Brief</strong> (a visitor who waited for the capsule): the portion taken and the hatch shut at once, one bite, and away. <strong>Empty:</strong> a look in, a small shake of the head, a breath out, the hatch shut.</li>
</ul>
${pictures}
<div class="scroll mid"><table>
<thead><tr><th>Visitor</th><th>Bites, stocked</th><th>At the capsule</th><th>Turns on the spot: to the capsule / away</th><th>At most a drawing</th><th>Hand off the painted handle: shut / raised, px on 390</th></tr></thead>
<tbody>${rows}</tbody></table></div>
<p class="dim">At the capsule the visitor’s feet stay on the walk’s own last point (0 px in every drawing): nobody jumps into the eating pose. Each stay lasts as long as ship-life’s beats, to the nearest drawing.</p>`;
}

function footRows(view, furniture) {
  const seat = SEAT[view] ?? {};
  for (const r of furniture.rows) {
    // Where the two differ, it is for one drawing: the walker goes behind a piece, or comes out, a drawing early or
    // late, or the walk is at the frame's edge. A piece that hid a walker for a drawing alone would be a flicker.
    must((r.hidingStrips ?? []).length >= r.hidingDiffers && (r.hidingRuns ?? []).length === (r.hidingStrips ?? []).length, `view ${view}, ${r.who}: every drawing where the drawn feet and the listed point differ on what hides the walker is recorded`);
    must((r.hidingRuns ?? []).every(q => q.drawings === 1 && ['early', 'late', 'at an end of what shows'].includes(q.kind)), `view ${view}, ${r.who}: where the drawn feet and the listed point differ on what hides the walker, it is for one drawing as the walker goes behind a piece or comes out, never a piece that hides for one drawing alone`);
    must(r.nearestListed.metres - r.nearest.metres <= 0.05 + 1e-9, `view ${view}, ${r.who}: the drawn feet are at most 5 cm nearer a piece than the listed path`);
    // Nobody stands in a piece: the drawn feet keep 10 cm from every piece, or as much as the listed path itself keeps.
    must(r.nearest.metres === null || r.nearest.metres >= Math.min(0.1, r.nearestListed.metres) - 1e-9 || seat[r.who] === r.nearest.piece, `view ${view}, ${r.who}: nobody stands in a piece`);
  }
  return furniture.rows.map((r, i) => {
    const own = seat[r.who], onSeat = own && r.nearest.piece === own && r.nearest.metres < 0.1;
    const others = r.behind.filter(name => name !== own);
    if (r.shown === 0) return `<tr>${i === 0 ? `<td rowspan="${furniture.rows.length}">${view}</td>` : ''}<td>${r.who}</td><td>${r.way === 'there' ? 'to the capsule' : 'back'}</td><td class="n">0</td><td colspan="3">out of the frame all the way: nothing is drawn</td></tr>`;
    return `<tr>${i === 0 ? `<td rowspan="${furniture.rows.length}">${view}</td>` : ''}<td>${r.who}</td><td>${r.way === 'there' ? 'to the capsule' : 'back'}</td><td class="n">${r.shown}</td><td class="n">${fmt(r.offPathM)} m</td><td>${onSeat ? `the stool ${r.who} sits on: the walk starts and ends there` : `${r.nearest.piece}, ${fmt(r.nearest.metres)} m (the listed path: ${fmt(r.nearestListed.metres)} m)`}</td><td>${others.length ? others.join(', ') : 'nothing'}</td></tr>`;
  }).join('');
}

function footPart(views, furniture, checks, ink = {}) {
  const have = views.filter(view => furniture[view]);
  if (!have.length) return missing('the walkers against the furniture');
  const juno = furniture.D ? furniture.D.rows.find(r => r.who === 'Juno' && r.way === 'there') : null;
  const half = juno ? juno.detail.filter(d => d.showing >= 0.5) : [], sliver = juno ? juno.detail.filter(d => d.showing < 0.5) : [];
  const most = found => (found.length ? Math.max(...found.map(d => Math.hypot(...d.offPx))) : 0);
  const junoRows = juno ? juno.detail.map(d => `<tr><td class="n">${d.k + 1}</td><td class="n">${fmt(d.m)} m</td><td class="n">${Math.round(d.showing * 100)}%</td><td class="n">${fmt(d.offPx[0])} / ${fmt(d.offPx[1])}</td><td class="n">${fmt(d.offM)} m</td></tr>`).join('') : '';
  const vega = checks.D ? Object.values(checks.D.phones)[0].people.find(p => p.name === 'Vega') : null;
  const nobodyA = checks.A ? Object.values(checks.A.phones).every(r => r.people.every(p => Object.keys(p.behind).length === 0)) : false;
  // Where the drawn feet and the listed point differ on what hides a walker: the strips, as the furniture check found them.
  const strips = have.flatMap(view => furniture[view].rows.flatMap(r => (r.hidingStrips ?? []).map(s => ({view, who: r.who, way: r.way, ...s}))));
  const drawings = have.reduce((n, view) => n + furniture[view].rows.reduce((m, r) => m + r.shown, 0), 0);
  // Where the listed path itself passes under 10 cm from a piece that is not the walker's own seat.
  const close = have.flatMap(view => { const seat = SEAT[view] ?? {}, found = new Map(); for (const r of furniture[view].rows) if (r.nearestListed.metres !== null && r.nearestListed.metres < 0.1 && seat[r.who] !== r.nearestListed.piece) found.set(`${r.who}|${r.nearestListed.piece}`, {view, who: r.who, piece: r.nearestListed.piece, metres: r.nearestListed.metres}); return [...found.values()]; });
  // Each with its kind (the furniture check's runs) and the figure's own pixels the piece hides (the stage's measure).
  const KIND = {early: 'a drawing early', late: 'a drawing late'};
  const whatOf = (s, run) => (run.change ? `${s.who} ${run.change} it ${KIND[run.kind]}` : `at the frame’s edge, as ${s.who} ${s.way === 'there' ? 'leaves the picture' : 'comes into it'}`);
  const inkOf = (s, phone) => {
    const q = (ink[s.view]?.strips ?? []).find(k => k.phone === phone && k.who === s.who && k.way === s.way && k.drawing === s.drawing && k.piece === s.piece);
    must(q && q.sameTwice && q.putBack, `view ${s.view}, ${s.who}, drawing ${s.drawing}: the figure’s hidden pixels are measured on ${phoneName(phone)}`);
    return `${q.hiddenAsDrawn} / ${q.hiddenOnThePath}`;
  };
  const stripRows = strips.map(s => {
    const run = furniture[s.view].rows.find(r => r.who === s.who && r.way === s.way).hidingRuns.find(q => q.piece === s.piece && q.from === s.drawing);
    must(run, `view ${s.view}, ${s.who}, drawing ${s.drawing}: the kind of the difference is recorded`);
    return `<tr><td>${s.view}</td><td>${s.who}</td><td>${s.drawing} ${s.way === 'there' ? 'of the way there' : 'of the way back'}</td><td>${s.piece}</td><td>${whatOf(s, run)}</td><td class="n">${inkOf(s, '390x844')}</td><td class="n">${inkOf(s, '430x932')}</td></tr>`;
  }).join('');
  return `
<p>A walker’s planted foot stays where it was put, so the walker is drawn a little off the listed path as they cross the picture. The Lead accepted that on two conditions (18 November). This is how each is met.</p>
<h3>1. Every walk starts and ends exactly on its listed points</h3>
<p>The correction is nothing at both ends of every walk. It is made only where nobody sees it: each stretch of a walk that shows keeps one correction all the way, so no planted foot moves in it, and a drawing that is out of the frame stands on the path itself. A stretch that shows from an end of the walk is exact at that end; a walk that shows all the way is exact at both ends, with the small difference spread along it; whoever only passes through a view is exact where the walk crosses the camera’s line. So nobody jumps into a station’s pose.</p>
<h3>2. Tags, shadows and the order follow the drawn feet</h3>
<ul>
<li><strong>Tags and shadows</strong> are placed from where the walker is drawn, not from the path.</li>
<li><strong>In front of or behind people:</strong> a walker is drawn under whoever at a station is nearer the camera than the walker’s drawn feet, and over everyone farther.</li>
<li><strong>In front of or behind furniture:</strong> from the geometry of the room’s pieces, the part of each piece that is nearer the camera than the walker’s drawn feet hides the walker, to the pixel of its painted layer. So in view D Vega is behind the near end of her bench while she leaves it${vega && vega.behind['Vega’s bench'] ? ` (in ${vega.behind['Vega’s bench']} drawings of her visit)` : ''}, as she is at her station.${nobodyA ? ' In view A no walker passes behind a piece.' : ''}</li>
</ul>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Walker</th><th>Way</th><th>Drawings in the frame</th><th>Drawn feet off the listed path, at most</th><th>Nearest piece to the drawn feet</th><th>Passes behind</th></tr></thead>
<tbody>${have.map(view => footRows(view, furniture[view])).join('')}</tbody></table></div>
<p>No walker’s drawn feet come nearer a piece than the listed path does by more than 5 cm, and none stands in a piece.${close.length ? ` ${close.map(q => `In view ${q.view} the listed path itself passes ${Math.round(q.metres * 100)} cm from ${q.piece}, at the corner beside it, and ${q.who}’s drawn feet come no nearer.`).join(' ')}` : ''} The drawn feet and the listed point agree on what the walker is behind in ${strips.length ? `${drawings - new Set(strips.map(s => `${s.view}|${s.who}|${s.way}|${s.drawing}`)).size} of the ${drawings} drawings` : `all ${drawings} drawings`}.</p>
${strips.length ? `<p>In the other ${strips.length} they differ about one piece, each time for a single drawing, a twelfth of a second. It is the moment a walker goes behind a piece or comes out from behind it, which the drawn feet reach a drawing earlier or later than the listed point; or it is at the frame’s edge, as a walker leaves the picture or comes into it. No piece hides a walker for one drawing and not for the drawings before and after it: nothing flickers.</p>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Walker</th><th>Drawing</th><th>Piece</th><th>What differs</th><th>The figure’s pixels the piece hides: as drawn / on the listed path, 390 × 844</th><th>430 × 932</th></tr></thead>
<tbody>${stripRows}</tbody></table></div>
<p>The page hides a walker by the drawn feet, so what it shows is of a piece. The pixels are counted on the page’s own stage: it is put at the drawing and captured with that piece hiding the walker and with it hiding nothing, once as drawn and once with the same drawing put on the listed path. Where both numbers are 0, the piece meets only the empty part of the walker’s box.</p>` : ''}
${furniture.A ? `<p>The pieces are the Rooms builder’s, from each view’s own geometry file. A piece that is in the room but not in a view’s picture hides nobody there: Atlas’s bench is out of view A’s frame. In view A the stool is Juno’s own seat and stays behind Juno, as the accepted picture has it.${furniture.E ? ' In view E too the stool stays behind Juno, but for a strip 2 px wide at its left edge that the room paints over the laptop cart; the Rooms builder’s order keeps that strip over Juno and under Lyra, and the page follows it.' : ''}${furniture.B ? ' In view B the eating spot is behind the far end of Atlas’s bench, so every visitor is behind the bench and the capsule there.' : ''}${furniture.C ? ' In view C the stool stays behind Juno too. The room paints glassware on the cart’s top there, above the cart’s own solid: a walker behind the whole cart is hidden by all the room paints of the cart, the jars as well. The laptop Juno leaves on the cart hides Juno’s own figure while Juno gets up and sits down.' : ''}</p>` : ''}
${juno ? `<h3>Juno across view D</h3>
<p>Juno passes about a metre from the camera, so the feet are under the frame’s foot all the way and only the upper body shows. While at least half of the figure’s width is in the frame, it is drawn at most ${Math.round(most(half))} px from the listed path. The larger numbers are the drawings in which Juno is entering or leaving and less than half of the figure shows: at most ${Math.round(most(sliver))} px, ${fmt(Math.max(...juno.detail.map(d => d.offM)))} m on the deck. No piece of furniture is within ${fmt(furniture.D.rows.filter(r => r.who === 'Juno').reduce((m, r) => Math.min(m, r.nearest.metres), Infinity))} m of the drawn feet.</p>
<div class="scroll mid"><table>
<thead><tr><th>Drawing of Juno’s walk there</th><th>Along the path</th><th>Of the figure’s width in the frame</th><th>Drawn off the path, px on 390 (across / down)</th><th>On the deck</th></tr></thead>
<tbody>${junoRows}</tbody></table></div>` : ''}`;
}

function costPart(costs) {
  const have = Object.entries(costs).filter(([, cost]) => cost);
  if (!have.length) return missing('what a visit costs to draw');
  const line = r => `<tr><td>${r.label}</td><td class="n">${fmt(r.ratio)}</td><td class="n">${fmt(r.lowest)} to ${fmt(r.highest)}</td></tr>`;
  const one = ([view, cost]) => {
    const main = cost.rows.filter(r => !r.pairOf), pairs = cost.rows.filter(r => r.pairOf);
    const people = Object.values(cost.makings.people);
    const makeRows = people.map(p => `<tr><td>${p.name}</td><td class="n">${p.drawings} of ${p.all}</td><td class="n">${fmt(p.eachAgainstStation)}</td><td class="n">${fmt(p.eachAgainstFrame)}</td><td class="n">${fmt(p.heldAgainstStations)}</td></tr>`).join('');
    const pairRows = pairs.map(r => { const own = cost.rows.find(q => q.key === r.pairOf); return `${line({...own, label: `${own.short}, the walker on a layer of its own (as above)`})}${line({...r, label: `${own.short}, the walker in the stage’s one layer`})}`; }).join('');
    return `
<h3>View ${view}</h3>
<div class="scroll mid"><table>
<thead><tr><th>On the stage (the median of ${cost.runs} runs)</th><th>Against the first row</th><th>Across the runs</th></tr></thead>
<tbody>${main.map(line).join('')}</tbody></table></div>
<div class="scroll mid"><table>
<thead><tr><th>The walker on a layer of its own, or not</th><th>Against the first row above</th><th>Across the runs</th></tr></thead>
<tbody>${pairRows}</tbody></table></div>
<div class="scroll mid"><table>
<thead><tr><th>Making the drawings: walker</th><th>Drawings made (of the walk’s, both ways)</th><th>One drawing, against mounting one person at a station</th><th>One drawing, against one frame of the stage</th><th>The most markup the visit holds at once, against the three at their stations’</th></tr></thead>
<tbody>${makeRows}</tbody></table></div>`;
  };
  const mostHeld = Math.max(...have.map(([, cost]) => cost.makings.mostHeld));
  const not = Object.entries(costs).filter(([, cost]) => !cost).map(([view]) => view);
  return `
<p>The page’s own stage at 390 × 653 and three times the pixels, the browser’s frame limit off, the same 180 frames of the same three seconds for every row, as the groundwork was measured. Read these as ratios on this machine only: it draws without a phone’s graphics chip, and none of this says anything of a phone’s speed. A phone is measured later, in the game.</p>
<p>Each walker’s figure and shadow are on layers of their own (<code>will-change: transform</code>) for as long as the visit lasts, as the brief asks. The people at their stations are mounted as the accepted page mounts them, with no layers. A walk’s drawings are made when first needed: one at a time, a few drawings ahead of when they show, and only for the stretch that is in the frame. Each is dropped once it has been shown, so a visit holds at most ${mostHeld} drawings at once, and none when it is over. The rows include the making. The two timing columns of the making vary more from one measure to the next than the frame ratios do: read them as “a third to a half of a frame”.</p>
<p>A row can be under 1: whoever is on a visit is not drawn at their station, and a walker changes twelve times a second where a person at a station moves on every frame.</p>
<p><strong>If a phone drops frames,</strong> the sky’s far star layer is cut first, and never the people (the Lead, 18 November).</p>
${have.map(one).join('')}
${not.length ? `<p class="dim">Not measured in this version: view ${list(not)}.</p>` : ''}`;
}

function matchPart(views, match) {
  const have = views.filter(view => match[view]);
  if (!have.length) return missing('the match fixture');
  const wait = match[have[0]].wait;
  const round = (r, i, all, view) => {
    // In the order the turns end.
    const lines = r.turns.map(t => {
      const v = r.visits.find(q => q.who === t.who), n = r.none.find(q => q.who === t.who);
      if (v) return `<strong>${v.who}</strong> ${v.kind === 'brief' ? 'makes a brief visit' : 'makes a whole visit'}${v.waited > 0 ? `, after keeping at work ${s1(v.waited)} s for the capsule` : ''}${v.drawn ? '' : ` (${v.who} is you in this view: not drawn, but the capsule is in use)`}${v.cancelAt !== null ? `; stopped at ${s1(v.cancelAt)} s, when turn play ends` : ''}`;
      return `<strong>${t.who}</strong>: no visit (${n ? n.why : 'none planned'})`;
    });
    return `<tr>${i === 0 ? `<td rowspan="${all.length}">${view}</td>` : ''}<td>${r.name}</td><td>${r.turns.map(t => `${t.who} ${s1(t.at)} s`).join(', ')}</td><td>${lines.join('<br>')}</td></tr>`;
  };
  return `
<p>“As in a match” plays visits by ship-life’s own rules, as approved on 11 November: a person visits after their turn ends, in the order turns end; one visitor at the capsule at a time, the next keeping at work and setting off so as to arrive as the one before leaves; a wait of more than ${s1(wait.full)} s makes the visit brief, and more than ${s1(wait.skip)} s drops it; when the round’s last turn ends, every visit stops at once and that turn’s visit never begins. Play never waits for a visit.</p>
<p>The game gives the turns in a match. Here they are a fixture: three short rounds for each view, made from that view’s own visit lengths so that each rule shows. The seat that begins changes with the round.</p>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Round</th><th>Turns end at</th><th>What the rules make of it</th></tr></thead>
<tbody>${have.map(view => match[view].rounds.map((r, i, all) => round(r, i, all, view)).join('')).join('')}</tbody></table></div>
${have.includes('B') ? '<p><strong>An open point in view B.</strong> The capsule is in sight there while Juno, whose view it is, is at it. Nothing of Juno is drawn, the view does not move, and the capsule stays shut, though the others wait for it. It is the same rule as in every view (your own visit is never drawn), but only here is the capsule in the picture. What the game should show then is not settled on this page.</p>' : ''}`;
}

/** The name tags while a match plays, read on every frame: the checks above step one visit at a time. */
function matchTagsPart(views, tags) {
  const have = views.filter(view => tags[view]);
  if (!have.length) return missing('the name tags while a match plays');
  must(have.length === views.length, 'the name tags while a match plays are read in every built view');
  for (const view of have) {
    must((tags[view].problems ?? []).length === 0, `view ${view}: no error while the match played for the tags`);
    for (const run of tags[view].runs) for (const i of run.issues) {
      const q = knownFor(view, run.phone, run.pct).find(k => k.issues.includes(i.issue) && JSON.stringify(k.chips) === JSON.stringify(i.chips));
      must(q, `view ${view}, ${phoneName(run.phone)}, ${run.pct}% text, in a match: no finding in the name tags but a known one (found: ${i.issue}, with chips ${i.chips.join(', ')})`);
    }
  }
  const rows = have.flatMap(view => tags[view].runs.map((run, i, all) => `<tr>${i === 0 ? `<td rowspan="${all.length}">${view}</td>` : ''}<td>${phoneName(run.phone)}</td><td class="n">${run.pct}%</td><td class="n">${run.samples.toLocaleString('en')}</td><td class="n">${run.mostChips}</td><td>${run.issues.length ? [...new Set(run.issues.map(q => plain(q.issue)))].join('; ') : 'none'}</td></tr>`)).join('');
  const seconds = tags[have[0]].seconds, known = KNOWN.filter(q => have.includes(q.view));
  const most = Math.max(...have.flatMap(view => tags[view].runs.map(run => run.mostChips)));
  return `
<p>The checks above step one visit at a time. In a match two people can be out of the frame at once, each with a chip beside the view’s own, so the tags are also read while the match fixture plays: ${seconds} seconds in each view, on both phones, at both text sizes, on every frame. Up to ${most} chips show at once.</p>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Phone</th><th>Text</th><th>Frames read</th><th>Most chips at once</th><th>Found</th></tr></thead>
<tbody>${rows}</tbody></table></div>
${known.length ? `<p><strong>Known, at 200% text on the 390 × 844 phone:</strong></p>
<ul>${known.map(q => `<li><strong>View ${q.view}.</strong> ${q.text}</li>`).join('')}</ul>
<p>Both come from the chips: at 200% each is as wide as most of the stage, and a second or third one takes room the tags need. At 100% text, and on the 430 × 932 phone at both sizes, nothing is found in any view. The tag layout is the accepted one, unchanged; the Lead will settle this in the room scene’s tag rules.</p>` : '<p>Nothing is found in any view.</p>'}`;
}

function walksPart(views, walks) {
  if (!walks) return missing('the walks’ lengths and times');
  const rows = views.filter(view => walks.views[view]).map(view => walks.views[view].walks.map((w, i, all) => `<tr>${i === 0 ? `<td rowspan="${all.length}">${view}</td>` : ''}<td>${w.who}</td><td class="n">${fmt(w.lengthM)} m</td><td class="n">${sec(w.seconds)} s</td><td class="n">${fmt(w.sheetSeconds)} s</td><td class="n">${w.bites}</td></tr>`).join('')).join('');
  return `<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Walker</th><th>The listed path</th><th>Each way on this page</th><th>At the sheet’s pace</th><th>Bites in a stocked visit</th></tr></thead>
<tbody>${rows}</tbody></table></div>`;
}

/** The turned heads of the owner's choice: what changed, that nothing flips, and the drawings at each edge of the band. */
function headsPart(heads, views) {
  if (!heads) return missing('the turned heads');
  must(heads.flips === 0, 'no head flips in any walk of any view');
  const shown = who => Object.entries(heads.shown[who] ?? {}), sum = who => shown(who).reduce((n, [, k]) => n + k, 0);
  const where = who => list(shown(who).map(([view, n]) => `${n} in view ${view}`));
  const HEAD = {face: 'the approved face', side: 'the turned head', back: 'the back view'};
  const strip = (who, view, way, backIs) => {
    const row = heads.shots.filter(q => q.who === who && q.view === view && q.way === way);
    return `<div class="strip">${row.map(q => `<figure><img src="${q.file}" width="${q.width}" height="${q.height}" alt="${who === 'atlas' ? 'Atlas' : 'Lyra'} seen from ${q.seen}° round: ${q.head === 'back' ? backIs : HEAD[q.head]}" loading="lazy"><figcaption>${q.seen}° · ${q.head === 'back' ? backIs : HEAD[q.head]}</figcaption></figure>`).join('')}</div>`;
  };
  const steps = heads.steps.filter(q => views.includes(q.view)).map(q => `in view ${q.view}, ${q.who}’s visit, ${q.runs.map(r => (r.from === r.to ? `drawing ${r.from}` : `drawings ${r.from} to ${r.to}`)).join(' and ')} of ${q.of}`);
  const kept = heads.steadied.map(q => `${q.who} in view ${q.view}, on the way ${q.way === 'there' ? 'there' : 'back'}: ${q.from === q.to ? `drawing ${q.from}` : `drawings ${q.from} to ${q.to}`}, seen from ${q.seen[0] === q.seen[1] ? `${q.seen[0]}°` : `${q.seen[0]}° to ${q.seen[1]}°`} round, ${q.from === q.to ? 'keeps' : 'keep'} ${HEAD[q.has]} of the drawings before and after, where the angle alone would give ${HEAD[q.byAngle]}`);
  return `
<p>Where a walker is seen from about ${heads.band[0]}° to ${heads.band[1]}° round, the side and a little behind, Atlas and Lyra now have a turned head in place of the crew’s straight back view: the owner’s choice (“Turned heads for both”) on the sheet of sketches. Atlas’s is his own new head, turned away. Lyra’s is her accepted head, seen from the side. Nearer the front the approved face stays; farther round, the back view.</p>
<ul>
<li><strong>How many.</strong> ${sum('Lyra')} of Lyra’s drawings in the frame have it (${where('Lyra')}) and ${sum('Atlas')} of Atlas’s (${where('Atlas')}). Atlas turns through the band in a single drawing of each walk.</li>
<li><strong>No head flips.</strong> In all ${heads.walks} walks of the five views, no head shows for fewer than ${heads.run} drawings between two others and against the way the walker is turning. ${kept.length ? `For that, a few drawings in a row keep their neighbours’ head: ${kept.join('; ')}.` : 'No drawing had to be changed for that.'}</li>
${steps.length ? `<li><strong>On this page:</strong> ${steps.join('; ')}, with “Look at one drawing”.</li>` : ''}
</ul>
<h3>Atlas at each edge of the band</h3>
<p class="dim">View B, walking to the capsule and back. One drawing before the band, the one drawing in it, and one after.</p>
${strip('atlas', 'B', 'there', 'the back view')}
${strip('atlas', 'B', 'back', 'the back view')}
<h3>Lyra at each edge of the band</h3>
<p class="dim">View B, walking to the capsule. One drawing before the band, the first and the last in it, and one after: beyond ${heads.band[1]}° it is the same head, turned farther round.</p>
${strip('lyra', 'B', 'there', 'her accepted head from behind')}
<p class="dim">These pictures are the page’s own walking drawings on a plain ground, at the 390 × 844 phone’s size${views.includes('B') ? '. On the stage they are the drawings listed above' : ': views B, C and E, where most of these drawings are, are not on the page yet'}.</p>`;
}

/** The five views: what each is, and where it stands. state: {A: 'new' | 'accepted' | 'next' | 'later', …}. */
function viewsPart(state, accepted) {
  const PILL = {new: '<span class="pill now">New in this version</span>', accepted: '<span class="pill now">Accepted by the Lead</span>', sent: '<span class="pill next">With the Lead for review</span>', next: '<span class="pill next">Next</span>', later: '<span class="pill">To come</span>'};
  const ABOUT = {
    A: 'The accepted picture, people, shadows and name tags, with the visits added. The capsule is out of the frame: walkers leave by the right edge.',
    B: 'The three at their stations, and the food capsule in the frame: the visit is seen whole. Code draws the capsule’s light, hatch, tray, portion and wrapper, fitted to the painted hatch. New in this version: the wall screen shows Room B’s atom diagram.',
    C: 'The three at their stations, and the food capsule in the frame, its hatch toward us: the visit is seen whole. The wall window and the wall screen are in this picture too.',
    D: 'The three at their stations and the four visits. The capsule is out of the frame: walkers leave by the left edge.',
    E: 'The three at their stations and the visits. The capsule is out of the frame: walkers leave by the right edge.',
  };
  return `<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Whose</th><th>On this page</th></tr></thead>
<tbody>${['A', 'B', 'C', 'D', 'E'].map(view => `<tr><td>${view}</td><td>${WHOSE[view]}</td><td>${PILL[state[view]]}${accepted[view] ? ` <span class="dim">${accepted[view]}</span>` : ''} ${ABOUT[view]}</td></tr>`).join('')}</tbody></table></div>`;
}

/** The skylight's sky: what draws it, where the glass is, the clock, and what the page's own check of it found. */
function skyPart(views, sky, kept, shots, costs) {
  if (!sky || !kept) return missing('the skylight’s sky');
  must(sky.ok && sky.rows.every(r => Object.values(r.ok).every(Boolean)), 'the sky runs on the ship’s clock, is still when held, and wears its mask, in every view on both phones');
  must(kept.held.length === 4 && kept.held.every(h => h.same), 'the ambient source on the page is the repository’s own, byte for byte');
  const have = views.filter(view => sky.rows.some(r => r.view === view));
  must(have.length === views.length && have.every(view => kept.views[view]), 'every built view has its skylight’s sky and mask');
  const theirs = have.filter(view => !kept.views[view].derived), made = have.filter(view => kept.views[view].derived);
  must(theirs.length > 0 && theirs.every(view => kept.views[view].differ / kept.views[view].pixels < 0.01), 'made the page’s way, a mask is the Rooms builder’s own but for under a hundredth of its pixels');
  const period = sky.rows[0].period, off = Math.max(...sky.rows.map(r => Math.abs(r.live.most - r.live.clock)));
  const fig = q => `<figure><img src="${q.file}" width="${q.width}" height="${q.height}" alt="View ${q.view}’s skylight. ${q.caption}." loading="lazy"><figcaption>View ${q.view} · ${q.caption}</figcaption></figure>`;
  const rows = sky.rows.map(r => `<tr><td>${r.view}</td><td>${phoneName(r.phone)}</td><td class="n">${r.box[0]} to ${r.box[2]} across, ${r.box[1]} to ${r.box[3]} down</td><td class="n">${r.live.animations}</td><td class="n">${Math.round(Math.abs(r.live.most - r.live.clock))} ms</td><td>${kept.views[r.view].derived ? 'made here' : 'the Rooms builder’s'}</td></tr>`).join('');
  // A view's wall window: the check's own record of it, on both phones.
  const panes = have.filter(view => sky.rows.some(r => r.view === view && r.pane));
  for (const view of panes) for (const r of sky.rows.filter(q => q.view === view)) {
    must(r.pane && r.ok.pane && r.pane.together.length === 0 && r.pane.ahead === r.pane.least && !r.pane.homeInGlass && r.pane.mask.startsWith('mask-window'), `view ${view}, ${phoneName(r.phone)}: the wall window runs with the skylight, has its own mask and no home world, and nothing is in both openings at once`);
  }
  const paneRows = panes.flatMap(view => sky.rows.filter(r => r.view === view).map(r => `<tr><td>${view}</td><td>${phoneName(r.phone)}</td><td class="n">${r.pane.box[0]} to ${r.pane.box[2]} across, ${r.pane.box[1]} to ${r.pane.box[3]} down</td><td class="n">${r.live.each[1].animations}</td><td class="n">${r.pane.ahead} s</td><td>${r.pane.together.length ? r.pane.together.join(', ') : 'nothing'}</td><td>the Rooms builder’s</td></tr>`)).join('');
  // A view's clock offset, and the slowest, widest passer there: how long it takes to leave the one glass and wholly
  // enter the other.
  const paneOf = view => {
    const mine = sky.rows.filter(r => r.view === view && r.pane), ahead = mine[0].pane.ahead;
    must(mine.every(r => r.pane.ahead === ahead), `view ${view}: the wall window's clock is the same on both phones`);
    return {view, ahead, needs: Math.max(...mine.map(r => Math.max(...r.crossings.map((c, i) => (c.lasts + r.pane.crossings[i].lasts) / 2))))};
  };
  const paneClocks = panes.map(paneOf);
  for (const q of paneClocks) must(q.needs <= q.ahead && q.needs > q.ahead - 1, `view ${q.view}: the window's clock is ahead by the least whole number of seconds that keeps the slowest passer out of both openings`);
  const maskLine = made.length
    ? `The mask of view${theirs.length > 1 ? 's' : ''} ${list(theirs)} is the Rooms builder’s own. The mask${made.length > 1 ? 's' : ''} of view${made.length > 1 ? 's' : ''} ${list(made)} ${made.length > 1 ? 'are' : 'is'} made on this page from the Rooms builder’s outline and the picture’s black, until theirs ${made.length > 1 ? 'are' : 'is'} published. Made that way, view ${theirs[0]}’s mask differs from the Rooms builder’s in ${kept.views[theirs[0]].differ.toLocaleString('en')} of ${kept.views[theirs[0]].pixels.toLocaleString('en')} pixels, all along edges.`
    : `Every view’s mask is the Rooms builder’s own. Made the page’s way, from their outline and the picture’s black, each comes out the same but for edge pixels: ${list(theirs.map(view => `${kept.views[view].differ.toLocaleString('en')} of ${kept.views[view].pixels.toLocaleString('en')} in view ${view}`))}.`;
  // What the sky costs: the same stage with the sky at two moments of the voyage and without it.
  const rowOf = (view, key) => (costs[view] ? costs[view].rows.find(r => r.key === key) ?? null : null);
  const cell = r => (r ? `<td class="n">${fmt(r.ratio)}</td>` : '<td class="n">not measured</td>');
  const skyCost = have.filter(view => rowOf(view, 'noSky') && rowOf(view, 'home'));
  const skyFrom = skyCost.length ? costs[skyCost[0]].skyFrom : null;
  // What the sky adds to a frame: the row with it (its dearer moment) less the row without it.
  const allMove = skyCost.map(view => ({view, adds: Math.max(0, Math.max(1, rowOf(view, 'home').ratio) - rowOf(view, 'noSky').ratio)}));
  const oneAway = skyCost.filter(view => rowOf(view, 'away') && rowOf(view, 'awayNoSky')).map(view => ({view, adds: Math.max(0, Math.max(rowOf(view, 'away').ratio, rowOf(view, 'awayHome')?.ratio ?? 0) - rowOf(view, 'awayNoSky').ratio)}));
  // A view whose stage measured clearly slower with the sky left out than with it.
  const slower = skyCost.filter(view => rowOf(view, 'noSky').ratio > Math.max(1, rowOf(view, 'home').ratio) + 0.05);
  const costRows = skyCost.map(view => `<tr><td>${view}</td><td class="n">1.00</td>${cell(rowOf(view, 'home'))}${cell(rowOf(view, 'noSky'))}${cell(rowOf(view, 'away'))}${cell(rowOf(view, 'awayHome'))}${cell(rowOf(view, 'awayNoSky'))}</tr>`).join('');
  return `
<p><strong>It is the whole voyage, not a still.</strong> The skylight shows the ship’s one voyage, as the owner approved it for the rooms’ windows on 9 and 10 November: the same sky as every other room’s window, on the same clock.</p>
<ul>
<li><strong>The room scene’s own ambient source draws it</strong>: the stars at three depths, the dust, the home world that sinks and rises, and everything the ship passes. This page holds that source byte for byte as it is on <code>${kept.branch}</code> at <code>${kept.commit}</code>: ${kept.held.length} files, each compared with the repository’s own. Nothing of the sky is drawn again here.</li>
<li><strong>The glass</strong> is the Rooms builder’s outline of the opening in each view. The sky lies just over the room’s picture and under everything else, and is cut to the picture’s own black inside that outline, so the painted bars, the ring and its lamps stay in front of it.</li>
<li><strong>The masks.</strong> ${maskLine}</li>
<li><strong>The clock</strong> is the ship’s: every window stands at the time since the voyage’s start, and the voyage comes round every ${period} s. Room B’s is the third window along the ship, so it sees each passer 12 s after the Command Room’s.</li>
<li><strong>The home world</strong> lies low in the glass at rest, at the opening’s lowest point in each view, as in Room B’s window in the game. That is a convention of the stage, not geometry: each view looks up from a different place.</li>
<li><strong>Its scale</strong> is this page’s choice: a sky unit is 0.9 px on the 390 px stage and 0.99 px on the 430 px one. At that scale an opening as wide as the whole stage is still crossed by every passer within the voyage’s one loop.</li>
<li><strong>Held, and under reduced motion,</strong> the sky is a still picture: the voyage’s start, with the home world at rest. “The skylight’s sky”, beside the stage, holds it at any moment when something passes.</li>
</ul>
${shots ? `<div class="strip">${have.flatMap(view => (shots[view] ?? []).map(q => fig({...q, view}))).join('')}</div>` : ''}
<h3>The page’s own check of it</h3>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Phone</th><th>The glass that shows, stage px</th><th>Things that move in it</th><th>Live: off the ship’s clock</th><th>Mask</th></tr></thead>
<tbody>${rows}</tbody></table></div>
<p>In every view on both phones: live, everything in the sky runs and stands within ${Math.max(1, Math.ceil(off / 10) * 10)} ms of the ship’s clock; Held, and under the system’s reduced motion, nothing runs and the sky stands at the voyage’s start; held at a chosen moment, it stands exactly there; back on the clock, it runs again in time. The mask is laid in each.</p>
${panes.length ? `<h3>The wall window</h3>
<p>View${panes.length > 1 ? 's' : ''} ${list(panes)} show${panes.length > 1 ? '' : 's'} the room’s wall window, and it has the voyage too (the Lead, 18 November): the same sky on the same clock, drawn by the same source and cut to the picture’s own black in its glass by the Rooms builder’s mask, so its riveted frame stays in front.</p>
<ul>
<li><strong>No home world.</strong> The room has one home world, and it is the skylight’s. The wall window shows the stars, the dust and what the ship passes.</li>
<li><strong>Its clock runs ahead of the skylight’s</strong>, by ${list(paneClocks.map(q => `${q.ahead} s in view ${q.view}`))}, so the window shows each passer that long before the skylight does, and nothing is ever in both openings at once (the Lead’s rule, 18 November). In each view it is the least whole number of seconds that does it: the slowest and widest passer, the teal world, takes ${list(paneClocks.map(q => `${q.needs.toFixed(1)} s in view ${q.view}`))} to leave the one glass and wholly enter the other. The openings differ in width from view to view, and so does the number.</li>
<li><strong>Held,</strong> it is still with the skylight, at the same moment of its own clock: stars and dust, with nothing passing.</li>
</ul>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Phone</th><th>The window’s glass, stage px</th><th>Things that move in it</th><th>Ahead of the skylight</th><th>In both openings at once</th><th>Mask</th></tr></thead>
<tbody>${paneRows}</tbody></table></div>` : ''}
${skyCost.length ? `<h3>What the sky costs</h3>
<p>Ratios on this machine only, each against the three at their stations with the sky; they say nothing of a phone’s speed. Every row of the cost tables starts the sky at the same moment of the voyage, ${skyFrom} s in (stars and dust, with the teal world and the double star passing), so that no row depends on the time of day. Here the same stage is also measured with the home world in the glass (the voyage’s start), and with the sky left out.</p>
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Everyone at a station: the sky ${skyFrom} s in</th><th>the home world in the glass</th><th>no sky</th><th>One person away: the sky ${skyFrom} s in</th><th>the home world in the glass</th><th>no sky</th></tr></thead>
<tbody>${costRows}</tbody></table></div>
<p>What the sky costs depends on what else is being drawn. On this machine it adds at most ${fmt(Math.max(...allMove.map(q => q.adds)))} of a frame while all three people move (view ${allMove.reduce((a, q) => (q.adds > a.adds ? q : a)).view})${oneAway.length ? `, and at most ${fmt(Math.max(...oneAway.map(q => q.adds)))} when one of them is away and less of the stage changes (view ${oneAway.reduce((a, q) => (q.adds > a.adds ? q : a)).view})` : ''}. A phone draws differently, so this is for the phone check in the game to settle.</p>
${slower.length ? `<p>In view${slower.length > 1 ? 's' : ''} ${list(slower)} the stage measured slower without the sky than with it. I have not found out why, and it is one more reason to read these as this machine’s numbers only.</p>` : ''}` : ''}
<h3>How the page reaches the ambient source</h3>
<p>That source draws a window only for a room it lists, and its entry for Room B is the room’s window as the game has it today. For the length of one call this page lends that entry the skylight as its one window, and then puts the entry back as it was. In the component the skylight would be a window in that list, and the lending goes. The list is the room scene’s, and the Lead’s to change.</p>`;
}

/** The wall screen's atom diagram: what draws it, where the face is, and what the page's own check of it found. */
function screenPart(views, screen, shots, cost = {}) {
  if (!screen) return missing('the wall screen');
  const have = views.filter(view => screen.views[view]), rowsOf = view => Object.entries(screen.views[view]);
  must(screen.ok && have.length > 0 && have.every(view => rowsOf(view).every(([, r]) => r.liveOk && r.heldOk && r.reducedOk && r.underOk && r.entryOk && r.marks === 0 && r.animations > 0)), 'the wall screen turns on the ship’s clock, is still when held, lies under everything but the picture and the sky, has no written marks, and leaves the source’s entry as it was');
  const others = views.filter(view => !have.includes(view));
  // What the diagram costs: the same row with it on and with the screen dark, where both were measured.
  const measured = have.filter(view => cost[view]), darkOf = view => cost[view].rows.find(r => r.key === 'noScreen');
  must(measured.every(view => darkOf(view) && cost[view].rows[0].key === 'stations'), 'the wall screen’s cost is the same row measured with the diagram on and with the screen dark');
  const costLine = have.length && measured.length === have.length ? `<li><strong>What it costs.</strong> With the screen dark, the three at their stations take ${list(have.map(view => { const r = darkOf(view); return `${fmt(r.ratio)} times as long to draw in view ${view} (${fmt(r.lowest)} to ${fmt(r.highest)} across ${cost[view].runs} runs)`; }))} as they do with the diagram on. ${have.some(view => darkOf(view).lowest <= 1 && darkOf(view).highest >= 1) ? `Where the runs lie on both sides of 1, the difference is within their spread. ` : ''}These are ratios on this machine only, measured as the rows of “What it costs to draw” are. The rows of view${have.length > 1 ? 's' : ''} ${list(have)} there are measured with the diagram on.</li>` : '';
  const fig = (view, q) => `<figure><img src="${q.file}" width="${q.width}" height="${q.height}" alt="View ${view}: ${q.caption}. An atom with three orbits on a dark screen, with three short lines beside it." loading="lazy"><figcaption>View ${view} · ${q.caption}</figcaption></figure>`;
  const rows = have.flatMap(view => rowsOf(view).map(([phone, r]) => `<tr><td>${view}</td><td>${phoneName(phone)}</td><td class="n">${r.box[0]} to ${r.box[2]} across, ${r.box[1]} to ${r.box[3]} down</td><td class="n">${r.animations}</td><td>runs, on the ship’s clock</td><td>still</td><td>made here</td></tr>`)).join('');
  return `
<p>View${have.length > 1 ? 's' : ''} ${list(have)} show${have.length > 1 ? '' : 's'} the screen on the room’s wall, and it shows Room B’s atom diagram (the Lead, 18 November): the screen Room B already has in the game, an atom whose orbits turn, with no readable marks.${others.length ? ` In view${others.length > 1 ? 's' : ''} ${list(others)} the screen is out of the picture.` : ''}</p>
<ul>
<li><strong>The room scene’s own ambient source draws it</strong>, the same held source as the sky’s. Nothing of the diagram is drawn again here. The page reaches it as it reaches the sky: for the length of one call it gives Room B’s entry this one screen, and then puts the entry back as it was.</li>
<li><strong>The face</strong> is the screen’s own black in the room’s picture. The diagram is laid on its four corners, so in view B, where the screen is on a side wall, it is seen aslant as the screen is. It is cut to that black by a mask, so the painted frame and its rivets stay in front.</li>
<li><strong>The mask and the corners are made on this page</strong>, from the picture’s black inside the camera report’s box for the screen, as the Lead asked. The Rooms builder has not published them.</li>
<li><strong>The same diagram on the same clock</strong> in ${have.length > 1 ? 'every view that shows it' : 'the view'}: live, its orbits turn on the ship’s clock; Held, and under reduced motion, it is still.</li>
${costLine}
</ul>
${shots ? `<div class="strip">${have.filter(view => shots[view]).map(view => fig(view, shots[view])).join('')}</div>` : ''}
<div class="scroll mid"><table>
<thead><tr><th>View</th><th>Phone</th><th>The screen’s face, stage px</th><th>Things that move in it</th><th>Live</th><th>Held, and reduced motion</th><th>Mask</th></tr></thead>
<tbody>${rows}</tbody></table></div>`;
}

/** The heads of a view's people at their stations, said plainly: each must be a drawing the crew has. */
function stationHeads() {
  const NAME = {front: 'the approved three-quarter face', down: 'the approved face with its eyes down'};
  const one = (id, name, whose) => {
    const head = STATIONS_B[id].pose.head, seen = REPORT_B[id].seen;
    must(head.kind === 'traced' && NAME[head.view], `${name}'s head in view B is one of the crew's approved drawings`);
    return {name, view: head.view, text: `${name} seen ${Math.round(Math.abs(seen))}° round from ${whose} ${seen < 0 ? 'left' : 'right'}`};
  };
  const all = [one('c8', 'Mira', 'her'), one('c4', 'Atlas', 'his'), one('c1', 'Vega', 'her')];
  must(all[0].view === 'down' && all[1].view === 'down' && all[2].view === 'front', 'Mira and Atlas look down in view B, and Vega has the three-quarter face');
  return `Every head in this view is a drawing the crew has, and no new angle is drawn. Mira’s and Atlas’s are the approved face with its eyes down (${all[0].text}, ${all[1].text}). Vega’s is the approved three-quarter face, the same drawing as in views A and D (${all[2].text}).`;
}

/** The heads of view C's people at their stations: each is the approved face with its eyes down (the Lead's ruling for Juno). */
function stationHeadsC() {
  const round = id => Math.round(Math.abs(REPORT_C[id].seen)), bare = pose => JSON.stringify({...pose, head: null});
  for (const [id, name] of [['c8', 'Mira'], ['c7', 'Juno'], ['c4', 'Atlas']]) must(STATIONS_C[id].pose.head.kind === 'traced' && STATIONS_C[id].pose.head.view === 'down', `${name}’s head in view C is the approved face with its eyes down`);
  must(bare(STATIONS_C.c8.pose) === bare(STATIONS_B.c8.pose), 'Mira keeps view B’s pose in view C');
  must(REPORT_C.c8.seen < 0 && REPORT_C.c7.seen < 0 && REPORT_C.c4.seen > 0, 'Mira and Juno are seen a little from their left in view C, and Atlas from his right');
  return `Every head in this view is a drawing the crew has, and no new angle is drawn: all three are the approved face with its eyes down. Juno is seen ${round('c7')}° round, from the front, looking down at the laptop as the owner chose for Juno in view A (the Lead’s ruling of 18 November). Mira is seen ${round('c8')}° round, from the front, in the pose of view B. Atlas is seen ${round('c4')}° round from his right, leaning on his bench as in views B and E.`;
}

/** The heads of view E's people at their stations: each is a drawing the crew has, and Lyra's is the Lead's ruling. */
function stationHeadsE() {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), round = id => Math.abs(REPORT_E[id].seen);
  must(same(STATIONS_E.c7.pose.head, PEOPLE.c7.pose.head) && STATIONS_E.c7.pose.head.kind === 'turned', 'Juno’s head in view E is the accepted head of Mira’s view');
  must(same(STATIONS_E.c3.pose.head, PEOPLE.c3.pose.head) && STATIONS_E.c3.pose.head.kind === 'turned', 'Lyra’s head in view E is the accepted head of Mira’s view');
  must(STATIONS_E.c4.pose.head.kind === 'traced' && STATIONS_E.c4.pose.head.view === 'down', 'Atlas’s head in view E is the approved face with its eyes down');
  must(REPORT_E.c7.seen < 0 && REPORT_E.c3.seen < 0 && REPORT_E.c4.seen < 0, 'all three are seen from their left in view E');
  return `Every head in this view is a drawing the crew has, and no new angle is drawn. Juno’s is the accepted head of Mira’s view, the side face bowed to the laptop, seen ${Math.round(round('c7'))}° round from the left. Atlas’s is the approved face with its eyes down, seen ${Math.round(round('c4'))}° round from his left. Lyra’s is her accepted head of Mira’s view seen from her left side, ${round('c3')}° round, her eyes on her console: the Lead’s ruling of 18 November between that and the approved face turned our way. Her side view is the owner’s own choice for her turned head, and ${round('c3')}° is within the owner’s “about 100°”.`;
}

export default function body({views, state, accepted, checks, costs, furniture, kept, match, walks, heads, capsules = {}, capsuleShots = {}, sky = null, skyKept = null, skyShots = null, ink = {}, matchTags = {}, screen = null, screenShots = null, screenCost = {}}) {
  const w = walks ? walks.views : {};
  const atlasA = w.A ? w.A.walks.find(q => q.who === 'Atlas') : null;
  const bites = view => { const all = w[view] ? w[view].walks : []; return {two: all.filter(q => q.bites === 2).map(q => q.who), one: all.filter(q => q.bites === 1).map(q => q.who)}; };
  const biteLine = view => { const b = bites(view); return `in view ${view} ${list(b.two)} ${b.two.length > 1 ? 'have' : 'has'} two bites, and ${list(b.one)} one`; };
  if (atlasA) must(atlasA.shownThere === 6 && atlasA.shownBack === 7, 'Atlas shows for six drawings on the way there and seven on the way back in view A');
  return `
<section id="views">
<h2>The five views</h2>
${viewsPart(state, accepted)}
</section>

<section id="on-stage">
<h2>What is on the stage</h2>
<h3>View A · Mira’s</h3>
<p>Mira is the camera. Vega works at her bench in the foreground, Lyra types at her console with her back to us, and Juno sits on the stool at the laptop cart. These three, their shadows and their name tags are the accepted ones of the room’s page, unchanged: the page mounts them with the accepted module’s own call. Atlas is out of view and has a chip.</p>
<p>Juno, Lyra and Vega leave by the right edge and come back by it. Juno stands up from the stool before walking, and sits down again at the end. Atlas’s way to the capsule crosses the edge of this view: Atlas shows at the right edge for about half a second each way, with a name tag for those drawings in place of the chip.</p>
${views.includes('B') ? `<h3>View B · Juno’s</h3>
<p>Juno is the camera. Atlas leans on his bench with both hands, in profile, his head bowed to it and turned our way. Vega holds a tube up at her bench, which stands between her and us, her other hand on it. Mira reads the tablet she holds up in both hands at her console, at the back; its back is to us. Lyra is out of view and has a chip.</p>
<p>${stationHeads()}</p>
<p>The food capsule stands on the far end of Atlas’s bench, and this view shows a visit whole: Mira, Atlas and Vega walk to it in the frame all the way, and Lyra walks in by the right edge. At the capsule a visitor stands behind the end of the bench, so the bench hides their legs.</p>` : ''}
${views.includes('C') ? `<h3>View C · Lyra’s</h3>
<p>Lyra is the camera. Juno sits nearest, on the left, on the stool behind the laptop cart, and we see Juno from the front. Atlas leans on his bench in the middle of the room, seen from his right across it; his hands are on its top behind the microscope and the rack of tubes. Mira reads the tablet she holds up in both hands behind her console, on the right, seen from the front; the tablet’s back is to us. Vega is out of view and has a chip.</p>
<p>${stationHeadsC()}</p>
<p><strong>Open, for the owner:</strong> Juno is the largest figure in this view, and at that size the lowered eyes can read as closed. The Lead is putting it to the owner. No new face is drawn.</p>
<p><strong>Juno’s laptop.</strong> The room paints the top of the cart full of glassware. The laptop stands at the cart’s far edge, on Juno’s side, a little further back than it really could, so that the top of its lid shows above the jars, from the back (accepted by the Lead, 18 November). The room’s layers of the cart and the jars are drawn over the rest of it. While Juno is away the laptop stays there, in the same place in the room’s order, so the jars cover it just as they do while Juno sits there. As Juno gets up and sits down, the lid and the jars stay in front of Juno, and nothing else on the cart changes.</p>
<p>The food capsule stands on the end of Atlas’s bench, its hatch toward us, and this view shows a visit whole: Mira, Juno and Atlas walk to it in the frame all the way, and Vega walks in by the right edge. At the capsule a visitor stands beside it, side-on to us.</p>
<p><strong>The window in the left wall</strong> shows the voyage, as the skylight does, and <strong>the screen on the far wall</strong> shows Room B’s atom diagram (both below).</p>` : ''}
<h3>View D · Atlas’s</h3>
<p>Atlas is the camera. Mira reads the tablet she holds at her console, Lyra types at hers with her back to us, and Vega holds a tube up at her bench, which hides part of her lower body. Juno is out of view and has a chip.</p>
<p>Mira, Lyra and Vega leave by the left edge and come back by it. Juno passes partly through the frame, close to the camera, and is out again before the eating spot.</p>
${views.includes('E') ? `<h3>View E · Vega’s</h3>
<p>Vega is the camera. Lyra stands nearest, on the left, typing at her console; we see her from her left side. Juno sits on the stool at the laptop cart, at the back, seen from the left and a little from the front, so the laptop shows its lid from the back. Atlas leans on his bench, on the right, facing us across it: his left hand lies flat on its top beside the microscope, and his right is behind the microscope. Mira is out of view and has a chip.</p>
<p>${stationHeadsE()}</p>
<p>Juno, Lyra and Atlas leave by the right edge and come back by it. Juno stands up from the stool before walking, and the laptop stays on the cart, open. Mira’s way to the capsule is out of the frame all the way: nothing of it is drawn, and her chip stays.</p>
<p>Atlas’s path turns a corner 7 cm long beside his bench. He walks the listed points; only the way he faces is taken from the same path with that corner smoothed, so he turns once there and does not swing back.</p>
<p><strong>Atlas at his bench.</strong> The Rooms builder’s corrected layer shows him down to the painted top, with the microscope, the rack of tubes and the flask in front of him. The painted top is lower than the room’s plan has it (its back edge reads 0.71 to 0.72 m up, against 0.84 m), so he leans further than in view B, and his hand is fitted to the painted edge. His head is the same approved drawing.</p>
<p><strong>The window in the far wall</strong> shows the voyage, as the skylight does (below).</p>
<p><strong>Known in view E:</strong> a name tag at 200% text on the 390 × 844 phone, while Atlas is out of the frame. It is listed under the checks below.</p>` : ''}
<h3>In every view</h3>
<ul>
<li><strong>A visit.</strong> The work stops; the person leaves the pose in two drawings and turns on the spot, in steps of at most 50° and only with heads the crew has; they walk the listed path, twelve drawings a second. In views ${list(views.filter(view => view !== 'B' && view !== 'C'))} the capsule is out of the frame: the walker is away for as long as ship-life’s beats take at the capsule, then walks back in by the same edge and settles into the pose again.${views.some(view => view === 'B' || view === 'C') ? ` In view${views.includes('B') && views.includes('C') ? 's B and C' : views.includes('B') ? ' B' : ' C'} the capsule is in the frame, and what the visitor does at it is drawn (below).` : ''}</li>
<li><strong>Each walking drawing</strong> is drawn for where the walker then is: the angle and distance the camera sees them at, the lamps of that stretch of the path, and the shadow their strongest lamp casts on the deck.</li>
<li><strong>Heads.</strong> The approved three-quarter face up to about 100° round, the crew’s back view beyond; Juno’s accepted side face and Lyra’s accepted back of the head where they fit. Between about 100° and 118°, Atlas and Lyra have a turned head: the owner’s choice of 18 November, shown below.</li>
<li><strong>What a person holds goes with them; what stands on the furniture stays.</strong> Mira’s tablet and Vega’s tube are part of the person’s drawing at the station, and are not on the stage while the person is away or walking. Juno’s laptop stays on the cart, open and lit.</li>
<li><strong>The capsule’s state.</strong> Stocked: a whole visit, with two bites, or one after a long walk. Empty: a look in, and back. Not known: no visit plays at all.</li>
<li><strong>Name tags.</strong> The people at their stations have the accepted tag layout, with the tag at the feet. A walker’s tag follows them at the feet; when no part of them is in the frame they have an out-of-view chip until they come back. A walker’s press area is their figure’s box.</li>
<li><strong>Held</strong>, and whenever the system asks for reduced motion: everyone is at their station in the held pose, nobody walks and no visit plays.</li>
</ul>
</section>

<section id="sky">
<h2>The skylight’s sky</h2>
${skyPart(views, sky, skyKept, skyShots, costs)}
</section>

${views.some(view => view === 'B' || view === 'C') ? `<section id="screen">
<h2>The wall screen</h2>
${screenPart(views, screen, screenShots, screenCost)}
</section>

` : ''}<section id="settled">
<h2>Settled with the Lead, 18 November</h2>
<ol>
<li><strong>Tags belong at the feet.</strong> The people at their stations have the accepted tag layout. Where it moves a tag away from the feet, the page first nudges the tag the smallest distance, to any side and at most 6 px, that clears what is in its way; only when no such nudge does it, the accepted place stands. Mira’s tag in view D is the one case so far: at her feet it met the Board chip, and it is now nudged 0.8 px down on 390 × 844 and 1.0 px to the left on 430 × 932. At 200% text a tag at her feet cannot fit, and the accepted place, above her head, stays. In view A the accepted layout stands as it is. This is a rule of this page for now.</li>
<li><strong>A walker’s tag goes to the nearest free place</strong>, above or below, with the feet first whenever they are free, and with the accepted numbers and keep-clear boxes.</li>
<li><strong>A walker close to the camera</strong> has their feet under the frame’s foot. Their tag then sits where the layout holds any tag, 34 px above the stage’s foot, over their own legs.</li>
<li><strong>Tag or chip.</strong> A walker keeps the tag while any part of them shows, and has the chip only when none does.</li>
<li><strong>Vega passes close in front of Mira in view D</strong>: the listed path is 0.36 m from Mira’s spot, so for nine drawings each way (three quarters of a second) Vega’s figure is over Mira’s face. The path is kept: it is a natural pass.</li>
<li><strong>The walks’ times here replace the sheet’s.</strong> A walk keeps the accepted walk’s pace, a step every quarter of a second, so its time is a whole number of steps. The listed paths differ from view to view, so the same person’s walk, and with it the visit, is not the same length in every view.
${walksPart(views, walks)}
<p>In the game, every phone would follow one room-wide visit timeline, each view fitting its own path to it. Not tonight’s page.</p></li>
<li><strong>“A long walk”</strong>, after which a stocked visit has one bite and not two, is more than 2.5 m: ${views.filter(view => w[view]).map(biteLine).join('; ')}.</li>
<li><strong>Juno’s laptop stays on the cart while Juno is away.</strong> It is the accepted drawing’s own laptop, drawn alone in the same place, so nothing moves as Juno leaves or sits down again. This is a change of this page: the accepted module is as it was, and the Lead will note it as a proposal for the module.</li>
<li><strong>The skylight has its sky</strong>: the shared voyage, on the same sky and clock as the other rooms’ windows, behind the painted bars. It is the whole voyage, not a still (above), and it is in every view that is built.</li>
</ol>
</section>

${views.filter(view => capsules[view]).map(view => `<section id="capsule-${view}">
<h2>The capsule in view ${view}</h2>
${capsulePart(view, capsules[view], capsuleShots[view] ?? null)}
</section>`).join('')}

<section id="heads">
<h2>Turned heads: the owner’s choice, 18 November</h2>
${headsPart(heads, views)}
</section>

<section id="checks">
<h2>Checks, measured on this page</h2>
<p>The button puts every drawing of every visit up once, in the view and on the phone chosen above, and measures what it finds: where each planted foot is from one drawing to the next, where a walk starts and ends, and where every name tag lies at 100% and 200% text. In the tags it looks for a tag past the stage, two tags touching, a tag on a face, on a control of the room or on an out-of-view chip, and a press area under 44 px.</p>
<p><button type="button" class="plain" id="checks-run">Run the checks on this view and phone</button></p>
<div id="checks-out" class="dim" role="status" aria-live="polite"></div>
<p><strong>As recorded for this version</strong>, on both phones:</p>
${views.map(view => `<h3>View ${view}</h3>${checksPart(view, checks[view])}`).join('')}
<p class="dim">A visit’s drawings are counted with the time away: twelve to a second from the moment the work stops to the moment the person is back in the pose. Out of the frame nothing is drawn.</p>
<h3>Name tags while a match plays</h3>
${matchTagsPart(views, matchTags)}
${kept ? `<h3>The accepted pieces, unchanged</h3>
<p>${kept.same === kept.files ? `All ${kept.files} files` : `<strong>${kept.same} of ${kept.files} files</strong>`} of the accepted people module (its three folders) and the accepted tag layout are on this page byte for byte, compared by SHA-256 with the accepted copies. View A’s three people are mounted by that module’s own call; the people of the other views are drawn by its drawing code, from poses of their own. The nudge that keeps a tag at the feet is the page’s own, applied after the accepted layout has run.</p>` : ''}
<p class="dim">Nothing private is on the page: no account, no address, no key, and no link to another page.</p>
</section>

<section id="foot-hold">
<h2>The planted foot, and the Lead’s two conditions</h2>
${footPart(views, furniture, checks, ink)}
</section>

<section id="match">
<h2>As in a match</h2>
${matchPart(views, match)}
</section>

<section id="cost">
<h2>What it costs to draw</h2>
${costPart(costs)}
</section>
`;
}
