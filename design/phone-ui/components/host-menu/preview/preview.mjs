// mothership:dev-only
// The component on a synthetic seven-seat phone. Every reported intent stays in this page.
import { PLANET_FOOD_TASK_PINS, PLANET_ROOM_DRAWING_ART_VERSION } from '@mothership/contracts';
import { SELF, board, seatOf } from '../../../prototype/fixtures.mjs';
import { mountPhoneShell } from '../../phone-shell/phone-shell.mjs';
import { mountRoomScene } from '../../room-scene/room-scene.mjs';
import { ROOM_ART_RELEASE } from '../../room-scene/room-art.mjs';
import { END_GAME_SHEET_ID, hostMenuSheet, mountHostMenu } from '../host-menu.mjs';

const params = new URLSearchParams(location.search);
const offers = {
  ready: { enabled: true },
  busy: { enabled: false, busy: true },
  refused: { enabled: false, reason: 'Session request outcome unknown. Retry the original request.' },
};
const abort = offers[params.get('offer') ?? 'ready'];
const phone = document.querySelector('#phone');
const art = {
  '--bm-scene-room-a-back': new URL('../../../../room-drawing/assets/room-a.back.svg', import.meta.url),
  '--bm-scene-room-a-extend': new URL('../../room-scene/assets/room-a.extend.svg', import.meta.url),
  '--ms-asset-crew-portrait-c1': new URL('../../../../crew-drawing/assets/portraits/portrait-c1.svg', import.meta.url),
  '--ms-asset-crew-portrait-c5': new URL('../../../../crew-drawing/assets/portraits/portrait-c5.svg', import.meta.url),
};
for (const [property, url] of Object.entries(art)) phone.style.setProperty(property, `url("${url.href}")`);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const versions = { ...PLANET_FOOD_TASK_PINS, assetManifestVersion: PLANET_ROOM_DRAWING_ART_VERSION };
const bar = { kind: 'turn', who: seatOf(7), round: 3, timer: { remainingMs: 42000 }, promises: { count: 0 } };
const report = intent => window.dispatchEvent(new CustomEvent('host-menu-preview-intent', { detail: intent }));
let body = null, room = null;

const shell = mountPhoneShell(phone, {
  viewer: SELF, versions, reducedMotion, insets: { top: 47, bottom: 34 },
  status: params.get('connection') === 'stale' ? 'stale' : 'live',
  bar, tabs: { view: 'room', me: seatOf(SELF) },
}, {
  onMenu: () => show('menu'),
  onSheetClose: () => finish('close'),
  onSheetAction: (id, sheetId) => { if (sheetId === END_GAME_SHEET_ID) finish(id); },
  onLayout: layout => room?.update({ size: layout.stage }),
});
room = mountRoomScene(shell.stage, {
  room: 'room-a', roomArt: ROOM_ART_RELEASE, versions, reducedMotion, size: shell.layout().stage,
  roster: 7, self: SELF, active: 7, people: board({ roster: 7 }).filter(p => p.location === 'Room A'),
});

function finish(intent) {
  report(intent);
  show(null);
}

function show(view) {
  const input = { view, abort };
  body?.dispose();
  body = null;
  shell.update({ bar: { ...bar, menu: { open: !!view } }, sheet: view ? hostMenuSheet(input) : null });
  if (view) body = mountHostMenu(shell.sheetBody, input, {
    onSettings: () => finish('settings'),
    onEndGameAsk: () => { report('ask'); show('confirm'); },
  });
}

show(params.get('view') ?? 'menu');
