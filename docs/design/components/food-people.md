# Food people: Designer's figures for the Food Task

`design/phone-ui/components/food-people/` draws the people of the Food Task's 3D page in its default layout, with
room people's rig, the approved heads and room people's light finish (`room-people/room-b-people/`). It is a
runtime-safe source: markup only, no document, no network. The Food builder's page rasterizes each picture once and
moves the people by layer transforms and picture swaps.

**Status (7 December 2026):** first cut, under the Lead's review. Not integrated. The Food builder integrates the
figures after the Lead accepts them. The scope is the default layout only.

## What it draws

- **The Panel player**, standing beside the console in the bay, as the Winch player's camera sees them from the
  cab: about 40 degrees down, nearly from the front.
- **The Winch player**, seated in the package cab, as the Panel player's camera sees them from the console: about
  34 degrees up, nearly from the front. The cab's sill hides everything below 36% of the figure's height.
- **Each player's own arms** at the foot of their own view: the Winch player's hands on the two levers, the Panel
  player's hand on the console.

Any of the nine characters (`c1` to `c9`) takes either place. Poses and props come from the place and from what the
player does there, never from a secret role. The approved heads are set on the neck unchanged: no new face, no
redraw and no mirror. The head follows the crate with small turns and tilts (about ±12 degrees), never the eyes, and
uses the art's own lowered lids when looking down.

## Files

| File | What it holds |
| --- | --- |
| `rig.mjs` | Room people's rig, heads, light finish and standing pose, re-exported. |
| `view.mjs` | `pitchedView`: the rig's view with the camera's pitch added, so a camera above or below draws the person at its true angle. |
| `world.mjs` | The default layout's two cameras and the two people's places, and `viewFromWorld`, which turns them into each person's view. |
| `light.mjs` | Each place's light on a person: the bay's and the cab's tones and lamps for room people's finish. |
| `stations.mjs` | The two places and their poses in three dimensions: standing at the console (rest, Release, Lock, brace) and seated in the cab (rest, Hold, brace). |
| `layers.mjs` | A person as layers, back to front: far arm, body, near arm, head. `drawLayer`, `layerSvg`, `anchorsOf`, `LAYERS`, `CAMERAS`. |
| `motion.mjs` | `poseAt`: which picture each layer shows and how it is placed, as a pure function of the time and the task's state. |
| `arms.mjs` | Each player's own arms, drawn with the crew's own arm (sleeve, cuff, hand) in the player's character. `drawArms`, `armsSvg`. |

## Inputs and outputs

- `drawLayer({character, station, layer, frame, finish = true, camera, prefix})` returns `{defs, body, sk}`: one
  layer in one state, in the figure's frame (`VIEW.box`, mirrored by `VIEW.mirror`). Every layer of a person has the
  same frame, so laid one on another with no transform they are the person as drawn. `layerSvg(args, px)` wraps it as
  an SVG document to rasterize.
- `LAYERS[station]` lists each place's layers and their states. The head's states are `open`, `half`, `shut` (the
  blink) and `down` (the lowered lids).
- `anchorsOf(station)` gives the points the layers turn about: the feet, neck, pelvis, shoulders and head.
- `poseAt({character, station, anchors, t, state, reducedMotion, faceDir})` returns `{visible, layers}`, each layer
  as `{frame, origin, x, y, rotate, scaleX, scaleY}` in the figure's frame. The state's times are on `t`'s clock in
  milliseconds: `look` (where the crate is from the head, or a function of the time), `press` (`kind`, `down`, `up`),
  `overhead`, `fall`, `enter`, `contact` (from then no body is drawn) and `delivered`. Reduced motion holds the pose;
  a press still shows as a change of picture.
- `drawArms({character, station, frame})` and `armsSvg(args, px)` give the own arms in `ARMS_VIEW`, whose foot is the
  screen's edge.

## The default layout's numbers

The cameras, the people's places and their sizes are the Food builder's, measured on the built page in the default
layout at 390 × 844 on 7 December 2026. `world.mjs` keeps the cameras' eyes, aim points and focal lengths, and works
out each person's view from them. The people are drawn at the page's Larger size, which the owner approved: 1.7 times
true size at the console and 1.6 times in the cab. At rest the Panel player is about 98 CSS px tall on the Winch
player's phone; the Winch player is about 84 CSS px from head to seat, of which the part above the sill shows.

Each picture is rasterized once with at least 2 texels per CSS px at the largest size any moment shows, and at most
1024 px on its long side.

## Not in this component

No Food page code, no captures and nothing from the owner's Food package (cab, console, room art or reference
pictures). The Food builder's page owns the scene, the cameras, the data, the controls and the integration.

## Open

The Lead's review of 7 December 2026 (20:16 UTC) asks for, as further commits on this branch: room people's light
finish exactly as Room B uses it (the bay in Room B's values, the cab warmer), with each figure's median lightness
within 0.03 of the scene behind it; both braces redrawn (a forearm before the face, elbows down); the own arms in each
player's skin tone and cuff accent, with the light finish, the hands on the anchors the Food builder passes in, and
the presses' own timing (in 50 ms, back in 200 ms); and the body's part in the presses, the flinch, the look up and the
relief, with Room B's idle life.
