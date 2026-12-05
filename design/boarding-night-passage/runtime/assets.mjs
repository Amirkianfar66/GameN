import {CREW, validateCrew} from '../source/scene.mjs';
import {cabinPose, tintedLayer} from '../source/lighting.mjs';
import {EYELIDS, MEDIA_DIRECTORY, WALK_ATLAS} from './media-spec.mjs';

export function publicCast(roster) {
  if (!Array.isArray(roster) || roster.length < 7 || roster.length > 9) {
    throw new TypeError('Boarding needs a complete public seat list.');
  }
  const names = new Array(roster.length);
  for (const entry of roster) {
    const seat = entry?.seat;
    const character = entry?.character;
    if (!Number.isInteger(seat) || seat < 1 || seat > names.length || names[seat - 1]
        || typeof character !== 'string' || !/^c[1-9]$/.test(character)) {
      throw new TypeError('Invalid public boarding seat or character.');
    }
    names[seat - 1] = CREW[Number(character.slice(1)) - 1];
  }
  validateCrew(names);
  return names;
}

function walkSize(distanceFromCamera) {
  if (distanceFromCamera < 2) return 'near';
  if (distanceFromCamera < 5) return 'middle';
  return 'far';
}

export function loadBoardingArt(doc, names) {
  const base = new URL('/' + MEDIA_DIRECTORY + '/', doc.location.href);
  const crew = Object.fromEntries(names.map(name => [name, {}]));
  const art = {atlas: WALK_ATLAS, crew};
  const shots = new Set();
  const canvases = new Set();
  const pending = new Set();
  let disposed = false;
  let revision = 0;

  function canvasFor(width, height) {
    const canvas = doc.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvases.add(canvas);
    return canvas;
  }

  function load(path, apply, priority = 'auto') {
    return new Promise(resolve => {
      const image = new doc.defaultView.Image();
      image.decoding = 'async';
      image.fetchPriority = priority;
      let done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        pending.delete(cancel);
        image.onload = image.onerror = null;
        if (ok && !disposed) {
          try {
            apply(image);
            revision++;
          } catch {
            ok = false;
          }
        }
        resolve(ok && !disposed);
      }
      function cancel() {
        finish(false);
        image.removeAttribute('src');
      }
      pending.add(cancel);
      image.onload = async () => {
        try {
          if (typeof image.decode === 'function') await image.decode();
          finish(true);
        } catch {
          finish(false);
        }
      };
      image.onerror = () => finish(false);
      image.src = new URL(path, base).href;
    });
  }

  function background(id, priority) {
    return load(id + '.webp', image => { art[id] = image; }, priority);
  }

  const berth = background('berth', 'high');
  const walks = names.map((name, seat) => {
    const size = walkSize(names.length - 1 - seat);
    return load('crew/' + name + '/walk-' + size + '.webp', image => { crew[name].walk = image; });
  });
  const ramp = background('threshold');
  const sill = background('sill');
  const boot = load('boot.webp', image => {
    art.farBoot = tintedLayer(canvasFor, image, '#16212a', .41);
    art.boot = image;
  });
  const first = names[0];
  const portrait = load('crew/' + first + '/portrait.webp', image => { crew[first].portrait = image; });
  const blink = EYELIDS[first] && load('crew/' + first + '/eyelids.webp', image => {
    crew[first].eyes = EYELIDS[first];
    crew[first].blink = image;
  });
  const cabin = background('cabin');
  const poses = names.map(name => load('crew/' + name + '/aboard.webp', image => {
    Object.assign(crew[name], cabinPose(canvasFor, image));
  }));
  function shot(name, dependencies) {
    return Promise.all(dependencies).then(results => {
      const complete = !disposed && results.every(Boolean);
      if (complete) {
        shots.add(name);
        revision++;
      }
      return complete;
    });
  }
  const groups = [
    shot('exterior', [berth, ...walks]),
    shot('gangway', [ramp, ...walks]),
    shot('step', [sill, boot]),
    shot('glance', [portrait]),
    shot('cabin', [cabin, berth, ...poses]),
  ];
  if (blink) groups.push(blink);
  return {
    art, shots,
    get revision() { return revision; },
    ready: Promise.all(groups).then(results => !disposed && results.every(Boolean)),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const cancel of pending) cancel();
      for (const canvas of canvases) { canvas.width = canvas.height = 1; }
      canvases.clear();
      shots.clear();
      for (const key of Object.keys(crew)) delete crew[key];
      for (const key of Object.keys(art)) delete art[key];
    },
  };
}
