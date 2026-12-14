# Private Room 3D

Designer's runtime component for the private talk's room in 3D (`private-room3d-0.6.0`). It draws one talker's view from their own chair: across the round table to the other talker.

The room is painted in code, the way the Food room is. Plate FP-2c and its camera report (approved 2 December 2026) are references for the layout, props and colours only. No picture of the plate, and no generated image, is used. The owner asked for the Private Room in 3D on 10 December 2026.

It is drawn only where the private talk's capsule is drawn today: on the two talkers' phones, never on a public screen.

## Use

```js
import { createPrivateRoom3d } from './private-room3d.mjs';

const room = await createPrivateRoom3d({ canvas, versions, reducedMotion, onLost, seed }); // rejects with NoWebGLError without WebGL
await room.update({ pair, self, lighting });     // pair: the two talkers { seat, character }
room.render({ width, height, dpr });             // draws only when something changed; returns whether it drew
room.setReducedMotion(reduced);                  // reduced: the partner holds still, looking at you
room.dispose();
```

## What it reads and sends

- **Reads, and nothing else:**
  - `pair`: the two talkers, each `{ seat, character }`.
  - `self`: which seat is this phone.
  - `lighting`: `'lit'` or `'dark'`.

  Any other key is refused by its name, without its value being read.
- **Never reads:** a name, side, claim, role, team or anything said in the talk.
- **Sends:** nothing. It decides nothing.
- **Who it draws** (`privateCast` in `view.mjs`):
  - P1, the left chair, is the lower player number.
  - Each talker sees the other across the table.
  - For any other phone, or with no pair, it draws nothing and keeps nothing of the pair.
  - In the Blackout, no one is drawn.

## The view and the other talker

The camera stands 0.5 m behind the talker's chair, at 1.36 m, aimed at the other's chest with a view 58° high. The table takes about the lower third. The other talker's head and shoulders sit in the upper middle.

The other talker is drawn from the room people's own parts (`../room3d-kit/seated.mjs`):

- Room A's seated pose (Vega at the workstation, hands forward at a desk's edge);
- drawn by Room B's rig, which turns a pose held in three dimensions to any angle;
- turned three-quarter toward the viewer;
- with the character's own approved face: the traced head, its `'front'` view;
- their hands rest on the table's edge.

Looking at you, the face is Motion & Cinematics' `at-you` view of the same approved face (`../faces-at-you/at-you.mjs`): only the pupils are moved, to the middle of the eyes. The owner approved it on 13 December 2026 ("I approve it"), as seen on the moving partner on the review page. Echo's eyes are behind the visor, so Echo keeps the approved face. Turned away, the approved face's eyes glance to the side. Looking down, it shows the approved eyes-down view.

## The partner, alive

The owner asked for this on 11 December 2026: "sometimes the person look at you and sometimes rotate this feels more alive". `motion.mjs` sets how:

- **Looking at you is the most common.** In two minutes of any seed, the partner looks at you more than 60% of the time.
- **Glances come at irregular moments, every few seconds.** The partner turns away to the side or down to the table, then back to you.
  - A look at you is held 2.6–6.4 s.
  - A glance away is held 1.3–2.6 s.
  - A glance down is held 1.1–2.2 s.
  - The first glance comes 1.4–3.6 s after the partner is shown.
- **A turn is a head-and-shoulders turn, never a pop.** Over 0.44 s (away) or 0.38 s (down), the drawing steps through drawings made in between. The body's angle eases from 35° to 66° for away. For down, the head tips forward and the eyes lower.
- **Every drawing is the seated pose with an approved head.**
  - 'you' (`PARTNER_FRAMES.you`) has the face that looks at you.
  - The drawings in between, 'away' and 'down', keep the approved faces.
  - So when the partner leaves a look at you, the eyes go to the side first and the head and shoulders follow.

What it costs, and when it stops:

- **Drawing:** the room wakes itself only when the partner's drawing changes during a turn. It draws no frame while a look is held, while the page is hidden, with reduced motion, or in the Blackout.
- **Reduced motion:** the partner holds still, looking at you.
- **Blackout:** no one is drawn, and nothing moves.

What it reads:

