// The playing host's shortcut from ⋮ (#371). Frontend supplies the verified host's
// current abort offer and owns navigation, receipts and the lifetime of the sheet.
import { createKit } from '../kit/kit.mjs';

export const HOST_MENU_SHEET_ID = 'host-menu';
export const END_GAME_SHEET_ID = 'host-end-game';

const END_GAME = 'End Game';

function viewOf({ view = 'menu' }) {
  if (view !== 'menu' && view !== 'confirm') throw new TypeError('Host menu view must be menu or confirm');
  return view;
}

/** Pass this frame directly to the phone shell. Only its final abort action is a command. */
export function hostMenuSheet(input = {}) {
  if (viewOf(input) === 'menu') return { id: HOST_MENU_SHEET_ID, title: 'Game menu', close: true };

  const { abort } = input;
  return {
    id: END_GAME_SHEET_ID,
    title: 'End game for everyone?',
    sub: 'This match will end without a winner.',
    close: true,
    actions: [
      { id: 'keep', label: 'Keep Playing', kind: 'secondary', local: true },
      { id: 'abort', label: END_GAME, kind: 'warn', enabled: abort?.enabled === true,
        busy: abort?.busy === true, reason: abort?.reason ?? null },
    ],
  };
}

/** Mount in shell.sheetBody. Both menu rows report local navigation intents. */
export function mountHostMenu(host, input = {}, { onSettings, onEndGameAsk } = {}) {
  const kit = createKit(host.ownerDocument);
  const element = kit.h('div', 'ms-host-menu ms-kit');
  const settings = kit.row({ title: 'Settings', icon: 'settings', chevron: true, intent: 'host-settings' });
  const ask = kit.row({ title: END_GAME, icon: 'warning', chevron: true, intent: 'host-end-game-ask' });
  const list = kit.list(settings, ask);
  const note = kit.errorNote('');
  let state = {}, disposed = false;

  function update(next = {}) {
    if (disposed) return;
    state = { ...state, ...next };
    const { abort } = state;
    let content = list;
    if (viewOf(state) === 'confirm') {
      content = null;
      if (abort?.reason && !abort.enabled && !abort.busy) {
        kit.text(note.lastElementChild, abort.reason);
        content = note;
      }
    }
    if (content !== element.firstChild) element.replaceChildren(...(content ? [content] : []));
  }

  function onClick(event) {
    if (settings.contains(event.target)) onSettings?.();
    else if (ask.contains(event.target)) onEndGameAsk?.();
  }

  update(input);
  element.addEventListener('click', onClick);
  host.append(element);
  return {
    element, update,
    dispose() {
      disposed = true;
      element.removeEventListener('click', onClick);
      element.remove();
    },
  };
}
