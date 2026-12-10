import { FOOD_OPENING_PLATES } from './food-opening-plates.mjs';

/** Paint the assigned public camera onto a detached canvas before mounting the briefing.
 * The indexed still travels with the component, so first paint never waits on image decoding or WebGL. */
export function createFoodOpening(document, seat) {
  const plate = FOOD_OPENING_PLATES[seat];
  const canvas = document.createElement('canvas');
  canvas.className = 'fs-room-opening';
  canvas.dataset.seat = seat;
  canvas.width = plate.width;
  canvas.height = plate.height;
  canvas.style.transform = `translateY(-${100 * plate.centerY / plate.height}%)`;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return null;

  // Each index selects the four RGB pixels of a 2 × 2 tile.
  const colors = atob(plate.palette);
  const rgba = new Uint8Array(colors.length / 3 * 4);
  for (let source = 0, target = 0; source < colors.length; source += 3, target += 4) {
    rgba[target] = colors.charCodeAt(source);
    rgba[target + 1] = colors.charCodeAt(source + 1);
    rgba[target + 2] = colors.charCodeAt(source + 2);
    rgba[target + 3] = 255;
  }
  const tiles = new Uint32Array(rgba.buffer);
  const indices = atob(plate.pixels);
  const image = context.createImageData(plate.width, plate.height);
  const pixels = new Uint32Array(image.data.buffer, image.data.byteOffset, image.data.length / 4);
  let index = 0;
  for (let y = 0; y < plate.height; y += 2) {
    for (let x = 0; x < plate.width; x += 2) {
      const tile = indices.charCodeAt(index++) * 4;
      const first = y * plate.width + x;
      pixels[first] = tiles[tile];
      pixels[first + 1] = tiles[tile + 1];
      pixels[first + plate.width] = tiles[tile + 2];
      pixels[first + plate.width + 1] = tiles[tile + 3];
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