- **Local to each phone:** only a seed chosen on the phone and the time since the partner was shown. It is given nothing else, so it cannot depend on a role, side, claim or anything private.
- **The Private Room only:** only its partner moves. The Jail's people stay still.
- **Loading:** all nine drawings are made once at load, into one atlas.

The hanging lamp and the door are not in either chair's view. The lamp hangs above the line of sight and the door is off to the side. The view shows the lamp's warm pool on the table.

## The walls

The owner asked on 14 December 2026: "We need more details on the walls of jail and Private Room". The detail uses the vocabulary of plate FP-2c, painted in code. No part of the plate is used.

- **The surface:**
  - navy steel panels with seams across and down, and their rivet rows;
  - a riveted patch plate;
  - paint worn thin, gouges and scratches, grime and chipped paint;
  - a lit lip along every panel's edge.
- **On each side wall** (the wall seen behind the other talker), at eye level:
  - a clamped conduit run under the ceiling;
  - a junction box with its cables down the wall, clamped;
  - a wall panel with a slot;
  - two blank pinned papers.
- **Left wall** (P2's view): also a vent grille.
- **Right wall** (P1's view): also the framed wall screen, with its corner bolts and cable, and a box.
- **The face first:**
  - Where the other talker's face falls on the wall, about 1.15 m up and 2.5 m in, nothing stands on it.
  - A soft wash of the wall's own tone quiets the detail there (`calmPatch`).
  - The papers are dimmed toward the room's blue, so they sit below the faces.
- **Nothing is written** anywhere. The papers are blank.
- **Cost:** as for the Jail, everything is built once and merged per material. It adds four to six draw calls to a frame, and no shader. Nothing runs per frame.

## Fallback and lifecycle

These are as in `../jail-room3d`:

- **No WebGL:** `NoWebGLError` before Three.js is loaded, and the app keeps its 2D capsule.
- **Lost WebGL context:** the room calls `onLost`.
- **Loading:** Three.js and the room (`scene.mjs`) load on demand.
- **Drawing:** it draws a frame only when something changes.
- **Disposal:** `dispose()` frees the GPU.
- **Reduced motion:** the partner holds still, looking at you (above).

## Dependencies

- `three` **0.170.0**, loaded by `scene.mjs` only. Integration adds it to the manifests.
- `../room-people`, for the seated pose, the rig and the turned heads. The game's crew drawing comes through it.
- `../faces-at-you/at-you.mjs`, Motion & Cinematics' faces that look at you.
  - It is copied byte for byte from their branch at `4c4a43d8` (sha256 `631a0dbf…9b43c9`) and not edited here.
  - Their documentation and tests stay with their pull request.
- `../room3d-kit`.

## Files

| File | Contents |
| --- | --- |
| `private-room3d.mjs` | The entry. Checks WebGL, then loads the scene. No Three.js. |
| `view.mjs` | The view's input checked, and who is drawn for this phone (`privateCast`). No Three.js. |
| `motion.mjs` | The partner's motion: the drawings, the turns and a seeded schedule (`partnerMotion`). No Three.js. |
| `places.mjs` | The room's measures, the chairs, the table and the lamp. No Three.js. |
| `scene.mjs` | The Three.js scene: the camera at a chair, the other talker, the frame. |
| `room.mjs` | The room, built and painted in code; its light, lit or in the Blackout. |

## Checks

`packages/design-tokens/test/fixed-rooms-3d.test.mjs` checks, without a browser or Three.js:

- the inputs it takes and refuses, and that nothing private is read;
- that only the two talkers see the room;
- that the Blackout draws no one;
- the faces that look at you:
  - the file matches Motion's, byte for byte;
  - 'you' has the face that looks at you for the eight characters with eyes;
  - Echo, away and down keep the approved faces;
- the partner's motion:
  - it takes only a seed and reduced motion;
  - it looks at you most of the time, at irregular moments;
  - its turns are eased through the drawings in between;
  - it reports honestly when the drawing next changes;
  - it holds still with reduced motion;
  - it is still in the Blackout and on other phones;
  - the Jail has no motion;
- the 2D fallback without WebGL;
- that the walls are painted in code, with nothing written on them, and their small parts merged when the room is built; and that the wall behind the other talker's face is kept calm.

The look is reviewed on captures. There are no visual baselines yet.
