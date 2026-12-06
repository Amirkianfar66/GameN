# Room people: Designer's runtime component

`room-people-0.2.0` draws the crew at a painted room's places, inside the room scene's own slots. It is the accepted Room B people: the page "Room B · all five views", version `1795033977-0ba3`, which the owner accepted on 18 November 2026. That page is kept on #335 under `design/room-views/people/room-b/`. The room scene imports this component and drives it, so Frontend passes nothing new.

0.2.0 adds Room A and the reach. Room A's people stand at their places in its five views, with `room: 'room-a'`: views A and D as the Lead accepted them on #403, and views B, C and E held (breathing and blinking), as the Lead's review sheet of 6 December 2026 draws them. `roomPeopleReach` says where the module paints, for Rooms A and B. Room B's drawing is 0.1.0's, unchanged.

- Source: [`design/phone-ui/components/room-people/`](../../../design/phone-ui/components/room-people/)
- Its test: [`packages/design-tokens/test/room-people.test.mjs`](../../../packages/design-tokens/test/room-people.test.mjs)
- Its check, in a browser under the production headers: [`design/tools/room-people-check.mjs`](../../../design/tools/room-people-check.mjs)
- Its reach, measured in a browser: [`design/tools/room-people-reach.mjs`](../../../design/tools/room-people-reach.mjs)

## Agreed on 6 December 2026

The Lead accepted the plan at 15:35, with the head rule, the first version's scope, the place and the version. The interface and the order of work were agreed with the Rooms builder; the Lead confirmed the order at 15:58 and settled the person's keys at 16:16.

