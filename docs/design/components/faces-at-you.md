# Faces that look at you: the `at-you` view of the crew's heads

`design/phone-ui/components/faces-at-you/at-you.mjs` adds a view of the crew's traced heads, `at-you`, beside the
crew drawing's own `front`, `down` and `back`. It is the approved traced `front` face with only the pupils moved, so
the person looks at you instead of past you. It is a runtime-safe source: markup only, no document, no network.

**Status (11 December 2026):** for the owner's approval. Nothing uses it yet. The owner approves the faces before they
are used; Integration ports the view into the game after that. The Private Room's 3D builder swaps it in for the
partner's look at you (`PARTNER_FRAMES.you`) once it is approved.

## The decision

The owner, 11 December 2026, on the Private Room's partner: "Yes let's do it like sometimes the person look at you and
sometimes rotate this feels more alive". The approved `front` face (traced, approved 7 November) has its pupils to
the side, so the person looks past you. This view is the face for the moments the partner looks at you.

## What changes, and what does not

- **Vega, Rigel, Lyra, Atlas, Orion, Nova, Juno and Mira** (`c1` to `c8`): in each eye the iris moves to the middle
  of the eye's opening, the same width and the same traced colour, and the place it leaves becomes white in the
  eye's own traced white. The traced irises are flat, one colour, with no highlights, so there is nothing else to move.
- **Echo** (`c9`): the eyes are behind the visor and the art has none. Echo's `at-you` is Echo's `front`.
- **Nothing else of the face changes.** The approved art is drawn whole, the same paths in the same order (the test
  finds it in the view's art unchanged); the view only adds, after it, two shapes per eye in two of the art's own
  colours.
- **Nothing in `apps/game/hosted/crew-drawing` changes**, `heads/` included. The module imports the crew drawing and
  draws through its own `crewHead`, giving the head's art by reference.

## How it is drawn

Everything is worked out in code from the traced paths (polygons `M … l … z`, filled nonzero as the crew drawing fills
them). No picture is used, and the owner's reference pictures are not inputs.

1. **The white.** The eye's white is every light, nearly grey path centred inside the eye the lids close over (the
   crew drawing's eye ellipse).
2. **Each row.** The eye is read in rows 0.04 head units apart: where the white is painted (anything drawn over it
   left out), and the dark beside it toward the eye's corner, to where that dark ends. A notch in that end up to
   0.6 units tall, where a seam of the trace broke the dark, is mended from the rows either side; the mended edge never
   moves outward.
3. **The iris.** From the middle half of the rows: the iris's width is the dark from the white's edge to the eye's
   corner (every near eye). Where the dark runs on past the eye into the outline or the hair (each far eye, at the
   face's edge), the iris takes 0.42 of the opening, the share the near irises take.
4. **The move.** The iris's new middle is the middle of the opening, from the eye's corner to the white's far end.
   It is drawn as an oval of its width, widest where the white's edge reaches furthest in, its lower half down to the
   iris's traced lowest point and its upper half running on under the upper lid, as the traced iris does.
5. **The white it leaves.** The old place is laid with white down to 0.15 units short of the dark's far end (a fine
   line of the old dark stays at the corner). Above the iris's waist, and anywhere in a far eye, it reaches no further
   than the far white mirrored about the iris's new middle, so the upper lid's line keeps its traced width; under the
   lid's line, where the white begins further in, nothing is laid.
6. **Clipped twice.** Both shapes are clipped to the eye's opening (the white as painted and the white laid) and to
   the eye the crew drawing's lids close over.

| Character | | Near eye: iris width | moved | Far eye: iris width | moved |
| --- | --- | ---: | ---: | ---: | ---: |
| Vega | `c1` | 2.76 | 2.06 | 1.53 | 0.98 |
| Rigel | `c2` | 2.35 | 2.33 | 1.07 | 0.45 |
| Lyra | `c3` | 2.44 | 2.09 | 1.45 | 0.73 |
| Atlas | `c4` | 2.38 | 2.33 | 1.16 | 0.53 |
| Orion | `c5` | 2.32 | 2.42 | 1.27 | 0.56 |
| Nova | `c6` | 2.88 | 2.18 | 1.41 | 0.73 |
| Juno | `c7` | 2.25 | 1.98 | 0.88 | 0.82 |
| Mira | `c8` | 2.78 | 2.62 | 1.44 | 0.63 |

Widths and moves are in head units, toward the picture's right (the faces are three-quarter views facing left).

## The blink and the lids

The view is drawn by the crew drawing's own `crewHead` as its `front`, with the view's art: the same lids, the same
blink and the same lowered lids, laid over it. Everything the view adds lies inside the eye the lids close over, so a
closed eye covers all of it and looks exactly as `front`'s does.

The traced near eyes reach a little past that eye at their inner lower corner. There the art is left as it is, so a
closed eye shows what `front` shows; in the open eye the old iris's dark stays in that corner as a short dark line.
Whitening it too is one rule in `whiteFrom`, but a closed eye would then show a white corner under the lid.

## Use

```js
import { AT_YOU, HEAD_VIEWS, crewHeadView, atYouArtRef } from '../faces-at-you/at-you.mjs';

// A head on its own, as crewHead draws the others (motion: { blink, sway, lift }; options: crewHead's).
crewHeadView(cv, character, 'at-you', { blink }, { bandage, live });

// A figure drawn by room people's rig (room3d-kit/seated.mjs): the head's view stays 'front', the art is the view's.
drawTurned(cv, c, { ...pose, head: { kind: 'traced', view: 'front', tilt } }, makeView(angle),
  { heads: TURNED_HEADS, art: atYouArtRef(cv, c.id) });
```

| Export | What it is |
| --- | --- |
| `AT_YOU`, `HEAD_VIEWS` | `'at-you'`, and `['front', 'down', 'back', 'at-you']` |
| `crewHeadView(cv, c, view, motion, options)` | `crewHead` for any of `HEAD_VIEWS`; the other three are `crewHead`'s own |
| `atYouArtRef(cv, id)` | defines the view's art on an ink canvas and returns `crewHead`'s `art: { ref }` for it |
| `atYouArt(id, artId)` | the view's art as SVG definitions, under `artId` |
| `eyesOf(id)`, `eyeShapes(eye)` | each eye as read, and the shapes the view adds (for review tools and tests) |

## Files

| File | What it holds |
| --- | --- |
| `design/phone-ui/components/faces-at-you/at-you.mjs` | the view: reading the traced eyes, the shapes, the art, `crewHeadView` |
| `packages/design-tokens/test/faces-at-you.test.mjs` | the checks below |

## Checks

`node --test packages/design-tokens/test/faces-at-you.test.mjs` (10 tests): the module imports only the crew drawing
and needs no document; the views; the path reader (nonzero fill); two eyes read for each of the eight and none for
Echo; each iris no wider than the dark it was traced in, moved toward the picture's right, in the middle of its
opening, a near eye's at its traced width; the approved art whole inside the view's, only the eyes' white and iris
added, in the art's own colours, the same every time, the crew drawing's heads unchanged; everything added inside the
lids' eye; the crew drawing's lids over the view at blinks 0, 0.5 and 1, the same as over `front`; `front`, `down`
and `back` exactly `crewHead`'s, and Echo's `at-you` exactly Echo's `front`; a figure drawn by reference takes the
view's art. How the faces look is the owner's to approve.
