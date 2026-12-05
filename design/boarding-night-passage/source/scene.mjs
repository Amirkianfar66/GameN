// Shared render for the phone master, public cast variants and still treatment.
export const WIDTH = 864;
export const HEIGHT = 1536;
export const DURATION = 10;
export const CREW = ['vega', 'rigel', 'lyra', 'atlas', 'orion', 'nova', 'juno', 'mira', 'echo'];
const W = WIDTH, H = HEIGHT, TAU = Math.PI * 2;
const saturate = x => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = saturate((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const noise = i => { const n = Math.sin(i * 78.233 + 5.16) * 43758.5453; return n - Math.floor(n); };
export function validateCrew(crew) {
  if (!Array.isArray(crew) || crew.length < 7 || crew.length > 9 || new Set(crew).size !== crew.length || crew.some(id => !CREW.includes(id))) {
    throw new Error('Provide seven, eight or nine distinct public crew characters in seat order.');
  }
}
function camera(g, zoom, focusX = .5, focusY = .5, offsetX = 0, offsetY = 0) {
  g.translate(W * (.5 + offsetX), H * (.5 + offsetY));
  g.scale(zoom, zoom);
  g.translate(-W * focusX, -H * focusY);
}
function cover(g, art, x = 0, y = 0, w = W, h = H, ax = .5, ay = .5) {
  const scale = Math.max(w / art.width, h / art.height);
  const dw = art.width * scale, dh = art.height * scale;
  g.drawImage(art, x + (w - dw) * ax, y + (h - dh) * ay, dw, dh);
}
function light(g, x, y, rx, ry, rgb, a, op = 'screen') {
  if (a <= .001 || rx < .1 || ry < .1) return;
  g.save(); g.globalCompositeOperation = op; g.translate(x, y); g.scale(rx, ry);
  const p = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  p.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  p.addColorStop(.4, 'rgba(' + rgb + ',' + a * .55 + ')');
  p.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = p;
  g.fillRect(-1, -1, 2, 2); g.restore();
}
function motes(g, t, outside, gain = 1) {
  const count = outside ? 46 : 18;
  g.save(); g.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const n = noise(10 + i), q = noise(157 + i);
    const p = (n + t * (outside ? .12 : .031) * (.4 + q)) % 1;
    const x = (noise(274 + i) + .021 * Math.sin(TAU * p + i) + (outside ? -.036 : .015) * p) * W;
    const y = (.06 + p * .91) * H, a = .17 * gain * q * Math.sin(Math.PI * p) ** 2;
    g.strokeStyle = 'rgba(255,215,166,' + a + ')'; g.lineWidth = .55 + 1.15 * q;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (outside ? -1.9 : .65) * q, y + (outside ? 11 : 1.6) * q); g.stroke();
  }
  g.restore();
}
function paintWalker(g, a, who, x, y, bodyHeight, time, seed, opacity = 1) {
  const atlas = a.atlas, pic = a.crew[who].walk;
  const phase = time * (.95 + .10 * noise(seed + 12)) / atlas.cycleSeconds + noise(seed + 55);
  const frame = Math.floor((phase - Math.floor(phase)) * atlas.frames);
  const mul = bodyHeight / atlas.bodyPixels;
  const sourceWidth = pic.width / atlas.columns;
  const sourceHeight = pic.height / (atlas.frames / atlas.columns);
  const sx = (frame % atlas.columns) * sourceWidth, sy = Math.floor(frame / atlas.columns) * sourceHeight;
  const anchorX = atlas.anchorX ?? atlas.width / 2;
  g.save(); g.globalAlpha *= opacity;
  g.drawImage(pic, sx, sy, sourceWidth, sourceHeight,
    x - anchorX * mul, y - atlas.footY * mul, atlas.width * mul, atlas.height * mul);
  g.restore();
}
function water(g, t) {
  g.save();
  for (let i = 0; i < 24; i++) {
    const depth = noise(i + 22), y = (.571 + depth * .281) * H;
    const x = (.30 + noise(i + 90) * .54) * W;
    const len = 2 + depth * 14 + 4 * Math.sin(t * 3 + i);
    g.strokeStyle = 'rgba(255,204,145,' + (.016 + .044 * (.5 + .5 * Math.sin(t * 2.8 + i * 1.9))) + ')';
    g.lineWidth = .65 + depth * .45; g.beginPath(); g.moveTo(x - len, y); g.lineTo(x + len, y); g.stroke();
  }
  g.restore();
}
function exterior(g, a, crew, t) {
  const u = smooth(0, 2.25, t);
  g.save(); camera(g, 1.009 + .085 * u, .501 - .017 * u, .499 - .020 * u);
  cover(g, a.berth);
  light(g, .429 * W, .414 * H, 36, 44, '255,160,63', .10 + .03 * Math.sin(t * 2.6));
  light(g, .209 * W, .458 * H, 17, 16, '90,205,186', .09 + .055 * Math.sin(t * 2.25));
  // The moving reflection from the quay passes over the metal and the wet apron.
  g.save(); g.beginPath();
  for (const [i, pt] of [[.06,.256],[.26,.24],[.53,.29],[.77,.27],[.78,.321],[.62,.358],[.978,.466],[.993,.49],[.89,.496],[.52,.451],[.24,.434],[.214,.476],[.064,.455],[.03,.410]].entries()) {
    if (i===0) g.moveTo(pt[0]*W,pt[1]*H); else g.lineTo(pt[0]*W,pt[1]*H);
  }
  g.closePath(); g.clip();
  light(g,(.03+.53*u)*W,.365*H,.205*W,.13*H,'36,43,61',.22,'multiply'); g.restore();
  for (let i = 0; i < crew.length; i++) {
    const p = .86 - i * .081 + t * .087;
    if (p > 1.034) continue;
    const lane = (i % 2 ? .004 : -.004) * (1.1 - p);
    const x = (.063 + .363 * p + lane) * W, y = (.617 - .193 * p + lane * .30) * H;
    paintWalker(g, a, crew[i], x, y, (.049 - .021 * p) * H, t, i, 1 - smooth(1.0, 1.034, p));
  }
  water(g, t); motes(g, t, true, .78);
  const beamX = (-.15 + u * .085) * W;
  light(g, beamX, .17 * H, 150, 490, '7,13,16', .26, 'multiply');
  g.restore();
}
function gangway(g, a, crew, t) {
  const u = smooth(0, 2.55, t);
  g.save(); camera(g, 1.020 + .239 * u, .501 + .004 * u, .496 - .075 * u);
  cover(g, a.threshold);
  const lane = [-.67, .57, -.52, .78, -.86, .30, -.30, .67, -.50];
  const count = crew.length;
  for (let i = 0; i < count; i++) {
    // The camera is behind the procession. Each pair reaches the sill at its own pace.
    const fromBack = count - 1 - i;
    const worldZ = 2.69 + fromBack * .66 + (i % 2 ? .14 : 0) + t * 1.38 * (.95 + .10 * noise(i + 12));
    const cameraZ = .66 * u, z = (worldZ - cameraZ) * 7.7 / (7.7 - cameraZ);
    const inside = smooth(7.7, 9.5, worldZ);
    const x = (.512 + lane[i] * 1.01 / z + (i % 2 ? .045 : -.050) * inside) * W;
    const y = (.276 + 1.14 / z) * H;
    const h = (1.58 + (noise(i + 7) - .5) * .09) * H / z;
    const alpha = 1 - smooth(9.70, 10.74, worldZ);
    if (alpha <= 0) continue;
    g.save();
    if (worldZ > 7.7) {
      // Through the sill, the outside walls can never show a passenger.
      g.beginPath(); g.rect(.303 * W, .214 * H, .405 * W, .23 * H); g.clip();
    }
    light(g, x, y + 2, h * .16, h * .025, '23,21,24', .38 * alpha, 'multiply');
    g.save(); g.translate(x, y); g.scale(1,-.14);
    paintWalker(g,a,crew[i],0,0,h,t+2.20,i,.087*alpha); g.restore();
    paintWalker(g, a, crew[i], x, y, h, t + 2.20, i, alpha);
    g.restore();
  }
  light(g, .52 * W, .272 * H, .16 * W, .105 * H, '255,174,88', .07 + .020 * Math.sin(t * 2.4));
  motes(g, t + 2.2, false, .78); g.restore();
}
function drawBoot(g, image, heelX, floorY, factor, tilt, useToe, lift, alpha = 1) {
  const width = W * factor, height = width * image.height / image.width;
  const anchor = useToe ? .902 : .111;
  g.save(); g.globalAlpha *= alpha;
  g.translate(heelX + (useToe ? (.902 - .111) * width : 0), floorY - lift);
  g.rotate(tilt);
  g.drawImage(image, -anchor * width, -.974 * height, width, height);
  g.restore();
}
function drops(g, t, x, y) {
  if (t <= 0 || t > .40) return;
  for (let i = 0; i < 14; i++) {
    const d = t * (1 + .21 * noise(i + 98));
    const px = x + d * (noise(i + 88) - .5) * 360, py = y - d * (25 + noise(i + 33) * 109) + 360 * d * d;
    if (py > y + 3) continue;
    light(g, px, py, 1.3, 1.9, '245,213,167', .64 * (1 - smooth(.21, .4, t)));
  }
}
function step(g, a, t) {
  const u = t / 1.27, track = smooth(.04, .98, u);
  g.save(); camera(g, 1.075, .484 + .028 * track, .494);
  cover(g, a.sill);
  const floor = H * .679;
  const farT = smooth(0, .48, u);
  const farX = lerp(.62, 1.30, farT) * W;
  light(g, farX + .16 * W, floor - .026 * H, W * .22, H * .016, '11,17,21', .44, 'multiply');
  drawBoot(g, a.farBoot, farX, floor - .030 * H, .67, .18 * Math.sin(Math.PI * farT), true, .051 * H * Math.sin(Math.PI * farT));
  const contact = .42, push = smooth(.63, .85, u), away = smooth(.83, 1, u);
  const forward = smooth(-.13, contact, u);
  const x = lerp(-.75, .263, forward) * W + away * .25 * W;
  const lift = (1 - forward) * H * .102 + away * H * .080;
  const angle = -.20 * (1 - smooth(.24, .54, u)) + .205 * push;
  light(g, x + W * .22, floor + 2, W * .265, H * (.012 + .011 * (1 - forward)),
    '11,15,19', .20 + .44 * forward, 'multiply');
  drawBoot(g, a.boot, x, floor, .80, angle, u >= .60, lift);
  drops(g, t - contact * 1.27, x + 7, floor);
  g.restore();
}
function glance(g, a, crew, t) {
  const id = crew[0], face = a.crew[id], u = smooth(0, 1.0, t);
  g.save(); camera(g, 1.035 + .057 * u, .50 - .008 * u, .50);
  cover(g, face.portrait, 0, 0, W, H, .5, .325);
  const blink = smooth(.43, .49, t) * (1 - smooth(.53, .62, t));
  if (blink > .001 && face.blink) {
    // A lid covers the pupil from above. The open and shut eyes never dissolve together.
    const s = Math.max(W / face.portrait.width, H / face.portrait.height);
    const w = face.portrait.width*s, h = face.portrait.height*s;
    g.save(); g.beginPath();
    for (const [nx,ny,nrx,nry] of face.eyes) {
      const x=(W-w)*.5+nx*w, y=(H-h)*.325+ny*h, rx=nrx*w, ry=nry*h;
      const edge=y-ry+2.05*ry*blink;
      g.moveTo(x-rx,y-ry); g.lineTo(x+rx,y-ry); g.lineTo(x+rx,edge);
      g.quadraticCurveTo(x,edge+.31*ry*Math.sin(Math.PI*blink),x-rx,edge); g.closePath();
    }
    g.clip(); cover(g,face.blink,0,0,W,H,.5,.325); g.restore();
  }
  light(g, W * (.12 + .14 * u), H * .34, W * .47, H * .40, '255,180,92', .08 * (1 - u));
  motes(g, t + 6, false, .31); g.restore();
}
const aperture = [[.323,.329],[.359,.307],[.656,.307],[.698,.330],[.701,.505],[.673,.537],[.359,.537],[.321,.504]];
function hatch(g, a, t) {
  const open = 1 - smooth(.06, .83, t);
  if (open <= .00005) return;
  g.save(); g.beginPath();
  aperture.forEach(([x, y], i) => { if (i) g.lineTo(x * W, y * H); else g.moveTo(x * W, y * H); });
  g.closePath(); g.clip();
  const x = .318 * W, y = .301 * H, w = .389 * W, h = .241 * H;
  // Looking out through the door shows only the opposite dock and the dusk sky.
  g.drawImage(a.berth, a.berth.width * .565, a.berth.height * .086, a.berth.width * .405, a.berth.height * .147, x, y, w, h);
  const joint = .510 * W, shift = .184 * W * open;
  g.save(); g.beginPath(); g.rect(x, y, joint - x - shift, h); g.clip(); cover(g, a.cabin, -shift, 0); g.restore();
  g.save(); g.beginPath(); g.rect(joint + shift, y, x + w - joint - shift, h); g.clip(); cover(g, a.cabin, shift, 0); g.restore();
  g.restore();
}
const positions = [
  [.145,.597,.266], [.375,.574,.249], [.721,.594,.264],
  [.234,.742,.353], [.546,.703,.329], [.833,.752,.358],
  [.170,.911,.436], [.439,.921,.454], [.750,.943,.471],
];
const layouts = { 7:[3,1,2,0,5,7,8], 8:[3,1,2,0,4,5,7,8], 9:[3,1,2,0,4,5,6,7,8] };
const poseHeight = {rigel:.89, juno:.81, nova:.97, atlas:1.02, echo:1.01};
function paintPerformance(g, image, w, h, offset) {
  // The head moves as one piece and the boots stay planted as the passenger settles.
  const head = .32, end = .81, bands = 12;
  const points = [0, head];
  for (let i=1; i<=bands; i++) points.push(lerp(head, end, i / bands));
  points.push(1);
  for (let i=0; i<points.length-1; i++) {
    const a=points[i], b=points[i+1], bleed=i===points.length-2 ? 0 : .45;
    const x = offset * (1-smooth(head,end,(a+b)/2));
    g.drawImage(image, 0, a*image.height, image.width, (b-a)*image.height+bleed*image.height/h,
      -w/2+x, -h+a*h, w, (b-a)*h+bleed);
  }
}
function cabin(g, a, crew, t) {
  const travel = smooth(0, 1.90, t), lights = smooth(.78, 1.95, t);
  const impact = t > .80 ? Math.sin((t - .80) * 43) * Math.exp(-19 * (t - .80)) * 2 : 0;
  g.save(); camera(g, lerp(1.205, 1.012, travel), .5, lerp(.451, .499, travel), 0, impact / H);
  cover(g, a.cabin); hatch(g, a, t);
  if (t < 1.15) { g.fillStyle = 'rgba(12,21,31,' + (.20 * (1 - smooth(.57, 1.15, t))) + ')'; g.fillRect(0, 0, W, H); }
  const slots = layouts[crew.length];
  const people = crew.map((who, i) => {
    const [nx, ny, nh] = positions[slots[i]];
    const depth = smooth(.56, .94, ny);
    return { who, i, depth, x:(.5 + (nx - .5) * (1 + .12 * depth * (1 - travel))) * W,
      y:(ny + .034 * depth * (1 - travel)) * H, h:nh * H * (poseHeight[who] || 1) * (1 + .053 * depth * (1 - travel)) };
  }).sort((p,q)=>p.y-q.y);
  for (const p of people) {
    const w = p.h * .13;
    light(g, p.x + w * .13, p.y, w, w * .26, '12,15,20', .65, 'multiply');
    const img = a.crew[p.who].standing, sw = p.h * img.width / img.height;
    g.save(); g.transform(1,0,(.50-p.x/W)*.52,-.145,p.x,p.y); g.globalAlpha=.35;
    g.drawImage(a.crew[p.who].silhouette,-sw/2,-p.h,sw,p.h); g.restore();
    g.save(); g.translate(p.x, p.y); g.scale(1, -.21); g.globalAlpha = .055;
    g.drawImage(img, -sw / 2, -p.h, sw, p.h); g.restore();
  }
  for (const p of people) {
    const img = a.crew[p.who].standing, shade = a.crew[p.who].shade;
    const w = p.h * img.width / img.height, seed = noise(p.i + 2);
    // Each person takes their weight independently. The planted boots are the pivot.
    const shift = p.h * ((.0030 + .0035 * p.depth) * Math.sin(t * (1.2 + seed) + TAU * seed)
      + (p.i % 2 ? -.014 : .012) * (1 - smooth(.12 + .1 * seed, .92 + seed * .34, t))
      + (p.i % 2 ? .01 : -.014) * Math.sin(Math.PI * smooth(.77+seed*.12,1.66+seed*.13,t)));
    g.save(); g.translate(p.x, p.y);
    paintPerformance(g, img, w, p.h, shift);
    const wake = smooth(.55 + .52 * p.depth + seed * .12, 1.50 + .45 * p.depth, t);
    g.globalAlpha = (.18 + .21 * (1 - wake)) * (.88 + .12 * seed);
    paintPerformance(g, shade, w, p.h, shift); g.restore();
  }
  const lock = smooth(.81, 1.08, t);
  light(g, .235 * W, .35 * H, 33, 54, '255,172,80', .12 + .12 * lights);
  light(g, .777 * W, .35 * H, 30, 52, '255,181,96', .10 + .11 * lights);
  light(g, .505 * W, .191 * H, W * .14, H * .056, '255,179,93', .16 * lights);
  light(g, .505 * W, .532 * H, W * .13, H * .018, '239,161,78', .11 * lock);
  motes(g, t + 10, false, .65);
  g.restore();
}
export function boardingSampleTime(seconds, reducedMotion = false) {
  const t = Math.max(0, Math.min(DURATION - 1 / 1000, seconds));
  if (!reducedMotion) return t;
  if (t < 2.25) return .95;
  if (t < 5.75) return 3.28;
  if (t < 7.3) return 6.46;
  return 9.65;
}

export function boardingShotAt(t) {
  if (t < 2.25) return 'exterior';
  if (t < 4.82) return 'gangway';
  if (t < 6.09) return 'step';
  if (t < 7.10) return 'glance';
  return 'cabin';
}

export function paintBoarding(g, a, crew, seconds, { reducedMotion = false } = {}) {
  const t = boardingSampleTime(seconds, reducedMotion);
  const shot = boardingShotAt(t);
  g.save(); g.fillStyle = '#0c1115'; g.fillRect(0, 0, W, H);
  if (shot === 'exterior') exterior(g, a, crew, t);
  else if (shot === 'gangway') gangway(g, a, crew, t - 2.25);
  else if (shot === 'step') step(g, a, t - 4.82);
  else if (shot === 'glance') glance(g, a, crew, t - 6.09);
  else cabin(g, a, crew, t - 7.10);
  g.restore();
}
