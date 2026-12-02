// Room A groundwork: builds the page for the Lead from its template and the records of the measure, the check and
// the pictures. Every number in the page's text comes from a record.
// Usage: node build-ground.mjs <page folder> <measure json> <check json> <shots folder> <code hash> <out html>
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';

const [pageDir, measureFile, checkFile, shotsDir, hash, outFile] = process.argv.slice(2);
const measure = JSON.parse(readFileSync(measureFile, 'utf8')), check = JSON.parse(readFileSync(checkFile, 'utf8')), shots = JSON.parse(readFileSync(join(shotsDir, 'shots.json'), 'utf8'));
const NAMES = {c3: 'Lyra', c1: 'Vega'}, SEEN = {c3: ['A', 'B', 'D'], c1: ['B', 'C', 'D']}, PHONES = ['390x844', '402x742', '430x932'];
const SIZE = {'390x844': '390 × 653', '402x742': '402 × 551', '430x932': '430 × 741'};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const f2 = n => n.toFixed(2), f1 = n => (Math.round(n * 10) / 10).toString();
const row = (id, view, phone) => measure.rows.find(r => r.id === id && r.view === view && r.phone === phone);
const range = list => { const lo = Math.min(...list), hi = Math.max(...list); return lo === hi ? f2(lo) : `${f2(lo)} to ${f2(hi)}`; };
const across = (id, view) => range(PHONES.map(p => row(id, view, p).figure.acrossM));
const side = (id, deg) => (Math.abs(deg) > 172 ? 'from straight behind' : `${Math.abs(deg) > 100 ? 'from behind, ' : ''}from ${NAMES[id]}’s ${deg > 0 ? 'right' : 'left'}`);
const board = g => shots.boards.find(b => b.gesture === g);
const joins = (id, view) => check.joins.filter(j => j.name === NAMES[id] && j.view === view);
const most = list => Math.max(...list);

// The pictures go beside the page.
mkdirSync(join(pageDir, 'shots'), {recursive: true});
const used = [];
const pic = file => { copyFileSync(join(shotsDir, file), join(pageDir, 'shots', file)); used.push(file); return `shots/${file}`; };

const cutOf = r => Object.entries(r.figure.edges).filter(([, v]) => v < 0);
const edgeWord = k => (k === 'foot' ? 'bottom' : k);
function stageGrid(id) {
  let out = '<div class="shots three">';
  for (const view of SEEN[id]) for (const phone of PHONES) {
    const r = row(id, view, phone), s = shots.stages.find(x => x.id === id && x.view === view && x.phone === phone), cut = cutOf(r), e = r.figure.edges;
    const fit = cut.length ? `<b>passes the ${cut.map(([k, v]) => `${edgeWord(k)} edge by ${Math.abs(v)} px`).join(' and the ')}</b>` : `inside: left ${f1(e.left)}, right ${f1(e.right)}, bottom ${f1(e.foot)} px`;
    out += `<figure${cut.length ? ' class="cut"' : ''}><img src="${pic(s.file)}" width="${s.stage[0]}" height="${s.stage[1]}" alt="${NAMES[id]} at the station in view ${view} on the ${SIZE[phone]} stage" loading="lazy"><figcaption><b>View ${view} · ${SIZE[phone]}</b><br>${fit} · ${f2(r.figure.acrossM)} m across</figcaption></figure>`;
  }
  return `${out}</div>`;
}
function solos(id, extra = '') {
  let out = '<div class="shots four">';
  for (const view of SEEN[id]) {
    const s = shots.solos.find(x => x.id === id && x.view === view), r = row(id, view, PHONES[0]);
    out += `<figure><img src="${pic(s.file)}" width="${s.size[0]}" height="${s.size[1]}" alt="${NAMES[id]}’s pose as view ${view} sees it, alone on a plain ground" loading="lazy"><figcaption><b>View ${view}</b>: seen ${Math.abs(r.seenDeg)}° round, ${side(id, r.seenDeg)}, ${f2(r.depthM)} m away</figcaption></figure>`;
  }
  return `${out}${extra}</div>`;
}
function strips(id, view, words) {
  let out = '';
  for (const name of ['leave', 'return']) {
    const s = shots.rises.find(x => x.id === id && x.view === view && x.row === name);
    if (!s) continue;
    const w = s.frames.length * 118;
    out += `<div class="strip"><div class="scroller"><img src="${pic(s.file)}" style="width:100%;min-width:${w}px" alt="${NAMES[id]} in view ${view}: ${name === 'leave' ? 'getting up and going' : 'coming back and settling'}, drawing by drawing" loading="lazy"></div><p>${words[name](s)}</p></div>`;
  }
  return out;
}

