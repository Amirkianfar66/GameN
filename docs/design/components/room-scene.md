# Room scene: Designer's runtime component

**Version:** `room-scene-0.8.0`. **Status (6 December 2026):** 0.8.0 adds Room A to the painted path, from one release with Room B, `room-views-1.1.0`, for the next test deploy with both rooms (the owner, 6 December, about 18:22 UTC). It is stacked on 0.7.1 (#401), with the people module's 0.2.0 (#405) merged in: 0.2.0 adds the reach Room A's front parts are cut by, and draws Room A's people as well as Room B's. 0.7.1, its base, wires the people's own module into the painted view: the scene imports the Motion & Cinematics builder's `room-people` and drives it, with a floor slot for each person's shadow. It runs on that module's own commit, `room-people-0.1.0` at `e51ee70a` (#398, stacked on #397), shown with it on one joint page for the Lead (6 December). 0.7.0, its base (#397), is the second step of the painted rooms' path, with Room B alone (the Lead's call). A match whose room art is `room-views-1.0.0` draws Room B as the painted view from the player's own place. The scene draws the plate, the sky in its openings, the bands and a slot for each person in their depth; the people's own module draws the people in those slots. The match's other rooms keep today's approved pictures, a fifth wider. 0.7.0 is built on 0.6.1, which keeps the Officer's "Blocked" pill on its own person's tag in a crowded room, on main at `51f2d67d`. Reviewed at one iPhone, 390 × 844, with the Standard text (the owner's profile of 3 December, recorded on #280); what is built for the other sizes stays.

0.5.1 answered two of Integration's source findings on #4 for the room redesign's first slice (#309): concealment drops the people and the films' marks too, and a Blackout window's held frame survives the Board view. The component was revised earlier for Frontend's source review of `03029b34` and its re-review of `ee691846` on #261, with the owner's "a fifth wider" framing added. 0.5.0 keeps the name tags whole and apart at the game's Large and Largest text (#222 item 34). Integration admits its module graph to the hosted build and registers the room art's version. It is not a release.

**What it is:** the room surface of the phone's room view, as the phone pack draws it. The game imports it as it is, and the preview mounts the same files. It follows the owner's decisions of 14 and 15 November 2026 ([ownership](../../architecture/visual-component-ownership.md)): Designer builds the visual component once; Frontend connects data, actions, navigation and lifecycle, and does not rebuild, restyle or copy it.

**Covers:**
- the rooms on sheets 20–24;
- the Blackout on sheet 30, with the frame held for the whole window and the opened-in-the-dark fallback;
- the room picture unavailable on sheet 45;
- the ambient motion on sheet 55 (DSN-REQ-23);
- the framing, the room's own control and the name tags of #222 items 1 and 34;
- the approved room pictures, `room-drawing-1.0.0` (DSN-REQ-18), through the art bundles;
- the owner's "a fifth wider" framing, with the rooms' extension above and below the pictures (11 November);
- the Officer's "Blocked" pill on sheet 21 (0.6.0).

## What changed in 0.8.0

The owner, 6 December 2026, about 18:22 UTC: "Lets finish Room A today then we use both rooms for the next test deploy stage". 0.8.0 is Room A at Room B's scope: its five painted views, its people in their slots (with the people module's 0.2.0), health, lights out, concealment, reduced motion and a remount. Walks and visits come later, for both rooms.

- **One release for both rooms.** `PAINTED_RELEASE` is `room-views-1.1.0`: Room A's five views and Room B's five.
  - Room B's 56 copies are `room-views-1.0.0`'s byte for byte, and its data module changes only its release name.
  - `painted.mjs` throws as it loads if the two rooms' data name different releases.
  - `room-views-1.0.0` stays in the tree, where the people module's own preview reads it. The scene no longer draws it.
- **Room A's views.** View A to E is the view from place A1 to A5 (`VIEW_OF_PLACE`, from each view's `from`).
  - A viewer with no place in Room A sees view A: the owner's rule (6 December, about 17:33 UTC, recorded on #280).
  - Each view shows three of the other four places. Someone at the fourth is out of view, and their chip is the scene's, as in Room B.
