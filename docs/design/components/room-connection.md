# Room connection: the room view on the room scene

**Status (6 December 2026):** the connection takes [room scene 0.6.0](room-scene.md)'s two new inputs (see [Room scene 0.6.0's inputs](#room-scene-060s-inputs)), committed as `35e6213a` on main `51f2d67d` and proposed in its own draft pull request on the Lead Designer's go-ahead of 6 December. It lands with Rooms' room scene 0.6.1, and Integration registers both in the same build, with the two changed Planet files (see [The gates](#the-gates)).

**Earlier status (17 November 2026):** a draft for the Lead Designer's review, then Frontend's. It is not in the game yet. On room scene 0.5.1 (#261 at `4955301a`) since 17 November: concealment drops the people too, and a Blackout window's held frame can survive a remount. Before, on 0.5.0 (#261 at `bdfe90ee`) since 16 November: its name tags stay whole and apart at the Large and Largest text, laid out by the shared `tag-layout.mjs`.
- Integration first approves the source fence's marked hunk and the frozen releases' consumer pins, which refuse the changed Planet files (see [The gates](#the-gates)).
- This is not a release.

**What it is:**
- On a player's phone, the Planet app's room view draws all five rooms through Designer's [room scene](room-scene.md) (`room-scene-0.6.0`, with its `overlays` and `blocked`):
  - Room A, Room B, the Command Room, the Hospital and the Jail.
  - The scene replaces the app's own picture, framing, places, tags, targets and Blackout darkness.
- The owner decided this on 15 November 2026: "Yes lets do it for all 5 rooms nothing related to design should be inside of frontend".
  - The Lead's plan is on #222.
  - The decision is recorded in `owner-decisions.md` by #280.
- The look and the motion come only from `design/`. The app keeps the data, the commands and the lifecycle.
- The board view, the private-talk capsule and the shared display are unchanged. They stay on the board renderer.

## Room scene 0.6.0's inputs

The Lead's instruction (3 December, 00:03 UTC), on main once #340, #343 and #351 (room scene 0.6.0) landed:
- pass 0.6.0's `overlays` (the shell's boxes) and `blocked`;
- let `blocked` replace `render.mjs`'s own move-block mark;
- keep the chip's offers out: they belong to the painted rooms.

**What changed:**
- **`overlays`.** Each time the scene is painted, `render.mjs` measures the shell's choice bar (`.ms-ps-target`) and its "Other rooms · n" chip (`.ms-ps-chip`) where the shell draws them, against the scene's host. `roomSceneOverlays()` turns them into the scene's own CSS pixels from its top left, cut to the scene, to the hundredth. A box outside the scene is none.
  - The scene then moves an offered person's or position's press square the least distance that keeps it 4 px clear of both, on its own place. The tags and the Blocked pill keep clear of them too. The frame never moves for them.
  - The bar and the chip come and go with the shell's update, which runs before each paint, so they are measured as drawn. While the model withholds the room (reconnecting), the shell takes both away and the scene takes only its status, as before.
  - The boxes are geometry, and the scene keeps them while concealed, so the connection passes them then too.
- **`blocked`.** `model.offices.blockedSeatId`, a public fact (the offices line already says "Move blocked: N"). The scene draws sheet 21's "Blocked" pill, centred 8 px above that person's tag, while the lit room shows them. Concealed, the connection passes none.
  - The renderer's own 16 px badge on the press square (`paintSceneMarks`) is gone from the room view. The board view keeps its own badge.
- **Not connected:** `layout().covered`, the places no step can clear. The chip's offers, which would offer those another way, belong to the painted rooms.

**What it shows**, at 402 × 742 (the owner's phone), 390 × 844 and 430 × 932, against unmodified main:

| State | Main at `51f2d67d` | With the change |
| --- | --- | --- |
| `blocked-pill`: the Officer has blocked Player 7, in Room B | No pill: the old 16 px badge | The pill over Player 7's tag, centred and 8 px above it, at all three sizes |
| `move-largest`: the Largest text, a move within Room A to A5 | At 402 × 742 and 390 × 844, A5's press square is under the move's bar; at 402 × 742 the "You" tag is too | A5 steps 4 px below the bar on its own place, and the tag comes clear. Cancel takes both boxes away, and the frame stays where it was |
| `scan-largest`: the Largest text, the Hacker's Scan from Room A, Player 1 blocked | At 402 × 742 Player 4's press square is under the scan's bar; no pill at any size | Every offered square 4 px clear of both; the pill clear of both |

**The pill's placement in the room scene**, recorded as information (`infoPillOverTags`, `infoOffset`), not as a failure of the connection. In `scan-largest`, at the Largest text, with Player 1 blocked and the Scan's bar over the room:
- **402 × 742:** the pill sits where sheet 21 puts it, centred 8 px above Player 1's tag, and lands on Player 2's tag (179 × 48 over 162 × 52, about 70 px across), which hides its icon. With no boxes passed, it would sit clear of every tag but under the bar.
- **390 × 844 and 430 × 932:** the pill is clear of everything, but 141 and 156 px above Player 1's tag, level with the "You" tag, so it reads as theirs as much as Player 1's.
- The Lead (3 December) rules it a defect in the room scene's own placement. Rooms reviewed the comparison and takes both up in room scene 0.6.1: the pill and its person's tag placed as one, the pill always 8 px above its own tag, and the other tags giving way. The connection's inputs do not change. It stays open here until then.
- The Lead (3 December): the connection does not wait for 0.6.1. Integration is asked to take both into the same next build.

**The pack comparison** (`design/tools/phone-ui-native-compare.mjs`) draws the pack's own sizes only (320 × 568, 390 × 844, 430 × 932 and 390 × 664), so it sets the pack beside this build for `room-a` (sheet 20), `room-b` (sheet 21), `targeting` (sheet 29) and `blackout` (sheet 30) at 390 × 844 and 430 × 932. At 402 × 742 the evidence is the room check's own captures.

## Files

| Path | What |
| --- | --- |
| `apps/game/hosted/planet/room-scene-input.mjs` | New, pure. It maps the presentation model to the scene's inputs, the scene's callbacks and the lifecycle step (`roomSceneInput`, `roomSceneHandlers`, `roomSceneLifecycle`) |
| `apps/game/hosted/planet/render.mjs` | Mounts, updates, suspends and disposes the scene in the room view. It paints today's films and effects in the scene's films container, framed by its `layout()`, and passes their stand-ins and recoil. It no longer draws those rooms itself |
| `apps/game/hosted/planet/app.mjs` | Imports `room-scene.css` beside the app's other styles |
| `apps/game/hosted/vite.config.mjs` | One marked hunk: the scene's directory, `design/phone-ui/components/icons.mjs` and `design/phone-ui/components/tag-layout.mjs` join the hosted build's `allowedSources` |
| `apps/game/test/planet-room-scene.test.mjs` | The mapping, privacy, the callbacks and the lifecycle |
| `design/tools/room-connection-check.mjs` | The check: the real app, under the production headers, at both phone sizes |
| `design/phone-ui/review/room-connection/` | Its captures and `check.json` |

The room scene's own files are used as they are.

## The room view

- **When:**
  - The scene draws the room view on a player's phone, in one of the five rooms.
  - In the board view, the capsule or on a shared display, the board renderer draws as before.
  - Switching between them retires the other's drawing, so nothing of the board's room, people or targets stays in the room view.
- **Where:** the scene's host fills the room area between the app's bars. That is the stage the board renderer laid its rooms in.
- **Mount:**
  - A new match, seat or art version is a new mount.
  - While the model withholds the room (the app hidden, or reconnecting), the mounted scene stays and takes only its status, so a Blackout window's held frame survives. The board renderer's coordinate cache did the same.
  - Leaving the room view, the five rooms or the match disposes it, as does the renderer's own `dispose()`.
- **Suspend and resume:**
  - The scene is suspended when the page is hidden, the window is blurred, the model is concealed or the Food task covers the screen.
  - It resumes when none of these holds.

### Inputs

| Input | From |
| --- | --- |
| `room` | The room view's room (`currentRoom`) |
| `roster` | `model.playerCount` |
| `size` | The room area: the window's width × the stage's height between the bars |
| `insets` | The scene's defaults |
| `people` | This room's board seats, without anyone away on the Food Supply Task. Each person has the crew character, the display name ("You" for this phone's seat), the health and the public office (captain or officer) |
| `active` | The active seat, in an ordinary turn and lit, as the header's rule |
| `self` | This phone's seat; `null` on a display |
| `lighting` | `'dark'` when `model.dark`, or when the Blackout film's own sample is dark |
| `hold` | The Blackout window's id for its lit and dark seconds (`true` for a window the model does not name); `null` otherwise |
| `targets` | From this viewer's current action only, as either people or positions (below) |
| `control` | Room B's "Windows" (below) |
| `status` | `concealed`; `stale` while reconnecting, or when the phase has run out and the next has not come; otherwise `live` |
| `artReady` | `false` only once the art has settled without the scene's bundles (`scene-art`, `board-v2-motion-art`, `board-v2-films-art`) |
| `clock` | The match's trusted server time (`presentation.nowMs`, advanced locally), only while trusted and live; otherwise `null` |
| `reducedMotion` | The app's Reduce motion, with the device's |
| `interactive` | A player's phone, while the Food task is not over the screen |
| `versions` | `model.versions` |
| `roomArt` | `roomArtFor(versions)`: `null` until Integration registers `room-drawing-1.0.0` for a match's art version (DSN-REQ-18). Then that version maps to it |
| `overlays` | 0.6.0: the shell's choice bar and "Other rooms · n" chip, measured where they are drawn, in the scene's pixels (`roomSceneOverlays()`). Kept while concealed |
| `blocked` | 0.6.0: `model.offices.blockedSeatId`; `null` when there is none, and while concealed |

**Targets:**
- **People:** the action's seat choices, with `picked` set to the action's selection.
- **Positions:** a move's empty positions (`icon: 'move'`) or the Blackout's fixed positions (`icon: 'position'`), each in this room only. Choosing a move's room offers none here.

**The control:**
- Room B's control opens the Windows panel (sheet 34), through the controller's own `openPanel('windows')`.
- It shows only in the viewer's own room, while lit and live, and not while an action is open, as in the pack's targeting states.
- Its label is "Windows" with no number, because the windows that panel lists are in the model only while the panel is open.
- No other room has a control. The Jail's "Detained · you can still vote" states a rule, which the phone never works out for itself.
- This waits on the Lead's call.

### Callbacks

- `onSeat` and `onSlot` call `controller.choose(id)`, whose own check of the current offer decides whether anything happens.
- `onControl('windows')` opens the Windows panel.
- `onFocusReturn` moves the focus to the next step's Register control, when there is one.
- The scene reports intent only. Nothing in the connection decides who may act.

## Today's films and effects

The scene does not draw the films yet; they are its next components. Until it does, the game paints them in the scene's films container (`scene.films`, room-scene 0.4.0).
- **The container.** It makes no stacking context, so each film's z-index interleaves with the room's pictures and people exactly as on the board: both use z = 2 × depth.
- **The sections.** One per room. The current room is framed by the scene's `layout()`. The other rooms are framed by the scene's pure `roomSceneFrame()` and hidden, as the board's other rooms were, so a two-room film (the Captain's: Command Room and Jail) plays its other half there.

| Part | In the room view |
| --- | --- |
| A figure a film draws itself: the Hospital's gowned, breathing patients; the injury and heal patients; the Captain's walk; the Jail's released and ejected people | Drawn by the film in the scene. The scene leaves that person's own figure out (`standIns`) and keeps their tag, turn mark and press square. Each person has a detached stub standing in for the board's actor, so the films' own `hide()` names the seats, and nothing in the films changed |
| "ATTACK BLOCKED": the effect, its label and the recoil | The effect and label sit in the scene, on the person's press square. The recoil is the scene's `brace` |
| The Hospital: RESCUE/DETAINED tags, monitors, bed lights, vitals inset, drone, scan, hologram, pulse; HOSPITAL FULL; the off-board plaque | In the scene, at the board's depths. The monitors sit under the berths' head pictures, as on the board (checked against the board view in the same harness) |
| The Captain's console inset; the Jail's door, airlock, suction, debris, emergency light and exterior | In the scene, at the board's depths |
| The cinematic field (transit, Blackhole, arrival) | In the scene, just above the back picture and under the furniture and people, as on the board. Not captured: it needs the films' media and their phases |
| The window stations | In the scene, under the feet |
| The Officer's move block | The scene's own "Blocked" pill (sheet 21), over the person's tag (0.6.0). The renderer's 16 px badge on the press square is gone from the room view |
| Office badges | The scene's tags show each office's icon, so the old "Captain · Officer" text badge is not drawn |
| The Blackout | As sheet 30. The lit seconds are the ordinary room: the game's film (S1) draws its darkness over the lit scene at the board's depth (z 3000) for the flicker, and again for the lights' return. In the dark, everyone sees the scene's own lights-out picture, which is that darkness, so no layer is drawn over it and its windows still move (z 2802). The lights cut out at the same instant in both (`previewEndsAt`), so the hand-over has no jump. The film's position markers are not drawn in the room view, since sheet 30 has none: the Disabler's positions are the scene's own offered positions. The board view keeps its markers |

**Why 0.5.1.** Room scene 0.5.1 answers two of Integration's lifecycle findings on this connection (#309, and #4).
- **Concealed:** the scene now drops the people, `self`, `active`, the films' stand-ins and the recoil, as well as the offers and the control.
- **The held frame:** `hold()` and `heldFrame` carry a Blackout window's held frame across a remount.
- **The mount's half** is not here yet: keeping `hold()` across the Board view and passing it back as `heldFrame`, in `render.mjs`. It lands after Integration says the Food pins are reconciled.
- **The captures don't change:** 0.5.1 changes what a concealed scene keeps and what a remounted scene frames.

**Why 0.5.0.** Room scene 0.5.0 keeps the name tags whole and apart at the Large and Largest text (#222 item 34). On 0.4.0, at both phone sizes, Room B's number discs spilled out of their pills and one tag covered another's name. Its tags are laid out by the shared `design/phone-ui/components/tag-layout.mjs` (`tag-layout-0.1.0`, also the board's), which the hosted build now admits. At the standard text the tags do not move.

**Why 0.4.0.** The connection's first version laid the films over the scene, which is its own stacking context. The check's first run showed the problem: the Hospital patient's film figure covered the scene's own figure and its "3 Crew 3 · Injured" tag. The room scene's 0.4.0 (`72c1ae8`) added `standIns`, `brace` and `scene.films` for it.

## The boundary

- **The hunk.** Marked `BEGIN room connection` / `END room connection` in `apps/game/hosted/vite.config.mjs`. It adds three entries to `allowedSources`:
  - `design/phone-ui/components/room-scene/`;
  - `design/phone-ui/components/icons.mjs`;
  - `design/phone-ui/components/tag-layout.mjs` (room scene 0.5.0's name tags; it imports nothing).
- **Nothing else.** The fence's other rules are unchanged. The scene's `preview/` and `review/` are never imported.
- **How it was checked.** The hosted config was built with its own fence plugin and Firebase registry plugin, and without the release plugins, which refuse first (see below):
  - with the hunk, the build passes;
  - without it, the fence refuses `design/phone-ui/components/room-scene/room-scene.mjs`;
  - without its `tag-layout.mjs` entry, the fence refuses `design/phone-ui/components/tag-layout.mjs`.
- **What the production bundle holds.** `test:frontend`'s production-exclusion check scans the bundle's module graph, scene included: "85 modules reachable from 2 production entries … no fixture, test or development module or marker found".

## The gates

These refuse the changed Planet files until Integration approves. Each was found by reverting the changed files one at a time on this tree. The gates themselves are untouched.

| Gate | Refuses |
| --- | --- |
| `npm run check:sources` (3 December, the 0.6.0 change) | `apps/game/hosted/planet/render.mjs` ("Food consumer source: content differs"). With that reverted, `apps/game/hosted/planet/room-scene-input.mjs`. Both are pinned by main's registrations, among them `match-phone-room-source-2026-12-01.json`, `match-base-room-scene-source-2026-12-02.json` and `room-drawing-release-source-2026-12-02.json` |
| `npm run test:design` (3 December) | 25 of 548 fail, every one on that same refusal |
| `npm run test:tooling` (3 December) | 71 of 360 fail, every one on that same refusal |
| `npm run check:sources`, through `scripts/food-consumer-source.mjs`, which reads the frozen Food release `docs/integration/food-consumer-source-2026-11-13.json` (17 November) | `apps/game/hosted/planet/app.mjs` ("Food consumer source: content differs"). With that reverted, `apps/game/hosted/planet/render.mjs`. With both reverted it passes, so the `vite.config.mjs` hunk alone is accepted |
| The hosted Vite build, plugin `reviewed-crew-drawing-release` (`readHostAbortConsumerApproval` → `readFoodConsumerSource`) | The same file first: `app.mjs` |
| `npm run test:design` | 25 of 370 fail, every one on that same refusal (`board-motion` checks, `pregame-films` runtime ports) |
| `npm run test:tooling` | 68 of 356 fail, every one on that same refusal (release adoption, crew and pregame fences, the hosted Firebase registry builds) |

**Also pinned:** `app.mjs` and `render.mjs` are pinned by `phone-ui-production-consumer-approval.json`, `crew-consumer-approval-2026-11-07.json` and `pregame-production-consumer-approval-2026-11-08.json`. The Food record also pins `vite.config.mjs`.

**These pass:**
- 3 December: `test:frontend` (226 + 945 tests and the production-exclusion check: "85 modules reachable from 2 production entries … no fixture, test or development module or marker found"), and the game's own suite, 945 of 945;
- 17 November: `test:frontend` (226 + 845 tests and the production-exclusion check);
- `typecheck`, `build`, `check:toolchain`, `check:workspace` and `node design/tools/check-assets.mjs`.

## Evidence

### Tests

`apps/game/test/planet-room-scene.test.mjs` passes 14 of 14 (3 December). It covers:
- the inputs for each room, including the Food Task's absences and the turn mark;
- the targets from the viewer's own action;
- privacy:
  - a display gets no `self`, offers, control or taps;
  - a concealed phone gets no people, offers or control;
  - the authoritative dark passes nobody and no name;
- the Blackout hold;
- the status and the clock;
- Room B's control;
- art readiness;
- the callbacks;
- the lifecycle: mount, dispose, kept while the model withholds the room, and a remount for a new match, seat or art version;
- 0.6.0's boxes: in the scene's pixels, cut to it, none outside it or with no scene, to the hundredth;
- 0.6.0's `blocked`: passed as the offices give it, none when concealed; the boxes copied and kept while concealed; a change in either is a new input.

Eight mutations of the two new parts each fail a test. A ninth, dropping the guard for a scene with no size, changes nothing: cutting to an empty scene already leaves none.

### The check

`GAMEN_PHONE_ART_BASE=<clean worktree of origin/main> node design/tools/room-connection-check.mjs`:
- It builds Frontend's phone harness (`apps/game/dev/phone`: the real Planet app, controller and renderer over its synthetic connection) from this tree, with art from origin/main.
- It serves the harness with the hosted game's production headers (`createHostedPreviewHeaders`, headers SHA-256 `424e5dec…`, the same as the room scene's check).
- It drives the app at 402 × 742 (the owner's phone), 390 × 844 and 430 × 932 (3 December; before, at the last two). Each page starts with no stored preferences, and each capture checks the text size it was drawn at.

**Result (6 December):** 57 of 57 captures pass, recorded on `35e6213a` with the source clean and the art from main `51f2d67d` (on 3 December, with the change uncommitted on `51f2d67d`, the same 57 of 57).
- On unmodified main, the old 32 captures were 26 of 32: `seats`, `expired` and `blackout-slots` had fallen behind the game. The Officer's block now chooses in its own sheet, so `seats` and `expired` use the Hacker's Scan; a Blackout position now registers on the tap, with no check. Their states follow that now.
- The new states on unmodified main: 1 of 9 (`move-largest` at 430 × 932, where A5 is clear of the bar anyway). See [Room scene 0.6.0's inputs](#room-scene-060s-inputs).

**Result (17 November):** 32 of 32 captures pass, recorded on `e2640346` (room scene 0.5.1) with the source clean and the art from `64e55516`.
- Against `e5b81698`'s record (0.5.0), 4 captures are the same byte for byte.
- The other 28 differ only inside the room (its moving windows, the Hospital's fan and the crew's idle motion) and at the old header's clock (the harness's time).

Each has no unexpected policy report (only zod's known, caught eval probe), no failed request, no page error and none of the board renderer's rooms, people, targets or night layers in the room view.

| State | What it shows and checks |
| --- | --- |
| `room-a`, `room-b`, `command-room`, `hospital`, `jail` | Each room lit, as its occupant sees it. The windows' motion runs on today's pictures in all five. Room B shows its Windows control |
| `blackout-lit`, `blackout-dark` | Room A is opened in the dark, which frames every place. A new window's lit seconds then frame the four people present, which differs from the dark-open frame. The dark keeps exactly that frame |
| `blackout-slots` | The four fixed positions are offered in the dark, in the held frame. A tap on A2 registers it: the command names A2, and the scene marks it |
| `seats` | The Hacker's Scan offers Players 1–3 in Room A, and everyone else is dimmed. A tap on Player 2 chooses them, and the scan asks for a faction |
| `slots` | A move offers B5 in Room B. A tap reaches the confirmation for B5 |
| `expired` | The phase runs out: the room stands dimmed, and the controller's withdrawn action takes the offers with it |
| `reconnecting` | The model withholds the room. The scene keeps the last room, dimmed, with no control (sheet 45) |
| `concealed` | The page is hidden: a plain cover, with nothing of the room drawn or named |
| `reduced` | The device's Reduce motion: the voyage and the crew stand still |
| `hospital` | The injured occupant's own view. The film's breathing patient stands in for the scene's figure, whose "You · Injured" tag stays |
| `blocked` | "ATTACK BLOCKED" is drawn in the scene and lands on Crew 7, the person it names |
| `hospital-films` | The Doctor's Rescue offers Crew 3 in the Hospital. The RESCUE tag and the monitor lie on that patient. The film's patient stands in for the scene's figure only; the tag and the offer's ring stay, and every film part is inside the scene |
| `blocked-pill` | 0.6.0: the Officer has blocked Player 7. Sheet 21's "Blocked" pill is over their tag, centred and 8 px above it, clear of every tag, and the old badge is gone |
| `move-largest` | 0.6.0, the Largest text: a move within Room A offers A5. Its square is 4 px clear of the move's bar and the "Other rooms on the Board" chip, and the tags are clear of both. Cancel takes both away, and the frame stays where it was |
| `scan-largest` | 0.6.0, the Largest text: the Hacker's Scan from Room A offers Players 1–4 there and Player 7 in Room B ("Other rooms · 1"). Every offered square is 4 px clear of the bar and the chip, and Player 1's pill is clear of both. Where the pill meets another tag, and where it is from Player 1's own tag, are noted |

### Differences from the room scene's own captures

- **The bars.** The app's top bar and tabs are today's: about 60 px and 70 px high, where the scene's preview stood in the pack's 98 px and 93 px. So the room area is taller: 390 × 716 and 430 × 804, where the preview had 390 × 653 and 430 × 741.
- **The bands.**
  - With today's art, the scene zooms out only enough for the people present (T1). In the taller area, that leaves its background above and below the picture.
  - The bands are thin in Room B and widest in the Jail, where the picture is 457 px of 716 at 390 × 844.
  - The approved pictures' extension (`room-drawing-1.0.0`) fills those bands; it comes with `roomArt`.
  - The shell component's bars would also bring the area back to the preview's.
- **Reconnecting** now shows the last room, dimmed (sheet 45). The board renderer showed no room, because the model withholds the board then.
- **Hidden**, the scene's plain cover replaces an empty stage.

### Not run

- Physical phones, Safari, screen readers, the frame rate and a live match.
### The merge gate's comparison

**6 December, on room scene 0.6.0's inputs:** `design/tools/phone-ui-native-compare.mjs --build <the room check's kept bundle> --only room-a,room-b,targeting,blackout`, once with `--size 390x844` (`compare.json`) and once with `--size 430x932` (`compare-430x932.json`), both in `design/phone-ui/review/room-connection/`; the pictures stay outside the repository.
- The pack at `f8838afb`, clean. The build is the room check's own bundle: the candidate `35e6213a`, clean, with the art from main `51f2d67d`.
- Every part is drawn on both sides with no problem, and each native page's 33 responses carried the seven production headers.
- The visual verdict is the Lead Designer's, on the pull request. At 402 × 742 the evidence is the room check's own captures.

**16 November** (room scene 0.5.0), `--only room-a,room-b,command-room,hospital,targeting,blackout,reconnecting,block`, recorded then in `compare.json` (now in the history):
- It sets the pack beside this build, part by part.
- The build is the check's own bundle, so it names the same candidate and art commits.
- **The room surfaces agree:** the pack's prototype and the game now draw the same component.
- **The differences are elsewhere:**
  - the shell's bars and its targeting bar with Cancel, which the app does not have yet;
  - Room B's control label (no number, see above);
  - the harness's sample names and rooms;
  - the bands described above.

## Open

- **For Rooms (3 December):** room scene 0.6.1, the pill placed with its own tag (see [Room scene 0.6.0's inputs](#room-scene-060s-inputs)). Rooms reviewed the comparison on 3 December and gives its acceptance in the PR, on its candidate commit.
- **For Integration (3 December):** registering `render.mjs` and `room-scene-input.mjs` once the change is admitted.
- **For the Lead:**
  - Room B's control;
  - the bands with today's art.
- **For Integration:**
  - the fence hunk;
  - the frozen releases' pins on `app.mjs` and `render.mjs`;
  - `roomArtFor` once `room-drawing-1.0.0` is registered;
  - **the phone harness on `main`:** since 1abbd43 its own config stops with "Unsupported asset-tooling import: scripts/runtime-art-release.mjs → ../packages/contracts/src/planet-art-capabilities.json".
    - `review-base.mjs` refuses the JSON import that `runtime-art-release.mjs` gained.
    - The check builds the same harness entry with the same art plugins over origin/main, after checking the tooling is byte for byte that commit's.
- **For Frontend:** the review. Two behaviour changes need it:
  - reconnecting now shows the last room, dimmed;
  - the scene stays mounted through a hidden or reconnecting model.
