# Food people: Designer's figures for the Food Task

`design/phone-ui/components/food-people/` draws the people of the Food Task's 3D page in its default layout, with
room people's rig, the approved heads and room people's light finish (`room-people/room-b-people/`). It is a
runtime-safe source: markup only, no document, no network. The Food builder's page rasterizes each picture once and
moves the people by layer transforms, picture swaps and a step of the person's holder.

**Status (7 December 2026):** under the Lead's review; not integrated. The first cut was reviewed at 20:16 UTC; its
four points (light, braces, own arms, motion) are built, and the Lead approved them at 20:58 UTC with one change, the
Panel player's brace, now made. The Food builder integrates the figures after the Food page's endings; the Lead's
acceptance is a look at the integrated page. The scope is the default layout only.

## What it draws

- **The Panel player**, standing beside the console in the bay, clear of it, as the Winch player's camera sees them
  from the cab: about 40 degrees down, nearly from the front. The console is at the right hand and a little ahead.
- **The Winch player**, seated in the package cab, as the Panel player's camera sees them from the console: about
  34 degrees up, nearly from the front. The cab's sill hides everything below 36% of the figure's height.
- **Each player's own arms** at the foot of their own view: the Winch player's hands on the two levers, the Panel
  player's hand by the console and on Release or Lock.

Any of the nine characters (`c1` to `c9`) takes either place. Poses and props come from the place and from what the
player does there, never from a secret role. The approved heads are set on the neck unchanged: no new face, no
redraw and no mirror. The head follows the crate with small turns and tilts (about ±12 degrees), never the eyes, and
uses the art's own lowered lids when looking down.

## Files

| File | What it holds |
| --- | --- |
| `rig.mjs` | Room people's rig, heads, light finish and standing pose, re-exported. |
| `view.mjs` | `pitchedView`: the rig's view with the camera's pitch added, so a camera above or below draws the person at its true angle. |
| `world.mjs` | The default layout's cameras, the two people's places and the console beside the Panel player; `viewFromWorld` and `consoleReach`. |
| `light.mjs` | Each place's light, built as Room B builds its people's (`lightingOf`): `TONES`, `LAMPS`, `FALL`, `inkWeight`, `lightingFor`. |
| `stations.mjs` | The two places and their poses in three dimensions: standing (rest, reach, shrug, brace) and seated (rest, Hold, brace), and each press's and brace's in-between. |
| `layers.mjs` | A person as layers: far arm, body, near arm, head. `drawLayer`, `layerSvg`, `anchorsOf`, `stepInPicture`, `LAYERS`, `CAMERAS`. |
| `motion.mjs` | `poseAt`: each layer's picture and placing, the layers' order and the person's step, as a pure function of the time and the task's state; `pressAmount`, `TIMES`. |
| `arms.mjs` | Each player's own arms, drawn with the crew's own arm (sleeve, cuff, hand) in the player's character: `drawArms`, `armsSvg`, `armsAtlas`, `armsFrameAt`, `ANCHORS`. |

## Inputs and outputs

- `drawLayer({character, station, layer, frame, finish = true, camera, prefix, lighting})` returns `{defs, body, sk}`:
  one layer in one state, in the figure's frame (`VIEW.box`, mirrored by `VIEW.mirror`). Every layer of a person has
  the same frame, so laid one on another with no transform they are the person as drawn. `layerSvg(args, px)` wraps
  it as an SVG document to rasterize. `camera` and `lighting` are for trying others than the place's own.
- `LAYERS[station]` lists each place's layers and their states. A state ending in `-in` is the in-between on the way
  to that state. The head's states are `open`, `half`, `shut` (the blink) and `down` (the lowered lids).
- `anchorsOf(station)` gives the points the layers turn about (the feet, neck, pelvis, shoulders and head) and, in
  `necks`, how far the neck moves in each of the body's states, so the head goes with it.
- `poseAt({character, station, anchors, t, state, reducedMotion, faceDir})` returns `{visible, order, step, layers}`.
  `order` lists the layers back to front (in a brace the forearms go over the head). `step` is metres along the floor,
  negative back, in the person's own size: the page moves the person's holder by it times Larger. Each layer is
  `{frame, origin, x, y, rotate, scaleX, scaleY}` in the figure's frame. The state's times are on `t`'s clock in
  milliseconds: `look` (where the crate is from the head, or a function of the time), `press` (`kind`, `down`, `up`),
  `overhead` (the flinch), `fall` (the drop shown: the Panel player braces), `lock` (the lock shown: the Winch player
  braces), `caught` (the brake caught: out of the brace into the relief), `contact` (from then no body is drawn) and
  `delivered` (the relief).
- `pressAmount(press, t, reducedMotion)` is how far a press is in: in over 50 ms, held, back over 200 ms (the Hold
  button's own timing). Reduced motion holds the pose, as Room B's does: no idle life, no head follow, no flinch and no
  relief; a press and the brace still show, cut straight to their pictures.
- `drawArms({character, station, frame, anchors})`, `armsSvg(args, px)` and `armsAtlas({character, station, anchors,
  cellPx})` give the own arms in `ARMS_VIEW`, whose foot is the screen's edge; the atlas holds a player's states side
  by side, with each state's cell. `anchors` are the page's hand anchors in `ANCHORS`' form (the levers' grips and how
  far Hold pushes them; the hand's rest and the two buttons); the elbow follows by the arm's own lengths.
  `armsFrameAt({station, t, press, reducedMotion})` gives the state showing at `t`.

## The default layout's numbers

The cameras, the people's places, the console and the sizes are the Food builder's, measured on the built page in the
default layout at 390 × 844 on 7 December 2026, and read from the page (version 1796672333-75a1). The people are drawn
at the page's Larger size, which the owner approved: 1.7 times true size at the console and 1.6 times in the cab. At
rest the Panel player is about 98 CSS px tall on the Winch player's phone; the Winch player shows about 52 CSS px above
the sill on the Panel player's phone.

Each picture is rasterized once with at least 2 texels per CSS px at the largest size any moment shows, and at most
1024 px on its long side.

## The light

The bay takes Room B's own values; the cab is warmer, its lamp and brightest from the cab's orange frame. Both are
built as Room B builds its people's light: the rim and warm edge on the side of the strongest wall lamp (in both views
the nearest lamps are on the picture's right), the plum on the far side, and the ink thinner with distance and lightest
toward the strongest light. Heads take the light as Room B's do; their drawings are unchanged.

Measured in CIE L*/100 (Room B's own Vega, Lyra and Juno read 0.32 to 0.33): on the Food page the bay's floor behind
the Panel player is 0.12 and the cab behind the Winch player 0.38; with Room B's values the bay's figures are 0.34 to
0.45 and the cab's 0.31 to 0.58 (the light-haired characters highest), each set by its own colours. The Lead ruled on
7 December 2026: Room B's values stay, the check against what is behind is withdrawn (it was to stop figures looking
pasted on), there is no exposure setting for each character, and the acceptance is the Lead's look at the integrated
page.

## Not in this component

No Food page code, no captures and nothing from the owner's Food package (cab, console, room art or reference
pictures). The Food builder's page owns the scene, the cameras, the data, the controls and the integration.

## Open

- The hands' anchors on the page, which the Food builder passes in at integration.
- The raised cab (outside the default layout): its seat's edge behind the seated figure, if the hips show.
