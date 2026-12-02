// Where a seat's foot lies from the sitter's feet in a view's picture, in drawing units: for the contact shadow
// under a seated person (the accepted module's `seat`: right, down). Checked against Mira's view, whose numbers are
// the accepted ones.
// Usage: node seat-of.mjs
import {cameraOf} from '../module/room-b-views/camera.mjs';
const stool = [0.5248245903371274, -1.7073616114660535], juno = [0.6, -1.68];
for (const view of ['A', 'E']) {
  const cam = cameraOf(view);
  for (const phone of ['390x844', '430x932']) {
    const feet = cam.feetOn(phone, juno), seat = cam.onStage(phone, stool, 0);
    console.log(view, phone, 'feet', feet.feet.map(v => v.toFixed(1)), 'unit', feet.unit.toFixed(4), 'seat foot', [seat.x.toFixed(1), seat.y.toFixed(1)], 'right', ((seat.x - feet.feet[0]) / feet.unit).toFixed(1), 'down', ((seat.y - feet.feet[1]) / feet.unit).toFixed(1), 'seen', cam.seenAngle(juno, 70).toFixed(1));
  }
}
const camE = cameraOf('E');
for (const [name, spot, faces] of [['Juno', [0.6, -1.68], 70], ['Lyra', [1.28, -0.15], 90], ['Atlas', [-1.472, -0.678], 53.59]]) {
  const f = camE.feetOn('390x844', spot);
  console.log('E', name, 'seen', camE.seenAngle(spot, faces).toFixed(1), 'depth', f.depth.toFixed(3), 'feet', f.feet.map(v => v.toFixed(1)), 'unit', f.unit.toFixed(4), 'off', camE.offOf(spot).toFixed(1));
}
