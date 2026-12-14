# Room 3D kit

What the Jail and the Private Room in 3D share: the painted look, the builder, the stage, and the people.

The Food room keeps its own painter (`../food-room3d/paint.mjs`), unchanged. This kit is a palette-driven copy of that look beside it, so the Food room's output does not change.

## Files

| File | Contents | Three.js |
| --- | --- | --- |
| `paint.mjs` | The painted look in code, for any room's palette: mottled and brushed steel, rivets, seams across and down, patch plates, paint worn thin, gouges, wear (grime, rust runs, chipped paint, scuffs), a bold setting that makes it all read from farther, deck plates, ceiling panels, hazard bands, blank paper notes (taped or pinned), halos, a calm wash, corner shade, the ink outlines and the vignette. | yes |
| `build.mjs` | Boxes, cylinders, discs, pipe runs, clamps and hung cables in metres, each with its ink; a lean builder for small parts and `mergeStatic`, which merges them per material when the room is built; pipes' highlights along their lit side; a room's shell; the shade gathered in its corners; a calm patch behind a face, or many as one mesh (`calmPatches`); a lamp's pool of light. | yes |
| `stage.mjs` | A room's own WebGL renderer, drawn into the host's 2D canvas only when something changes; the lost-context callback; dispose; a read-only cost readout for review (meshes, triangles, textures, draw calls). | yes |
| `support.mjs` | Whether a room can be drawn here: a 2D canvas and WebGL, checked before Three.js loads (`assertCanPaint`, `NoWebGLError`). | no |
| `figures.mjs` | The people: the game's own crew drawings, rasterized once into an atlas and shown on a plane turned to the camera, with a floor shadow. Also where each person is on the picture (`span`), for tests and review. | yes |
| `seated.mjs` | The private talk's partner, seated and facing you. This is the room people's seated pose, drawn by their rig at a given angle and head tilt, with the character's approved face or eyes down; looking at you, the approved face on Motion & Cinematics' `at-you` view (`../faces-at-you`). Nothing new is drawn. | no |

## Rules it keeps

- **Nothing in the rooms is a picture.** No plate, and no generated image, is inside a room. The people are the game's own figures.
- **People are drawn only from the game's poses and the room people's.**
  - An unknown gesture throws.
  - The seated partner shows only the approved face, its approved view that looks at you, or eyes down.
- **Nothing is written** on a wall: papers are blank, and nothing draws words.
- **A room's small static parts are merged when it is built** (`mergeStatic`), so detail adds draw calls per material, not per part. Nothing in a merged holder may move, hide or change on its own.
- **Three.js 0.170.0** is not yet in the repository's manifests; Integration adds it.
