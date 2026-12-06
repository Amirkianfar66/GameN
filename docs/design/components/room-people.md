# Room people: Designer's runtime component

`room-people-0.1.0` draws the crew at a painted room's places, inside the room scene's own slots. It is the accepted Room B people: the page "Room B · all five views", version `1795033977-0ba3`, which the owner accepted on 18 November 2026. That page is kept on #335 under `design/room-views/people/room-b/`. The room scene imports this component and drives it, so Frontend passes nothing new.

- Source: [`design/phone-ui/components/room-people/`](../../../design/phone-ui/components/room-people/)
- Its test: [`packages/design-tokens/test/room-people.test.mjs`](../../../packages/design-tokens/test/room-people.test.mjs)
- Its check, in a browser under the production headers: [`design/tools/room-people-check.mjs`](../../../design/tools/room-people-check.mjs)

## Agreed on 6 December 2026

The Lead accepted the plan at 15:35, with the head rule, the first version's scope, the place and the version. The interface and the order of work were agreed with the Rooms builder; the Lead confirmed the order at 15:58 and settled the person's keys at 16:16.

- **The call.** The room scene calls `mountRoomPeople(input)` when it builds its slots, and drives the returned `{ update, suspend, resume, dispose }`. The scene's side is in room scene 0.7.1, by the Rooms builder.
- **Who is drawn.** Any of the nine at any place. The accepted cast at their own places is drawn as accepted. Any other character takes the place's station: its pose, props, lamps and finish, with the character's own figure and head.
- **The head rule.** Where the place's pose asks for a turned head and the character has none for the angle, the character wears its own approved head for the angle: the three-quarter face (looking down where the pose's head looks down) up to 118°, and the back view beyond. No new head is drawn.
- **Health.** Someone eliminated is not drawn, and the scene's tag reads "· Out". Someone injured keeps the standing pose, and the tag reads "· Injured". Painted down and injured poses come right after this version.
- **Not in this version:** the visits and the walkers (they need the public turn ends and the capsule's state, a contract change), the capsule's moving parts, and anything only for larger text. Reviews are at 390 × 844 with Standard text.

## Inputs

| Input | What it is |
| --- | --- |
| `slots` | The scene's `slots`: a `Map` from place (`'B2'`) to `{ body, front, floor }`. `body` sits at the place's depth. `front`, where the view's order has one, sits over the bands nearer than the place. `floor` sits under every band (0.7.1). Only `body` is always there. `null` draws nothing and keeps nothing. |
| `frame` | `layout().frame`. Only `k`, `tx` and `ty` are read: CSS px per plate px, and the plate's offset. |
| `view` | The painted view drawn, `'A'` to `'E'`, the held Blackout view included. |
| `places` | The places the drawn view shows, as the scene gives them (`paintedView(...).places`). In the viewer's own view, the viewer's place is not among them. When an explicit view shows it, the viewer is drawn there like anyone else. Only people at these places are drawn. |
| `people` | `[{ seat, character, place, health }]`: the people standing at one of `places`. Health is `'Healthy'`, `'Injured'` or `'Eliminated'`. |
| `standIns` | The seats a film draws itself: no figure for them. |
| `brace` | `{ seat, dx, dy }` in CSS px, the recoil: that figure, with its shadow, moves by `dx, dy`. |
| `clock` | `{ now() }` in ms. The motion is a pure function of the ship's time, `now() − SKY_EPOCH` (the room scene's epoch), so every phone shows the same moment. `null` holds the pose. |
| `reducedMotion` | `true` holds everyone at the pose. The system's Reduce motion and an ancestor's `data-motion="reduced"` do the same. |
| `status` | `'live'` runs, `'stale'` holds still where it stands, and `'concealed'` draws nothing and keeps nothing of who was there. |

**Nothing private.** The inputs are a closed set: any other key, such as `targets`, `control`, `role`, `team`, `name` or `office`, is refused with a `TypeError` naming it, and its value is never read. In a person, only `seat`, `character`, `place` and `health` are read. The test hands it these with getters that throw.

## Lifecycle

