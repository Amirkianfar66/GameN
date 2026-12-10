// Where the Food Task's two people are, and the cameras that see them, on the Food builder's test page in its default
// layout (package cab, the Panel player beside the console, Larger, Painted), each phone at 390 x 844, as the Food
// builder measured them on the built page (7 December 2026, 20:20 UTC). Metres in the world, Y up; the rail runs along
// -Z from the intake (Z 0) to the cab at stop 7 (Z -13.8). Nothing of the page's art is here: only these numbers.
//
// Each player's camera is a pinhole in the 3D canvas's CSS px (390 x 745, its top 99 px down the phone), with a lens
// shift: x = cx + f X / -Z, y = cy - f Y / -Z in camera space. A person is a set of pictures in a holder whose origin is
// the feet; the holder turns about Y each frame to face the camera that draws it.

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const deg = r => (r * 180) / Math.PI;
const flat = v => { const l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l, v[2] / l]; };

/** The two cameras: the Winch player's in the cab at 7, and the Panel player's at console 5. */
export const CAMERAS_WORLD = Object.freeze({
  winch: Object.freeze({eye: Object.freeze([0.55, 5.45, -13.715]), lookAt: Object.freeze([-1.32, 1.0, -7.9]), f: 295.7, cx: 195, cy: 299.0}),
  panel: Object.freeze({eye: Object.freeze([-0.98, 1.6, -9.1]), lookAt: Object.freeze([1.0, 4.3, -13.8]), f: 335.7, cx: 195, cy: 280.8}),
});

/**
 * The two people as placed, at the Larger size: the feet, how tall the drawn figure is (m), who sees them (the other
 * player's camera), the way they face (their own camera's look, flat on the deck) and their height on the other phone
 * at rest (CSS px, measured). The Winch player's legs below the cab's sill (36% of the figure up from the feet) do not
 * show from the console.
 */
export const PEOPLE_WORLD = Object.freeze({
  panel: Object.freeze({feet: Object.freeze([-1.4, 0, -9.3]), heightM: 2.71, larger: 1.7, seenBy: 'winch', facesAlong: 'panel', onScreenPx: 98}),
  winch: Object.freeze({feet: Object.freeze([0.62, 3.96, -13.62]), heightM: 1.70, larger: 1.6, seenBy: 'panel', facesAlong: 'winch', onScreenPx: 84, sillFrom: 0.36}),
});

/**
 * How a place's person is seen by the other player's camera: yawDeg, the angle round the person from their front
 * (positive toward their right side); pitchDeg, the camera above (+) or below (-) the person's middle; distanceM, from
 * the middle, in the person's own metres (the world's divided by Larger, as the person is drawn at true size and scaled);
 * pivotM, the middle's height above the feet in the person's own metres.
 */
export function viewFromWorld(station) {
  const p = PEOPLE_WORLD[station], cam = CAMERAS_WORLD[p.seenBy], own = CAMERAS_WORLD[p.facesAlong];
  const midH = p.heightM / 2, mid = [p.feet[0], p.feet[1] + midH, p.feet[2]];
  const toCam = sub3(cam.eye, mid), horizontal = Math.hypot(toCam[0], toCam[2]);
  const face = flat(sub3(own.lookAt, own.eye)), right = [-face[1], face[0]], v = flat(toCam);
  const yawDeg = deg(Math.atan2(v[0] * right[0] + v[1] * right[1], v[0] * face[0] + v[1] * face[1]));
  const pitchDeg = deg(Math.atan2(toCam[1], horizontal));
  const distanceM = Math.hypot(horizontal, toCam[1]) / p.larger;
  return {yawDeg, pitchDeg, distanceM, pivotM: [0, midH / p.larger, 0]};
}

/** The console beside the Panel player in the default layout: its top's centre and size (metres), as the page builds it. */
export const CONSOLE_WORLD = Object.freeze({top: Object.freeze([-0.6, 1.12, -9.57]), size: Object.freeze([0.85, 0.09, 0.4])});

/**
 * Where the Panel player's hand meets the console's top, in the player's own frame (drawing units at true size: X to
 * their right, Y up from the floor, Z the way they face): the top's corner nearest the player, inset metres in. The
 * console is true size and the player Larger, so it is smaller and lower against them than against a true-size person.
 * u: drawing units per metre.
 */
export function consoleReach(u, inset = 0.1) {
  const p = PEOPLE_WORLD.panel, own = CAMERAS_WORLD[p.facesAlong];
  const face = flat(sub3(own.lookAt, own.eye)), right = [-face[1], face[0]];
  const [cx, cy, cz] = CONSOLE_WORLD.top, [sx, sy, sz] = CONSOLE_WORLD.size;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const near = [clamp(p.feet[0], cx - sx / 2 + inset, cx + sx / 2 - inset), clamp(p.feet[2], cz - sz / 2 + inset, cz + sz / 2 - inset)];
  const d = [near[0] - p.feet[0], near[1] - p.feet[2]], k = u / p.larger;
  return [(d[0] * right[0] + d[1] * right[1]) * k, (cy + sy / 2 - p.feet[1]) * k, (d[0] * face[0] + d[1] * face[1]) * k];
}