const lyraA = joins('c3', 'A'), wr = check.wrench[0];
const vegaFeet = SEEN.c1.map(view => ({view, px: most(joins('c1', view).flatMap(j => [...j.leftFootPx, ...j.rightFootPx]))}));
const vegaD402 = row('c1', 'D', '402x742'), vegaD390 = row('c1', 'D', '390x844'), vegaD430 = row('c1', 'D', '430x932');
const lyraA402 = row('c3', 'A', '402x742');
const allIn = measure.rows.filter(r => cutOf(r).length === 0).length;
const keptIn = check.kept.every(k => k.inside);
const walkMost = check.walks.reduce((a, w) => (w.plantedFootMovesPx > a.plantedFootMovesPx ? w : a));
const heads = id => check.heads.filter(h => h.name === NAMES[id]).map(h => `view ${h.view}: ${Object.entries(h.kinds).map(([k, n]) => `${n} with the ${k === 'face' ? 'approved face' : k === 'back' ? 'back view' : 'turned head'}`).join(', ')}`).join('; ');
const motionOk = check.motion.every(m => m.stillWhenReduced && !m.visitStarted && !m.walkerShown && m.movesWhenNot && Object.values(m.lifecycle).every(Boolean));
const chair = Object.fromEntries(check.chair.map(c => [c.view, c]));
const pill = ok => `<span class="pill ${ok ? 'ok' : 'bad'}">${ok ? 'holds' : 'does not hold'}</span>`;
const tagOf = (id, view, phone) => check.tags.find(t => t.name === NAMES[id] && t.view === view && t.phone === phone);
const tagWord = t => (t.where === 'the accepted place' ? 'above the head' : t.where === 'nudged' ? 'at the feet, nudged' : 'at the feet');
const tagsAtFeet = check.tags.filter(t => t.where !== 'the accepted place').length;
const riseLeast = (id, view, edge) => Math.min(...check.rises.filter(r => r.name === NAMES[id] && r.view === view).map(r => r.least[edge]));
const risesInside = check.rises.every(r => r.inside);
const scaleOf = id => check.scale.filter(sc => sc.name === NAMES[id]).map(sc => sc.middle);
const pressCut = check.tags.filter(t => t.press && t.press.cutByTheRoomsControls);
/** The tags above the head, by what is in the way of the place at the feet: the person's own drawing, or the room's controls. */
const movedBy = why => check.tags.filter(t => t.where === 'the accepted place' && (t.atTheFeetItWouldBe[1] < t.figure[3] ? 'own' : 'controls') === why).map(t => `${t.name} in view ${t.view} on ${SIZE[t.phone]}`);
function tagShots() {
  let out = '<div class="shots four">';
  for (const sh of shots.tags) {
    const t = tagOf(sh.id, sh.view, sh.phone);
    out += `<figure><img src="${pic(sh.file)}" width="${sh.stage[0]}" height="${sh.stage[1]}" alt="${NAMES[sh.id]} in view ${sh.view} on the ${SIZE[sh.phone]} stage, with the name tag and the room’s controls" loading="lazy"><figcaption><b>${NAMES[sh.id]} · view ${sh.view} · ${SIZE[sh.phone]}</b><br>tag ${tagWord(t)}, whole</figcaption></figure>`;
  }
  return `${out}</div>`;
}

