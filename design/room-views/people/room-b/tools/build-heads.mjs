// Builds the head sketch sheet: a small page with each chosen walking drawing as the phone shows it, with today's
// head and with the sketched one, for the owner's choice. The pictures are the tool's captures (head-sheet.mjs),
// turned to WebP beside the page.
// Usage: node build-heads.mjs <shots.json of head-sheet.mjs> <page folder>
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const [shotsArg, pageArg] = process.argv.slice(2);
const shots = JSON.parse(readFileSync(resolve(shotsArg), 'utf8')).record, page = resolve(pageArg);
const VIEWS = {A: 'Mira’s view', B: 'Juno’s view', C: 'Lyra’s view', D: 'Atlas’s view', E: 'Vega’s view'};
const by = name => shots.find(s => s.name === name);
const pic = (s, label) => `<figure><img src="shots/${s.name}.webp" width="${Math.round(s.width)}" height="${Math.round(s.height)}" alt="${label}" loading="lazy"><figcaption>${label}</figcaption></figure>`;
/** One drawing, today's head and the sketch side by side, at the phone's own size. */
const pair = (who, view, way, k) => {
  const today = by(`${who}-${view}-${way}-${k}-today`), sketch = by(`${who}-${view}-${way}-${k}-sketch`);
  const round = Math.abs(Math.round(today.seen)), px = Math.round(239.7 * today.unit);
  return `<div class="pair"><p class="where"><strong>${VIEWS[view]}</strong> · seen from ${round}° round · ${today.depth.toFixed(1)} m from the camera · ${px} px tall on the 390 × 844 phone</p>
<div class="two">${pic(today, 'Today: the straight back view')}${pic(sketch, 'Sketch: the turned head')}</div></div>`;
};
const html = `<title>Room B Head Choice</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600&display=swap">
<style>
:root { --bg: #F6F3F9; --panel: #FFFFFF; --sunk: #ECE7F2; --fg: #1F1B26; --muted: #5F586C; --line: #DDD6E6; --accent: #6A3BA3; --accent-soft: #EDE3F8; --warn: #8A4B0F; --warn-soft: #FBEEDD; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #17131D; --panel: #211B2A; --sunk: #2A2334; --fg: #EDE9F3; --muted: #A9A1B8; --line: #372F45; --accent: #C7A2EC; --accent-soft: #33264A; --warn: #F0B072; --warn-soft: #3A2817; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #17131D; --panel: #211B2A; --sunk: #2A2334; --fg: #EDE9F3; --muted: #A9A1B8; --line: #372F45; --accent: #C7A2EC; --accent-soft: #33264A; --warn: #F0B072; --warn-soft: #3A2817; color-scheme: dark }
body { background: var(--bg); color: var(--fg); font: 400 15px/1.55 Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
.wrap { max-width: 860px; margin: 0 auto; padding-block: 28px 64px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
h1, h2 { font-family: "Space Grotesk", Inter, system-ui, sans-serif; font-weight: 600; text-wrap: balance; margin: 0; }
h1 { font-size: clamp(26px, 4.6vw, 36px); line-height: 1.12; letter-spacing: -0.01em; }
h2 { font-size: 21px; line-height: 1.2; margin-top: 40px; }
p { margin: 10px 0 0; max-width: 68ch; }
ul { margin: 10px 0 0; padding-left: 20px; max-width: 72ch; } li + li { margin-top: 7px; }
.eyebrow { font-size: 12px; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent); margin: 0 0 8px; }
.lede { font-size: 17px; color: var(--muted); }
.status { display: inline-flex; align-items: center; gap: 8px; margin-top: 14px; padding: 6px 12px; border-radius: 999px; background: var(--warn-soft); color: var(--warn); font-size: 13px; font-weight: 600; }
.status::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.ask { margin-top: 18px; background: var(--panel); border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: 10px; padding: 12px 16px; max-width: 76ch; }
.dim { color: var(--muted); }
.pair { margin-top: 18px; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px 14px; min-width: 0; }
.where { margin: 0; font-size: 13.5px; color: var(--muted); max-width: none; } .where strong { color: var(--fg); }
.two { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 10px; align-items: flex-end; }
figure { margin: 0; display: grid; gap: 6px; min-width: 0; }
figure img { display: block; max-width: 100%; height: auto; border-radius: 8px; background: #4A3350; }
figcaption { font-size: 12.5px; color: var(--muted); }
.foot { margin-top: 40px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; } .foot p { max-width: 80ch; }
</style>
<div class="wrap">
<header>
<p class="eyebrow">Mothership · Room B · sketches for a choice · 18 November 2026</p>
<h1>A head for walking away</h1>
<p class="lede">When someone walks across a view, the camera sees them from the side and a little behind for a few drawings. Today those drawings have the crew’s straight back view. This sheet puts a turned head beside it, for Atlas and for Lyra.</p>
<span class="status">Sketches · nothing here is built into the room’s page</span>
</header>

<p class="ask"><strong>The choice, for each of the two:</strong> keep today’s straight back view for these drawings, or use the turned head. Every picture is at the phone’s own size: one pixel here is one pixel of the 390 × 844 phone’s stage.</p>

<section>
<h2>Atlas</h2>
<p>Atlas’s hair is short, so the back view is a dark dome over a bare crescent of neck, and on a body seen from the side it does not read as the back of a head. The sketch is his head in lost profile: turned far enough away that the face is all but lost. It keeps his quiff, the ear, the line of his brow and jaw, and the end of his moustache past the cheek. No white of the eye shows.</p>
${pair('atlas', 'B', 'back', 17)}
${pair('atlas', 'E', 'back', 10)}
${pair('atlas', 'C', 'back', 12)}
<p class="dim">Across all five views Atlas has five such drawings, in views B, C and E. His turned head is new: it is drawn by code, in the same way as the accepted turned heads (Lyra from behind, Juno from the side).</p>
</section>

<section>
<h2>Lyra</h2>
<p>Lyra’s bun says “the back of a head” even on a body seen from the side, so today’s back view passes. Her side-on head is shown the same way for comparison. It is already in the accepted people’s code and has not been shown before.</p>
${pair('lyra', 'D', 'back', 7)}
${pair('lyra', 'E', 'there', 11)}
${pair('lyra', 'B', 'there', 13)}
<p class="dim">Lyra has 21 such drawings across the five views. Beyond 118° round she already has her accepted head from behind.</p>
</section>

<section>
<h2>If a turned head is chosen</h2>
<ul>
<li>It would be used only for the drawings in which the walker is seen from about 100° to 118° round. Nearer the front, the approved three-quarter face stays; farther round, the back view stays.</li>
<li>Nothing else changes: the bodies, the walk, the light and the shadows are the ones on the room’s page.</li>
<li>Vega is not on this sheet: her hair is one mass from any side, and the back view passes. Mira is never seen at these angles in any view.</li>
</ul>
</section>

<footer class="foot">
<p>The figures are drawn by code, on a plain ground of the room’s colour: no room picture is on this sheet. Nothing here is in the repository.</p>
</footer>
</div>
`;
writeFileSync(`${page}/room-b-head-choice.html`, html);
console.log(`room-b-head-choice.html: ${(html.length / 1024).toFixed(1)} KB, ${(html.match(/<img /g) ?? []).length} pictures`);
