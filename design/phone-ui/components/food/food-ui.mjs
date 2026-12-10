// Components adapted from #231's pinned ui.mjs. Scope and public-portrait
// adapters belong to the host; there is no prototype navigation or fixture art.
import {iconSvg} from './food-icons.mjs';
import {iconPaintedSvg} from '../../../../design/phone-ui/components/icon-paint.mjs';

export function createFoodUi(document,{portrait:providedPortrait=null}={}) {
const Node=document.defaultView.Node;
const portrait=(id,options)=>providedPortrait?.(id,options)??h('span.pt',{'aria-hidden':'true'});
/** Hyperscript: h('div.a.b', {attr}, ...children). */
function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'style' && typeof v === 'object') for (const [prop, val] of Object.entries(v)) { if (prop.startsWith('--')) el.style.setProperty(prop, val); else el.style[prop] = val; }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

/** An icon element. */
function ic(name, opts = {}) {
  const t = document.createElement('template');
  t.innerHTML = iconSvg(name, opts).trim();
  return t.content.firstChild;
}

/** A painted icon element (the game's bar: ../icon-paint.mjs). Decorative, as an icon is. */
function paintedIc(name, opts = {}) {
  const t = document.createElement('template');
  t.innerHTML = iconPaintedSvg(name, opts).trim();
  return t.content.firstChild;
}

const pt = (character, size = 36, alt = '') => portrait(character, { size, alt });

// ── Buttons ─────────────────────────────────────────────────────────────
function button(label, { kind = 'primary', icon = null, disabled = false, busy = false, go = null, block = false, small = false, aria = null, pressed = null, expanded = null } = {}) {
  return h(`button.btn.btn-${kind}${block ? '.btn-block' : ''}${small ? '.btn-sm' : ''}`, {
    type: 'button', 'aria-disabled': disabled ? 'true' : null, 'aria-busy': busy ? 'true' : null, 'data-go': go,
    'aria-label': aria, 'aria-pressed': pressed, 'aria-expanded': expanded,
  }, icon ? ic(icon, { filled: kind === 'primary' }) : null, h('span', label));
}

function iconButton(icon, label, { go = null } = {}) {
  return h('button.icon-btn', { type: 'button', 'aria-label': label, 'data-go': go }, ic(icon));
}