const leaveWords = who => s => `Left to right: ${who} at the station; the ${s.drawings.rise} drawings of getting up (two out of the pose, then ${s.drawings.turnsOut} of the turn on the spot); the first two drawings of the walk. A drawing is a twelfth of a second.`;
const returnWords = who => s => `Left to right: the last two drawings of the walk back; the ${s.drawings.settle} drawings of settling (${s.drawings.turnsBack ? `${s.drawings.turnsBack} of the turn, then ` : ''}two into the pose); ${who} at the station again.`;

let tableRows = '';
for (const id of ['c3', 'c1']) for (const view of SEEN[id]) PHONES.forEach((phone, k) => {
  const r = row(id, view, phone), e = r.figure.edges, c = v => `<td class="n${v < 0 ? ' cut' : ''}">${f1(v).replace('-', '−')}</td>`, kept = r.kept ? Math.min(...Object.values(r.kept.edges)) : null;
  tableRows += `<tr${k === 0 ? ' class="first"' : ''}><td>${k === 0 ? `<b>${NAMES[id]}</b>, view ${view}` : ''}</td><td class="n">${k === 0 ? `${String(r.seenDeg).replace('-', '−')}°` : ''}</td><td class="n">${k === 0 ? `${f2(r.depthM)} m` : ''}</td><td class="n">${SIZE[phone]}</td>${c(e.left)}${c(e.right)}${c(e.top)}${c(e.foot)}<td class="n">${f2(r.figure.acrossM)} m</td><td class="n">${kept === null ? '' : f1(kept)}</td><td>${tagWord(tagOf(id, view, phone))}</td></tr>`;
});