As agreed with the Rooms builder:

- `update(next)` takes the inputs that changed. With slots, a frame, a view and places, the people are drawn at the clock's moment, never carrying on from before. A rebuild for a new size or view is an update with the new slots.
- `update({ slots: null })` takes everything down: what was drawn is removed, and no reference to the old slots is kept. The scene sends it in the dark and when concealed, then empties its slot layers itself.
- `suspend()` is a freeze: no timer, frame or listener runs, and what is drawn stays as it stood. The scene suspends when its page is hidden, its window loses focus, or the food surface takes the screen.
- `resume()` draws the clock's moment into the same slots, and runs again.
- Within one change, the scene calls `update()` first, then `suspend()` or `resume()`. New slots given while suspended are drawn at the clock's moment and stay still until `resume()`.
- `dispose()` removes everything. A remount is a new mount with the same clock.
- A person arriving or leaving fades for 80 ms (opacity only). A film taking a person over, or giving them back, is at once. This is decided per seat: a seat that was a stand-in at the previous update comes back at once, at full opacity, and anyone else arriving while a film runs still fades.

## The port

The ported files under `room-b-people/`, `room-b-views/` and `room-b-visit/` are #335's at `670c6f12` byte for byte, except the lines [`sources.json`](../../../design/phone-ui/components/room-people/sources.json) lists. Each listed change gives its offset, its old text, its new text and why. The test rebuilds each #335 file from the ported one and its changes, and checks the sha256 that #335's manifest gives the file.

- **23 files ported, 26 lines listed:**
  - 15 header lines that said the file was not in the repository;
  - 6 imports of the game's crew and scene drawing, now from `apps/game/hosted/`, where they live;
  - 3 imports of `finishAt` from its excerpt;
  - the camera's import of its excerpt;
  - the walks cut from the camera (`pathOf`, `merged`, `SMOOTHED`, `walkOf`, `lampsAt`).
- **Two excerpts** stand in for files that are not ported: `finish.mjs` (`finishAt` and its rounding: lines 27 and 92 to 96 of the walker) and `cameras-data.mjs` (the visits' data with everything but the five cameras left out).
- **Not ported:** the page, its tools and records; the walker and the visits (the second version); the skylight, the wall window and the screen, which are the room scene's.
- The game's crew and scene drawing that the module uses are the 20 files #335 names; all 20 have the bytes #335 names at this branch's base.

## Evidence

Measured on 6 December 2026, in desktop Chromium at 390 × 844 (the 390 × 653 stage), with the port mounted in room scene 0.7.0's slots:

- **The accepted cast.** In all five views, the markup inside every layer (shadow, figure and front, held and at a moment) is the accepted page's byte for byte: 74 of 74 layers. The placement is within 0.06 px, because the accepted page's room data was rounded to 0.1 px and the scene's frame is exact.
- **Any of the nine.** All 135 pairs of character and place are drawn as the Lead's sheet of 6 December draws them: 333 layers, byte for byte.
- **The check** (`design/tools/room-people-check.mjs`): the preview bundled by Vite and served with the hosted game's production headers. 30 captures at 2× pixels, at 390 × 844 and 430 × 932, and the lifecycle probe as the page comes and with the device's Reduce motion: 50 checks. The record is [`review/check.json`](../../../design/phone-ui/components/room-people/review/check.json).
- **From room scene 0.7.1**, the scene mounts and drives this component itself, from its own `people` input. The preview then mounts none of its own, so nobody is drawn twice. The probe gives the scene nobody, so the probe's own mount is the only one on any version of the scene.

## Limits

- **The head rule's twelve.** At view A's B2 (96°) and view E's B3 (98°), the head rule puts a three-quarter face on a body seen side-on. These twelve are on the sheet, accepted by the Lead, 6 December, 17:12 UTC.
- **An empty place keeps nothing.** With nobody at a place, nothing of its station is drawn. Juno's laptop on the cart is the station's own drawing, so it goes with Juno.
- **Room A** has no painted path yet. Its places will be A1 to A5.
- Desktop Chromium is not a phone, not Safari and not a performance measure.
