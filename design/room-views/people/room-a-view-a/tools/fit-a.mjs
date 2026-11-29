// Room A view A: where a point of the painting is for a person, in that person's own frame (drawing units: X to the
// person's right, Y up from the deck, Z the way they face). A painted point is a line of sight, so a height above
// the deck (m) or a depth along the camera's line (m) picks the place on it.
// Usage: node fit-a.mjs <spot x,z> <faces deg> <painting x,y> <up=metres | depth=metres> [...more "x,y" "up=…" pairs]
// Also prints where a body-frame point shows in the painting:  node fit-a.mjs <spot> <faces> at=X,Y,Z
const CAM = {at: [-1.04, 1.68], eye: 1.6, yaw: 126.4, f: 610.2, cx: 512, hy: 714}, U = 239.7 / 1.72;
const rad = d => (d * Math.PI) / 180, r1 = n => Math.round(n * 10) / 10, r3 = n => Math.round(n * 1000) / 1000;
const fwd = [Math.sin(rad(CAM.yaw)), Math.cos(rad(CAM.yaw))], right = [fwd[1], -fwd[0]];
const [spotArg, facesArg, ...rest] = process.argv.slice(2);
const spot = spotArg.split(',').map(Number), faces = Number(facesArg);
const ahead = [Math.sin(rad(faces)), Math.cos(rad(faces))], side = [Math.sin(rad(faces + 90)), Math.cos(rad(faces + 90))];
/** A painted point with a height or a depth: the room point [x, up, z]. */
export function roomOf([px, py], {up = null, depth = null}) {
  const across = (px - CAM.cx) / CAM.f, down = (py - CAM.hy) / CAM.f;
  const d = depth ?? (CAM.eye - up) / down, l = across * d;
  return [CAM.at[0] + fwd[0] * d + right[0] * l, CAM.eye - down * d, CAM.at[1] + fwd[1] * d + right[1] * l, d];
}
/** A room point in the person's frame, drawing units. */
export const inFrame = ([x, y, z]) => { const dx = x - spot[0], dz = z - spot[1]; return [(dx * side[0] + dz * side[1]) * U, y * U, (dx * ahead[0] + dz * ahead[1]) * U]; };
/** A body-frame point in the painting. */
export function painted([X, Y, Z]) {
  const x = spot[0] + (side[0] * X + ahead[0] * Z) / U, z = spot[1] + (side[1] * X + ahead[1] * Z) / U, y = Y / U;
  const dx = x - CAM.at[0], dz = z - CAM.at[1], d = dx * fwd[0] + dz * fwd[1], l = dx * right[0] + dz * right[1];
  return {painting: [r1(CAM.cx + (CAM.f * l) / d), r1(CAM.hy + (CAM.f * (CAM.eye - y)) / d)], depthM: r3(d), room: [r3(x), r3(y), r3(z)]};
}
for (let i = 0; i < rest.length; i += 1) {
  const a = rest[i];
  if (a.startsWith('at=')) { const p = a.slice(3).split(',').map(Number); console.log(`frame [${p.join(', ')}] ->`, JSON.stringify(painted(p))); continue; }
  const px = a.split(',').map(Number), how = rest[i + 1] ?? 'up=0'; i += 1;
  const [key, value] = how.split('='), room = roomOf(px, {[key]: Number(value)}), fr = inFrame(room);
  console.log(`painting (${px.join(', ')}) ${how}: room (${r3(room[0])}, ${r3(room[2])}) ${r3(room[1])} m up, depth ${r3(room[3])} m; frame [${fr.map(r1).join(', ')}]`);
}