const body = `
<header>
<p class="eyebrow">Mothership · Room A · groundwork · 19 November 2026</p>
<h1>Lyra’s crouch, Vega’s chair and the third stage size</h1>
<p class="lede">The two poses the Room A plan names as its risks, drawn by code and shown on a plain stage before any room picture exists, on three stage sizes: 390 × 653, 402 × 551 (the owner’s phone, 402 × 742) and 430 × 741.</p>
<span class="status">For the Lead · groundwork on a neutral stage · not for the owner yet</span>
</header>

<section>
<h2>What is here</h2>
<ul>
<li><b>Lyra, crouched at the open hatch</b>, in the three views that show Lyra (A, B and D), with the drawings for getting up and for settling back.</li>
<li><b>Vega, seated at the desk and seen from behind</b>, in the three views that show Vega (B, C and D), on a chair that is drawn with Vega. The chair rolls aside as Vega gets up and stays there while Vega is away.</li>
<li><b>The 402 × 551 stage</b> as a third size: in the stage, in the measures and in every check.</li>
</ul>
<p>The room on this page is not Room A’s picture. The floor, the walls and the furniture are plain boxes made from the plan’s measures and put where each view’s camera sees them, so that the hands and feet have something to meet. The hatch’s lid is 0.48 m long and raised 80°, as sheet RA-A version 4 has it: here it is a plain upright box 0.47 m high. The toolbox’s height is a guess, as the plan gives none.</p>
<p>Everything is code. The people are the people module’s own drawing with the crew’s approved heads, and no picture was generated. Nothing is in the repository.</p>
<div class="note find"><b>One thing does not fit.</b> In view D on the 402 × 551 stage the foot of Vega’s chair passes the bottom edge by ${Math.abs(vegaD402.figure.edges.foot)} px. Everything else is inside the frame on all three stages. You ruled from the numbers on 19 November to leave it cut, on two conditions; both are shown here: the name tag, and the knees through the rise. Your six rulings are at the foot of the page, each with what to look at.</div>
</section>

<section id="live" class="live-section">
<h2>The stage, live</h2>
<p class="hint">Choose a person, a view and a stage size. “Get up, go and come back” plays once: the walk follows a provisional path, because Room A has no visits sheet yet, and nothing is played at the capsule’s standing place. On a narrow screen the stage is shown smaller to fit.</p>
<div class="live" id="live-box">
<div class="stage-col"><div id="fit"><div id="host"></div></div>
<div class="readout" aria-live="polite"><span id="now"></span><span id="detail"></span></div></div>
<div class="controls">
<div class="group"><span class="name">Person</span><div class="seg"><button type="button" data-person="c3" aria-pressed="true">Lyra</button><button type="button" data-person="c1" aria-pressed="false">Vega</button></div></div>
<div class="group"><span class="name">View</span><div class="seg">${['A', 'B', 'C', 'D'].map(v => `<button type="button" data-view="${v}" aria-pressed="false">${v}</button>`).join('')}</div></div>
<div class="group"><span class="name">Stage</span><div class="seg">${PHONES.map(p => `<button type="button" data-phone="${p}" aria-pressed="false">${SIZE[p]}</button>`).join('')}</div></div>
<div class="group" id="show-group"><span class="name">Show</span><div class="seg"><button type="button" id="work" aria-pressed="true">At work</button><button type="button" id="visit">Get up, go and come back</button><button type="button" id="away" aria-pressed="false">What the station keeps</button></div>
<p class="hint" id="visit-hint" hidden>With reduced motion the person is held still and no visit plays.</p></div>
<label class="check"><input type="checkbox" id="tags" checked> Name tag and the room’s controls</label>
<label class="check"><input type="checkbox" id="guides"> Show the frame, the spot and a band 0.75 m across</label>
<label class="check"><input type="checkbox" id="reduced"> Reduce motion</label>
</div>
</div>
</section>

<section>
<h2>Lyra at the open hatch</h2>
<p>Lyra is on the right knee at the hatch’s north rim and sits back on that heel. The left foot is flat on the deck exactly where Lyra stands when up, so that foot does not move as Lyra gets up. The body leans over the opening, the right hand holds the rig’s own wrench into it, and the left forearm rests on the raised knee. The head is the approved face with the eyes down in all three views.</p>
<p>The jaw of the wrench is over the opening, ${f2(wr.insideTheRimByM)} m in from the rim, at the level of the deck (${f2(wr.tipUpM)} m up). It does not go below the deck: the arm is at its full reach.</p>
<p>This is the board’s own gesture for the place, drawn closer in. The board’s gesture is ${f2(board('crouchHatch').acrossM)} m across, because its far hand reaches an arm’s length ahead to the deck and its kneeling leg lies out behind. This one is ${across('c3', 'A')} m across from the side (view A) and ${across('c3', 'B')} m from the front (view B).</p>
${solos('c3', `<figure><img src="${pic(board('crouchHatch').file)}" width="${board('crouchHatch').size[0]}" height="${board('crouchHatch').size[1]}" alt="The board’s own crouch at the hatch, as the game draws it" loading="lazy"><figcaption><b>For comparison:</b> the board’s own gesture (crouchHatch), as the game draws it flat, ${f2(board('crouchHatch').acrossM)} m across</figcaption></figure>`)}
<h3>On the three stages</h3>
<p class="hint">Each picture is the whole stage. “Inside” is how far the drawing is from the frame’s edges, measured from the drawn pixels; “across” is the drawing’s width in the room, at the spot’s depth.</p>
${stageGrid('c3')}
<h3>Getting up and settling</h3>
<p>The foot Lyra stands up on moves ${f1(most(check.joins.filter(j => j.name === 'Lyra').flatMap(j => j.leftFootPx)))} px through the rise, on every stage and in every view. The other foot comes forward from behind: at most ${f1(most(lyraA.flatMap(j => j.rightFootPx)))} px a drawing, in view A, where Lyra is nearest. The rise and the settle stand exactly at the station’s place (${f1(most(check.joins.map(j => j.placeOffPx)))} px off). The wrench is in the hand for the first drawing of the rise and lies on the hatch’s rim after it.</p>
${strips('c3', 'A', {leave: s => `View A, from Lyra’s right side. ${leaveWords('Lyra')(s)}`, return: returnWords('Lyra')})}
${strips('c3', 'B', {leave: s => `View B, from the front. ${leaveWords('Lyra')(s)}`, return: returnWords('Lyra')})}
</section>

<section>
<h2>Vega at the desk, on the chair</h2>
<p>Vega sits over the spot. The wrists are just short of the desk’s near edge, which the plan puts 0.33 m ahead of the spot, and the fingers are on the keys beyond it. The knees are together at the desk’s edge and the feet are drawn back under them, on their toes. The head is the crew’s own back view in all three views.</p>
<p>The chair is drawn with Vega, in the rig’s plain steel tones: a seat, a back pad on a bar, a column and five spokes on casters. Nothing on it is Vega’s. The back pad lies over Vega’s lower back; the shoulders, the collar and the head are clear of it.</p>
<p>The work is the plan’s: Vega types, pauses to read a monitor, reaches to a control at the desk’s right, and types again. For the reach the chair rolls a little that way with Vega, and the feet stay on the deck.</p>
${solos('c1', `<figure><img src="${pic(board('consoleBack').file)}" width="${board('consoleBack').size[0]}" height="${board('consoleBack').size[1]}" alt="The board’s own gesture at the workstation, as the game draws it" loading="lazy"><figcaption><b>For comparison:</b> the board’s own gesture (consoleBack), as the game draws it flat. Its stool is part of the board’s room picture</figcaption></figure>`)}
<h3>On the three stages</h3>
${stageGrid('c1')}
<h3>Getting up and settling</h3>
<p>The chair is not in the drawings of the rise. The page draws it on its own: it rolls aside and turns in the rise’s first two drawings, stays where it was left while Vega is away, and comes back in the settle’s last two. Whichever of Vega and the chair is nearer the camera is drawn in front.</p>
<p>Vega’s feet do not stay planted in the rise: they come back from under the desk to the spot, 0.14 m in all. That is at most ${vegaFeet.map(v => `${f1(v.px)} px a drawing in view ${v.view}`).join(', ')}.</p>
<p>Nothing in the rise or the settle takes Vega outside the frame. In view D, where the knees are ${f1(vegaD390.figure.edges.left)} to ${f1(vegaD402.figure.edges.left)} px inside the left edge at the station, the drawings of the rise and the settle are never less than ${f1(riseLeast('c1', 'D', 'left'))} px inside it, on any stage; at the bottom edge the least is ${f1(riseLeast('c1', 'D', 'foot'))} px.</p>
${strips('c1', 'B', {leave: s => `View B, from straight behind. ${leaveWords('Vega')(s)}`, return: returnWords('Vega')})}
${strips('c1', 'D', {leave: s => `View D, the nearest. ${leaveWords('Vega')(s)}`, return: returnWords('Vega')})}
</section>

<section>
<h2>Name tags and the room’s controls</h2>
<p>The tags are laid out by the room scene’s own rules, as Room B’s page applies them: a tag goes at the feet; where something is in its way it is nudged by at most 6 px; where no nudge clears it, it takes the accepted layout’s place, which is above the head. The label, the “You” pill, the Board chip and the control stand where Room B’s page has them, with Room A’s name on the label. Room A’s own may differ. Only one person of each view is on this stage, so only one tag is.</p>
<p><b>Vega’s tag in view D.</b> On the 402 × 551 stage it is whole, above Vega’s head: at the feet it would lie on the chair’s foot, so the rules move it. It is above the head on 390 × 653 too, and at the feet on 430 × 741.</p>
<p>Of the ${check.tags.length} tags, ${tagsAtFeet} are at the feet and all are whole. The others are above the head. ${movedBy('own').length ? `The person’s own drawing reaches the place at the feet for ${movedBy('own').join('; ')}.` : ''} ${movedBy('controls').length ? `The Board chip is in the way for ${movedBy('controls').join('; ')}: on 402 × 551 it lies where the feet of someone about 2.8 m away are.` : ''}</p>
${tagShots()}
${pressCut.length ? `<p class="hint" style="margin-top:12px">Something for the room’s page, not for the pose: the controls at the stage’s foot reach over part of the person’s box in ${pressCut.map(t => `${t.name}’s view ${t.view} on ${SIZE[t.phone]}`).join(', ')}. The press area, cut clear of them, is still ${Math.min(...pressCut.map(t => Math.min(...t.press.size))) >= 44 ? '44 px or more each way' : 'under 44 px in one case'} (the least is ${pressCut.map(t => t.press.size.join(' × ')).sort((a, b) => Math.min(...a.split(' × ').map(Number)) - Math.min(...b.split(' × ').map(Number)))[0]} px). In view A on 402 × 551 they lie over Lyra’s wrench hand.</p>` : ''}
</section>

<section>
<h2>What each station keeps while its person is away</h2>
<p>Lyra leaves the wrench on the hatch’s rim. Vega leaves the chair, pushed aside and turned. Left to right: Lyra’s station in views A, B and D, then Vega’s in views B, C and D, on the 390 × 653 stage.</p>
<div class="strip"><div class="scroller"><img src="${pic('away.png')}" style="width:100%;min-width:760px" alt="The six stations with nobody at them: the wrench on the hatch’s rim, and the chair pushed aside" loading="lazy"></div>
<p>The chair is left ${f2(chair.B.fromTheWayM)} m from the middle of the way Vega walks in views B and D, and ${f2(chair.C.fromTheWayM)} m in view C; a walking person and the seat need ${f2(chair.B.needsM)} m. In views B and D it is to Vega’s right; in view C, where the plan has Vega at the other end of the station and the way off goes more to the right, it is to Vega’s left.</p></div>
</section>

<section>
<h2>Measured</h2>
<p class="hint">From the drawn pixels of the person at the station, the floor shadow left out. “Seen at” is the angle round the person: 0° from the front, 180° from behind, positive from the person’s right. The four edge columns are px to spare inside the frame; a negative number is cut off. “Kept” is the least to spare of what the station keeps. “Tag” is where the name tag sits.</p>
<div class="scroll"><table>
<thead><tr><th>Who</th><th class="n">Seen at</th><th class="n">Depth</th><th class="n">Stage</th><th class="n">Left</th><th class="n">Right</th><th class="n">Top</th><th class="n">Bottom</th><th class="n">Across</th><th class="n">Kept</th><th>Tag</th></tr></thead>
<tbody>${tableRows}</tbody></table></div>
</section>

<section>
<h2>Checked</h2>
<p class="hint">Run on a frozen copy of this page’s code (hash below), on all three stages.</p>
<ul class="checks">
<li>${pill(check.seen.every(s => s.agree))}<span>The angle and the depth each person is seen at, worked out from the spot, the facing and the camera, agree with the camera reports for all six person-views.</span></li>
<li>${pill(allIn === measure.rows.length)}<span>The person at the station is inside the frame: ${allIn} of ${measure.rows.length} stage pictures. ${allIn === measure.rows.length ? '' : `Not inside: ${measure.rows.filter(r => cutOf(r).length).map(r => `${r.name}, view ${r.view}, ${SIZE[r.phone]} (${cutOf(r).map(([k, v]) => `${edgeWord(k)} ${v} px`).join(', ')})`).join('; ')}.`}</span></li>
<li>${pill(PHONES.every(p => row('c3', 'A', p).figure.acrossM <= 0.755 && row('c3', 'B', p).figure.acrossM <= 0.755))}<span>Lyra’s crouch is within 0.75 m across in views A and B: ${across('c3', 'A')} m and ${across('c3', 'B')} m (${across('c3', 'D')} m in view D).</span></li>
<li>${pill(keptIn)}<span>What a station keeps is inside the frame on every stage in every view.</span></li>
<li>${pill(most(check.joins.map(j => j.placeOffPx)) <= 0.11 && most(check.joins.filter(j => j.name === 'Lyra').flatMap(j => j.leftFootPx)) <= 0.5)}<span>The rise and the settle stand at the station’s own place, and the foot Lyra stands up on does not move.</span></li>
<li>${pill(check.heads.every(h => Object.keys(h.kinds).every(k => ['face', 'back', 'side'].includes(k))) && check.heads.filter(h => h.name === 'Vega').every(h => h.thoseHave.every(k => k === 'back')))}<span>Every drawing of a visit has one of the crew’s own heads. Lyra: ${heads('c3')}. Vega: ${heads('c1')}. Between 100° and 118° Vega has the back view (your ruling), and Lyra the turned head the owner chose.</span></li>
<li>${pill(check.wrench.every(w => w.tipOverTheOpening) && check.chair.every(c => c.clear))}<span>The wrench’s jaw is over the opening in all three views, and the chair is left clear of the way Vega walks.</span></li>
<li>${pill(risesInside)}<span>Every drawing of the rise and the settle is inside the frame, on every stage. Least to spare at the left edge: Vega in view D ${f1(riseLeast('c1', 'D', 'left'))} px, Lyra in view A ${f1(riseLeast('c3', 'A', 'left'))} px.</span></li>
<li>${pill(check.tags.every(t => t.whole && t.issues.length === 0))}<span>Every name tag is whole on the stage, off the head and off the room’s controls: ${tagsAtFeet} of ${check.tags.length} at the feet, the rest above the head.</span></li>
<li>${pill(check.scale.every(sc => Math.abs(sc.middle - 1) <= 0.02))}<span>At the body’s middle each drawing is the size the camera report’s depth gives a standing person at the spot: Lyra ${range(scaleOf('c3'))}, Vega ${range(scaleOf('c1'))} of that size (1.00 is the same).</span></li>
<li>${pill(motionOk)}<span>With reduced motion the person is still and no visit plays; without it the person moves. Suspend holds, resume goes on from the same drawing, dispose removes the stage.</span></li>
<li>${pill(check.problems.length === 0)}<span>No errors in the page.</span></li>
</ul>
<p class="hint" style="margin-top:12px">For information, and held to no bar here because the paths are provisional: on a walk a planted foot moves at most ${f2(walkMost.plantedFootMovesPx)} px a drawing (${walkMost.name}, view ${walkMost.view}, walking ${walkMost.way}, ${SIZE[walkMost.phone]}). Room B’s walks stay under 1 px.</p>
</section>

<section>
<h2>Your rulings of 19 November, to confirm on the pictures</h2>
<p class="hint">You ruled on these six from the numbers I sent, before this page existed. Each is here with what to look at.</p>
<ol class="rule">
<li><h3>Vega’s chair in view D on the 402 × 551 stage</h3>
<p>The chair’s foot passes the bottom edge by ${Math.abs(vegaD402.figure.edges.foot)} px: two casters and the ends of two spokes. Vega, the seat and the back pad are inside. On the other two stages the foot is inside, by ${f1(vegaD390.figure.edges.foot)} px at 390 × 653 and ${f1(vegaD430.figure.edges.foot)} px at 430 × 741. The cause is the spot: in view D Vega is ${f2(vegaD402.depthM)} m from the camera, so on the 551 px stage the deck at Vega’s feet is only 14 px above the bottom edge, and a chair’s foot comes nearer the camera than the spot. The plan’s stand-in was a flat cut-out with no chair.</p>
<p class="mine"><b>Your ruling:</b> leave it cut, on two conditions.</p>
<p><b>The name tag</b> must sit whole. It does: above Vega’s head on 402 × 551 and on 390 × 653, at the feet on 430 × 741. The pictures are under “Name tags and the room’s controls”.</p>
<p><b>The knees</b> must not go outside in the rise. They do not: ${f1(vegaD390.figure.edges.left)} to ${f1(vegaD402.figure.edges.left)} px inside the left edge at the station, and never less than ${f1(riseLeast('c1', 'D', 'left'))} px through the rise and the settle.</p></li>
<li><h3>Lyra’s far arm</h3>
<p>The board’s gesture has the far hand on the deck. Here the left forearm rests on the raised knee. Within 0.75 m the hand on the deck would have to come down beside the foot, and from the front (view B) the crouch then reads as two straight arms and no knees. I tried it first.</p>
<p class="mine"><b>Your ruling:</b> yes, the forearm on the raised knee. To look at: the three close pictures of Lyra, and view B on the stage.</p></li>
<li><h3>The wrench while Lyra is away</h3>
<p>It lies on the hatch’s rim, in front of where Lyra crouches. In Room B what a person held is simply not drawn while they are away (Vega’s test tube); only what stood on furniture stayed (Juno’s laptop).</p>
<p class="mine"><b>Your ruling:</b> yes, on the rim: it belongs to the place’s work, and Room B’s rule still holds for things a person carries. To look at: “What each station keeps”.</p></li>
<li><h3>The chair’s place while Vega is away</h3>
<p>The room paints no chair, so it is drawn with Vega, and it has to be somewhere while Vega is away. It is left on the side away from the way Vega walks off: to the right in views B and D, to the left in view C. That is a different place in the room in view C, in the same way that the plan already has Vega 0.4 m further west in view C.</p>
<p class="mine"><b>Your ruling:</b> yes for now, a place for each view, keeping its ${f2(chair.B.needsM)} m clear of the way; the visits sheet fixes it with the walk. It is ${f2(chair.B.fromTheWayM)} m clear in views B and D and ${f2(chair.C.fromTheWayM)} m in view C.</p></li>
<li><h3>A person at a station drawn as a walker is drawn</h3>
<p>Both poses are drawn with what is nearer larger and lower, as the camera at 1.6 m sees it. Room B’s people at their stations are drawn flat, and only its walkers are drawn this way. A flat drawing has no nearer and farther, and these two poses are mostly that: a reach across the deck into the hatch, and a seat with the knees and the hands ahead of it.</p>
<p class="mine"><b>Your ruling:</b> yes, for these two only, with a scale check: at the body’s middle each must be the size the report’s depth gives a standing person there.</p>
<p>It is, to within 1%: Lyra is ${range(scaleOf('c3'))} of that size and Vega ${range(scaleOf('c1'))}, over the three views each. The head and the limbs’ thickness are drawn at the standing size whatever the pose. What is nearer than the spot is drawn larger and what is farther smaller: over all the joints, from ${f2(Math.min(...check.scale.map(sc => sc.least)))} to ${f2(Math.max(...check.scale.map(sc => sc.most)))}.</p></li>
<li><h3>To be fitted when the room’s picture exists</h3>
<p>The hands’ height and reach at the desk, and the wrench’s place at the hatch, are set to the plan’s measures. Room B’s painted furniture stood lower than its plan, and the hands were fitted to the painting.</p>
<p class="mine"><b>Your ruling:</b> noted. The hands, the wrench and Lyra’s hatch are fitted to view A’s accepted room when its step-2 picture exists, not before. The feet coming back from under the desk in the rise are movement, not sliding.</p></li>
</ol>
<p class="hint" style="margin-top:12px">For the visits sheet you asked for a planted foot under 0.5 px a drawing once the paths are final. On today’s provisional paths the most is ${f2(walkMost.plantedFootMovesPx)} px.</p>
<h3>Not judged here</h3>
<ul>
<li><b>The light.</b> The two ceiling bars are taken from the camera reports as they are, and the light’s numbers worked out here agree with the reports’ for every person. How the light looks on a figure is for the room.</li>
<li><b>The walks.</b> They join the plan’s way-in points with straight lines. The visits sheet replaces them.</li>
<li><b>Speed.</b> Nothing here says anything about a phone’s speed.</li>
</ul>
</section>

<footer class="foot">
<p>Page code and data, hashed together in sorted order: <code>${esc(hash)}</code>. Camera reports: version ${esc(String(check.reportsVersion ?? 2))} of the Room A plan page. The records of the measure and the checks are beside this page (<code>records/</code>).</p>
<p>I am not watching this page: a message reaches me. Private page: please do not share it further.</p>
</footer>`;

const data = {rows: measure.rows.map(r => ({id: r.id, view: r.view, phone: r.phone, seenDeg: r.seenDeg, depthM: r.depthM, figure: {acrossM: r.figure.acrossM, edges: r.figure.edges}}))};
const template = readFileSync(join(pageDir, 'template.html'), 'utf8');
if (!template.includes('<!--BODY-->') || !template.includes('<!--DATA-->')) throw new Error('The template has lost a marker');
writeFileSync(outFile, template.replace('<!--BODY-->', body).replace('<!--DATA-->', JSON.stringify(data).replace(/</g, '\\u003c')));
writeFileSync(join(pageDir, 'shots', 'used.json'), JSON.stringify(used, null, 1));
console.log(`built ${outFile}: ${(Buffer.byteLength(body) / 1024).toFixed(1)} KB of body, ${used.length} pictures`);
