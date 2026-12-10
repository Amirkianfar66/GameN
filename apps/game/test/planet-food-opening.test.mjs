import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createFoodOpening } from '../../../design/phone-ui/components/food/food-opening.mjs';

const cameras = {
  winch: 'eeda53d6dc3e37588b48f6fd4ddc5fe858cbee70107351108e4c53cad906f74b',
  panel: '9500df00daa4ab9fbe52984f01260ebe478f28fe54d8eb091f2692055d090241',
};

for (const [seat, expected] of Object.entries(cameras)) {
  test(`the ${seat} briefing starts with its decoded 3D camera still`, () => {
    let pixels;
    const context = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData(image, x, y) {
        assert.deepEqual([x, y], [0, 0]);
        pixels = image.data;
      },
    };
    const document = { createElement: () => ({ dataset: {}, style: {}, getContext: () => context }) };
    const canvas = createFoodOpening(document, seat);
    assert.deepEqual([canvas.width, canvas.height, canvas.dataset.seat], [430, 1032, seat]);
    assert.equal(createHash('sha256').update(pixels).digest('hex'), expected);
  });
}
