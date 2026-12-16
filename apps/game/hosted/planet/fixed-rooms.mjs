// Optional pictures for the two fixed rooms. The original mounts still own all
// layout, controls and fallback art. No game controller or command goes to 3D.
import {roomArtFor} from './room-scene-input.mjs';

const validSeat = seat => typeof seat === 'string' && /^seat-[1-9]$/.test(seat);
const validPerson = person => validSeat(person?.seat) && typeof person.character === 'string' && /^c[1-9]$/.test(person.character);
const currentArt = versions => roomArtFor(versions) === 'room-views-1.1.0';

export function jailView({room, status, self, people, lighting, versions}) {
  if (room !== 'jail' || status !== 'live' || !validSeat(self) || !currentArt(versions)) return null;
  if (!Array.isArray(people) || !people.every(p => validPerson(p) && /^J[1-5]$/.test(p.slot))) return null;
  const cast = people.map(({seat, character, slot, health}) => ({seat, character, slot, health}));
  return {people:cast, self, lighting};
}

// Called only after talkCapsuleView verifies this phone, its clock and the live pair.
// Neither the drawing nor the motion generator receives the talk ID or phase.
export function privateView({viewer, pair, versions, status}) {
  if (status !== 'live' || !currentArt(versions) || !Array.isArray(pair) || pair.length !== 2 ||
      !pair.every(validPerson) || pair[0].seat === pair[1].seat || !pair.some(p => p.seat === viewer)) return null;
  return {pair:pair.map(({seat, character}) => ({seat, character})), self:viewer, lighting:'lit'};
}

async function loadFactory(kind) {
  if (kind === 'jail') {
    return (await import('../../../../design/phone-ui/components/jail-room3d/jail-room3d.mjs')).createJailRoom3d;
  }
  return (await import('../../../../design/phone-ui/components/private-room3d/private-room3d.mjs')).createPrivateRoom3d;
}

// One lifetime per original scene or talk. Only the latest projection may
// publish a canvas, including after a delayed import, texture decode or resize.
export function fixedRoomLayer(kind, load = loadFactory) {
  let active;
  function retire(entry) {
    entry.canvas.remove();
    entry.room?.dispose();
    entry.room = null;
  }
  function clear() {
    const old = active;
    active = null;
    if (old) retire(old);
  }
  function fail(entry) {
    if (active !== entry || entry.failed) return;
    // Do not repeatedly create contexts during the same failed mount.
    entry.failed = true;
    retire(entry);
  }
  function current(entry) {
    return active === entry && !entry.failed && entry.host.isConnected &&
      entry.host.ownerDocument.visibilityState === 'visible';
  }
  async function paint(entry) {
    if (entry.busy || entry.failed) return;
    entry.busy = true;
    try {
      if (!entry.room) {
        const create = await load(kind);
        if (!current(entry)) return;
        entry.reduced = entry.next.reduced;
        const room = await create({canvas:entry.canvas, versions:entry.versions,
          reducedMotion:entry.reduced, onLost:() => fail(entry)});
        if (!current(entry)) { room.dispose(); return; }
        entry.room = room;
      }
      while (current(entry) && entry.painted !== entry.next) {
        const frame = entry.next;
        if (entry.content !== frame.content) {
          await entry.room.update(frame.view);
          if (!current(entry)) return;
          entry.content = frame.content;
          if (frame !== entry.next) continue;
        }
        if (entry.reduced !== frame.reduced) {
          entry.room.setReducedMotion(frame.reduced);
          entry.reduced = frame.reduced;
        }
        const drawn = entry.room.render(frame.size);
        if (!current(entry)) return;
        // A no-op is legal after a previous paint at the same size.
        if (!drawn && !entry.painted) return fail(entry);
        entry.painted = frame;
        if (entry.canvas.parentNode !== entry.host) entry.host.append(entry.canvas);
      }
    } catch { fail(entry); }
    finally { entry.busy = false; }
  }
  function sync(host, input) {
    const view = kind === 'jail' ? jailView(input) : privateView(input);
    const {size:{width, height}, reducedMotion:reduced, versions} = input;
    if (!view || !(width > 0 && height > 0) || !host.isConnected ||
        host.ownerDocument.visibilityState !== 'visible') return clear();
    if (active && (active.host !== host || active.next.view.self !== view.self)) clear();
    const dpr = Math.min(2, host.ownerDocument.defaultView.devicePixelRatio || 1);
    const content = JSON.stringify(view);
    if (!active) {
      const canvas = host.ownerDocument.createElement('canvas');
      canvas.dataset.planetRoom3d = kind;
      canvas.setAttribute('aria-hidden', 'true');
      Object.assign(canvas.style, {position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none'});
      active = {host, canvas, versions, reduced};
    }
    if (active.failed) return;
    // Keep the canonical label and controls above the picture. While targeting,
    // the original position buttons and their labels must remain visible too.
    active.canvas.style.zIndex = input.targets ? '3000' : '3170';
    const last = active.next;
    if (last && last.content === content && last.reduced === reduced &&
        last.size.width === width && last.size.height === height && last.size.dpr === dpr) return;
    if (last && last.content !== content) active.canvas.remove();
    active.next = {view, content, reduced, size:{width, height, dpr}};
    void paint(active);
  }
  function hold() {
    // At Talk zero keep exactly the last visible frame, without a moving
    // partner or a late load. The containing capsule still owns concealment.
    const entry = active;
    if (!entry?.canvas.isConnected) return clear();
    const still = entry.canvas.cloneNode(false);
    try {
      still.getContext('2d').drawImage(entry.canvas, 0, 0);
      entry.canvas.replaceWith(still);
    } catch { return clear(); }
    clear();
    active = {canvas:still, host:entry.host, failed:true, next:entry.next};
  }
  return {sync, clear, hold};
}
