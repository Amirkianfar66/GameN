// The entry module can fail to download before it can attach its own retry.
(() => {
  function showModuleFailure() {
    const screen = document.querySelector('#planet-root > [data-entry-connection]');
    if (!screen) return;
    const retry = screen.querySelector('[data-entry-reconnect]');
    if (!retry || screen.dataset.entryState === 'failed') return;

    const restoring = screen.dataset.entryState === 'reconnecting';
    screen.dataset.entryState = 'failed';
    retry.addEventListener('click', () => {
      let hasSavedRoom = restoring;
      try { hasSavedRoom ||= sessionStorage.getItem('mothership:planet:resume') !== null; } catch {}
      screen.dataset.entryState = hasSavedRoom ? 'reconnecting' : 'connecting';
      location.reload();
    }, {once: true});
  }
  window.addEventListener('error', event => {
    const module = event.target;
    if (!(module instanceof HTMLScriptElement) || module.type !== 'module' ||
        !module.src || new URL(module.src).origin !== location.origin ||
        module.src.endsWith('/@vite/client')) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', showModuleFailure, {once: true});
    } else {
      showModuleFailure();
    }
  }, true);
})();
