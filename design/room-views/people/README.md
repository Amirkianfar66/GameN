# The people of Rooms A and B

The crew in the painted rooms, drawn by code: at their stations, walking to the food capsule and back, with their name tags. This folder keeps the Motion & Cinematics builder's working files for four pages, with the tools that checked them and the records those tools left.

| Set | What it is | Where it stands |
| --- | --- | --- |
| `room-b/` | Room B's people in all five views: the page "Room B · all five views", version `1795033977-0ba3` | **Accepted by the owner on 18 November 2026.** These are the files that version was built and published from, byte for byte |
| `room-a-groundwork/` | Room A's groundwork, version 4: Lyra crouched at the floor hatch and Vega seated at the workstation, with a visit to the food unit, on stand-in boxes, before the painted room existed | Built and checked on 19 November 2026. The Lead accepted it on its numbers. Its page is not published |
| `room-a-view-a/` | Room A's view A, from Vega's place: Lyra at the floor hatch, Echo at the electrical cabinet, Mira on the open deck, their visits to the food unit (Atlas's too, in by the right edge), and the walkers' name tags | **Built and checked on 30 November 2026; accepted by the Lead on 6 December 2026** on its review file at 390 × 844 with Standard text. Not yet reviewed by the owner. Its page is not published |
| `room-a-view-d/` | Room A's view D, from Atlas's place: Vega seated at the workstation, Lyra at the floor hatch, Echo at the electrical cabinet seen from behind, the two monitors, their visits to the food unit in view, Mira's in by the right edge, and the walkers' name tags | **Built and checked on 30 November 2026; accepted by the Lead for its commit that day**, and its numbers again on 6 December 2026 in view A's review file. Not yet reviewed by the owner. Its page is not published |

**Development material.** The game loads none of this. It changes no game rule and nothing the game draws today. The people here are drawn at run time by these modules; no picture of a person is kept.

**The pictures here come from AI-generated room pictures.** There are four, all in `room-b/rooms/`: two bands of the image tool's furniture pixels, and two masks of the wall screen's black face, cut by code from the plates of views B and C. `manifest.json` marks each `aiGenerated`. None of the owner's reference pictures are here.

The rooms themselves are in the folders beside this one: [the room views' README](../README.md).

## How the files are kept

Each page ran from a working folder that mixed three kinds of file. Only the first kind is copied here:

1. **Kept here:** the Motion builder's own modules, page code, tools and records.
2. **Named in the repository, not copied:** files whose bytes are already in this checkout.
   - The game's crew drawing, scene drawing and board lighting, under `apps/game/hosted/`.
   - The board motion's gestures, `design/board-motion/figures/gestures.mjs`.
   - The rooms' plates, bands, masks and data, under `design/room-views/room-a/` and `room-b/`.
3. **Named in PR #284 at commit `5f1b1c83`, not copied:** three files of the room scene that are not on `main` yet: `ambient.mjs`, `ambient.css` and `tag-layout.mjs`. They are the same blobs as at `0595c51b`, that PR's head on 29 November 2026. The component keeps its one source.

[`manifest.json`](manifest.json) lists every file of each working folder: where it goes, where its bytes are, its size and its sha256. [`assemble.mjs`](assemble.mjs) checks them and lays a set out as its tools expect it.

```sh
# Check: every file is where the manifest says, with the sha256 it says. Node only.
node design/room-views/people/assemble.mjs --check

# Lay the sets out in a new folder, one folder a set. Fetch PR #284 first, for its three files.
git fetch origin pull/284/head
node design/room-views/people/assemble.mjs "$WORK"
```

A set laid out is its page's working folder: `page/` (with `page/people` linked to `module/`), `module/`, `tools/` and `records/`. Room A's sets are laid over Room B's files: what they do not change, they take from `room-b/`. View D's is laid over view A's as well, and takes from `room-a-view-a/` first.

**The files are kept byte for byte.** Many of them say in their first lines that "nothing here is in the repository" and that these are test pages only. That was so when they ran. The lines stay, so that the files remain the ones that were checked and, for Room B, the ones the owner accepted.

| | Working files | Kept here | Taken from `room-b/` here | Named in the repository | In PR #284 at `5f1b1c83` |
| --- | --- | --- | --- | --- | --- |
| `room-b` | 261 | 181 | | 77 | 3 |
| `room-a-groundwork` | 92 | 29 | 39 | 21 | 3 |
| `room-a-view-a` | 120 | 75 | 16 | 28 | 1 |
| `room-a-view-d` | 198 | 88 | 16, and 59 from `room-a-view-a/` | 33 | 2 |

## Room B: the accepted page

The owner accepted Room B, all five views, on 18 November 2026 ("I am really happy with the result of Room B"; recorded in [owner-decisions.md](../../../docs/design/owner-decisions.md) on PR #280). The page is "Room B · all five views" at version `1795033977-0ba3`.

| Folder | Files | What it is |
| --- | --- | --- |
| `room-b/module/room-b-people/` | 9 | The figure: its drawing turned to any angle, the room's light on it, the poses, the heads, the floor shadows |
| `room-b/module/room-b-views/` | 23 | The five views: each one's stations and people, the walker and its foot-hold, the visit's plan, the camera, the furniture a walker passes behind, the skylight's sky, the wall screen, the capsule's moving parts, the heads the owner chose |
| `room-b/module/room-b-visit/` | 7 | The visit to the food capsule: its beats, by ship-life's times |
| `room-b/page/` | 8 | The page's own code: the stage, the director that plays a visit, the name tags and press areas, the match fixture, the checks, the app and the template |
| `room-b/rooms/` | 7 | Room files that are not in the view folders (below) |
| `room-b/records/` | 47 | What the check tools left, which the page's numbers come from. `to-publish.json` lists the sha256 of every file the accepted page was published with |
| `room-b/tools/` | 80 | The tools, as they last ran (below) |

**`room-b/rooms/`:**
- `A/band-0.png`, `A/band-1.png` and `A/occlusion.json`: view A's furniture in two bands, with their own occlusion file. They are the Rooms builder's depth-alone bands of 18 November 2026, cut from PV6-A-3's four lifted layers by the Lead's lift recipe, and first served by "Room B People Test". This is the earlier banding the accepted page ran with. The view folder keeps the later three bands. AI-generated.
- `B/` and `C/`: `mask-screen.derived.png` and `screen-face.derived.json`, the wall screen's black face and its four corners. `tools/screen-mask.py` cut the mask from the view's plate, inside the camera report's box for the screen. Cut from an AI-generated picture.

**The main tools:**

| Tool | What it does |
| --- | --- |
| `build-five.mjs`, `body-five.mjs` | Build the page from its template and the records |
| `five-check.mjs` | The page's own checks on both phones, and the page played as a person plays it |
| `five-cost.mjs` | What a visit costs to draw, as ratios on one machine. They say nothing of a phone's speed |
| `measure-stations.mjs`, `measure.html` | Measure each person at a station from the drawn pixels |
| `plan-check.mjs`, `walk-times.mjs`, `furniture-check.mjs`, `strip-ink.mjs` | The walks: their plans, their times, what hides a walker |
| `capsule-check.mjs`, `capsule-reach.mjs` | What a visitor does at the capsule |
| `match-record.mjs`, `match-tags.mjs`, `match-mem.mjs` | The match fixture and the name tags while it plays |
| `sky-check.mjs`, `sky-mask.py`, `sky-record.py` | The skylight's sky |
| `screen-check.mjs`, `screen-mask.py` | The wall screen's diagram |
| `heads-record.mjs`, `head-bands.mjs` | The turned heads of the owner's choice |
| `files-five.py` | The list of files to publish beside the page |
| `make-data.py` | Makes `visits-data.mjs` from the Rooms builder's visits file |
| `serve.mjs` | A plain local file server for the checks |

The other tools are the looks and probes that were used along the way.

**How it's checked:**
- **The files.** `records/to-publish.json` lists the sha256 of the 175 files the accepted page was published with. Laid out, 125 of them are here, each with that sha256. The other 50 are the page's captures, which are not kept.
  - Seven files of the page's folder were never published: its template, its dev page, and five modules that only the sketch sheets' tools read.
- **The page.** `node tools/build-five.mjs page records`, run in the laid-out `room-b`, writes `page/room-b-five-views.html` with sha256 `1d7a14c9ce239db93631762a10b92456ab3c1389141c0cb2976d8ffd146506c2`. That is the accepted page's own file.
- **The views.** `node tools/five-check.mjs page <record> <view>` runs a view's checks in Playwright's Chromium. The page's pictures are captures and are not kept, so a run without them reports them missing; the records do not depend on them.

## Room A's groundwork

Version 4, as it was checked on 19 November 2026. It was made before Room A's painted views, on the plan's stand-in boxes. It settles the two poses the room's plan named as its risks: Lyra crouched at the open floor hatch, and Vega seated at the workstation, seen from behind. With them come the rise from each, the visit to the food unit and the name tags, in views A to D.

It keeps only what it adds to Room B's files or changes in them:
- `module/room-a-views/`: `stations-a.mjs` and `visits-a.mjs`.
- `module/room-b-views/`: `camera.mjs` and `station.mjs`, changed.
- `page/`: `ground-app.mjs`, `ground-stage.mjs`, `measured-a.mjs`, `overlay.mjs` and `template.html`.
- `records/`: `measure.json`, `check.json` and `lights-check.json`.
- `tools/`: 17 files. `measure-ground.mjs` and `ground-check.mjs` are the checks; `build-ground.mjs` builds the page.

**How it's checked:**
- **The code.** In the laid-out `room-a-groundwork/page`, the hash of the modules is `d2024462b72c0ac0ec4136d2494a3253f726f612dca9602bd77d1c078e45e19c`, the one the records were made on:
  ```sh
  find -L . -type f -name "*.mjs" | sort | xargs sha256sum | sha256sum
  ```
- **The checks.** From the laid-out `room-a-groundwork`: `node tools/measure-ground.mjs <measure> c3,c1 "" .`, then `node tools/ground-check.mjs . <measure> <check>`. The record names one known case, which the Lead ruled on: Vega's seat passes the frame's foot in view D at 402 × 742.

## Room A's view A

**Built and checked on 30 November 2026; accepted by the Lead on 6 December 2026 (18:19 UTC)** on its review file at 390 × 844 with Standard text, the owner's review profile of 3 December. The file's sha256 is `2ddf8adbd76f9268ea6139b23b44e638f19850db86ae6994572d1f5b7996c223`; it showed the people over the plates `ra-A-4-frame.png` and `ra-D-4c.png`, which are AI-generated. Not yet reviewed by the owner. Its own page is not published: these sources and records build it again.

It stands on the Rooms builder's view A: the plate `ra-A-4-frame.png`, its data, and the five layers lifted from it, all in [`room-a/view-a/`](../room-a/view-a/). `rooms/A/layers.json` here is the index of those layers that the stage reads. The cabinet's layer is the one with its right frame drawn in, as it is on the plate.

It keeps only what it adds to Room B's files or changes in them:
- `module/room-a-views/`: the three people (`people-a.mjs`, `stations-a.mjs`), their visits (`visits-a.mjs`), the view, the room's tones on a person, the furniture, what a person carries on a visit, the measured boxes, and each drawing's measured head and outline (`drawn.mjs`, `measured-heads-a.mjs`, `measured-outlines-a.mjs`).
- `module/room-b-people/ground.mjs` and `module/room-b-views/`: `at-capsule.mjs`, `camera.mjs`, `lighting.mjs` and `station.mjs`, changed.
- `page/`: the stage (`stage-a.mjs`), the director, the name tags (`overlay.mjs`), the app, the template and the dev page.
- `records/`: run 4's records: `check.json` and `check-final.json`, `measure.json`, `face.json`, `heads.json`, `kept-once.json`, `pass-cover.json`, `tags-over-walker-100.json` and `-200.json`, `guard-test.txt`, `cost.json`, and `files.json` with `code.sha256`.
- `tools/`: 40 files. `run-a.sh` freezes the code and runs every record and check. `review-tags.mjs` lays out the walkers' tags for a list of drawings, as the review file's numbers were made.

**What changed since the view A of 29 November** (code `13449c61…` then, `59478f288f68f44b1f90a6e51a1d1f5fb0a626042f1fe509e31adecc586ecbcd` now). Everything else is as it was.
- **Atlas's visit.** Atlas, who is out of view in view A, walks in by the right edge, close to the camera, to the food unit and back, as Mira does in view D (the Lead, 30 November 2026, about 01:00 UTC). Only approved heads are drawn: the face, its eyes down, Atlas's turned head and the back.
- **The walkers' name tags** follow the Lead's rulings of 30 November 2026, made on Room A's view D, which go into every view of the room. They are rules 6 to 9 in `page/overlay.mjs`, with their times.
- **Each drawing is measured from its drawn pixels** (its head and its outline), so the tag rules can be held to them.
- **The run.** Run 4 of 30 November 2026 made every record here. It found no issue on the three stages at both text sizes. Runs 1 to 3 of that day were stopped and are not kept.

**A walker's name tag.** `page/overlay.mjs` holds the rules the Lead ruled on 19 and 30 November and 6 December 2026:
- **A tag stays with its own person,** at the feet. It goes over the head where the feet are hidden or have no room below them. A walker in view has a tag; "Out of view" shows only out of the frame or at its edge (30 November, 06:17 UTC).
- **The reach** is 30 px at 100% text and 60 px at 200%. It is measured from the walker's own drawn box: from the top of the head down to the lowest drawn pixel of the whole stride around the drawing (30 November, 03:12 UTC). The floor shadow is not in the box.
  - A tag at the feet sits 2 px under that pixel. So where a drawing's own lowest pixel is higher than the stride's, the gap under that drawing's own feet is larger.
  - In view D, Mira's drawing 12 on 390 × 653 has 41.2 px between its own lowest pixel and the tag, and 2 px by the rule's own test.
  - The farthest any tag is from that box at 390 × 653 with Standard text is 3.5 px in view A and 23.3 px in view D (Vega, drawing 14).
- **The foot limit** (6 December, 18:19 UTC). Walkers keep the station tags' rule. The limit bounds a tag's first place. A place the tag moves to, by the nudge or to the nearest free place, may stand up to 4 px lower, as long as it is whole on the stage, clear of the room's controls and chips, and 2 px from every station tag that shows.
  - At 390 × 653 with Standard text the most is 2 px: Vega in view D, drawings 11 to 16 of both visits.
  - The overlay does not hold a moved place to those 4 px itself. At this size it never needs to.
- **The even move** (30 November, 03:12 UTC). A tag at the feet follows the feet's own point. Its largest move against that point at 390 × 653 is 3.37 px: Lyra, stocked visit, drawing 88, the settle at the hatch. The Lead accepted it on 6 December; in views B, C and E it stays at 3.5 px or less.
- **The guard against flicker:** a tag that hides stays hidden for at least half a second, and one that comes back stays for at least half a second.
- **Sticky sides:** a tag changes side only for a place that will hold half a second.
- **One move, not two:** after a move of more than 100 px, the tag stays on that side for at least a second.
- **A place once taken stays taken** (30 November, 08:18 UTC). Where every place of the walker's own is taken, the walker's tag takes the nearest station tag's place, and that station tag stays hidden while the walker's tag stands there. At this size, no place is ever taken.
- **What 200% text does** waits for the production pass, under the owner's review profile of 3 December. At 200% a walker's tag often takes a station tag's place. Run 4 checked it and found no issue, and the code keeps it.

**The cost, as this machine's ratios.** The cost step draws the view at 390 × 653 with three times the pixels, with the frame limit off, in this container's Chromium. It is not a phone. Each visit is a ratio to the three at their stations, live: Mira's visit 0.84, Echo's 0.99, Lyra's 0.85, Atlas's 0.93, and Mira at the food unit 0.93 (`records/cost.json`, the median of three runs). The phone's own measure belongs to the production pass (the Lead, 6 December 2026).

**What the save of 29 November changed in it.** Room B's and the groundwork's files are byte for byte as they were checked. View A's differed from the files of 19 November in three ways:
- Page links and page ids became the pages' names, in `tools/take-room-a.mjs`, `rooms/A/layers.json`, and one comment each in `people-a.mjs` and `visits-a.mjs`.
- Four files nothing read were left out: the old plate RA-A-4 and three derived room files.
- The cabinet's layer is the framed one. On 19 November it was the layer as lifted, from before the cabinet's right frame was drawn. The Rooms builder now keeps it with the frame drawn in, by `kit/sheet/frameA.py`.
  - `rooms/A/layers.json` names the new file, and says that it is now the plate's own pixels.
  - `tools/build-view-a.mjs` names the frame in the page's table of sources.
  - Nobody walks behind the cabinet, and its layer is never drawn.

So the whole run was made again on 29 November 2026 from the laid-out copy of those files. It found no issues. Its check record, face record and measure were the same as those of 19 November, apart from the name of the frozen folder, with the lifted cabinet layer and with the framed one. The code's hash then, as `tools/files-view-a.mjs` works it out, was `13449c6115f2ae7960f27173ea709b95d73ea8fcd2533b7370a690f321fa8e4c`. Its records were kept here until the save of 6 December, which keeps run 4's in their place.

**The save of 6 December** keeps run 4's frozen code and records as they ran, with one tool left out: a tool that checked sent messages, which is not part of this view. The 24 files that the view of 29 November took from Room B and the repository, and that run 4's page no longer reads, have left the layout. They stay in `room-b/`, so nothing is removed from this folder.

**How it's checked:**
- **The rules alone**, Node only: `node tools/guard-test.mjs page` in the laid-out `room-a-view-a`. It tests the even move on 4,003 walks, the guard on 20,384 lists of drawings, a station's tag under a walker's head on 20,384 more, and sticky sides with one move, not two, on 94,732, each with its named cases.
- **The tags as the review file had them**, in Playwright's Chromium: `node tools/review-tags.mjs . <out> A <plan> 390x844 100` lays out every walker's tag, the chip and the station tags for each drawing of a plan, as the page draws them.
- **For this save**, the set was laid out from this folder by `assemble.mjs` and checked there on 6 December 2026. The code's hash is run 4's. The guard test's text is run 4's record, byte for byte. Over all 725 drawings of view A's walks at 390 × 844 with Standard text, both visits, the tags are the same as the review file's record, byte for byte.
- **The whole run**, in Playwright's Chromium: `bash tools/run-a.sh <n> "<status words>"`. It freezes the code, runs the measure, the face check, the checks, the pictures and the cost on the frozen copy, builds the page from the records, and checks the built page again. The cost step needs a quiet machine and gives ratios only.

`tools/take-room-a.mjs` and `tools/make-room-a.mjs` took the room's files in from the Rooms builder's pages. Those files are now in `room-a/view-a/`, so the two tools are kept as a record and have nothing to read here.

## Room A's view D

**Built and checked on 30 November 2026; accepted by the Lead for its commit on 30 November 2026 at 06:17 UTC**, and its numbers at 390 × 844 with Standard text again on 6 December 2026, in view A's review file. Not yet reviewed by the owner. Its page is not published: these sources and records build it again.

It is from Atlas's place. Vega sits at the workstation on the chair that code draws, Lyra is at the floor hatch, and Echo is at the electrical cabinet, seen from behind. The food unit is in view, painted at the back of the room, so each visit is drawn at it: the hatch, the portion, the two bites or the empty reaction. Mira, who is out of view, walks in by the right edge, close to the camera. Only approved heads are drawn.

The two monitors on the desk are decoration (`module/room-a-views/monitors.mjs`): the room scene's own monitor marks, laid on each painted black screen and cut to its fitted shape. They have no readable mark and show no game fact.

It stands on the Rooms builder's view D: the plate `ra-D-4c.png`, its data and its lifted layers, all in [`room-a/view-d/`](../room-a/view-d/). The plate is AI-generated. `page/rooms/D/room.json` is the index of those files that the stage reads, made by `tools/index-room.py`; it adds nothing of its own.

It is laid over view A's set and Room B's, and keeps only what it adds or changes:
- `module/room-a-views/`: Echo at the cabinet as views B to E draw a standing person (`people-views.mjs`), the views' list (`views.mjs`), the monitors, and view D's measured boxes, heads and outlines.
- `page/`: the stage for views B to E (`stage-views.mjs`), its app and its page (`views.html?view=D`).
- `records/`: run 4's records, as view A's, with the walks (`walks.json`), the feet's clearance and the monitors' three checks.
- `tools/`: 98 files, which views B to E share. `run-view.sh D <n>` freezes the code and runs every record and check.

The save keeps run 4's frozen code and records as they ran, with six tools of the working folder left out: the builders of view D's review files of 29 and 30 November, two tools that cut those files into messages, and a tool that checked sent messages. None of them is a people file, and no run reads them.

**Two files the code's hash does not cover.** The stage reads a view's measured heads and outlines by the view's letter, `measured-heads-d.mjs` and `measured-outlines-d.mjs`, with a dynamic import. The code's hash, as `tools/files-view.mjs` works it out, follows static imports only, so it leaves these two out. Without them the stage still runs, but the name tags lose view D's own measure. The save lays both out from run 4's frozen copy, and the check below holds them to the run's records.

**The rulings.** The Lead ruled on view D on 30 November 2026 at 00:46, 03:12, 03:36, 06:17 and 08:18 UTC. Its fits, its visits and its lifecycle were accepted at the first review. Its name tag rules are rules 6 to 9 in `page/overlay.mjs`, which view A shares; view A's section above lists them. The code's hash is `6df956bcd28ee2345ea6b35456993435a5653d39021ea2308bbbd6d9fd07d746`.

**Ruling 6 at this size.** On 6 December 2026, view D's check also ran on a copy of its frozen code with the overlay from before ruling 6 (`78221236…`). It found no issue and no problem on all 48 walks. At 390 × 653 with Standard text, the rulings of 06:17 and 08:18 change no tag, chip or station tag in view D against the file accepted at 06:17.

**The cost, as this machine's ratios,** measured as view A's, against the three at their stations and the two monitors, live: Vega's visit 1.03, Echo's 1.23, Lyra's 1.01, Echo at the food unit 1.28, and Mira coming in 1.28 (`records/cost.json`). The phone's own measure belongs to the production pass.

**How it's checked:** as view A, in the laid-out `room-a-view-d`: `node tools/guard-test.mjs page`; `bash tools/run-view.sh D <n>` for the whole run; and `node tools/review-tags.mjs . <out> D <plan> 390x844 100` for the tags.

**For this save**, the set was laid out from this folder by `assemble.mjs` and checked there on 6 December 2026. The code's hash is run 4's. The guard test's text is run 4's record, byte for byte. Over all 756 drawings of view D's walks at 390 × 844 with Standard text, both visits, the tags are the same as the review file's record, byte for byte. (A first layout without the two measured files above differed from that record in 588 drawings. That is how they were found.)

## What a run needs

Node 22, Playwright with its Chromium, and Python 3 with NumPy and Pillow for the mask and measure tools. Nothing here calls an image tool or any service.

## What is not here

- **The built pages and their pictures.** Room B's page stays on its published page. Room A's three pages are not published; these sources and records build them again.
- **The tools' outputs:** the frozen copies, the captures and the looks.
- **Three skylight masks** that `tools/sky-mask.py` cut for Room B's views B, D and E before the rooms' own masks came. The accepted page reads the rooms' own masks and was not published with these three.
- **The sketch sheets and the earlier pages.** They stay on their published pages:
  - "Room B People Sketches" and "Room B People Test", the first three people in view A;
  - "Eating Visit Groundwork", the walk and the visit before the views;
  - "Room B View D Sketches" and "Room B Head Choice", the sheets the owner chose the turned heads from.
- **The review file of view A** (6 December 2026) and the scratch tools that built it. The Lead reviewed it as a private page; its sha256 is above.
- **The owner's reference pictures.**

## Approvals

- **Room B, all five views:** accepted by the owner on 18 November 2026, on "Room B · all five views".
- **Room A's groundwork:** accepted on its numbers by the Lead on 19 November 2026.
- **Room A's view A:** the Lead's rulings of 19 November 2026 on the fits, the light and the name tags, and of 30 November 2026 (03:12, 03:36, 06:17 and 08:18 UTC) on the name tags. Accepted by the Lead on 6 December 2026 at 18:19 UTC, on its review file at 390 × 844 with Standard text, with two more rulings that day: the foot limit and Lyra's 3.37 px. Not yet reviewed by the owner.
- **Room A's view D:** the Lead's rulings of 30 November 2026 (00:46, 03:12, 03:36, 06:17 and 08:18 UTC). Accepted for its commit by the Lead on 30 November 2026 at 06:17 UTC; its numbers at 390 × 844 with Standard text accepted again on 6 December 2026 with view A's review file. Not yet reviewed by the owner.
- **Saving Rooms A and B together:** the owner's decisions of 19 and 28 November 2026.