// ── Top bar ─────────────────────────────────────────────────────────────
function clock(seconds) { const s = Math.max(0, Math.ceil(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

function timer(seconds, { urgentAt = 10, ring = null } = {}) {
  if (seconds === null || seconds === undefined) return null;
  return h('span.timer', { role: 'timer', 'aria-label': `${Math.ceil(seconds)} seconds left`, 'data-urgent': seconds <= urgentAt ? '' : null },
    ring === null ? ic('timer') : h('span.timer-ring', { style: { '--p': String(ring) }, 'aria-hidden': 'true' }), h('span', clock(seconds)));
}

/**
 * kind 'turn': who = {seat, name, character}, self flag; kind 'phase': icon + title; kind 'pair': two people.
 * round: number or null. seconds: the authoritative time left (or null).
 * In a match (a bar with a round) the bar also holds Promises, after the name, and the settings menu (⋮),
 * beside the clock (the owner, 9 November). A brief fixed presentation (a ring timer: the 5 s vote result,
 * the 6 s Ship synchronized) has no time for Promises, so it keeps only ⋮.
 * promises: false | { badge, go, disabled }; menu: false | { go }; open: 'promises' | 'menu' | null, the one
 * whose sheet is showing.
 */
function topBar({ kind = 'turn', who = null, self = false, pair = null, icon = 'hourglass', title = '', short = null, sub = '', round = null, seconds = null, tone = null, urgentAt = 10, ring = null, promises = null, menu = null, open = null }) {
  let left;
  if (kind === 'turn' && who) {
    left = h('div.tb-who', pt(who.character, 36, ''), h('div.tb-lines',
      h('span.tb-name', self ? 'Your turn' : who.name),
      h('span.tb-sub', self ? h('b', `Player ${who.seat} · ${who.name}`) : `Player ${who.seat} · Turn`)));
  } else if (kind === 'pair' && pair) {
    left = h('div.tb-who', h('span.pt-pair', pair.map(p => pt(p.character, 36, ''))), h('div.tb-lines',
      h('span.tb-name', pair.map(p => p.name).join(' + ')), h('span.tb-sub', sub || 'Private talk')));
  } else {
    left = h('div.tb-who', h('span.tb-glyph', { 'data-tone': tone }, ic(icon, { filled: true })), h('div.tb-lines',
      // A long phase title has a short form for the narrowest bars; the full title stays for screen readers.
      short ? h('span.tb-name', h('span.tb-long', title), h('span.tb-short', { 'aria-hidden': 'true' }, short)) : h('span.tb-name', title),
      sub ? h('span.tb-sub', sub) : null));
  }
  const inMatch = round !== null;
  const pr = promises === false || ((!inMatch || ring !== null) && !promises) ? null : { go: 's=promises&state=list', ...(promises ?? {}) };
  const mn = menu === false || (!inMatch && !menu) ? null : { go: 's=settings', ...(menu ?? {}) };
  const divider = () => h('span.tb-div', { 'aria-hidden': 'true' });
  return h('header.tb', { 'data-tone': tone, 'data-kind': kind === 'turn' && who ? 'turn' : kind === 'pair' && pair ? 'pair' : 'phase', 'aria-label': 'Match status' }, left,
    pr ? [divider(), h('button.tb-promises', {
      type: 'button', 'data-tb': 'promises', 'data-go': pr.go, 'aria-expanded': String(open === 'promises'), 'aria-disabled': pr.disabled ? 'true' : null,
      'aria-label': pr.badge ? `Promises, ${pr.badge} new` : 'Promises',
    }, h('span.tb-pill', ic('promise', { filled: open === 'promises' }), h('span.tb-pill-label', 'Promises')), pr.badge ? h('b.badge-dot', { 'aria-hidden': 'true' }, String(pr.badge)) : null), divider()] : null,
    h('div.tb-right', round !== null ? h('span.tb-round', { 'aria-label': `Round ${round}` }, `R${round}`) : null, timer(seconds, { urgentAt, ring }),
      mn ? h('button.tb-menu', { type: 'button', 'data-tb': 'menu', 'data-go': mn.go, 'aria-label': 'Settings', 'aria-expanded': String(open === 'menu') }, ic('menu')) : null));
}

// ── Bottom tabs ─────────────────────────────────────────────────────────
/**
 * view: 'room' | 'board' (the first tab names the other view); open: 'actions' | 'card' | 'panels' | null;
 * hero: 'pass' | 'pass-off' | 'vote' | 'voted' | 'vote-off'; disabled: {actions, card, panels}; badges: {panels: n}.
 */
function tabs({ view = 'room', open = null, hero = 'pass-off', disabled = {}, badges = {}, go = {}, me = 'none' } = {}) {
  // The game's bar: the Card tab draws this viewer's own portrait, the top bar's rounded-square tile; with no
  // portrait, and on every other tab, the icon painted with no ground. An open tab glows amber, and the Card tab's
  // portrait takes an amber ring, in place of the filled icon. Decorative, as an icon is: the tab names itself.
  const tabIcon = (key, icon) => key === 'card' && me !== 'none'
    ? h('i.tab-pt', { 'aria-hidden': 'true', style: { backgroundImage: me } })
    : h('i.tab-pt', { 'aria-hidden': 'true', 'data-tile': true }, paintedIc(icon, { className: 'tab-tile', open: true, id: `food-tab-${key}` }));
  const tab = (key, icon, label, extra = {}) => h('button.tab', {
    type: 'button', 'data-tab': key, 'aria-expanded': ['actions', 'card', 'panels'].includes(key) ? String(open === key) : null,
    'aria-disabled': disabled[key] ? 'true' : null, 'data-go': go[key] ?? null, ...extra,
  }, tabIcon(key, icon), h('span', label), badges[key] ? h('b.badge-dot', { 'aria-label': `${badges[key]} new` }, String(badges[key])) : null);
  const heroMode = hero.startsWith('vote') ? (hero === 'voted' ? 'voted' : 'vote') : 'pass';
  const heroOff = hero.endsWith('-off');
  const heroLabel = heroMode === 'pass' ? 'Pass' : heroMode === 'voted' ? 'Voted' : 'Vote';
  return h('nav.tabs', { 'aria-label': 'Game' },
    view === 'room' ? tab('switch', 'board', 'Board', { 'aria-label': 'Show the whole board' }) : tab('switch', 'room', 'Room', { 'aria-label': 'Show my room' }),
    tab('actions', 'actions', 'Actions'),
    h('div.tab.tab-hero', h('button.hero', { type: 'button', 'data-tab': 'hero', 'data-mode': heroMode, 'aria-disabled': heroOff ? 'true' : null, 'data-go': go.hero ?? null, 'aria-label': heroMode === 'pass' ? 'Pass your turn' : heroMode === 'voted' ? 'Ballot registered' : 'Open the ballot' },
      paintedIc(heroMode === 'pass' ? 'pass' : 'vote', { className: 'ic-paint', id: 'food-tab-hero' }), h('b', heroLabel)), h('span.hero-label', heroLabel)),
    tab('panels', 'panels', 'Panels'),
    tab('card', 'card', 'Card'));
}

// ── Sheets ──────────────────────────────────────────────────────────────
function sheet({ title, sub = null, body = [], foot = null, detent = 'auto', close = true, overTabs = false, back = null, scrim = true, label = null, style = null, actions = [] }) {
  const head = h('div.sheet-head',
    back ? h('button.icon-btn', { type: 'button', 'aria-label': 'Back', 'data-go': back }, ic('chevronLeft')) : null,
    h('div.sheet-title', h('h2', title), sub ? h('p', sub) : null),
    actions,
    close ? h('button.icon-btn', { type: 'button', 'aria-label': 'Close', 'data-go': typeof close === 'string' ? close : null }, ic('close')) : null);
  const s = h('section.sheet', { 'data-detent': detent, 'data-over': overTabs ? 'tabs' : null, role: 'dialog', 'aria-label': label ?? title, style },
    h('div.sheet-grab', { 'aria-hidden': 'true' }), head, h('div.sheet-body', body), foot ? h('div.sheet-foot', foot) : null);
  return scrim ? [h('div.scrim', { 'aria-hidden': 'true' }), s] : [s];
}

// ── Lists and rows ──────────────────────────────────────────────────────
function row({ icon = null, tint = null, title, sub = null, value = null, chevron = false, go = null, disabled = false, lead = null, trail = null, tag = 'button' }) {
  return h(`${tag}.row`, { type: tag === 'button' ? 'button' : null, 'data-go': go, 'aria-disabled': disabled ? 'true' : null },
    lead ?? (icon ? h('span.row-icon', { 'data-tint': tint }, ic(icon, { filled: true })) : null),
    h('span.row-main', h('span.row-title', title), sub ? h('span.row-sub', sub) : null),
    value !== null ? h('span.row-value', value) : null, trail,
    chevron ? h('span.row-chev', ic('chevronRight')) : null);
}
const list = (...rows) => h('ul.list', rows.flat().filter(Boolean).map(r => h('li', r)));
const groupLabel = text => h('p.group-label', text);
const groupNote = text => h('p.group-note', text);

// ── Fields ──────────────────────────────────────────────────────────────
function field(label, { value = '', placeholder = '', focus = false, invalid = false, count = null, icon = null, secret = false, mono = false } = {}) {
  const shown = secret && value ? '•'.repeat(Math.min(value.length, 24)) : value;
  return h('label.field', h('span', label), h('div.input', { 'data-focus': focus ? '' : null, 'data-invalid': invalid ? '' : null, style: mono ? { fontFamily: 'ui-monospace, "SF Mono", "JetBrains Mono", monospace', letterSpacing: '0.04em' } : null },
    icon ? ic(icon) : null, shown ? h('span', shown) : h('span.ph-text', placeholder), focus ? h('span.caret', { 'aria-hidden': 'true' }) : null, count !== null ? h('span.count', count) : null));
}
function codeBoxes(code, { focusAt = null, invalid = false } = {}) {
  return h('div.code-boxes', { role: 'group', 'aria-label': 'Room code', 'data-invalid': invalid ? '' : null },
    Array.from({ length: 6 }, (_, i) => h('b', { 'data-focus': focusAt === i ? '' : null }, code[i] ?? '')));
}
function errorNote(text) { return h('p.error', { role: 'alert' }, ic('warning', { filled: true }), h('span', text)); }

// ── Grid cells ──────────────────────────────────────────────────────────
/** A 3 × 3 roster cell. state: available | selected | confirmed | taken | ineligible | empty | winner | faded. */
function cell(p, { state = 'available', note = '', count = null, mark = null, you = false, label = null, go = null } = {}) {
  if (!p) return h('div.cell', { 'data-state': 'empty', 'aria-hidden': 'true' });
  const interactive = ['available', 'selected'].includes(state);
  return h(interactive ? 'button.cell' : 'div.cell', {
    type: interactive ? 'button' : null, 'data-state': state, 'data-go': go,
    'aria-pressed': interactive ? String(state === 'selected') : null,
    // An unavailable choice, drawn dimmed: taken, ineligible (the note says why), or faded once a ballot is in.
    'aria-disabled': ['taken', 'ineligible', 'faded'].includes(state) ? 'true' : null,
    'aria-label': label ?? `Player ${p.seat}, ${p.name}${note ? `, ${note}` : ''}`,
  }, pt(p.character, 92, ''),
  h('span.cell-name', h('b.num', String(p.seat)), h('span', p.name)),
  note ? h('span.cell-note', note) : null,
  count !== null ? h('b.count', { 'aria-hidden': 'true' }, String(count)) : null,
  you ? h('span.you', 'You') : null,
  mark ? h('span.cell-mark', ic(mark, { filled: true })) : null);
}

// ── Accents ─────────────────────────────────────────────────────────────
const stamp = (text, tone = null) => h('span.stamp', { 'data-tone': tone }, text);
const caption = text => h('span.caption-tag', h('span', text));
const pill = (text, { icon = null, tone = null } = {}) => h('span.pill', { 'data-tone': tone }, icon ? ic(icon, { filled: true }) : null, h('span', text));
const toast = (text, icon = 'check') => h('div.toast', { role: 'status' }, ic(icon, { filled: true }), h('span', text));
function banner({ icon = 'info', title, sub = null, action = null }) {
  return h('div.banner', { role: 'status' }, ic(icon, { filled: true }), h('div.banner-text', h('b', title), sub ? h('span', sub) : null), action);
}


return {h,ic,button,iconButton,timer,topBar,tabs,sheet,row,list,groupLabel,groupNote,pill,toast,banner,caption};
}
