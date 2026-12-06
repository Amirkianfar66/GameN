# Room views: Rooms A and B and the four fixed rooms

Rooms A and B as painted room pictures, one from each player's place, five views a room. The four fixed rooms (the Command Room, the Hospital, the Jail and the Private Room) have one view each, which everyone in the room shares. Each view keeps:

- its plate, the painted room;
- the layers lifted from it for furniture that people pass behind;
- its data;
- copies of its image records.

Beside the views are the tools that made them: the sheets with their prompts and manifests, and the composite, lift and data scripts.

The owner approved Room A on 28 November 2026 ("Approved lets move forward"). On 19 November the owner asked for Rooms A and B to be saved together once Room A was done. The owner approved the four fixed rooms on 2 December 2026 ("I approve them"), and the Lead asked for them to be saved here with Rooms A and B. These decisions are recorded in [owner-decisions.md](../../docs/design/owner-decisions.md) on PR #280, which is not on `main` yet. The page for the whole team is [docs/design/room-views.md](../../docs/design/room-views.md).

**Development material.** The game loads none of this. It changes no game rule and nothing the game draws today. How the game takes the painted rooms is a later step for Integration and Frontend.

**Every room picture here is AI-generated.** That covers the plates, the lifted layers and pieces, the front parts, the Private Room's door, the bands and the masks cut from them. Each kept picture's record copy says so (`generated: true`, "AI-generated image"). The people, their name tags, the screens' pictures, the room's controls and the voyage in the windows are drawn by code at run time and are not in these files. None of the owner's reference pictures are here.

## What is where

