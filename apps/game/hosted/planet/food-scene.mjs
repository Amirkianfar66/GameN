// #231's layer order/compositor, using named baked operators and a still back.
// A pose is presentation data. This module runs no rules, clock, RNG or fixtures.
import {BLADE, BOX, CARRIAGE, CRATE, stopX} from './food-geometry.mjs';
import * as M from './food-machine.mjs';

export const foodRestPose = () => ({
 panel: {at: 0, blade: BLADE.locked, wheel: 0, drum: 0, lit: 0},
 crate: {x: stopX(0), y: 658, tilt: 0, hooked: true}, hookY: null, slack: 0,
 cab: {lamp: false, key: false, cut: false, buffer: 0},
 console: {lamp: false, key: false, locked: true, near: 0},
 platform: {drop: 0, clamp: false, lamp: false}, alive: {winch: true, panel: true},
 wrecks: [], effects: [], line: null, dim: 0,
});
const attribute = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const picture = url => url ? `<image href="${attribute(url)}" x="0" y="0" width="1024" height="768"/>` : '';

function drawHoist(cv, pose, px) {
 const pivot = [px, CARRIAGE.pivot], c = pose.crate;
 if (c?.hooked) {
  const eye = [c.x + Math.sin(c.tilt) * (CRATE / 2 + 6), c.y - Math.cos(c.tilt) * (CRATE / 2 + 6)];
  M.cable(cv, pivot, [eye[0] + Math.sin(c.tilt) * 34, eye[1] - Math.cos(c.tilt) * 34], {slack: pose.slack});
  M.hook(cv, eye[0], eye[1], {engaged: true, tilt: c.tilt});
 } else {
  const hy = pose.hookY ?? 300;
  M.cable(cv, pivot, [px, hy - 34]); M.hook(cv, px, hy, {engaged: false});
 }
}

function drawEffects(cv, effects) {
 for (const e of effects) {
  if (e.kind === 'letters') M.letters(cv, e.text, e.at, e);
  else if (e.kind === 'burst') M.burst(cv, e.at, e.r, e.t, e);
  else if (e.kind === 'speed') M.speed(cv, e.at, e.dir, e);
  else if (e.kind === 'clunk') M.clunk(cv, e.at, e.dir, e.t);
  else if (e.kind === 'brake') M.brake(cv, e.at);
  else if (e.kind === 'warn') M.warnMark(cv, e.at, e.t ?? 1);
 }
}

// Both the still and the live scene use these painters in the same depth order.
// Each key lists the inputs to its painter, including late arrivals from the asset catalogue.
function drawParts(pose, assets, characters, part) {
 const px = stopX(pose.panel.at), c = pose.crate, p = pose.platform;
 const winch = assets?.operator('winch', characters.winch, !pose.alive.winch);
 const panel = assets?.operator('panel', characters.panel, !pose.alive.panel);
 part('festoon', px, cv => M.festoon(cv, px));
 part('platform', p, cv => M.platform(cv, {drop: p.drop, clamp: p.clamp, lampLit: p.lamp, part: 'base'}));
 part('cab-back', null, M.cabBack);
 part('winch-operator', winch, cv => cv.raw(picture(winch)));
 part('cab-front', pose.cab, cv => M.cabFront(cv, {cut: pose.cab.cut, lampLit: pose.cab.lamp, key: pose.cab.key, buffer: pose.cab.buffer}));
 part('panel-operator', panel, cv => cv.raw(picture(panel)));
 part('console', pose.console, cv => M.consoleFront(cv, {lampLit: pose.console.lamp, key: pose.console.key, locked: pose.console.locked, near: pose.console.near}));
 part('stops', pose.panel.lit, cv => M.stopPlates(cv, {lit: pose.panel.lit}));
 part('carriage', pose.panel, cv => M.carriage(cv, px, pose.panel));
 part('hoist', [px, c?.hooked ? c : null, pose.hookY, pose.slack], cv => drawHoist(cv, pose, px));
 part('guide', pose.line, cv => { if (pose.line) M.dropLine(cv, pose.line.from, pose.line.to, {tone: pose.line.tone, t: pose.line.t ?? 1}); });
 part('wrecks', pose.wrecks, cv => {
  for (const w of pose.wrecks ?? []) {
   if (w.whole) M.crate(cv, w.x, w.y, {tilt: w.tilt});
   else M.wreck(cv, w.x, w.y, {seed: w.seed, flip: w.flip, compact: w.on === 'console'});
  }
 });
 part('crate', c, cv => { if (c) M.crate(cv, c.x, c.y, {tilt: c.tilt}); });
 part('jaws', [p.drop, p.clamp], cv => M.platform(cv, {drop: p.drop, clamp: p.clamp, part: 'jaws'}));
 part('effects', pose.effects, cv => drawEffects(cv, pose.effects));
 part('dim', pose.dim, cv => {
  if (pose.dim > 0) cv.raw(`<rect width="${BOX[0]}" height="${BOX[1]}" fill="#10141C" opacity="${(pose.dim * 0.55).toFixed(3)}"/>`);
 });
}

/** Every asset URL comes from the uniformly loaded, named Food catalogue. */
export function foodSceneSvg(pose, {assets = null, characters = {}, prefix = 'food-scene', crop = [16, 40, 992, 696]} = {}) {
 if (!/^[a-z][a-z0-9-]*$/.test(prefix)) throw TypeError('A scene needs a local drawing prefix');
 const cv = M.inkCanvas(prefix);
 drawParts(pose, assets, characters, (_name, _key, draw) => draw(cv));
 const [vx, vy, vw, vh] = crop;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" aria-hidden="true"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#10141C"/>${picture(assets?.back)}<defs>${cv.defs()}</defs>${cv.layer('body')}</svg>`;
}

/** Mount once per Task. A moving crate never detaches the room or either operator. */
export function mountFoodScene(art, {assets, prefix = 'food-native', crop}) {
 const svgNode = tag => art.ownerDocument.createElementNS('http://www.w3.org/2000/svg', tag);
 const svg = svgNode('svg'), back = svgNode('g'), layers = new Map();
 svg.setAttribute('viewBox', crop.join(' '));
 svg.setAttribute('aria-hidden', 'true');
 const [x, y, width, height] = crop;
 back.innerHTML = `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#10141C"/>`;
 svg.append(back);
 art.append(svg);
 let previousBackground;
 function updatePart(name, inputs, draw) {
  let layer = layers.get(name);
  const key = typeof inputs === 'object' ? JSON.stringify(inputs) : inputs;
  if (layer && layer.key === key) return;
  if (!layer) {
   const node = svgNode('g');
   node.setAttribute('data-food-piece', name);
   svg.append(node);
   layer = {node, key};
   layers.set(name, layer);
  }
  const cv = M.inkCanvas(`${prefix}-${name}`);
  draw(cv);
  const body = cv.layer('body');
  layer.node.innerHTML = body ? `<defs>${cv.defs()}</defs>${body}` : '';
  layer.key = key;
 }
 return (pose, characters) => {
  const background = assets?.back;
  if (background !== previousBackground) {
   back.querySelector('image')?.remove();
   if (background) back.insertAdjacentHTML('beforeend', picture(background));
   previousBackground = background;
  }
  drawParts(pose, assets, characters, updatePart);
 };
}
