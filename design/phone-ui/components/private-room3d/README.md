# Private Room 3D

Designer's runtime component for the private talk's room in 3D (`private-room3d-0.4.0`). It draws one talker's view from their own chair: across the round table to the other talker.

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

Nothing new is drawn. The approved face's eyes glance to the side.

## The partner, alive

The owner asked for this on 11 December 2026: "sometimes the person look at you and sometimes rotate, this feels more alive". `motion.mjs` sets how:

- **Looking at you is the most common.** In two minutes of any seed, the partner looks at you more than 60% of the time.
- **Glances come at irregular moments, every few seconds.** The partner turns away to the side or down to the table, then back to you.
  - A look at you is held 2.6–6.4 s.
  - A glance away is held 1.3–2.6 s.
  - A glance down is held 1.1–2.2 s.
  - The first glance comes 1.4–3.6 s after the partner is shown.
- **A turn is a head-and-shoulders turn, never a pop.** Over 0.44 s (away) or 0.38 s (down), the drawing steps through drawings made in between. The body's angle eases from 35° to 66° for away. For down, the head tips forward and the eyes lower.
- **Every drawing is the seated pose with an approved head.** For 'you', the approved three-quarter face stands in until Motion & Cinematics' face that looks at you is approved; it is then swapped in at `PARTNER_FRAMES.you`.

What it costs, and when it stops:

- **Drawing:** the room wakes itself only when the partner's drawing changes during a turn. It draws no frame while a look is held, while the page is hidden, with reduced motion, or in the Blackout.
- **Reduced motion:** the partner holds still, looking at you.
- **Blackout:** no one is drawn, and nothing moves.

What it reads:

- **Local to each phone:** only a seed chosen on the phone and the time since the partner was shown. It is given nothing else, so it cannot depend on a role, side, claim or anything private.
- **The Private Room only:** only its partner moves. The Jail's people stay still.
- **Loading:** all nine drawings are made once at load, into one atlas.

The hanging lamp and the door are not in either chair's view. The lamp hangs above the line of sight and the door is off to the side. The view shows the lamp's warm pool on the table.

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
- the partner's motion:
  - it takes only a seed and reduced motion;
  - it looks at you most of the time, at irregular moments;
  - its turns are eased through the drawings in between;
  - it reports honestly when the drawing next changes;
  - it holds still with reduced motion;
  - it is still in the Blackout and on other phones;
  - the Jail has no motion;
- the 2D fallback without WebGL.

The look is reviewed on captures. There are no visual baselines yet.
