# Food room 3D

Designer's runtime component for the Food Task's room in 3D. It draws one seat's view of the Supply Room, painted, from that player's own seat. The Winch sees from the crane's cab. The Panel sees from their station under the crate's path at stop 5.

The Food component (`../food`, food-0.2.0 and later) mounts it behind its controls when the app passes `createFoodRoom3d` as the `room3d` input. Without that input the Food component draws its 2D picture exactly as before.

## Use

```js
import { createFoodRoom3d } from './food-room3d.mjs';

const room = await createFoodRoom3d({ canvas, characters: { winch, panel }, reducedMotion, onLost });
room.update(participantTask, now);           // this seat's own participant view, at the match time (ms)
room.render({ width, height, dpr, below });  // CSS px, device pixels per px, the share of the height the controls cover
room.setReducedMotion(reduced);              // the endings' end states, crossfaded, and no shake
room.dispose();                              // frees the GPU's memory; the canvas is left empty
await room.idle();                           // tests and captures: the figures' arms for this frame are drawn
```

## What it reads and sends

- **Reads:**
  - the seat's own participant view of the Food Task, as the server sends it (its panel, crate, broken crates, events, people, seats and stages);
  - the match time;
  - the two participants' characters, which are public.
- **Never reads:** the warning window, a hazard, a roll, the outcome or the gesture.
- **Sends:** nothing. Every press belongs to the Food component.
- **The engine decides everything.** The room draws things where the engine has them at that moment. It stages what the engine has already decided: the hit at 7, a crate breaking on the console, and the delivery. It never moves anything the engine places and never changes a time.

## Fallback and lifecycle

- **No WebGL:** `createFoodRoom3d` throws, and the Food component shows its 2D picture.
- **Lost WebGL context:** the room calls `onLost`, and the Food component returns to 2D.
- **Opening:** the component paints an embedded still from the assigned cab or floor-console camera. It aligns the horizon to the same control area as the live camera. The still remains until `render()` returns `true` after compositing a frame at the current size. The briefing and controls follow the server clock while the scene loads.
- **Disposal:** `dispose()` frees the renderer, the geometry and the textures.
- **Reduced motion:**
  - no camera shake and nothing flying;
  - a catch at 7 shows its hit frame at once;
  - each ending's end state fades in over the last frame drawn before its event, over 400 ms.

## Layout

This is the approved default layout and no other:

- the cab where the owner's layout puts it;
- the Panel's station under the crate's path at stop 5;
- the Winch's arm consoles;
- the painted look;
- people drawn larger than true scale (Panel 1.7, Winch 1.6);
- a solid crate with no outline.

The people are food-people's figures and arms (`../food-people`), drawn once at load into texture atlases.

## Dependencies

- `three` **0.170.0**. It is not yet in the repository's manifests; Integration adds it.
- `@mothership/presentation`, for the engine's samplers `foodPanelAt`, `foodCrateAt`, `foodTrajectoryAt`, `foodEase` and `foodClamp`.
- `../food-people`.

## Files

| File | Contents |
| --- | --- |
| `food-room3d.mjs` | The entry: the renderer's frame onto the given 2D canvas, the vignette, the endings and the reduced-motion crossfade. |
| `room.mjs` | The room, the crane, the crate and the operators; it maps the participant view to the world. |
| `paint.mjs` | The painted look, drawn in code: textures, materials, light and detail. |
| `figures.mjs` | food-people's figures and own arms as Three.js meshes. |
| `endings.mjs` | The endings' screen effects: flash, cracks, the drain to grey and the red pulse. |