- **Room A's order.** People by their places, and each front part by its picture, drawn as a band (`front-*`): the piece of furniture nearer than the person before it. `slotOf` names Room A's places too, and every place has body, front and floor slots, as in 0.7.1.
- **Room A's front parts, version 2** (#406; the Lead, 6 December 2026: the rule of 16:45, the brace of 17:31, de-duplication at 19:25).
  - For anyone who can stand at a place, not only the accepted cast: each piece's pixels nearer than the place, in the columns of the people module's reach there (`roomPeopleReach`, `room-people-0.2.0`), widened by the 5 px brace and 16 px, in every row.
  - De-duplicated: a pixel held by several places' parts stays only in the nearest place's part, drawn right after that person and before any nearer one.
  - `fronts` in `room-views-room-a.mjs` records each place's columns and the module they came from. The test checks the module's reach, with the brace and 16 px, stays inside them.
  - The parts were cut by the reach's bound for Room A. The module's reach is now measured (#405 at `2d29f70f`), every box inside that bound, and the parts are not cut again (the Lead, 19:25).
  - One named exception and three named adjustments, from the Motion & Cinematics builder's measurements (the Lead, 20:09 and 20:48):
    - view B's crates part at A4 is left out: whoever stands there leans back on the crates and is nearer than them;
    - view E's A3 cabinet loses the hands and forearms of whoever leans in at the breakers;
    - view D's A1 workstation gains the desk's front edge before the seated waist and thigh;
    - view B's A5 floor hatch leaves the wrench in sight.
  - Room A's views are 505,688 to 644,738 bytes, under the 700,000 budget.
- **The round window (views B and D), as the owner's page of 28 November drew it.**
  - The sky is Room A's own window layer of the voyage: its glass circle (512, 210, r 89.8), the planet's limb and Room A's clock, 6 s behind the Command Room's.
  - It is stretched along the opening's fitted ellipse onto that ellipse, a stretch alone, so the sky stays upright. It is grown to cover every point of the opening's drawn outline, 1% over: B ×1.0171, as on the page; D ×1.0368, on the release's outline.
  - The release's mask cuts it to the plate's own black (`stretchedOpening()`).
  - Of that layer the scene keeps only its defs, the window's keyframes and its glass. The monitors, consoles, keys and lights belong to Room A's older pictures.
- **View D's mask is the release's recorded departure** (the Lead, 18:07 and 18:11). The bottom 40° of the window file's outline is traced again on the plate to lightness 0.25, with a 2° ramp at each end.
  - 79 rays move, by at most 4.02 px, and the opening goes from 32,353 to 32,443 px.
  - The guards: no pixel centre at lightness 0.25 or more under the sky, and the two end rays unmoved.
  - The window file (#335) is unchanged.
- **The people (`PEOPLE_ROOMS`).** The people module draws Room A's and Room B's people (`room-people-0.2.0`, merged from #405; it adds `roomPeopleReach` and Room A's drawing).
  - Room A's cast stands at their places: Vega at A1, Mira at A2, Echo at A3, Atlas at A4 and Lyra at A5. Any of the nine takes a place's station with their own figure and head. Views A and D work as the Lead accepted them on #403; in views B, C and E the people are held, breathing and blinking.
  - The scene names the room to the module (`room`, new in the module's input). In a room the module doesn't draw, the scene sends no room, so the module keeps its last and is given no slots.
  - The tags, chips and press squares in Room A are the scene's own, as in every room.
- **Lights out, concealment, reduced motion and the remount** follow Room B's painted path.
  - In the dark, the night rule darkens every picture and the window's sky is dimmed.
  - Concealed, the scene draws nothing.
  - The frame is held through a Blackout window and a remount.
- **The other rooms on `room-views-1.1.0`.** The Command Room, the Hospital and the Jail draw today's approved pictures, a fifth wider, as under 1.0.0 (`WIDER['room-views-1.1.0']`).
- **The tools.**
  - `design/tools/room-views-release.py` makes Room A's copies:
    - the plates at quality 92, or the lowest quality above that which passes, up to 94;
    - the window masks drawn from the window files with a 4 × 4 soft edge;
    - view D's departure, recorded and guarded;
    - the front parts named by each view's version 2 record where there is one (`occlusion-<X>-v2.json`), else version 1's.
  - `design/tools/room-views-data.mjs --room room-a` writes `room-views-room-a.mjs`, with each window's ellipse and growth, and version 2's columns (`fronts`).

## What changed in 0.7.1

The people of a painted view are the Motion & Cinematics builder's own runtime component, `design/phone-ui/components/room-people/room-people.mjs` (`room-people-0.1.0`). The scene imports it as it is and drives it; Frontend passes nothing new. The order agreed with the Lead and that builder on 6 December: their stub first, then this wiring against it, then one joint page for the Lead before anything is pushed.

- **The call.** When the lit room first shows a painted view, the scene mounts `mountRoomPeople(input)`. After that, each change sends `update(next)` with only the inputs that changed (`roomPeopleUpdate()`). The input is `roomPeopleInput()`'s:
  - `slots`, `frame` (`k`, `tx`, `ty`), `view` and the view's `places`;
  - `people`: people are those at the drawn view's places, the viewer included when the view shows their place (the Lead, 6 December). Each has exactly `seat`, `character`, `place` and `health` (`ROOM_PEOPLE_KEYS`): the one list in the module, in this call and in its test (the Lead, 6 December).
    - The view from the viewer's own place never shows that place, so there the viewer is not passed.
    - A view asked for (`view`) that shows the viewer's place passes them like anyone there, as the scene draws their tag and press square there.
    - Anyone out of view is not passed; the out-of-view chip stays the scene's;
  - `standIns`, `brace`, `clock`, `reducedMotion` (the game's or the device's) and `status`, as the scene has them.

  Nothing else is read of a person, and the viewer's offers (`targets`) and the room's control are never read.
- **The slots.** Every place now has three: `body`, `front` and `floor`.
  - The floor lies under every band, at z 5, over the plate, the sky and the extension bands. The module draws each person's shadow there.
  - Where the view's order names no front for a place (view A's B3 and B5, view D's B1), the front lies just over the body, under the order's next entry.
- **The brace is clamped** to the blocked film's largest recoil, 2 CSS px across and 1 up or down (`BRACE_LIMIT`). `apps/game/hosted/board-v2-drawing/blocked-film.mjs` moves the figure by [−2, 1] times an ease from 0 to 1. A finite brace past the limit is clamped, never refused; a malformed one is still a `TypeError` (the Lead, 6 December). The module moves a figure and its shadow by exactly the brace, so the limit bounds how far anyone at a place can draw, and the people's builder counts it in each place's reach.
- **The lifecycle,** as agreed with the module's builder:
  - Going dark or concealed: `update({ slots: null, … })` with nobody, then the scene empties every slot itself, whatever the module did.
  - Lit again, a new size or a new view: the new slots and frame in one update. The module draws the clock's moment.
  - The scene's own `suspend()` and `resume()` are forwarded after its update. The module freezes rather than taking anything down, since the room stays on screen when the window only loses focus.
  - The module's `dispose()` goes with the scene's. A remount is a new mount on the same clock.
- **Drawn:** the module draws the accepted Room B people in their places' slots, each with a floor shadow. In the dark and concealed, nobody.
- **The slots are full size,** each the whole stage, empty until the module draws in it. The check the Lead asked for on 6 December, one painted view at 390 × 844 and device scale 3 (CDP LayerTree):
  - 0.7.1 composites the same 71 layers, with the same total bounds, as 0.7.0, with and without the people.
  - One slot is composited for overlapping the sky's animated layers: B5's body in 0.7.0, B5's floor in 0.7.1. The bands between the two are rasterized in that layer rather than the root, which moves a few pixels of the painted captures by at most 5 of 255 before JPEG. 0.7.0's own captures are byte-identical run to run.

## What changed in 0.7.0

The owner approved the painted rooms for the game's room view on 30 November 2026 (recorded on #280). On 2 December the owner approved Room B in the game as the Lead's page showed it: the camera on each phone, the lights-out look, and the shared display's framing, with Mira's view (A) as the display's view (also on #280). The Lead set the order: Room B first, alone; `room-views-1.0.0` its own release, prepared as a candidate outside `design/releases/`; `room-drawing-1.0.0` unchanged for pinned matches and as the fallback.

- **The painted path (`painted.mjs`).** With `roomArt: 'room-views-1.0.0'`, Room B is drawn from its painted view:
  - its plate;
  - the sky in its openings;
  - its bands, far to near, as `room-views-room-b.mjs` orders them;
  - between the bands, two slots for each place the view shows: the person's body, and what is drawn in front of the bands that cover them.
- **The view (`view`, new input).** Each of Room B's five places sees its own view: B1 to B5 are views A to E.
  - `view: null` draws the view from this viewer's own place. A viewer with no place in the room, such as a shared display, gets the room's set view: A, Mira's view, which the owner chose for the display on 2 December.
  - The view is held with the frame: through a Blackout window, while concealed and across a remount (`hold()` keeps it in its context), since whose place it is may not be known in the dark.
- **The frame.** On every stage, a painted view shows the same 854.49 plate pixels across, centred, with the stage's middle on plate row 767.4. A phone only scales and moves the plate, so the frame depends on nothing but the stage's size. `layout().frame.k` is CSS pixels per plate pixel, and `layout().frame.view` names the view.
  - Every person stays in view across the full width, and the sides are never cropped.
  - A stage taller for its width than the plate, such as a 20:9 Android phone (412 × 915, a stage of 412 × 781), shows the plate's full height and about 20 px more above and below. Extension bands fill that from the plate's edge, falling into the room's shadow, as 0.3.0's extension did (the Lead, 30 November).
  - Where the skylight's glass meets the plate's top, the sky goes on into the band, under a veil of the same fall, so it darkens as the walls do rather than stopping at a black strip.
  - Only the bands a stage shows are drawn, so the other phones load none.
- **The sky.** It is the room scene's own voyage, in the openings, placed as the page the owner accepted on 18 November placed it (the people's `skylight.mjs`, ported here):
  - the glass is cut to the stage;
  - Room B's cream world rises low in the skylight;
  - a wall window shows no home world, and its clock runs ahead of the skylight's, so nothing the ship passes is in both at once;
  - each opening is cut to the plate's own black by its mask.

  It runs on the ship's one clock, as every window does.
- **Lights out (my design, approved by the owner on 2 December).** The whole room by the game's night rule (`lighting.mjs`), applied to each pixel by an SVG filter: the ink-to-steel ramp by the root of the luminance, with a trace of the colour's hue. The voyage is dimmed by the night rule's space mix, and nobody is drawn.
- **The people.** The scene draws no crew figure in a painted view.
  - `scene.slots` gives each place's slots, `{ body, front }`, for the people's own module to draw in. It is `null` in the dark, while concealed and with today's pictures.
  - The scene draws the tags, the turn mark and the offered press squares, for the places the view shows. A press square is the place's own, at least 44 px, and steps clear of the shell's overlays as 0.6.0's squares do.
  - `layout().offView` lists who is in the room but not in the view: the viewer, whose eyes it is, and whoever stands out of its slice.
- **The out-of-view chip (the owner's rule of 17 November, recorded on #280).** "Presence is public: the person in a player's blind place shows as a chip on the right edge, for example 'Juno · out of view'. That chip is also how they are targeted where the rules allow it."
  - Whoever is in the room but outside this view, other than the viewer, has a chip on the right edge, 8 px inside it: their number, their name, "· out of view" and a chevron pointing out. A viewer with no place in the room also sees a chip for the person at the view's own place.
  - It looks like a name tag. It sits level with the room's name, in the ceiling's corner where nobody stands in any view, so it stays put whether or not anyone is offered. Further chips go one under another. Where the text is too large for the name and a chip side by side, as at the Largest text, the chip goes under the name.
  - It keeps 6 px clear of the room's name and control, the shell's overlays (a choice's bar moves it down), what the art keeps clear, and every offered square. While offered it keeps 12 px clear, so its ring is clear too. The tags keep clear of it.
  - Offered (`targets.seats`), it is a button at least 44 px tall, and never shorter than the plain chip, with a press square's ring. A tap gives `onSeat` that seat, as a press square's does. Picked, its ring is the press square's picked ring. Otherwise it takes no taps.
  - None in the dark, while concealed, or with today's pictures, which show everyone.
- **The pictures and their budget.** `design/room-views/release/room-views-1.0.0/` holds the candidate. `design/tools/room-views-release.py` writes it and checks it, by the Lead's budget of 30 November:
  - The cut is the part every supported stage shows: x 84 to 940, the plate's full height.
  - The plate is WebP at quality 92. The bands and masks are WebP lossless, with their alpha.
  - Each view's two extension bands are drawn by code from the plate's edge, WebP at quality 92 with lossless alpha. Where a window's mask meets the edge, a lossless continuation of the mask lets the sky go on.
  - 56 copies, 3,028,056 bytes for the five views, each under the 700 KB budget: A 650,280, B 565,484, C 660,346, D 606,066 and E 545,880.
  - Plates: SSIM mean 0.9873–0.9882, 1st percentile 0.9594–0.9632. Extension bands, against the bands drawn again: SSIM mean 0.9952 or more, 1st percentile 0.9874 or more, alpha exact. Bands, masks and the masks' continuations: exact.
  - Each copy is pinned beside its master's sha256. The copies carry no content credentials (the masters keep theirs), and the manifest marks each one AI-generated.
- **The data.** `design/tools/room-views-data.mjs` writes `room-views-room-b.mjs` from the room views' files (#335) and the candidate's manifest: 61,499 bytes, 11,780 gzipped. Writing it again, and checking the candidate against its masters, need #335's files: 0.7.0 depends on #335.

Not in 0.7.0 yet, and listed: the wall screen's atom diagram (views B and C; the painted screen stays black), the food capsule's moving parts (a game part, through a hook like the fixed rooms'), the "You" pill, the shared display's own framing (approved on 2 December; until then a display is framed by the phones' rule), and the people's module fitted to the slots (the Motion & Cinematics builder's, after the hold).

## What changed in 0.6.1

Gameplay UI's comparison for connecting 0.6.0's two inputs (3 December) put Room A at the Largest text during the Hacker's Scan, with Player 1 blocked, under the choice's bar and the "Other rooms · 1" chip:

- At 402 × 742 the pill found no free place over Player 1's tag and stayed where it was, on Player 2's tag, which hid its icon.
- At 390 × 844 and 430 × 932 it moved up past three other tags to just under the bar, level with "You": 141 and 156 px from the pill's foot to the top of its own tag. There it read as theirs as much as Player 1's.

Now the pill and its person's tag are placed as one, before the other tags, by the same rules:

- The pill is always centred over its own tag and 8 px above it, as sheet 21 draws it. Where the two would meet an overlay or the room's name or control, they move together.
- The other tags give way to the two, 2 px clear, as they give way to each other.
- Where no place clears the overlays and the room's name and control, the two stay together at the tag's own place, as a lone tag does. A tag that then finds no free place stays at its own place too. So the pill never leaves its tag and is never placed on another person's tag; another tag could meet it only if the overlays covered nearly the whole room.
- Without `blocked`, every tag is placed exactly as 0.6.0 placed it.
- The check now captures the owner's phone, 402 × 742, as well (33 captures). The probe adds one `blocked` check: a crowded Room A at the Largest text, under a choice's bar and the chip, at each of the three phones, with each of its five people blocked in turn.

## What changed in 0.6.0

The Lead's step 1 of the painted rooms' path (30 November): three changes the painted views need, made first in the component as it is, with today's pictures.

- **The shell's overlays (`overlays`).** The shell lays its own boxes over the room: a choice's bar across the top (sheet 29), the "Other rooms · n" chip at the foot. At the Largest text that chip is 340 px wide, and on the owner's phone it lay over Lyra's press area in Room A's painted view A (#335's open case).
  - Now a press square under an overlay steps clear of it. It moves the least distance that keeps it 4 px from every overlay, still on its own place (its centre inside the place's painted outline, standing or down) and inside the scene.
  - Where no step can do that, the square stays where it is, and `layout().covered` names the place, so Frontend can offer that choice another way (the board's List).
  - The frame never moves for an overlay. An overlay comes and goes with a choice, while T1 holds the room still. In a Blackout window the frame stays held, and only the squares an overlay meets step aside, then step back when it goes.
  - The tags and the Blocked pill keep clear of every overlay too.
- **The tags' kept-clear boxes.** The tags already kept clear of the room's name and its control. Now they also keep clear of the overlays and of the boxes the room's art keeps clear: a window's voyage, a screen, a hatch. `roomSceneKeepClear()` places those art boxes with the frame. Today's pictures keep none, so their tags are exactly where 0.5.1 put them. The painted views bring theirs in 0.7.0.
- **The windows option.** `ambientLayer(room, frame, { dark, windows })` draws the voyage in the windows given, and nothing else of the room's moving parts. A painted view draws its own screens and lights.
  - `fitWindow(room, panes, { unit })` makes such a window from a view's panes. It uses the room's own view of the voyage, placed in that glass as the room's window places it.
  - On the Command Room's and the Hospital's painted panes, it gives exactly the window that the fixed rooms' parts module (`fixed-room-parts-0.1.0`) fits today. That module can therefore pass its windows here instead of editing the room scene's list while it draws.
  - A window that is not one is refused (`TypeError`): a bad shape, path data that is not plain, a home world other than the cream one, or a glass too wide for the voyage's loop.
  - Without `windows`, the layer is byte for byte 0.5.1's, in every room, lit and dark.
- **The Officer's block (`blocked`).** Sheet 21's paper pill, "Blocked" with the block icon, is centred over the blocked person's tag and 8 px above it, as the pack draws it. It grows with the text size and keeps clear of every tag, the room's name and control, and the overlays.
  - It shows only while the lit room shows that person.
  - It is public, but concealment drops it with the people, so a wake with the status alone shows none.
  - The connection drew its own 16 px badge on the press square. Gameplay UI's connection of these inputs replaces it with this pill in the room view; the board keeps its badge.

## What changed in 0.5.1

Integration's review of #284 against this component (#309, and #4) found two lifecycle gaps. Neither is an observed leak between players. Both are fixed in the component, and the second needs the mount's part too.

- **Concealed, nothing this viewer was shown is kept.** The input dropped the offers and the control, but kept the people, `self`, `active`, the films' stand-ins and recoil. A wake that gave the status alone drew them all again.
  - Now concealment drops them too, so only a fresh input brings the people back. The frame, which is geometry only, stays where it was.
  - Run against 0.5.0, the probe's new check fails: after a status-only wake, four people, their tags and "you" came back.
- **A Blackout window's held frame survives a remount.** The game removes the scene for the Board view and mounts a new one on the way back. Its held frame was lost, so a return in the same dark window framed every place (the cold fallback), and the press squares moved.
  - Now `hold()` gives the held frame, as coordinates only: no seat, no person, no target.
  - A scene mounted with it as `heldFrame` keeps it while the same window lasts, in the same room and roster. Otherwise it frames afresh.
  - The mount keeps it across the Board view, with the match, the viewer and the art, and drops it when the window ends. That part is #284's: it lands after the Food pins are reconciled, as Integration asked.
  - Run against 0.5.0, the probe's new check fails: `hold` is not a function.

## What changed in 0.5.0

#222 item 34 asks for the name tags "whole, and apart from each other" at large text (sheets 21, 26 and 53). At the game's Large (150 %) and Largest (200 %) text, 0.4.0 drew them neither way in Room B, at both phone sizes:
- the number's disc grew past the pack's 26 px pill;
- Hana's tag lay over Cleo's name.

| Changed | What it does |
| --- | --- |
| The tag's pill | Its height, padding, gap and office badge are the pack's at the standard text (26, 9 and 3, 5, and 18 px), in the tag's own em. The pill grows with its words, so nothing spills out of it |
| Where the tags go | `layoutTags()` in `../tag-layout.mjs`: the board's tags' rules, moved there from `board-tags-0.1.0` (#298) when the room scene became their second user. Each tag goes where the pack puts it: centred on its press square and 2 px above the square's foot, 4 px inside the scene, and no lower than 34 px above the scene's foot (the 8 px inset and a 26 px tag). Where two would meet, one moves up, or else down, no further than it needs; "You" gives way first. Every tag stays clear of the room's name and its control |
| When they are placed | Once the room's name and control are drawn, by layout offsets, not boxes on screen, so a transform around the scene (the board's zoom) never moves a tag |

At the standard text, where no two tags meet, each is exactly where 0.4.0 put it. The probe adds three `tags` checks: the standard text, then the Large and Largest text at both phone sizes. With 0.4.0's tag code in place, the same probe passes the first and fails the other two, its tags neither whole nor apart.

## What changed in 0.4.0

The owner decided on 15 November that Designer writes the game's connection for all five rooms ([owner-decisions.md](../owner-decisions.md), #280). The game's room view keeps films that this component does not draw yet: the medical and rescue films, the captain's walk, the Jail's release and eject, the transit, Blackhole and arrival field, "ATTACK BLOCKED" and the Blackout's fade. 0.4.0 adds what they need to sit inside the scene at their own depth:

| Added | What it does |
| --- | --- |
| `standIns: [seat]` | Those people's figures are not drawn, because the game's film draws them (a gowned patient, a walk, a release). Their tag, turn mark, press square and place in `layout()` stay |
| `brace: { seat, dx, dy }` | Moves that person's figure by `dx`, `dy` CSS pixels: the recoil of "ATTACK BLOCKED". The tag, press square and everyone else stay. Updates that change only `brace` or `standIns` redraw nothing else, so a film can send one every frame. From 0.7.1 the offset is clamped to `BRACE_LIMIT`: 2 px across and 1 px up or down, the blocked film's largest recoil |
| `scene.films` | A container for the game's films inside the scene's stacking context, making none of its own, so what the game puts there interleaves with the scene by z-index (see [Films](#films)). Hidden while concealed; `null` after `dispose()` |

Nothing else changes: the same pictures, framing, people, offers, states and records. The probe adds three `films` checks.

## What changed in 0.3.0

The owner's "a fifth wider" (11 November 2026: "approved, go with a fifth wider"), which Frontend's re-review asked for before visual acceptance. It ships with the approved pictures, whose extension it draws:

- **Framing:** a match whose room art is `room-drawing-1.0.0` frames each room a fifth wider. The scale is the filled view's times 0.8, unless the people present already zoomed it out further.
  - The rest of T1 stands: everyone present is whole, every press square is whole and at least 44 px, and the frame is held through the Blackout.
  - This is ship life's framing (#230), without its activities and food capsules, which the game does not draw.
- **Older art:** a match on older art keeps the pack's framing (#229), with no extension. The new input `roomArt` names the room-art release the match's bundles carry.
- **The extension:** in a wider view, above and below the picture, each room's extension continues its ceiling and deck, lit and with the lights out.
  - These ten pictures are the component's own (`room-scene/assets/`). They are written by `design/tools/room-scene-extend.mjs` from the approved pictures.
  - The five lit ones are ship life's drawing, which the owner saw in #230's framing sheets, unchanged.
  - The five lights-out ones are drawn the same way from the lights-out pictures, by the same night rule those pictures were made by.
  - Like the room pictures, they load through the art bundles: Integration registers them with DSN-REQ-18.
- **The preview** frames as a match on the approved pictures. Its new `today` state shows older art.

## What changed in 0.2.1

Frontend's re-review of 0.2.0 (`ee691846`) passed the hold, the viewer's data and the focus, and found one more case of the voyage's time:

| Finding | Now |
| --- | --- |
| P2: an update that both rebuilt the pictures (a new size) and stopped the voyage (the clock withdrawn, reconnecting, Reduce motion) lost where it stood: it jumped to 0 s or to the clock | Every update reads where the running voyage stands before it replaces any picture, and a voyage that stops there stands at that moment. That includes a voyage concealed while running, which shows again where it stood |

The probe has four more checks for it: the three changes, each in one update with a resize, and concealment. On `ee691846` all four fail, with the reported jumps (to 0 s, to the clock); on 0.2.1 they pass.

## What changed in 0.2.0

Frontend's four findings on `03029b34`, and what each now does:

| Finding | Now |
| --- | --- |
| P1: the held frame reset on a resize | A Blackout window keeps one frame, and the size it was made for, through any change of size, insets, people or lights, lit and dark. The frame and every press square stay put until the window ends or a differently named one begins. `hold` takes the window's id |
| P1: `layout()` gave who was where in the dark and concealed | `layout().people` is empty unless the lit room shows them. The offers and the room's control are dropped when the scene is concealed or its viewer changes. Concealed, the scene's name is "Room hidden". After `dispose()`, `layout()` is `null` |
| P2: a still voyage was re-timed on every update | A still voyage samples its moment once and no update moves it, whatever the clock does. It goes back on the clock when it runs again. With no trusted clock ever given, it stands at 0 s |
| P2: the control and the positions were rebuilt on every update | Every control, position, press square and card is kept by its id and changed in place, so the focus stays with it. Unavailable ones use `aria-disabled` and stay focusable. Only an offer that ends moves the focus: to the scene, then `onFocusReturn` says which one ended |

The browser probe in `preview/probe.mjs` covers each one under the production headers, as listed below. On `03029b34` the same probe fails 15 of its 19 checks.

## Files

Designer's, runtime-safe, in `design/phone-ui/components/`:

| Path | What |
| --- | --- |
| `room-scene/room-scene.mjs` | `mountRoomScene()`, `nextRoomSceneInput()`, `roomSceneFrame()`, `roomScenePlaces()`, `roomSceneKeepClear()` (0.6.0), `viewOfFrame()` and `roomSceneView()` (0.7.0), `roomPeopleInput()`, `roomPeopleUpdate()`, `ROOM_PEOPLE_KEYS` and `BRACE_LIMIT` (0.7.1), `seatNumber()`, `ROOM_NAMES`, `ROOM_SCENE_DEFAULTS`, `ROOM_SCENE_VERSION` |
| `room-scene/painted.mjs` | 0.7.0: the painted path. `PAINTED_RELEASE`, `PAINTED_ROOMS`, `VIEW_OF_PLACE`, `SET_VIEW`, `paintedView()`, `paintedFrame()`, `paintedPlaces()`, `paintedSkies()`, `nightFilterMarkup()` and `mountPainted()`; `FLOOR_Z` (0.7.1) |
| `room-scene/room-views-room-b.mjs` | 0.7.0: Room B's five painted views (pictures, camera, places, glass, order and kept-clear boxes), written by `design/tools/room-views-data.mjs` |
| `room-people/room-people.mjs` | 0.7.1: the people of a painted view, the Motion & Cinematics builder's own component, imported as it is: `mountRoomPeople()`. Not part of this component's files |
| `room-scene/room-scene.css` | Every style, scoped under `.ms-room-scene`; it imports `ambient.css` |
| `room-scene/framing.mjs` | `phoneFrame`, `paintedExtent`, `pressRects`: the pack's framing (T1 as corrected in #229); `clearOfOverlays` and `OVERLAY_CLEAR` (0.6.0): the press squares clear of the shell's overlays |
| `room-scene/figure-extents.mjs` | The measured outlines the framing needs, written by `design/tools/phone-ui-figure-extents.mjs` |
| `room-scene/ambient.mjs`, `ambient.css` | The ambient layer and its keyframes; `fitWindow()` and the `windows` option (0.6.0) |
| `room-scene/room-art.mjs` | `ROOM_ART` and `roomLayers()`: each room's pictures by the CSS property its bundle defines |
| `room-scene/room-extension.mjs` | `WIDER`, `zoomFor()`, `REACH`, `ROOM_EXTENSION` and `extensionLayer()`: which art is framed a fifth wider, and each room's extension pictures by the CSS property its bundle will define |
| `room-scene/assets/` | The ten extension pictures, `<room>.extend.svg` and `<room>.extend-dark.svg`, written by `design/tools/room-scene-extend.mjs` |
| `icons.mjs` | The phone interface's icon family |
| `tag-layout.mjs` | `layoutTags()` and `TAG_RULES` (0.5.0): where the name tags go, whole and apart, shared with the board's tags (#298). Pure: measured boxes in, places out |
| `room-scene/preview/` | Development only: the preview on the pack's synthetic fixtures, and the lifecycle probe (`probe.mjs`) |
| `room-scene/review/` | The check's captures and `check.json` |

0.7.0's pictures are a release candidate outside the component and outside `design/releases/`: `design/room-views/release/room-views-1.0.0/` (the web copies, `manifest.json` and `check.json`), written and checked by `design/tools/room-views-release.py`. Integration admits it with the budget.

**Used unchanged**, already in the hosted graph:
- `apps/game/hosted/board-v2-drawing/slots-four.mjs`, `fit-four.mjs` and `lighting.mjs`;
- `apps/game/hosted/scene-drawing/frame.mjs`, `body.mjs` and `gestures.mjs`;
- `apps/game/hosted/crew-runtime.mjs`: the crew figures, their idle motion and each match's art pins, through `@mothership/contracts`.

**One source:**
- The pack's prototype re-exports the component's ambient layer and outlines.
- The pack's `art.mjs` and `icons.mjs` are pinned byte for byte by the frozen Food release (`docs/integration/food-consumer-source-2026-11-13.json`), so they stay as they are for now. The component holds the runtime copy of their framing and icons, and `room-scene.test.mjs` checks that both give exactly the same results: every frame for every room, roster, size and number of people, every outline and every icon.
- When Integration moves those pins, the pack's two files re-export the component's too.

## Mount, update and dispose

```js
import { mountRoomScene } from '…/design/phone-ui/components/room-scene/room-scene.mjs';
import '…/design/phone-ui/components/room-scene/room-scene.css';

const scene = mountRoomScene(host, input, { onSeat, onSlot, onControl, onFocusReturn });
scene.update({ ...changes });  // any inputs; the rest stay
scene.suspend();               // backgrounded: every animation stands still
scene.resume();                // foregrounded: back on the clock
scene.layout();                // { frame, places, people }: see below
scene.films;                   // 0.4.0: the container for the game's films, or null after dispose()
scene.dispose();               // removes the element, its listener and the crew's mounts
```

- **The host:** an element Frontend places between the app's bars. The component appends one child, `.ms-room-scene`, of exactly `size`.
- **On update:**
  - People are kept by seat, so a figure's idle motion carries on. Controls, positions, press squares and cards are kept by their id and changed in place.
  - The frame is worked out again only when the room, the roster, the room art, the size or the people the lit room shows change, and never during a hold (except a change of room, roster or room art).
  - `people: []`, `targets: null` and `control: null` replace what was there.
- **To resize:** `update({ size })`. During a hold, see below.
- **Lifecycle guarantees:**
  - `dispose()` is safe to call twice. After it, `update()`, `suspend()` and `resume()` do nothing, `layout()` returns `null`, and no callback fires: the listener is gone and a pending `onFocusReturn` is dropped.
  - `resume()` follows the current inputs. The voyage runs only while live, in motion and with a clock; the crew moves only while live.
  - `layout()` returns a new plain snapshot on each call; changing it changes nothing.
  - Each mount is independent. A new match, seat or art version is a new mount, after disposing the old one, and nothing carries over between mounts.
- **Ids:**
  - A seat is the id the presentation model gives (`'seat-4'` or `4`), and `onSeat` returns that same id.
  - A position is the room's place id (`'B1'`–`'B5'` in Room B), and `onSlot` returns it.
  - Each person shown in the lit room needs a `character` (a crew id) and a `name`. In the dark the scene needs no one: pass `people: []`.

### The hold: one frame for a whole Blackout window

- **Pass** `hold` as the Blackout window's id, from the app's own Blackout state, for the whole window: its lit seconds and its dark ones. No gameplay field or phase timing is needed. `hold: true` holds a window Frontend does not name. The lights out with no `hold` also holds.
- **Held:** the frame, the size it was made for and every press square stay exactly where they are, whatever the size, the insets, the people or the lights do. A hold that begins lit frames the room as it is then; one that begins in the dark keeps the last lit frame.
- **During a resize in a hold:** the scene's element takes the new size at once. The room, the people's places and the press squares keep their pixel positions from the scene's top left. A larger space shows the scene's background at its far edges, and a smaller one clips them, until the window ends. The room's name and its control follow the new size: they are not geometry.
- **The hold ends**, and the room is framed again in the current size, when `hold` is cleared with the lights on, or when a window with a different id begins. A different room or roster frames afresh.
- **Opened in the dark** with no frame to keep, it frames the `people` given (Frontend's public pre-Blackout board) or, with none, every place as if occupied: the fallback depends only on the room and the phone.
- `roomSceneFrame(state, previous)` is the same rule as a plain function, for Frontend's own tests.
- **Across a remount (0.5.1):** `scene.hold()` gives the held frame as coordinates only: `{ context, window, k, tx, ty, zoom, panel, cold }`, frozen, with no seat, person or target. It is `null` outside a window and after `dispose()`.
  - Before the mount removes the scene for the Board view, it keeps `hold()` with the match, the viewer, the room and the art.
  - Mounting this room again in the same window, it passes that as `heldFrame`. The new scene keeps the frame and every press square, in any size.
  - A different window, room or roster, or the lights on with no window, frames afresh. The mount drops what it keeps when the window ends, the match or the viewer changes, or the art changes.
  - `heldFrame` takes exactly what `hold()` gives. Anything else, such as a person or a seat, is refused.

### `layout()`

```js
{
  frame: { k, tx, ty, panel: { width, height }, held, window, cold },
  places: [{ slot, left, top, side }],   // each place's press square: the room's neutral geometry
  people: [{ seat, slot, left, top, side }],  // who is where: only while the lit room shows them
  covered: [slot],                     // 0.6.0: places whose press square an overlay covers, with no step clear of it
}
```

- **Coordinates:** CSS pixels from the scene's top left. `panel` is the size the frame was made for; during a hold it can differ from `size`.
- **Who is where:** only while the room is lit and not concealed. In the dark and concealed, `people` is empty and the rest is geometry alone: no seat and no person.
- **After `dispose()`:** `null`.
- **The text alternative** (the list of people, #222 R3) is Frontend's, built from `layout().people`, so in the dark and concealed it lists nobody.

### Films

`scene.films` is where the game puts the films this component does not draw yet. It is a container in the scene's own stacking context that makes none of its own, so each film interleaves with the scene by its z-index, on the scene's scale:

| Layer | z-index |
| --- | --- |
| A room picture at a depth | 2 × depth + 1 |
| A person's body at a depth | 2 × depth |
| A person's front parts (a desk, a bench) | 1500 + depth |
| The turn mark | 3001 |
| An offered position | 3050 |
| A press square | 3100 |
| A tag, and the Blocked pill (0.6.0) | 3150 |
| The room's name and its control | 3200 |

- **Coordinates:** CSS pixels from the scene's top left, as in `layout()`. `layout().frame` (`k`, `tx`, `ty`) places the room's 1024 × 768 drawing.
- **In a painted view (0.7.0)** the room's layers are, from the back: the plate at 1, the sky at 2, the extension bands at 4, then the view's order, its i-th entry (a band, or a person's slot) at 10 + 10 × i. The marks, squares, tags, name and control keep the values above. `layout().frame` places the plate's 1024 × 1536 pixels. The films' place in a painted view is not designed yet.
- **A film that draws a person itself** names that seat in `standIns`, and the scene leaves the person's figure out. A recoil is `brace`.
- **The scene never touches** what the game puts in `films`. It hides the container while concealed, and removes it with the scene on `dispose()`.

## Inputs

There are two audiences:

- **The public board:** the room, its art and who is in it, the same for every phone.
- **This viewer's own:** `self`, `targets` and `control`. These are viewer-authorized: give a phone only its own player's current offers and control. A shared display gets `self: null`, no `targets` and no `control`, and never another player's targeting state.
  - The component drops `targets` and `control` when the scene is concealed, and does not keep them for when it shows again.
  - It also drops them when `self` changes, unless the same update gives the new viewer's own.

No input carries a role, a team or any other private fact.

| Input | Audience | Default | What |
| --- | --- | --- | --- |
| `room` | Public | `'room-a'` | `'room-a'`, `'room-b'`, `'command-room'`, `'hospital'` or `'jail'` |
| `roster` | Public | `9` | 7, 8 or 9: which table of places |
| `size` | Phone | 390 × 640 | `{ width, height }`: the room area between the app's bars, in CSS pixels |
| `insets` | Phone | `{ top: 46, bottom: 8 }` | The room's name sits in the top inset; the bottom inset keeps the last press square off the tabs |
| `people` | Public | `[]` | `[{ seat, number?, slot, character, name, health, office }]`: who the lit room shows. `health` is `'Healthy'`, `'Injured'` or `'Eliminated'`; `office` is `'captain'`, `'officer'` or `null`; `number` defaults to the digits of `seat` |
| `active` | Public | `null` | The seat whose turn it is: the turn mark |
| `self` | This viewer | `null` | This phone's seat: the tag that reads "You". `null` for a shared display |
| `lighting` | Public | `'lit'` | `'lit'` or `'dark'` |
| `hold` | Public | `null` | The Blackout window's id, `true` for one not named, or `null`: see the hold |
| `targets` | This viewer | `null` | `{ seats, picked }` (people) or `{ slots, picked, icon }` (empty positions): only this viewer's current offers |
| `control` | This viewer | `null` | `{ id, label, icon, enabled, kind }`: the room's own control, such as "Windows · 2" (`kind: 'button'`), or the Jail's "Detained · you can still vote" (`kind: 'status'`). The label is shown as given; the component infers nothing from it. In the pack, Room B's control opens the Windows panel (sheet 34) and its number counts the windows that panel lists. If that count is not authorized for this viewer, the label carries no number |
| `status` | Phone | `'live'` | `'live'`, `'stale'` (reconnecting) or `'concealed'` |
| `artReady` | Phone | `true` | `false` once the room pictures failed to load: sheet 45 |
| `clock` | Public | `null` | `{ now }`: the match's trusted server time, for the voyage. `null` means no trusted clock |
| `reducedMotion` | Phone | `false` | The player's Reduce motion; the device's setting is honoured as well |
| `interactive` | Phone | `true` | Whether this surface takes taps now |
| `versions` | Public | `null` | The match's pinned art versions, passed to the crew runtime |
| `label` | Phone | `true` | Show the room's name |
| `standIns` | Public | `[]` | 0.4.0: seats whose figure the game's film draws instead. Their tag, turn mark, press square and place stay |
| `brace` | Public | `null` | 0.4.0: `{ seat, dx, dy }`, the recoil: that person's figure moves by `dx`, `dy` CSS pixels. 0.7.1: clamped to ±2 across and ±1 up or down (`BRACE_LIMIT`); a malformed brace is still refused |
| `heldFrame` | Public | `null` | 0.5.1: another scene's `hold()`, given when this room is mounted again in the same Blackout window (Board → Room). Coordinates only; anything else is refused |
| `roomArt` | Public | `null` | The room-art release the match's bundles carry. `'room-drawing-1.0.0'` frames a fifth wider, with the extension; anything else, or `null`, keeps the pack's framing. A change frames afresh, even within a hold |
| `overlays` | Phone | `[]` | 0.6.0: the boxes the shell lays over the scene, `{ left, top, width, height }` in CSS pixels from its top left: a choice's bar, the "Other rooms · n" chip. Offered people and positions step clear of them, on their own place; the tags and the Blocked pill keep clear; the frame never moves for them. Kept while concealed: they are the shell's geometry |
| `blocked` | Public | `null` | 0.6.0: the seat the Officer has blocked: sheet 21's "Blocked" pill over that person's tag, while the lit room shows them, placed with the tag as one (0.6.1). Dropped when concealed |
| `view` | Public | `null` | 0.7.0: the painted view to draw, `'A'` to `'E'`, on a match whose `roomArt` is `'room-views-1.0.0'`. `null`: the view from `self`'s place, or the room's set view. Held with the frame through a Blackout window |

## Callbacks

- `onSeat(seat)`: a tap on an offered person.
- `onSlot(slotId)`: a tap on an offered empty position.
- `onControl(id)`: a tap on the room's own control.
- `onFocusReturn({ intent, value })`: the focused offer or control ended (`intent` is `'seat'`, `'slot'` or `'control'`), and the focus is now on the scene itself. It is called after the update has finished, and only if the focus is still on the scene. Frontend may move the focus on, for example to the next step's control.

The first three report intent only, and only while `interactive` and `status: 'live'`. Frontend checks the current offer and sends the command. The component never decides eligibility, spends anything, resolves anything or advances the game.

## States

| State | What shows |
| --- | --- |
| Lit | With the approved pictures, the room a fifth wider, its extension continuing ceiling and deck; with older art, the room filling the space. Every present figure is whole (T1): the crew, the tags, the turn mark, the room's name and its control |
| Targets | A ring on each offered person and a stronger one on the picked person; everyone else is dimmed |
| Empty positions | A dashed square on each offered position; the picked one turns solid amber |
| Dark | The dark picture, and in a wider view its lights-out extension, with nobody and no tags. The frame and the press squares are held from the last lit frame, through any resize. Only the windows move, dimmed, and offered positions still show |
| Opened in the dark | With no lit frame and no `people`, the room is framed as if every place were occupied. With Frontend's public pre-Blackout board as `people`, it is framed from that board |
| Stale | The last room, dimmed, with no control. Offered people and positions stay where they are but take no taps (`aria-disabled`), so the focus stays on them. The banner belongs to the shell |
| Concealed | A plain cover. Nothing of the room is drawn or named, no picture is requested, every animation stops, and the offers and control are dropped |
| Reduce motion | The voyage and the crew stand still where they are |
| No clock | The voyage stands still at 0 s, the same on every phone |
| Room picture unavailable | Sheet 45's notice, with each person as a portrait card (number, name, place). Taps and the control still work |

## Art and versions

- **The room pictures:** each is reached by the CSS property its art bundle defines, for example `--bm-scene-room-b-back`, as listed in `room-art.mjs` and in the release manifest. So a phone draws the art its match's bundles carry.
  - Today's bundles carry the old pictures.
  - DSN-REQ-18 builds `room-drawing-1.0.0` into new bundles, and a new match then shows the approved rooms, while a pinned match keeps its own.
  - The preview sets the properties from the release's files.
- **The extension pictures:** each room's two, lit and lights-out, reached the same way:
  - `--bm-scene-<room>-extend` and `--bm-scene-<room>-extend-dark`, as listed in `room-extension.mjs`;
  - drawn only in a wider view, that is, with `roomArt` set to the approved release;
  - the preview sets the properties from `room-scene/assets/`.
- **The crew:** drawn by the game's `crew-runtime.mjs` with `versions`. A match pinned to the crew release gets the approved crew, with its idle motion.

## The ambient clock

- **One clock for every phone:** the time since `SKY_EPOCH` (1 November 2026, UTC). In the game, `clock.now()` returns the match's trusted server time in epoch milliseconds, so every phone shows the same moment of the voyage. The component never reads the device's own clock; with no trusted time, Frontend passes `clock: null`.
- **Running:** while the scene is live, not suspended, in motion (neither the game's nor the device's Reduce motion) and has a trusted clock. It is set to the clock when it starts running and when the room's pictures are rebuilt, and then runs on its own. Frontend's model updates every 250 ms never re-time it.
- **Standing still:** reduced, reconnecting, suspended or concealed. It samples one moment when it stops: where it stood, read before anything in that update changes, or the clock's moment if it was not running. No update moves it, whatever the clock does, including one that rebuilds the pictures. It goes back on the clock when it runs again.
- **No trusted clock:** with none ever given, it stands still at 0 s. A clock withdrawn while it runs leaves it standing where it was, with no jump.
- **Purely decorative:** it shows no game fact, takes no taps, never moves a press square and never times anything in the game.

## Privacy

- **Public inputs:** the room, its art and who is in it; every picture is the same for every phone, and no request depends on a role, a team or an offer.
- **This viewer's inputs:** `self`, `targets` and `control`, as above. They are dropped when concealed and when the viewer changes.
- **Concealed (0.5.1):** the people, `self`, `active`, the stand-ins and the recoil are dropped too. Only a fresh input brings them back, and a wake with the status alone shows the room empty. The frame, which is geometry, is kept.
- **`layout()`:** who is where only while the lit room shows them; geometry alone in the dark and concealed; `null` after `dispose()`.
- **Concealed:** nothing is requested, drawn or named. The scene is a group named "Room hidden", with no room in its attributes.

## Accessibility

- **Names:**
  - Each person's press square is a button named "<name>, player <number>", or "You, player <number>".
  - Each position is "Position <id>".
  - The control is named by its own label.
  - The scene is a group named after the room, or "Room hidden" when concealed.
- **Unavailable controls** (reconnecting, `interactive: false`, a control with `enabled: false`) carry `aria-disabled="true"`. They stay focusable and announce themselves as unavailable; a tap or a key does nothing.
- **The focus:**
  - Every control keeps its element across updates, so the focus stays on it.
  - Only an offer or control that ends moves it: to the scene (`tabindex="-1"`), then `onFocusReturn`.
  - `dispose()` removes the scene; if the focus was inside, Frontend's next screen places it.
- **Decorative:** figures and the room's pictures are hidden from assistive technology.
- **Larger text:** the tags follow the game's text size, whole and apart from each other (0.5.0, #222 item 34).
- **The text alternative** (#222 R3) is Frontend's, built from `layout()`.

## Frontend's first connection: Room B

1. Measure the room area between the app's bars, and pass it as `size`.
2. Map the presentation model:

   | Input | From |
   | --- | --- |
   | `people` | The board's seats in this room, with the public offices |
   | `self` | This phone's own seat; `null` on a shared display |
   | `active` | The active seat |
   | `targets` | This viewer's current offers only |
   | `control` | This viewer's room interaction |
   | `hold` | The Blackout window's id, for its lit and dark seconds |
   | `status` | The connection and concealment |
   | `artReady` | The art loader |
   | `clock` | The trusted server clock |
   | `reducedMotion` | The preference |
   | `versions` | The match's versions |
   | `roomArt` | The room-art release the match's versions select, as Integration registers it |

3. Mount it through the renderer's existing hooks, and dispose of it on exit. Leave none of the old renderer's room targets active.
4. Capture Room B lit, stale, concealed and with reduced motion, from the deployed candidate or under the production headers, at 390 × 844 and 430 × 932. Designer then gives visual acceptance in the PR.

## Integration's part

**0.8.0: turning on the painted path for the next test deploy, with Rooms A and B.** It takes a shared-contract change and a release change, both Integration's:

1. **The value.** A match's release must carry `roomDrawing: 'room-views-1.1.0'` for the painted path. `packages/contracts/src/planet-release-capabilities.ts` accepts only `room-drawing-1.0.0` today and must accept it. `roomArtFor()` needs no change: it returns the registered capability.
2. **The bundles a match on `room-views-1.1.0` must carry:**
   - `room-views-1.1.0`'s 91 copies, under the properties in `room-views-room-a.mjs` and `room-views-room-b.mjs` (`--rv-room-a-*`, `--rv-room-b-*`);
   - for the Command Room, the Hospital and the Jail, `room-drawing-1.0.0`'s back, layer and dark pictures under today's properties (`--bm-scene-*`), and their extension pictures (6 of the 10, under `room-extension.mjs`'s properties), as today;
   - the crew portraits for the picture-unavailable card and the crew release's pins, as today.

   Room A's and Room B's own `room-drawing-1.0.0` pictures and extension pictures are not drawn on `room-views-1.1.0`. Nothing new is needed for any other room.
3. **Register:**
   - the room graph from 0.6.1 to 0.8.0: `room-scene.mjs`, `painted.mjs`, `room-extension.mjs`, `room-views-room-a.mjs` and `room-views-room-b.mjs`, and the other files on #394, #397 and #401;
   - the people module (`room-people/`, #398, with 0.2.0 from #405);
   - `room-views-1.1.0`'s admission to `design/releases/`, with each view's bytes against the 700 KB budget (in its manifest).
4. **Unchanged:** a match on `room-drawing-1.0.0` or older art draws exactly as today. The painted path runs only when `roomArt` is `room-views-1.1.0`.

- **Admit the graph:** admit the component's files above, the room pictures, the extension pictures (`room-scene/assets/`) and `@mothership/contracts` to the hosted build's source boundary (`apps/game/hosted/vite.config.mjs`). `preview/` and `review/` stay out.
- **Register the room art (DSN-REQ-18):** build `room-drawing-1.0.0` into new art bundles with the ten extension pictures (`room-scene/assets/`, under the properties in `room-extension.mjs`), and name the art version that selects them. Frontend then passes `roomArt` for a match on it.
- **#230 (ship life):** it no longer carries the framing for the game. Once it is on `main`, its framing and extension import the component's.

## Not in this version yet

These are listed, not omitted:

| What | Waiting on |
| --- | --- |
| The private-talk capsule (sheet 25) | Its component, built in #293 |
| The board's panels (sheet 26) | Its name tags and the zoom, built in #298 |
| The room films: rescue, attack, eject, Blackhole | The next components |
| Ship life (#230) | The gameplay contract |
| The top bar, the tabs and Pass | In the shell component ([phone-shell](phone-shell.md), #265), which hosts this scene in its stage |
| Captures of the other rooms | Not taken yet; the component draws all five rooms |
| The tags fitted to the drawn people: under the feet, over the head when the feet are hidden, never more than 30 px from the drawn box | The scene's next step, by the people's builder's rules (the Lead, 6 December) |
| Room A's keep-clear boxes for its windows, from the release's outline (they would grow by 1 to 4 px) | The version with the walks (the Lead, 6 December, 18:36) |

## Checks run on this version

- **0.8.0, stacked on 0.7.1 (#401 at `26ae1247`), with the people module's `room-people-0.2.0` (#405) merged in three times: at `ac9f620e` in `ffa2c458`; at `ca4bbcf0`, which draws Room A, in `908cd1e6`; and at `2d29f70f`, which measures Room A's reach, in `9f528887`. Room A's people are wired in `6637e701`, with `room-views-1.1.0` remade from Room A's front parts version 2 (#406 at `8ca95751`, accepted by the Lead),** with the pinned toolchain (Node 22.21.1, npm 10.9.4). The browser check ran on `9f528887` with the source clean, and before on `6637e701`. The build and the suites ran on `9f528887`'s files, and the room scene's tests, which read the record, ran again on the record. On `1d48d133`, `ffa2c458` and `786263ef`, the check gave the same counts (80 of 80, 50 of 50):

  | Check | Result |
  | --- | --- |
  | `packages/design-tokens/test/room-scene.test.mjs` | 19 of 19, with the reach guard and Room A's people |
  | `packages/design-tokens/test/room-people.test.mjs` (the people module's own, 0.2.0 at `2d29f70f`) | 20 of 20 |
  | `apps/game/test/planet-room-scene.test.mjs` (the connection) | 12 of 12 |
  | `npm run build`, then `npm run test:design` | The build passes. 546 of 571: the new tests pass. All 25 failures stop at the registration 0.7.0 already needs, `Food consumer source: content differs: design/phone-ui/components/room-scene/framing.mjs`. 0.8.0 also changes `room-scene.mjs`, `painted.mjs`, `room-extension.mjs` and `room-views-room-b.mjs`, and adds `room-views-room-a.mjs` to the room graph |
  | `npm run test:tooling` | 289 of 360. All 71 failures stop at the same registration: 70 tests, and 1 file that fails as it loads |
  | `node design/tools/room-scene-check.mjs` | 80 of 80 captures (twenty states at 402 × 742, 390 × 844, 430 × 932 and 412 × 915), and 50 of 50 probe checks |
  | `node design/tools/room-people-check.mjs` (the people module's own check, on this tree; its record left as committed) | 30 of 30 captures, and 62 of 62 probe checks |
  | `python3 -I design/tools/room-views-release.py check`, against #406's `design/room-views/` at `8ca95751` | Passed: 91 copies, 5,859,002 bytes, each view under its budget. Room A's views are 505,688 to 644,738 bytes; Room B's are 1.0.0's |
  | `node design/tools/room-views-data.mjs … --check`, with `--room room-a` and `--room room-b`, against the same | Current, both |
  | `python3 -I design/room-views/room-a/kit/fronts/frontsV2.py check` and the people sets' `assemble.mjs --check`, on #406 at `8ca95751` | Passed, both |

  - **The new test** checks Room A's data against the release's manifest, copy for copy, and then:
    - the five views, the view from each place, and view A for a viewer with no place in Room A;
    - in each view three of the other four places, never the viewer's own; each place once in the order, and each front part as its band;
    - the round window in views B and D only: Room A's glass circle centred on the opening's ellipse, stretched along its axes and grown (B ×1.0171), in the mask's box;
    - view D's departure as recorded: 79 rays, at most 4.02 px, the end rays unmoved, 32,353 to 32,443 px, and no centre at lightness 0.25 or more under the sky;
    - the frame: seat 4 at A2 sees view B, unwidened, on four stages, with the three places' press squares inside the scene; the view asked for; the view held in the dark;
    - Room A's people given to the people's module: the room named (`room`), the people at the view's places by the agreed keys, the update from Room B to Room A in one, no room sent where the module draws nothing, and Room A again sending nothing.

    The 0.7.0 test now asks for the release `room-views-1.1.0`, with Room B's copies in it equal to 1.0.0's byte for byte.
  - **The probe's four new checks** (`painted-a`):
    - Room A from the player's own place (A2, view B): its plate, its round window's sky (Room A's own window layer, stretched: defs, keyframes and glass only), a slot for each place it shows, the people's module drawing everyone standing there, and tags for those people only; a remount draws the same view and frame;
    - a Blackout window holds Room A's view and frame through the dark and a resize, with no slots and nobody, and the window's sky dimmed; lit again, the slots return; concealed, no slots and nobody;
    - view D asked for shows its round window's sky, stretched, with slots for A1, A3 and A5; a viewer with no place in Room A sees view A, which has no window;
    - with Reduce motion, Room A's window sky stands still at the clock's moment, through an update.
  - **The captures** add six Room A states at each phone: `painted-a` (the player at A2, view B), `painted-a-d` (view D asked for), `painted-a-set` (no place: view A), `painted-a-dark`, `painted-a-concealed` and `painted-a-offer`. The record's test asks for each view's plate first, the window's sky in B and D only, the slots, tags and chip, only the held view in the dark, nothing at all concealed and no picture loaded, and the chip as a button when offered.
  - **The reach guard** in the new test: at every place of Room A's five views, `roomPeopleReach` widened by the brace (5 px) and 16 px lies inside the columns its parts were cut to, and each part is drawn after its place's person and before any nearer person. With the columns cut to the bare reach, all 15 places fail it.
  - **Room A's people** (`6637e701`):
    - Room B's twelve painted captures and Room A's four concealed ones are byte-identical to those recorded on `1d48d133`.
    - Room A's sixteen lit captures now show its people, with #406's exception and adjustments.
    - Its four lights-out ones differ by at most 18 of 255, no pixel by more than 32: the parts #406 changed, under the night rule.
    - Of the 44 captures with today's pictures, 20 are unchanged, and 24 differ only in the crew's idle motion: at most 484 pixels by more than 32 of 255, on the crew's heads.
  - **The merge with the people module at `2d29f70f`** (Room A's measured reach, `9f528887`):
    - all 36 painted captures, Room A's twenty-four and Room B's twelve, are byte-identical to those recorded on `6637e701`;
    - of the 44 with today's pictures, 20 are unchanged and 24 differ only in the crew's idle motion, at most 205 pixels by more than 32 of 255;
    - the reach guard passes against the measured boxes.
  - **Version 2's front parts** (`1d48d133`): Room B's twelve painted captures and Room A's four concealed ones are byte-identical to the merge's. Room A's other twenty differ only along the new parts' outlines, where their WebP copies are drawn over the plate's own: a mean difference under 1 of 255, at most 8,597 pixels by more than 32 of 255 (390 × 844, a viewer with no place), the largest 230; at 4× the two can't be told apart. The four lights-out ones differ by at most 21 of 255. Of the 44 captures with today's pictures, 20 are unchanged and 24 differ in the crew's idle motion (at most 120 pixels by more than 32 of 255).
  - **The merge with the people module's 0.2.0:** all 36 painted captures (Room B's twelve and Room A's twenty-four) are byte-identical to those recorded on `786263ef`. Of the other 44, 20 are unchanged and 24 differ only in the crew's idle motion, at most 198 pixels by more than 32 of 255 (seven in none).
  - **0.7.1's fourteen states,** on `786263ef`: 32 of their 56 captures are unchanged byte for byte, among them all twelve of Room B's painted ones, now drawn from `room-views-1.1.0`. The other 24, with today's pictures, differ only in the crew's idle motion: at most 239 pixels by more than 32 of 255 (three in none). The largest is on the crew's heads and shoulders.
  - **Run beside the checks, not committed:**
    - the release tool, without the earlier fill, remakes `room-views-1.0.0` byte for byte;
    - with view D's rule as first previewed, without its ramps, the make stops: the end rays would move 0.27 and 0.33 px;
    - with view D's recorded departure changed (its rays moved, its centres' count, or its plate's hash), the check fails.
  - **The record** (`review/check.json`) and the captures were recorded on `9f528887` (0.8.0 with Room A's people and the people module at `2d29f70f`), with the source clean; before on `6637e701`, `1d48d133`, `ffa2c458` and `786263ef`; 0.7.1's on `a66293fe`. The headers' SHA-256 is unchanged.

- **0.7.1, on the people module's commit `e51ee70a` (#398, `room-people-0.1.0`), stacked on 0.7.0,** with the pinned toolchain (Node 22.21.1, npm 10.9.4). The browser check ran on the code commit `a66293fe` with the source clean; the build and the tests on the commit that records it:

  | Check | Result |
  | --- | --- |
  | `packages/design-tokens/test/room-scene.test.mjs` | 18 of 18 |
  | `packages/design-tokens/test/room-people.test.mjs` (the people module's own) | 13 of 13 |
  | `apps/game/test/planet-room-scene.test.mjs` (the connection) | 12 of 12 |
  | `npm run build`, then `npm run test:design` | The build passes. 538 of 563: the new tests pass. All 25 failures stop at the registration 0.7.0 already needs, `Food consumer source: content differs: design/phone-ui/components/room-scene/framing.mjs`. 0.7.1 also changes `room-scene.mjs` and `painted.mjs`, and brings the people module's 26 files into the room graph |
  | `npm run test:tooling` | 289 of 360. All 71 failures stop at the same registration: 70 tests, and 1 file that fails as it loads |
  | `node design/tools/room-scene-check.mjs` | 56 of 56 captures (fourteen states at 402 × 742, 390 × 844, 430 × 932 and 412 × 915), and 46 of 46 probe checks |
  | `node design/tools/room-people-check.mjs` (the people module's own check, on this tree) | 30 of 30 captures, and 50 of 50 probe checks |

  - **The new test** checks what the people's module is given:
    - exactly the agreed keys, for the people at the drawn view's places;
    - never the viewer in their own view, and never anyone out of view (seat 5 at B5 in view C);
    - the viewer when a view asked for shows their place: the viewer at B3, view A asked for, seat 3 passed;
    - nothing else of a person, nor the viewer's offers or the room's control, which throw if read;
    - nobody in the dark, concealed or with today's pictures;
    - only what changed in each update.

    It also checks the brace's clamp: 6, −3 comes out at 2, −1, and a malformed brace is still refused. With the place filter taken out, the test fails.
  - **The probe's two new checks** (`people`): every place's slots are body, front and floor, with the floor over the plate, sky and extension bands and under every band; and whatever is drawn in the slots is gone in the dark and when concealed. The recoil check expects the clamped offset.
  - **The captures** in today's states differ from 0.7.0's only in the crew's idle motion: 20 of the 44 are unchanged byte for byte, and the other 24 differ in at most 74 pixels by more than 32 of 255 (three in none), all where the crew stand. In `painted` and `painted-offer` the people's module now draws Room B's people at their places, with their floor shadows. In `painted-dark` nobody is drawn: one is unchanged, and three differ by at most 5 of 255.
  - **The empty floor slot.** Without people, the painted captures differ from 0.7.0's by at most 5 of 255 before JPEG (13 after). 0.7.0's own captures are byte-identical run to run, so this is not noise. With the floor slot left out the captures are pixel-identical to 0.7.0's.
    - In Chrome's layer tree (one painted view at 390 × 844 and device scale 3), 0.7.0 and 0.7.1, with and without people, composite the same 71 layers with the same total bounds: 12.89 screens.
    - The one place slot composited for overlapping the sky's animated layers is B5's body in 0.7.0 and B5's floor in 0.7.1, so a few bands are drawn into that layer rather than the root. The full-size slots stay (the Lead, 6 December).
  - **The joint page** "Scene and People Check" shows Room B's five views with their people at 390 × 844, each as the player at its place sees it, with lights out, concealed and an offer. The Lead accepted it as 0.7.1's look on 6 December.
  - **The record** (`review/check.json`) and the captures were recorded on `a66293fe` (0.7.1), with the source clean; 0.7.0's on `ff9775e5`. The headers' SHA-256 is unchanged.

- **0.7.0, on main at `51f2d67d` with 0.6.1,** with its own `npm ci` and the pinned toolchain (Node 22.21.1, npm 10.9.4). The browser check ran on the code commit `ff9775e5` with the source clean; the build and the tests on the commit that records it:

  | Check | Result |
  | --- | --- |
  | `packages/design-tokens/test/room-scene.test.mjs` | 17 of 17 |
  | `apps/game/test/planet-room-scene.test.mjs` (the connection) | 12 of 12 |
  | `npm run build`, then `npm run test:design` | The build passes. 524 of 549: the new test passes. All 25 failures stop at `Food consumer source: content differs: design/phone-ui/components/room-scene/framing.mjs`. Main's registration (`docs/integration/room-scene-060-source-2026-12-02.json`) pins 0.6.0's room graph, and 0.7.0 changes `framing.mjs`, `room-extension.mjs`, `room-scene.css` and `room-scene.mjs`, and adds `painted.mjs` and `room-views-room-b.mjs`. Main alone, with its own install and the same build: 548 of 548 |
  | `npm run test:tooling` | 289 of 360. All 71 failures stop at the same registration: 70 tests, and 1 file that fails as it loads. Main alone: 364 of 364 |
  | `node design/tools/room-scene-check.mjs` | 56 of 56 captures (fourteen states at 402 × 742, 390 × 844, 430 × 932 and 412 × 915), and 44 of 44 probe checks |
  | `python3 -I design/tools/room-views-release.py check`, against #335's `design/room-views/` at `670c6f12` | Passed: 56 copies, 3,028,056 bytes, each view under its budget |
  | `node design/tools/room-views-data.mjs … --check`, against the same | Current |


  - **The new test** checks the data against the candidate's manifest, copy for copy, and where each picture lies: the plate is the cut, the bands and masks lie inside it, and only the extension bands and the skylight's continuation lie past it. It then checks:
    - one frame on six stages, among them 412 × 781, where only the 20:9 phone shows past the plate and the bands cover what it shows;
    - the view from the viewer's place, the view asked for, and the set view for a viewer with no place;
    - the view held through the dark and across a remount;
    - the other rooms a fifth wider;
    - a painted square stepping clear of an overlay, still on its place.
  - **The probe's five new checks** (`painted`):
    - the view from the player's own place, with its plate, sky, bands and slots, and tags and squares for the people it shows;
    - a Blackout window holding the view and the frame through the dark and a resize, with no slots and nobody;
    - the view asked for, the set view, and the wall window's sky running ahead of the skylight's;
    - the out-of-view chips: one for each person out of the view other than the viewer, on the right edge and level with the room's name; offered, a 44 px button that picks them; none in the dark or concealed;
    - at the Largest text, the chip under the room's name and clear of it (6 px, and 12 px while offered), inside the scene, and offered no shorter than the plain chip.
  - **The captures** add `painted`, `painted-dark` and `painted-offer` at each phone, and the owner's phone (402 × 742) and the 20:9 phone in every state. The record's test also asks for a chip in `painted`, level with the room's name, none in `painted-dark`, and a button in `painted-offer`, level too.
    - **The clock check's one-off, and its cause.** The 0.5.0 time check "back in motion, on the clock again" failed once in 0.7.0's first run, as it had once against 0.5.1: the voyage had not moved four frames after going live. The voyage was right; the check read it too soon.
      - When the scene goes live it sets each of the voyage's 63 animations to the clock and plays it. A played animation is pending until the browser starts it in a committed frame, and until then its time holds where it was set.
      - Measured in 160 trials, at one, four, eight and sixteen times slower CPU: they started on the 2nd to 4th frame, mostly the 3rd. The check read them after a fixed four, so one slow frame was enough to read them unstarted.
      - The check now waits on the voyage itself: every animation started (its `ready`), up to 120 frames, then one frame more. It records how many frames that took. In each of the three runs: started after 3 frames, and a frame later 33 to 50 ms past the clock's 13 s.
    - In the first 412 × 915 capture, the top band was a flat black strip over the skylight: it continued the plate's own black glass. Now the sky goes on into the band.
  - **The captures** at 390 × 844, 402 × 742 and 430 × 932 differ from 0.6.1's only in the crew's idle motion: 15 of the 33 are unchanged byte for byte, and the other 18 differ in at most 125 pixels by more than 32 of 255 (four in none), all where the crew stand. The 14 at 412 × 915, and the painted states at the other three phones, are new.
  - **The record** (`review/check.json`) and the captures were recorded on `ff9775e5` (0.7.0), with the source clean; 0.6.1's on `8b4e3d9d`. The headers' SHA-256 is unchanged.

- **0.6.1, as recorded on main at `51f2d67d`,** with its own `npm ci` and the pinned toolchain (Node 22.21.1, npm 10.9.4). The browser check ran on the code commit `8b4e3d9d` with the source clean; the build and the tests on the commit that records it:

  | Check | Result |
  | --- | --- |
  | `packages/design-tokens/test/room-scene.test.mjs` | 16 of 16 |
  | `apps/game/test/planet-room-scene.test.mjs` (the connection) | 12 of 12 |
  | `npm run build`, then `npm run test:design` | The build passes. 523 of 548. All 25 failures stop at `Food consumer source: content differs: design/phone-ui/components/room-scene/room-scene.mjs`. Main's registration (`docs/integration/room-scene-060-source-2026-12-02.json`, from `63ab1e50`) pins 0.6.0's `room-scene.mjs`, and 0.6.1 changes it. Main without 0.6.1, with its own install and the same build: 548 of 548 |
  | `npm run test:tooling` | 289 of 360. All 71 failures stop at the same registration: 70 tests, and 1 file that fails as it loads. Main without 0.6.1: 364 of 364 |
  | `node design/tools/room-scene-check.mjs` | 33 of 33 captures (eleven states at 390 × 844, 402 × 742 and 430 × 932), and 39 of 39 probe checks |

  - **The probe's new `blocked` check:** Room A with five people at the Largest text, under a 172 px choice's bar and a 272 × 52 chip, at each phone, with each person blocked in turn: 15 cases. Against 0.6.0's component the same probe fails 11 of them: in nine the pill is 54 to 159 px above its own tag, in one it is 7 px off its centre, and in one it touches it. With 0.6.1 all 15 pass.
  - **In the game:** Gameplay UI's room check, with its connection of 0.6.0's inputs (uncommitted) and this `room-scene.mjs` under the production headers: 57 of 57 at 402 × 742, 390 × 844 and 430 × 932. In the Hacker's Scan at the Largest text with Player 1 blocked, the pill is 8 px over its own tag at each size, at most 0.01 px off its centre, over no other tag, and nothing meets the bar or the chip. On 0.6.0 the same check put it on Player 2's tag at 402 × 742, and 141 and 156 px above its own tag at 390 × 844 and 430 × 932.
  - **The captures** at 390 × 844 and 430 × 932 differ from main's (0.6.0's) only in the crew's idle motion: 10 of the 22 are unchanged byte for byte, and the other 12 differ in at most 629 pixels by more than 32 of 255 (three in none), all where the crew stand. The 11 at 402 × 742 are new.
  - **The record** (`review/check.json`) and the captures were recorded on `8b4e3d9d` (0.6.1), with the source clean; 0.6.0's on `ba6c6be8`. The headers' SHA-256 is unchanged.

- **0.6.0, as recorded on main at `273b0e0f`,** with its own `npm ci` and the pinned toolchain (Node 22.21.1, npm 10.9.4). The browser check ran on the code commit `ba6c6be8` with the source clean; the build and the tests on the commit that records it:

  | Check | Result |
  | --- | --- |
  | `packages/design-tokens/test/room-scene.test.mjs` | 16 of 16 |
  | `apps/game/test/planet-room-scene.test.mjs` (the connection) | 10 of 10 |
  | `npm run build`, then `npm run test:design` | The build passes. 522 of 547: the 3 new tests pass. The other 25 stop at `Food consumer source: content differs: design/phone-ui/components/room-scene/ambient.mjs`. Main's match-phone registration pins the room graph's reviewed inputs (on `273b0e0f`, `docs/integration/pregame-next-wave-source-2026-12-01.json`, at the same hashes as `match-phone-screens-source-2026-12-01.json`; first registered by `4b9184ac`), and 0.6.0 changes four of them: `ambient.mjs`, `framing.mjs`, `room-scene.css` and `room-scene.mjs`. Main without 0.6.0, with its own install and the same build: 544 of 544. Integration registers the new version when it admits it |
  | `npm run test:tooling` | 288 of 356. All 68 failures stop at the same registration: 67 tests, and 1 file that fails as it loads. Main without 0.6.0: 360 of 360 |
  | `node design/tools/room-scene-check.mjs` | 22 of 22 captures, and 38 of 38 probe checks |

  - **The new tests:**
    - The inputs: their refusals; concealment drops the block and keeps the overlays.
    - The press squares, in every room, roster and phone (390 × 653, 430 × 741, 402 × 551 and 320 × 438):
      - none moves without an overlay, and the frame never moves for one;
      - under a choice's bar and the Largest text's 340 px chip, and then with a 120 × 44 chip on each square in turn, every square that steps is clear of the overlay, on its own place, inside the scene and moved the least distance;
      - of the 240 squares with a chip on them, 237 step clear. The Jail's lowest cot (J4) at 320 × 568 is covered at every roster.
    - The windows option: lit and dark, the voyage in the given windows only, the layer grown to reach them, and its refusals.
    - `fitWindow()` against a room's own window.
  - **Run beside the tests, not committed:**
    - Without `windows`, the ambient layer's markup, attributes and styles equal 0.5.1's in all 14 cases: six rooms and an unknown one, lit and dark.
    - `fitWindow()` gives, character for character, the window that `fixed-room-parts-0.1.0` (`28c0f24e…`) fits on the Command Room's three panes and the Hospital's one.
  - **The probe's seven new checks:**
    - overlays (4): offered people step clear and back, with the frame held still and the tags clear; the covered report; positions in a Blackout window; the tags at the Largest text.
    - blocked (3): the pill as sheet 21 draws it; its clearance at the Largest text; none in the dark or after concealment.
  - **Run against 0.5.1's component** (the new probe, 0.5.1's four files): both new groups fail. The overlays group throws because `layout().covered` does not exist, and the blocked group draws no pill. In that run one 0.5.0 time check also failed ("back in motion, on the clock again"); it passed in both 0.6.0 runs.
  - **The captures** differ from main's (0.5.1's) only in the crew's idle motion:
    - 10 of the 22 are unchanged byte for byte;
    - the other 12 differ in at most 692 pixels by more than 32 of 255 (the two "stale" captures in none), all where the crew stand;
    - in a crop of the largest difference from an earlier run (961 pixels), only the heads move.
  - **The record** (`review/check.json`) and the captures were recorded on `ba6c6be8` (0.6.0), with the source clean; 0.5.1's on `28b74a97`. The headers' SHA-256 is unchanged.

- **0.5.1, as recorded before:**

  | Check | Result |
  | --- | --- |
  | `packages/design-tokens/test/room-scene.test.mjs` | 13 of 13 |
  | `npm run test:design` | 372 of 372 (on 0.5.1) |
  | `npm run test:tooling` | 337 of 337 (on 0.3.0) |
  | `check:toolchain`, `check:workspace`, `check:sources`, `typecheck` | Pass |
  | `node design/tools/check-assets.mjs` | 15 passed |
  | `node design/tools/phone-ui-figure-extents.mjs --check` | Current |
  | `node design/tools/room-scene-extend.mjs --check` | Current; the five lit pictures' drawing is byte-identical to #230's |

- **`node design/tools/room-scene-check.mjs` on 0.5.1:**
  - The preview is bundled by Vite and served with the hosted game's production response headers, including the Content Security Policy as it is on `main` after #260.
  - **Captures:** eleven states at 390 × 844 and 430 × 932: 22 of 22 pass. Ten show the approved pictures a fifth wider; `today` shows older art in the pack's framing.
  - **The lifecycle probe** (`preview/probe.mjs`), in the same bundle under the same headers: 31 of 31 checks pass.
    - Held: one window through 390 × 653 → 430 × 741, lit and dark, and new insets, then its end. Across a remount (0.5.1), in the same window and another size, a scene given `hold()` keeps the frame and every press square, and one without it frames every place. `hold()` has the eight keys only, and is `null` outside a window and after `dispose()`.
    - Private: `layout()` lit, dark and concealed; the offers and the control after concealment and after a change of viewer; after `dispose()`. Concealment drops the people too (0.5.1): a wake with the status alone draws no figure, tag or "you", and a fresh input draws them again.
    - Run against 0.5.0's component, 29 of the 31 pass: the two 0.5.1 checks fail.
    - Time: Reduce motion with the clock moving from 1 s to 9 s, as in Frontend's review; eight 250 ms model updates; reconnecting; running again; suspended and resumed; the clock withdrawn; no clock; and, from Frontend's re-review, the clock withdrawn, reconnecting or Reduce motion in the same update as a resize, and concealment while running.
    - Focus: the control, a position and a press square across updates, reconnecting and their end.
    - Films (0.4.0):
      - a stand-in keeps its tag, place and press square without its figure, and only its own;
      - the recoil moves one figure, and not its tag or anyone else;
      - the films container interleaves by z-index (under a press square at 3000, over it at 3300), hides while concealed and is gone after `dispose()`.
    - Tags (0.5.0):
      - at the standard text, every tag whole and apart, each where the pack puts it;
      - at the Large (150 %) and Largest (200 %) text, in Room B at both phone sizes, every tag whole, apart, 4 px inside the scene and clear of the room's name and its control.
    - The device's Reduce motion, emulated.
  - **On earlier versions:** on `03029b34`, 4 of 0.2.0's 19 checks pass, failing on each of the four findings. On `ee691846` (0.2.0), 19 of these 23 pass: the four new time checks fail.
  - There are no page errors and no failed requests.
  - The one policy report is the known one: Zod's eval probe, which Zod catches and which the live game's own bundle also has.
  - The captures and `check.json`, with each probe check and what it saw, are in `review/`. They were recorded on `28b74a97` (0.5.1), with the source clean; before, on `ad39ee11` (0.5.0). The headers' SHA-256 is `424e5dec8d595ac44d179f0e22f7bb42d51a1e84f8c7982676606e850754dcbb`.
  - **At the game's text size:** the preview's root is the browser's 16 px, as the game's (its html sets no size). Until `191700a1` the preview forced 14 px, so the name tags and the room's control drew an eighth small (11.375 px tags against the game's 13 px). At 16 px every tag stays whole and apart in all 22 captures; the probe's checks are unchanged.
  - 0.5.1's captures differ from 0.5.0's only in the crew's idle motion: 10 of the 22 are unchanged byte for byte, 2 have no pixel more than 32 of 255 apart, and 10 differ in at most 53 pixels. Nothing 0.5.1 changes shows in a capture: it changes what a concealed scene keeps and what a remounted one takes over, which the probe checks.
  - 0.5.0's captures differ from 0.4.0's only in the crew's idle motion (a blink, a breath; at most 454 of a capture's 1.3 million pixels). At the standard text no two of Room B's tags meet, so each is where 0.4.0 put it.
  - 0.4.0 draws nothing new until the game uses its new inputs. Its captures differ from 0.3.0's only where the crew's idle motion and the voyage stood at another moment.
  - 0.3.0's captures show the approved pictures a fifth wider, so they differ from 0.2.1's by design. The new `today` state shows older art in the pack's framing, as 0.2.1's captures showed every state.
- **Not run:** physical phones, Safari, screen readers, frame rate and the real app's connection.
