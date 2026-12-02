// What a person keeps on them wherever they go (Mira's checklist on its reel at her belt), put into the drawings of
// a visit: so it does not vanish when she leaves her station and come back when she returns.
// Room A, view A: nothing here is in the repository.

/** The first drawing out of a station's pose, and the last into it: what was held is still in the hands there. */
const IN_HAND = /^rise-(start|end)-0$/;

/**
 * Puts what is carried into one drawing of a visit. entry: a drawing of a plan (walker.mjs planWalk and planRise,
 * at-capsule.mjs): {key, v: {pose, view}, props}. carried: {props: {name: draw(cv, c, sk)}, at: [X, Y, Z]}: at is
 * where it is from the person's middle line, which decides whether the body is in front of it.
 * It is drawn over the legs, trunk and belt where the camera is on its side of the body, and before everything where
 * the body is between; the arms and the head go over it either way. An entry is changed once, however often it is
 * asked for. Returns the entry.
 */
export function carry(entry, carried) {
  if (!entry || !carried || entry.carrying || IN_HAND.test(entry.key ?? '')) return entry;
  const names = Object.keys(carried.props), {pose, view} = entry.v;
  const order = (pose.order ?? []).filter(name => !names.includes(name));
  const nearer = carried.at[0] * view.s + carried.at[2] * view.c > 0;
  const after = order.includes('belt') ? order.indexOf('belt') : order.indexOf('torso');
  const next = nearer && after >= 0 ? [...order.slice(0, after + 1), ...names, ...order.slice(after + 1)] : [...names, ...order];
  entry.v = {...entry.v, pose: {...pose, order: next}};
  entry.props = {...carried.props, ...(entry.props ?? {})};
  entry.carrying = true;
  return entry;
}