| Path | What it is |
| --- | --- |
| `plates.json` | Every plate: file, bytes, sha256, the sha256 of its decoded RGB pixels, how it was made, whether it carries the image tool's content credentials, and its records. Also the image tool's pictures the plates and layers were made from, which are not here, each with its sha256, size and records page |
| `room-a/view-a/` … `view-e/` | Room A's views: the plate, `layers/`, `front/` (parts drawn over people standing behind them: version 1's for the accepted cast, `front-<name>-<piece>.png`, and version 2's for anyone at each place, `front-<place>-<piece>.png`), `data/` and `records/` |
| `room-a/kit/` | Room A's tools in their working layout (below) |
| `room-b/view-a/` … `view-e/` | Room B's views: the plate (the empty room), `layers/` (the furniture lifted from each step's picture), `bands/` (the layers grouped by depth), `masks/` (the openings), `data/` and `records/` |
| `room-b/kit/` | Room B's sheet kit and view A's page tools ([its README](room-b/kit/README.md)) |
| `fixed-rooms/command-room/`, `hospital/`, `jail/`, `private-room/` | The fixed rooms' one view each: the plate, `layers/`, `data/` (with `data/lift/`, the sheet's lifts) and `records/`; the Private Room also has `parts/`, its door |
| `fixed-rooms/data/` | The fixed rooms' owner page data: where each person stands on each phone, each layer's sources, and the checks made on them |
| `fixed-rooms/kit/` | The fixed rooms' tools (below) |
| `people/` | The people drawn by code over the views (the Motion & Cinematics builder's files) |

### Room A

The camera is the PV6 camera for every view: straight lines, 1024 × 1536, the horizon at 714 px. Each view has its own camera report in `room-a/kit/camera-report-<X>.json`.

| View | From | Plate | How it was made |
| --- | --- | --- | --- |
| A | Vega | `ra-A-4-frame.png` | RA-A-4, with the electrical cabinet's right frame drawn in code (`kit/sheet/frameA.py`) |
| B | Mira | `ra-B-3c.png` | RA-B-3, its cut pieces completed and the screens fitted in code (`kit/sheetB/compositeB3.py`) |
| C | Echo | `ra-C-2c.png` | RA-C-2, completed in code, its screen filled black and fitted (`kit/sheetC/compositeC2.py`) |
| D | Atlas | `ra-D-4c.png` | RA-D-4, the food capsule closed on its own ink and the toolbox's shadow added in code (`kit/sheetD/compositeD4c.py`). It sits over RA-D-3hc and RA-D-3x, two earlier code composites (`compositeD3hc.py`, `compositeD3x.py`) |
| E | Lyra | `ra-E-2c.png` | RA-E-2, the crates' left ends and the cabinet's right frame completed in code (`kit/sheetE/compositeE2.py`) |

Each view's `data/`:
- **`geo-<X>.json`:** the room's geometry in the picture.
- **`scene-<X>.json`:** the plate and where each person stands on each phone.
- **`occlusion-<X>.json`:** which pieces are drawn in front of whom (version 1, for the accepted cast).
- **`occlusion-<X>-v2.json`** (view A: `occlusion-v2.json`): version 2 of the front parts, for anyone who can stand at each place. Each is cut to the columns the people module's reach gives the place, with the brace and 16 px, and de-duplicated: a pixel held by several places' parts stays only in the nearest place's (the Lead, 6 December 2026). One part the rule makes is left out as a named exception in `kit/fronts/frontsV2.py`, with its reason and measurement in view B's record: A4's crates in view B. Whoever stands at A4 leans back on them and is nearer than them wherever the two overlap, as the Motion & Cinematics builder measured. Three named adjustments, in the same file and in their views' records, drop or add pixels for one place before the de-duplication, each by a mask in `kit/fronts/adjust/` (the Motion & Cinematics builder's runs, and the PNG made from them) with its sha256, reason and measurement:
  - view E: the hands and forearms of whoever leans in at A3's cabinet (dropped);
  - view D: the desk's front edge in front of the waist and thigh of whoever sits at A1 (added);
  - view B: the wrench of whoever crouches at A5, which stays in sight (dropped).

  The release reads the record where there is one. Version 1's records and front files stay as they were; the Motion & Cinematics builder's people sets name some of them.
- **`lift-<X>.json`:** how the layers were lifted from the plate.
- **Where in view:**
  - `screens-<X>.json`: the screens' corners (B, C, D);
  - `window-<X>.json`: the round window's fitted ellipse and its traced opening (B, D);
  - `painted-D.json`: the food capsule's painted box.
- **View A only:** `plate-A.json` and `marks-A.json`. Its `occlusion.json` names the two cases left to the Motion builder: Lyra's hands inside the hatch's opening, and a visitor behind the hatch's lid.
- **View A's `layers/`:** five pieces lifted by the image builder: the electrical cabinet, the hatch's lid, the floor hatch and the toolbox from RA-A-3, and the wall food capsule from RA-A-4. Their lift records are in `records/` (`RA-A-3-lift.json`, `RA-A-4-lift3.json`), and `plates.json` lists them under view A. Four are byte for byte as lifted. The cabinet's was lifted before its right frame was drawn in code, so its file is the one `kit/sheet/frameA.py` writes with the frame drawn in (`ra-A-cabinet-frame.png` in `frame-A.json`), under the lifted name; `plates.json` gives both files' hashes. The plate is drawn first and the people over it; the Motion builder draws the lid and the toolbox over a visitor behind them.

### Room B

| View | From | Plate | Layers lifted from |
| --- | --- | --- | --- |
| A | Mira | `PV6-A-2.png` | PV6-A-3 (the furniture) |
| B | Juno | `PV6-B-1.png` | PV6-B-3 (the furniture), PV6-B-4 (the food capsule) |
| C | Lyra | `PV6-C-2.png` | PV6-C-3 (the furniture); PV6-C-4 (the capsule, Juno's stool and the vent strips); PV6-C-5 (the jars' tops) |
| D | Atlas | `PV6-D-3.png` | PV6-D-4 (the furniture) |
| E | Vega | `PV6-E-1.png` | PV6-E-3 (the furniture), PV6-E-4 (Juno's stool) |

Each view's `data/`:
- **Always:** `scene.json`, `occlusion.json`, `picture.json` (every picture by name and sha256), `geo-<X>.json`, `guide-openings.json` and `masks.json`.
- **Where needed:**
  - `glass-<X>.json` and `hatch-C.json`: the capsule's painted glass and hatch;
  - `bench-<X>.json`: the painted back edge of Atlas's bench;
  - `edge4-C.json`: the dispenser edge drawn in code;
  - `strip-check.json`: E's stool strip, checked against every frame of the people;
  - `cover.json`: view A's tag cover.

The capsule, the stools, C's wall strip and C's step-4 fixes have their own bands (`capsule-*`, `stool-*`, `wall-*`, `fix-*`).

`room-b/view-a/` also keeps `PV6-A-3.png`, the step picture view A's layers are lifted from. It is a step picture, but every Room B sheet (PV6-B to PV6-E) pins it as its reference picture, so it is kept once. `plates.json` lists it under `keptInputs`.

### The fixed rooms

Each fixed room has one view, from its open side at standing eye height, which everyone in the room shares: straight lines, 1024 × 1536, the horizon at 714 px. Each room's camera report is in its `data/camera-report-<x>.json`.

| Room | Plate | How it was made | Layers |
| --- | --- | --- | --- |
| Command Room | `FC-3c.png` | FC-3 raw's food hatch composited onto FC-2c in code (`compositeFC3c.py`, sheet FC version 6). FC-2c is FC-1 v3 with FC-2 raw's console bank, chart table and two chairs composited in code (`compositeFC2c.py`) | The console bank, the chart table, the two chairs and the food capsule |
| Hospital | `FH-2c.png` | FH-2 raw's four berths composited onto FH-1 in code, at the raw's places (`compositeFH2c.py`, sheet FH version 1.3) | Each berth's head unit and blanket (8) |
| Jail | `FJ-3c.png` | FJ-3 raw's whole ration hatch, moved 23 px up, composited onto FJ-2c in code (`compositeFJ3c.py`, sheet FJ version 1.3). FJ-2c is FJ-1 with FJ-2 raw's bench and basin composited in code (`compositeFJ2c.py`) | The ration hatch |
| Private Room | `FP-2c.png` | FP-2 v4 raw's two chairs and round table composited onto FP-1 in code (`compositeFP2c.py`, sheet FP version 5) | The two chairs and the round table |

- **The plates are the files the owner approved.** The owner's page encoded FC-3c and FJ-3c again to make them smaller. Their pixels equal the ones the sheets pin, and `plates.json` gives both files' sha256 (`sheetFile`).
- **The layers** are the furniture people pass behind. Each takes its alpha from the sheet's lift of the code composite it came from, and its colour from the final plate, so it matches the plate pixel for pixel (`kit/owner/layersF.py`). `data/lift/` keeps the lift records and the lifted pieces.
- **The Private Room's door** (`parts/door-FP-1.png`) is a crop of FP-1 for the Motion & Cinematics builder's door, with its record in `data/fp-door-FP-1.json`.
- **Each room's `data/`:**
  - always: the camera report, the composites' records (`composite-*.json`), the openings fitted to the painting (`openings-*-fitted.json`) and the region maps (`maps-*.json`);
  - the Command Room and the Private Room: each piece's outline (`outlines-*.json`), the painted lines (`edges-*-painted.json`) and the composite's checks (`ext*-*.json`); the Command Room also has the food capsule's place in the end cap (`endcap-fc.json`);
  - the Hospital: the patients fitted to the beds (`patients-fh-fitted.json`), the views and slices (`views-fh.json`) and the plate's check (`platecheck-fh.json`);
  - the Jail: the painted bench and basin (`painted-FJ.json`), the hatch's place test (`hatchtest-fj.json`) and the view on the owner's phone at both text sizes (`jailview402.json`).
- **`fixed-rooms/data/`** is the owner's page's data for all four rooms:
  - `geom.json`: each phone's view at the standard and Largest text, where each person stands, and their tags and press areas;
  - `layers.json`: each plate's and layer's sources and hashes;
  - `checks.json`: how much of each face the layers cover, and how much of each kept-clear area the people cover.

## The records

`records/` in each view holds the image builder's records of every picture in the plate's and layers' lineage, with their colour and lift records:
- **Room A:** 30, from the page "Room A Records", version `1795828303-eac0`.
- **Room B:** 35, from the page "Room B Four Views", version `1795044447-5e2a`.
- **The fixed rooms:** 27, from the page "Fixed Rooms Records", version `1795977303-a1f0`: the Command Room 8, the Hospital 5, the Jail 8, the Private Room 6. In their 11 colour records, the colour map's working path is also replaced by its sheet's name, version and file. `fixed-rooms/data/geom.json` keeps the working paths of the files its tools read, as it ran.

Each is a copy, not the page's bytes:
- **Removed:** the model field. No model identifiers go in what we push.
- **Replaced:** each claude.ai page link, by the page's name.
- **Unchanged:** everything else, including the tool, the terms (the record of ownership), the request ids, the prompts, the settings, the checks and the reviews.

Each copy ends with `copy`: the records page and version it came from, and the original record's sha256.

## Room B's plates keep the tool's content credentials

Room B's five plates are the image tool's own files, byte for byte. Each carries the tool's embedded content credentials (a `caBX` chunk): its own disclosure that the picture is AI-generated, which also names the tool's model. They are kept as they are, so that disclosure stays.

Room A's plates and the fixed rooms' plates are code composites and carry none.

`plates.json` gives each plate's file sha256 and its pixel sha256, so a copy whose metadata is stripped can still be matched.

## What is not here

- **The pictures the plates and layers were made from:**
  - Room A: 12 step pictures and 6 raw edits.
  - Room B: 8 step pictures and 5 raw edits.
  - The fixed rooms: 10 step pictures, 6 raw edits and 2 earlier code composites (FC-2c, kept on the records page, and FJ-2c, which `compositeFJ2c.py` makes again).

  That is 49 pictures, 130.3 MB. `plates.json` names each by sha256 and records page, and by size where the page keeps it. **The repository holds the final plates, layers and data, but it cannot rebuild them alone.**
- **Pictures not kept:** rejected attempts, review crops and overlays, the pages' captures, and the check, owner and data pages themselves. They stay on their published pages.
- **Kit pictures that a kit writes again and no manifest pins by sha256.** These are Room A's:
  - the phone previews;
  - the guides' SVG sources and annotated SVGs;
  - the furniture, station, capsule and own-place drawings, the capsule labels and the seam previews;
  - the crew stand-in renders (`vis/`, `checkV/<X>/standin-*`, `owner/standin-*`).

  That is 144 files. Room B's kit keeps every picture its manifests pin, and its crew stand-ins, which it reads as inputs.

  The fixed rooms' kit keeps the pictures its sheets pin and the stand-ins its owner's page reads. It leaves out 62 that the sheet builder writes again: the SVG sources, the furniture, station and capsule drawings, and earlier versions' maps that the published sheets replace.
- **The fixed rooms' working folders** (the composites' trials and the sheets' dry runs). The published sheets carry their results: the composite scripts, their records, the fits and the maps.
- **The Motion & Cinematics builder's fixed-room parts:** the people in the rooms, the drone, the food visits and the console inset. They stay its own.
- **`tag-layout.mjs` from PR #284's head.** View A's page in Room B imports it; the component keeps its one source.

## The kits

The scripts are as they last ran in the working folders. They were not run again from this folder.

**Folder names.** Room A's kit reads a few of Room B's files by relative path (`../roomb/`, `../../roomb/`). To run either kit, copy both into one folder as `rooma` and `roomb`:

```sh
mkdir -p "$WORK" && cp -R design/room-views/room-a/kit "$WORK/rooma" && cp -R design/room-views/room-b/kit "$WORK/roomb"
```

**Missing inputs.** A run then needs the pictures it starts from:
- the plates and layers, from the view folders;
- for Room B's sheets, PV6-A-2 and PV6-A-3 from `room-b/view-a/`, copied into each sheet folder as [Room B's README](room-b/kit/README.md) shows;
- the step pictures and raw edits, from the records pages, by the hashes in `plates.json`;
- the room scene's modules from PR #284's head, as Room B's README says.

**Checks.** Each sheet's own `check` command confirms its manifest's files and their hashes, with no generation step and no image call. Run it from the sheet's folder: for example `python3 -I -B rd1_tools.py check` in `rooma/sheetD/pub`, or `python3 -I -B pv8_tools.py check` in `roomb/pv8/pub-B` once the two pictures are copied in. The fixed rooms' sheets need nothing copied in: `python3 -I -B f1_tools.py check` in `fixed-rooms/kit/sheet/pub-fc` (or `pub-fh`, `pub-fj`, `pub-fp`). Run from copies of the saved folders, all four print "all files and expected hashes match".

**Model-name scan.** The publishing checks take their scan words from `roomb/pv8/_scan-words.txt`. That file is kept out of git, and the Designer team has the list.

**Tools.** Node 22, Python 3 with NumPy and Pillow, and Playwright's Chromium.

| Room A kit | What it is |
| --- | --- |
| `sheet/`, `sheetB/`, `sheetB-v2fit/`, `sheetC/`, `sheetD/`, `sheetE/` | Sheets RA-A to RA-E. Each builds its guides, masks, split and region maps, prompts and manifest into `pub/` (`make*.sh`). Each also has its tool and colour check, the composites that finish the plate, and the lifts that cut its layers. `sheetB-v2fit/` is sheet RA-B's version 2 build, which measures RA-B-1 before it writes the manifest |
| `sheetV/` | The templates sheets B to E were made from |
| `checkV/` | Views B to E's data and check pages: `exportV.mjs`, `occludeV.py`, `standinsV.cjs`, `buildCheckV.mjs`, `captureCheckV.cjs`, `labelCheckV.py` |
| `data/`, `owner/` | View A's data and its owner page. The cabinet's frame is drawn by `sheet/frameA.py` |
| `ownerRA/` | The five-view owner page. `windowB.py` fits view B's round window |
| `fronts/` | Version 2 of the front parts: `frontsV2.py make` or `check` (the cut, the de-duplication, the named exceptions and adjustments, and their checks), the reach it is cut by (`reach-room-people-0.2.0.json`, from the people module's 0.2.0), `adjust/` (the adjustments' masks, from the Motion & Cinematics builder), and `proofV2.py`, the stand-in proof for views A and D |
| `*.mjs`, `*.json` at the top | Room A's plan: the staging, the places, the camera reports, the plan page and its stand-ins |

| Fixed rooms kit | What it is |
| --- | --- |
| `sheet/` | The four sheets' builder (`sheetF.mjs`, `guideF.mjs`, `promptsF.mjs`, `buildF.mjs`, `kitF.py`, and each version's `build*.py` and `dryrun*.sh`), the tools (`f1_tools.py`, `colour-check-f1.py`, `lift5.py`), the composites, fits and maps as first made, and the pictures its manifests pin |
| `sheet/pub-fc/`, `pub-fh/`, `pub-fj/`, `pub-fp/` | The four sheets as last published: FC version 6, FH version 1.3, FJ version 1.3 and FP version 5. Each has its prompts, manifest, tools, composites, fits and maps, and the pictures they pin |
| `owner/` | The owner's page: `geomOwnerF.mjs` (each phone's view), `layersF.py` (the layers and the checks), `buildOwnerF3.mjs` (the page) and `captureOwnerF.cjs`. Its data is in `fixed-rooms/data/`. The page also mounts the Motion & Cinematics builder's parts module, which is not here, and reads the door from `private-room/parts/` |
| `plan/` | The fixed rooms' plan page (`rooms.mjs`, `view.mjs`, `page.mjs` and their helpers) and the stand-ins it draws (`standins/`) |

