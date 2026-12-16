# Jail room 3D

Designer's runtime component for the Jail in 3D (`jail-room3d-0.5.0`). It draws one phone's view of the Jail from that player's own place at eye level.

The room is painted in code, the way the Food room is. Plate FJ-3c and its camera report (approved 2 December 2026) are references for the layout, props and colours only. No picture of the plate, and no generated image, is used. The owner asked for the Jail in 3D on 10 December 2026. The app keeps today's 2D room wherever this component is not used.

## Use

```js
import { createJailRoom3d } from './jail-room3d.mjs';

const room = await createJailRoom3d({ canvas, versions, reducedMotion, onLost }); // rejects with NoWebGLError without WebGL
await room.update({ people, self, lighting });   // this phone's public view of the Jail
room.render({ width, height, dpr });             // draws only when something changed; returns whether it drew
room.setReducedMotion(reduced);
room.dispose();                                  // frees the GPU's memory; the canvas is left empty
```

`canvas` is the host's 2D canvas, which the room draws its frames into. `versions` are the app's versions, so the game's crew drawing is the one the match uses.

## What it reads and sends

- **Reads, and nothing else:**
  - `people`: who is in the Jail, as the room scene is given them. Each person is `{ seat, character, slot, health }`.
  - `self`: which seat is this phone.
  - `lighting`: `'lit'` or `'dark'`.

  Any other key is refused by its name, without its value being read.
- **Never reads:** a name, role, team, side, claim, offer or anything private.
- **Sends:** nothing. It decides nothing.
- **Who it draws** (`jailCast` in `view.mjs`):
  - Everyone else at a place, in that place's pose.
  - Someone injured is drawn in their place's pose, injured. No one eliminated is drawn.
  - In the Blackout, no one is drawn at all.

## Places and views

| Place | Pose | Where | The phone sees |
| --- | --- | --- | --- |
| J1 | `benchHunched` | on the bench | across the cell, to J3 and J4 |
| J2 | `doorBack` | at the door | across the back of the cell, to J3 and J4 |
| J3 | `wallLean` | against the right wall | the bench, and J2 at the door |
| J4 | `floorSit` | on the floor by the basin | the bench, and J2 at the door |
| J5 | `benchHunched` | at the bench's free end | as J1 does |
| none | — | — | the open front: the plate's own view, 1.6 m up, 74° across |

J1 to J4 are the camera report's places. J5 sits at the bench's free end, because the approved layout has no cot (the Lead, 10 December 2026).

The two on the bench are drawn just in front of its edge, so they sit on it. The bench's seat is raised to the seat of a person drawn 1.3 × true size.

A place's view is at its pose's true eye height. It is aimed at the others across the cell, with a view 58° high, and kept at least 0.8 m from the back wall. The open front is the plate's 70° widened to 74°, so both people on the bench are whole in it (the Lead, 10 December 2026).

## Fallback and lifecycle

- **No WebGL:** `createJailRoom3d` rejects with `NoWebGLError` before Three.js is loaded, and the app keeps its 2D room.
- **Lost WebGL context:** the room calls `onLost`.
- **Loading:** Three.js and the room (`scene.mjs`) load on demand, only once WebGL is known to be there.
- **Drawing:** it draws a frame only when the view, its size or its light changes. No loop runs, so it costs nothing while it shows the same thing, or while the page is hidden.
- **Disposal:** `dispose()` frees the renderer, the geometry and the textures.
- **Reduced motion:** the room has no motion of its own yet.

## Look

- The Jail's approved tones, in the painted look of `../room3d-kit`:
  - wear on the walls, floor and ceiling;
  - shade gathered in the corners;
  - the panel's light falling off to a pool under it.
- The plate's door, bench, basin, ration hatch, vent, tally marks, pipes, conduits and hung cables.
- People are the game's own crew figures in the prisoner's suit (`outfitFor('Jail')`), drawn at 1.3 × true size.

## The walls

The owner asked on 14 December 2026: "We need more details on the walls of jail and Private Room". The detail uses the vocabulary of plate FJ-3c, painted in code. No part of the plate is used.

- **The surface:**
  - steel panels with seams across and down, and their rivet rows;
  - a riveted patch plate;
  - paint worn thin, gouges and scratches, grime, rust runs and chipped paint;
  - a lit lip along every panel's edge.
- **On the walls**, at eye level in every view, not only near the ceiling:
  - **Left wall** (seen from J3 and J4): a clamped conduit run above the bench, a fuse box, a vent grille, a junction box with its cables down, a pipe down the front corner and a low pipe along the foot. The plate's vent and tally marks stay.
  - **Right wall** (seen from J1, J2 and J5):
    - a clamped conduit pair at waist height;
    - an electrical panel;
    - a junction box with its cables;
    - a vent grille with a cable bundle beside it;
    - a second junction box and its riser;
    - patches, the basin's dispenser, a corner pipe and a low pipe.
  - **Back wall** (seen from the open front): the caged lamp over the door, with its cage hoops, plate and conduit. The plate's door, keypad, hatch, basin and pipes stay.
- **Read at a glance** (the Lead, 14 December 2026), by light as the plate's walls are:
  - a highlight along the lit side of every pipe and conduit;
  - lit top edges on the boxes, the panel and the grilles;
  - each panel bevelled, its top and left edges lit and its bottom and right shaded, with bigger rivets;
  - brighter scratches, gouges and chipped paint, and darker rust and grime runs;
  - the lamps' light washed on the walls: round the caged lamp over the door, and from the ceiling panel on the side walls' tops;
  - in the lit room the walls' paint lifted 1.45 times, so the detail reads through the lamps' fall-off. The red stays.
- **People first:**
  - The walls are lower in contrast than the people.
  - The things on the walls stand clear of every head, in every view.
  - Where a head is seen against a wall from any place, a soft wash of the wall's own tone keeps that part of the wall calmer than the rest. The places are worked out from the places and the views (`calmPatches` in `../room3d-kit/build.mjs`).
- **In the Blackout** the lift and the washes are off, and the highlights all but out. No one is drawn.
- **Nothing is written** anywhere.
- **Cost:**
  - The detail is painted and built once, when the room is built. Nothing runs per frame.
  - The small parts and the highlights are built with fewer segments, then merged into one mesh per material (`mergeStatic`). The calm washes are one mesh, and the light washes another.
  - Against version 0.3.0, they add seven to ten draw calls to a frame, and no shader.

## Dependencies

- `three` **0.170.0**, loaded by `scene.mjs` only. It is not yet in the repository's manifests; Integration adds it.
- From `apps/game/hosted/`: the game's crew drawing (`crew-runtime.mjs`) and its gestures (`scene-drawing/gestures.mjs`).
- `../room3d-kit`.

## Files

| File | Contents |
| --- | --- |
| `jail-room3d.mjs` | The entry. Checks WebGL, then loads the scene. No Three.js. |
| `view.mjs` | The view's input checked, and who is drawn from where (`jailCast`). No Three.js. |
| `places.mjs` | The room's measures, the places, the bench and the open front. No Three.js. |
| `scene.mjs` | The Three.js scene: the camera at a place, the people, the frame. |
| `room.mjs` | The room, built and painted in code; its light, lit or in the Blackout. |

## Checks

`packages/design-tokens/test/fixed-rooms-3d.test.mjs` checks, without a browser or Three.js:

- the inputs it takes and refuses, and that nothing private is read;
- who is drawn from each place;
- that the Blackout draws no one;
- the 2D fallback without WebGL;
- that the walls are painted in code, with nothing written on them, and their small parts merged when the room is built.

The Lead Designer and the owner review the look on captures. There are no visual baselines yet.
