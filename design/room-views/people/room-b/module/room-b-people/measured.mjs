// Written by the module's measure tool (measure.mjs, with its checks): do not edit by hand.
// Each person's boxes in the held pose, measured from the drawing itself (each layer rendered alone in a browser at
// both phone sizes and its pixels read): offsets from the feet's point in drawing units, as the picture has them
// (x to the picture's right, y down). [left, top, right, bottom]. face: where the face's skin shows, or null when no
// face shows (Lyra, seen from behind). The two phones agree to 0.92 units.
export const MEASURED = Object.freeze({
  c1: Object.freeze({figure: [-43.8,-236.8,44.8,0.3], head: [-43.8,-236.8,27.4,-175.8], face: [-11.2,-213.5,18.5,-177.6]}),
  c3: Object.freeze({figure: [-48,-245.8,29.4,0.4], head: [-27.3,-245.8,15.6,-170.5], face: null}),
  c7: Object.freeze({figure: [-77.7,-184.5,30,-3.5], head: [-46.3,-184.5,19.7,-119.4], face: [-33.9,-156.3,-7.3,-124.8]}),
});