## Approvals and pages

The pages are named by title and version. They are private to the owner and the team.

- **Room A, all five views:** the owner's approval of 28 November 2026, on "Room A, five views" at version `1795827906-1fb0`. The page now carries the approval as version `1795828624-e1e7`.
- **Room A's views:**
  - view A, the owner's go of 27 November on "Room A from Vega's place", version `1795100576-d45f`;
  - views B to E, accepted by the Lead on their check pages: B `1795819897-b736`, C `1795822912-6084`, D `1795826435-303c`, E `1795823204-ad13`.
- **Room A's plan:** approved on 19 November, with a cap under $5. Room A used 20 pictures, about $1.16.
- **Room B:** the owner approved its colour, its purple, on 17 November, and accepted Room B, all five views, on 18 November: "I am really happy with the result of Room B". The 19 November entry keeps Room B's work for this save. Its data pages:
  - "Room B Skylight Test" (view A), `1795015265-a726`;
  - "Room B View B Data", `1795025861-974e`;
  - "Room B View C Data", `1795028820-fd4e`;
  - "Room B View D Data", `1795025863-4d9b`;
  - "Room B View E Data", `1795024756-ff77`.
- **The four fixed rooms:** the owner's approval of 2 December 2026 ("I approve them"), on "Four Fixed Rooms" at version `1795993762-7610`. It covers the pictures FC-3c, FH-2c, FJ-3c and FP-2c, with the changes from the plan that the page lists. The Lead accepted each step's picture on "Fixed Rooms Records", version `1795977303-a1f0`. The four rooms used 12 pictures, about $0.69 of the $5 cap.
