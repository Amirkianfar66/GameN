# The people of Rooms A and B

The crew in the painted rooms, drawn by code: at their stations, walking to the food capsule and back, with their name tags. This folder keeps the Motion & Cinematics builder's working files for three pages, with the tools that checked them and the records those tools left.

| Set | What it is | Where it stands |
| --- | --- | --- |
| `room-b/` | Room B's people in all five views: the page "Room B · all five views", version `1795033977-0ba3` | **Accepted by the owner on 18 November 2026.** These are the files that version was built and published from, byte for byte |
| `room-a-groundwork/` | Room A's groundwork, version 4: Lyra crouched at the floor hatch and Vega seated at the workstation, with a visit to the food unit, on stand-in boxes, before the painted room existed | Built and checked on 19 November 2026. The Lead accepted it on its numbers. Its page is not published |
| `room-a-view-a/` | Room A's view A, from Vega's place: Lyra at the floor hatch, Echo at the electrical cabinet, Mira on the open deck, their visits to the food unit, and the walkers' name tags | **Built and checked on 19 November 2026; not yet reviewed by the owner.** Its page is not published |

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

A set laid out is its page's working folder: `page/` (with `page/people` linked to `module/`), `module/`, `tools/` and `records/`. Room A's two sets are laid over Room B's files: what they do not change, they take from `room-b/`.

**The files are kept byte for byte.** Many of them say in their first lines that "nothing here is in the repository" and that these are test pages only. That was so when they ran. The lines stay, so that the files remain the ones that were checked and, for Room B, the ones the owner accepted.

| | Working files | Kept here | Taken from `room-b/` here | Named in the repository | In PR #284 at `5f1b1c83` |
| --- | --- | --- | --- | --- | --- |
| `room-b` | 261 | 181 | | 77 | 3 |
| `room-a-groundwork` | 92 | 29 | 39 | 21 | 3 |
| `room-a-view-a` | 121 | 52 | 36 | 30 | 3 |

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

**Built and checked on 19 November 2026; not yet reviewed by the owner.** The Lead ruled its fits, its light and its name tag rules that day, on numbers and local pictures. Its page was never published, so nobody has reviewed the page itself. It is kept here because nothing else keeps it.

It stands on the Rooms builder's view A: the plate `ra-A-4-frame.png`, its data, and the five layers lifted from it, all in [`room-a/view-a/`](../room-a/view-a/). `rooms/A/layers.json` here is the index of those layers that the stage reads. The cabinet's layer is the one with its right frame drawn in, as it is on the plate.

It keeps only what it adds to Room B's files or changes in them:
- `module/room-a-views/`: the three people (`people-a.mjs`, `stations-a.mjs`), their visits (`visits-a.mjs`), the view, the room's tones on a person, the furniture, what a person carries on a visit, and the measured boxes.
- `module/room-b-people/ground.mjs` and `module/room-b-views/`: `at-capsule.mjs`, `camera.mjs`, `lighting.mjs` and `station.mjs`, changed.
- `page/`: the stage (`stage-a.mjs`), the director, the name tags (`overlay.mjs`), the app, the template and the dev page.
- `records/`: `measure.json`, `face.json`, `check.json`, `cost.json` and `guard-test.txt`.
- `tools/`: 28 files. `run-a.sh` freezes the code and runs every record and check.

**A walker's name tag.** `page/overlay.mjs` holds the rules the Lead ruled on 19 November:
- A tag stays with its own person: at the feet, or over the head where the feet are hidden. No place is more than 30 px from the walker's box. With no place free, the tag is not shown.
- **The guard against flicker:** a tag that hides stays hidden for at least half a second, and one that comes back stays for at least half a second.
- **Sticky sides:** a tag changes side only for a place that will hold half a second.
- **One move, not two:** after a move of more than 100 px, the tag stays on that side for at least a second.
- **Known limit at 200% text:** for long stretches a walker has no free place within 30 px, and the tag is not shown.

**What the save changed in it.** Room B's and the groundwork's files are byte for byte as they were checked. View A's differ from the files of 19 November in three ways:
- Page links and page ids became the pages' names, in `tools/take-room-a.mjs`, `rooms/A/layers.json`, and one comment each in `people-a.mjs` and `visits-a.mjs`.
- Four files nothing read were left out: the old plate RA-A-4 and three derived room files.
- The cabinet's layer is the framed one. On 19 November it was the layer as lifted, from before the cabinet's right frame was drawn. The Rooms builder now keeps it with the frame drawn in, by `kit/sheet/frameA.py`.
  - `rooms/A/layers.json` names the new file, and says that it is now the plate's own pixels.
  - `tools/build-view-a.mjs` names the frame in the page's table of sources.
  - Nobody walks behind the cabinet, and its layer is never drawn.

So the whole run was made again on 29 November 2026 from the laid-out copy of these files, and its records are the ones kept here. It found no issues. Its check record, face record and measure are the same as those of 19 November, apart from the name of the frozen folder. They are the same with the lifted cabinet layer and with the framed one. The code's hash, as `tools/files-view-a.mjs` works it out, is `13449c6115f2ae7960f27173ea709b95d73ea8fcd2533b7370a690f321fa8e4c`.

**How it's checked:**
- **The rules alone**, Node only: `node tools/guard-test.mjs page` in the laid-out `room-a-view-a`. It tests the guard on 20,384 lists of drawings, and sticky sides with one move, not two, on 94,732.
- **The whole run**, in Playwright's Chromium: `bash tools/run-a.sh <n> "<status words>"`. It freezes the code, runs the measure, the face check, the checks, the pictures and the cost on the frozen copy, builds the page from the records, and checks the built page again. The cost step needs a quiet machine and gives ratios only.

`tools/take-room-a.mjs` and `tools/make-room-a.mjs` took the room's files in from the Rooms builder's pages. Those files are now in `room-a/view-a/`, so the two tools are kept as a record and have nothing to read here.

## What a run needs

Node 22, Playwright with its Chromium, and Python 3 with NumPy and Pillow for the mask and measure tools. Nothing here calls an image tool or any service.

## What is not here

- **The built pages and their pictures.** Room B's page stays on its published page. Room A's two pages are not published; these sources and records build them again.
- **The tools' outputs:** the frozen copies, the captures and the looks.
- **Three skylight masks** that `tools/sky-mask.py` cut for Room B's views B, D and E before the rooms' own masks came. The accepted page reads the rooms' own masks and was not published with these three.
- **The sketch sheets and the earlier pages.** They stay on their published pages:
  - "Room B People Sketches" and "Room B People Test", the first three people in view A;
  - "Eating Visit Groundwork", the walk and the visit before the views;
  - "Room B View D Sketches" and "Room B Head Choice", the sheets the owner chose the turned heads from.
- **The owner's reference pictures.**

## Approvals

- **Room B, all five views:** accepted by the owner on 18 November 2026, on "Room B · all five views".
- **Room A's groundwork:** accepted on its numbers by the Lead on 19 November 2026.
- **Room A's view A:** the Lead's rulings of 19 November 2026 on the fits, the light and the name tags. Not yet reviewed by the owner.
- **Saving Rooms A and B together:** the owner's decisions of 19 and 28 November 2026.