- **The call.** The room scene calls `mountRoomPeople(input)` when it builds its slots, and drives the returned `{ update, suspend, resume, dispose }`. The scene's side is in room scene 0.7.1, by the Rooms builder.
- **Who is drawn.** Any of the nine at any place. The accepted cast at their own places is drawn as accepted. Any other character takes the place's station: its pose, props, lamps and finish, with the character's own figure and head.
- **The head rule.** Where the place's pose asks for a turned head and the character has none for the angle, the character wears its own approved head for the angle: the three-quarter face (looking down where the pose's head looks down) up to 118°, and the back view beyond. No new head is drawn.
- **Health.** Someone eliminated is not drawn, and the scene's tag reads "· Out". Someone injured keeps the standing pose, and the tag reads "· Injured". Painted down and injured poses come right after this version.
- **Not in this version:** the visits and the walkers (they need the public turn ends and the capsule's state, a contract change), the capsule's moving parts, and anything only for larger text. Reviews are at 390 × 844 with Standard text.

**Room A (0.2.0).** The owner made the B, C and E sheet Room A's last design review (via the Lead, 19:54 UTC). The Lead's rulings of 19:46 and 20:09 UTC:

- **Atlas at the crates** half sits on the lower crate's front edge, about 10° back, the right ankle over the left, with the feet on the place's spot.
- **Atlas's face** is turned as Room B's people's faces are (`headFlip`): from Atlas's right in B and C it looks the way he faces, and front-on in E.
- **Echo in E** leans in, with the hands on the junction box under the lower breaker row, and on that row. E's cabinet is painted about 0.25 m further away than the plan has it.
- **Lyra's wrench in B** has its jaw on the collar of the painted pipe, 0.1 m below the deck. The jaw below deck level is covered by the scene's part for the floor hatch in front of A5.
- **Mira** keeps view A's checklist pose in C and E, and **Vega** the groundwork's seated pose and chair in B and C, as in D.
- **The scene's parts in front of the people** are the Rooms builder's (#406). In view B, the crates' part in front of A4 is left out, because the person leaning there is the nearer one wherever they overlap (the Lead, 20:09).

## The reach (0.2.0)

Agreed with the Rooms builder and the Lead on 6 December 2026 (the Lead at 18:31 and 18:36 UTC). The room scene keeps the columns of a front layer wherever a person can be drawn, and this says where.

- **The call.** `roomPeopleReach(room, view, place)`. The room is `'room-a'` or `'room-b'`, the view `'A'` to `'E'`, and the place `'A1'` to `'A5'` or `'B1'` to `'B5'`.
- **It returns `null` where the view does not draw the place:** the viewer's own place, the place out of view, and anything it does not know.
- **Otherwise it returns `{ version: 'room-people-0.2.0', box: [x0, y0, x1, y1] }`,** frozen, in the view's plate pixels (1024 × 1536): whole pixels, clipped to the plate.
- **What the box holds.** The union, over all nine characters at the place, of every pixel the module paints there: the figure through its idle cycle (and its work, in Room A's views A and D), its floor shadow, and each drawn health state. Injured stands as Healthy, and someone eliminated is not drawn. It covers 390 × 844, 402 × 742 and 430 × 932.
- **There is no brace in it.** A braced figure moves by the scene's `{ dx, dy }`. The scene adds its own allowance for that, `ceil(2 × camera.across ÷ 390)` plate pixels a side, then its 16 px.
- **Room B's boxes are measured.** The reach tool mounts the module in a browser at the three phones, with the scene's own frame for each (`paintedFrame`). It puts each of the nine at each place in turn and samples the idle cycle at 16 moments of the ship's clock. Each layer is drawn again at 3 device pixels a CSS pixel, over a window wider than the layer, and every painted pixel is counted. A box is the measured union, outward to whole pixels and 2 px more, clipped to the plate.
- **Room A's boxes are measured too (0.2.0),** the same way, with the places and frames of the Rooms builder's Room A scene files at #335's `670c6f12`, at each phone. Room A's people work in views A and D, with moments as short as 250 ms (Mira's arms on the way down, Echo's wire coming out). So Room A is sampled every 100 ms through its longest work cycle, Mira's 11.2 s: 113 moments. Room B keeps the 16 moments it was measured with.
- **The bound they replace still holds in both rooms.** Each place's layer square, with room below the feet for the floor shadow (300 units across centred on the feet, 273 units above them and 110 below), holds every measured box. Each of Room A's boxes is inside that bound, the one the Rooms builder's front parts, version 2 (#406), were cut by. Room A's boxes were the bound in this version's first commit, `ca4bbcf0`.
- **The record** is [`review/reach.json`](../../../design/phone-ui/components/room-people/review/reach.json): 186 of 186 checks, over 107,514 layers measured at the three phones (Room B 15,984, Room A 91,530), with no painted pixel at the edge of the window drawn. Each view is measured on a page of its own. Injured's markup is Healthy's in every layer, and every measured box is inside its place's box at every phone.
- **The test** pins the boxes to the record and the record to this module file's sha256. Any change to the module needs the reach measured again, and the Rooms builder's guard fails if a box grows.

The boxes, `x0, y0, x1, y1` in each view's plate pixels; — where the view does not draw the place:

**Room B** (measured)

| View | B1 | B2 | B3 | B4 | B5 |
| --- | --- | --- | --- | --- | --- |
| A | — | 708, 741, 916, 1050 | 404, 675, 607, 1160 | — | 2, 668, 584, 1496 |
| B | 435, 692, 592, 1038 | — | — | 0, 703, 355, 1346 | 615, 687, 919, 1123 |
| C | 748, 690, 1013, 1033 | 123, 821, 539, 1432 | — | 436, 718, 659, 1066 | — |
| D | 66, 675, 600, 1473 | — | 755, 673, 965, 1223 | — | 405, 687, 660, 1148 |
| E | — | 289, 742, 473, 1065 | 47, 646, 530, 1536 | 739, 734, 968, 1126 | — |

**Room A** (measured)

| View | A1 | A2 | A3 | A4 | A5 |
| --- | --- | --- | --- | --- | --- |
| A | — | 754, 687, 933, 1087 | 384, 689, 584, 1086 | — | 24, 846, 397, 1447 |
| B | 435, 743, 606, 1097 | — | — | 21, 693, 397, 1328 | 766, 829, 947, 1126 |
| C | 751, 745, 945, 1083 | 76, 672, 368, 1390 | — | 379, 687, 594, 1087 | — |
| D | 38, 769, 395, 1431 | — | 747, 687, 1024, 1116 | — | 394, 816, 591, 1107 |
| E | — | 367, 688, 553, 1072 | 10, 689, 340, 1388 | 727, 687, 916, 1087 | — |

## Inputs

| Input | What it is |
| --- | --- |
| `room` | `'room-b'` (the default), whose places are `'B1'` to `'B5'`, or `'room-a'` (0.2.0), whose places are `'A1'` to `'A5'`. A change of room keeps nothing of the last room's slots, places or people: the same update brings the new room's. |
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

**Room A (0.2.0).** The files under `room-a-views/` are #403's at `d38d8d72` byte for byte, except the lines `sources.json`'s `roomA` lists. Each source is the file #403's view D set lays out at its path (view D's own, else view A's, else Room B's), with the sha256 #403's manifest gives it. The test rebuilds each one the same way.

- **12 files ported, 36 changes listed:**
  - 12 header lines that said the file was not in the repository;
  - 10 imports: Room A's own files in this folder, its excerpts, and `finishAt` from the excerpt 0.1.0 ported;
  - the walks cut from the camera, as 0.1.0 cut Room B's;
  - 13 changes for the drawing of views B, C and E, in four files (`views.mjs`, `people-views.mjs`, `stations-a.mjs`, `measured.mjs`), listed with "sheet" as their reason: the Lead's review sheet of 6 December 2026. Views A and D are #403's as accepted.
- **Three excerpts:** `at-capsule.mjs` (`placeInFrame`, with the two names it reads), `walk.mjs` (`offAxis` and its `rad`), and `cameras-a.mjs` (the visits' data with everything but the five cameras and the reports' people left out).
- The drawing of Room A in this module is the review sheet's, layer for layer: 150 of 150 layers the same across the five views, at the same moments.

## Evidence

Measured on 6 December 2026, in desktop Chromium at 390 × 844 (the 390 × 653 stage), with the port mounted in room scene 0.7.0's slots:

- **The accepted cast.** In all five views, the markup inside every layer (shadow, figure and front, held and at a moment) is the accepted page's byte for byte: 74 of 74 layers. The placement is within 0.06 px, because the accepted page's room data was rounded to 0.1 px and the scene's frame is exact.
- **Any of the nine.** All 135 pairs of character and place are drawn as the Lead's sheet of 6 December draws them: 333 layers, byte for byte.
- **The check** (`design/tools/room-people-check.mjs`): the preview bundled by Vite and served with the hosted game's production headers. 30 captures at 2× pixels, at 390 × 844 and 430 × 932, and the lifecycle probe as the page comes and with the device's Reduce motion: 62 checks, Room A's six each time among them (view A's three in plain slots: drawn, on the clock or held, frozen when suspended, another character, a change of room, disposed). Recorded on 0.2.0 at `958ba266`, with room scene 0.7.1. Room A's plates are the room scene's (0.8.0), so these captures show Room B. The record is [`review/check.json`](../../../design/phone-ui/components/room-people/review/check.json).
- **From room scene 0.7.1**, the scene mounts and drives this component itself, from its own `people` input. The preview then mounts none of its own, so nobody is drawn twice. The probe gives the scene nobody, so the probe's own mount is the only one on any version of the scene.

## Limits

- **The head rule's twelve.** At view A's B2 (96°) and view E's B3 (98°), the head rule puts a three-quarter face on a body seen side-on. These twelve are on the sheet, accepted by the Lead, 6 December, 17:12 UTC.
- **An empty place keeps nothing.** With nobody at a place, nothing of its station is drawn. Juno's laptop on the cart is the station's own drawing, so it goes with Juno.
- **Room A's work in views B, C and E** comes later, with the walks: there the people breathe and blink, held. In views A and D they work as accepted. Room A's visits and walks come with Room B's.
- **Room A's any of the nine** take the place's station with their own figure and head, as in Room B. Every Room A head is a traced one, the character's own approved drawing, so the head rule has nothing to replace there.
- Desktop Chromium is not a phone, not Safari and not a performance measure.
