import {PAINTED_RELEASE} from '../../../../design/phone-ui/components/room-scene/painted.mjs';

/** CSS backgrounds and masks do not send image errors to their element. Check only the public
 * pictures the mounted scene has actually selected, using the browser's image cache. A failed
 * mask, foreground or plate invokes the scene's own accessible “Room picture unavailable” state. */
export function createRoomPictureCheck(win) {
  let active = null;
  function clear() { active = null; }
  function inspect(scene, input) {
    if (input.roomArt !== PAINTED_RELEASE || input.status === 'concealed' || !input.artReady ||
        scene.element.ownerDocument.documentElement.dataset.artSettled !== 'true') {
      clear(); return;
    }
    const view = scene.layout().frame.view;
    if (!view) { clear(); return; }
    const key = [input.room, view, input.size.width, input.size.height, input.lighting].join('/');
    if (active?.scene === scene && active.key === key) {
      if (active.failed && !scene.element.hasAttribute('data-unavailable')) scene.update({artReady:false});
      return;
    }
    const check = active = {scene, key, failed:false};
    if (scene.element.hasAttribute('data-unavailable')) scene.update({artReady:true});
    const styles = win.getComputedStyle(scene.element);
    const properties = new Set();
    for (const layer of scene.element.querySelectorAll('.ms-rs-art, .ms-rs-sky')) {
      const images = layer.style.backgroundImage + ' ' + (layer.style.maskImage || layer.style.webkitMaskImage || '');
      for (const [, property] of images.matchAll(/var\((--rv-[\w-]+)\)/g)) properties.add(property);
    }
    function unavailable() {
      if (active !== check || check.failed) return;
      check.failed = true;
      scene.update({artReady:false});
    }
    for (const property of properties) {
      const value = styles.getPropertyValue(property).trim();
      const match = /^url\((?:"([^"]+)"|'([^']+)'|([^()\s]+))\)$/.exec(value);
      const href = match?.[1] ?? match?.[2] ?? match?.[3];
      const url = href && URL.canParse(href, win.location.href) ? new URL(href, win.location.href) : null;
      if (!url || url.origin !== win.location.origin || url.search || url.hash ||
          !/^\/art\/room-views-1\.1\.0\/room-[ab]\/[a-e]\/[\w.-]+\.webp$/.test(url.pathname)) {
        unavailable(); return;
      }
      const image = new win.Image();
      image.src = url.href;
      image.decode().catch(unavailable);
    }
  }
  return {inspect, clear};
}
