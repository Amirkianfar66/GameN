// Room A's tones for the light on its people: the same roles Room B's have, in Room A's own colours.
// Room B's room is violet and its lamps are orange; Room A is blue steel under two cream light bars (sheet RA-A).
// Each room tone here is Room B's own tone carried to Room A's hue with its lightness and chroma kept (OKLCH; the
// hue is the accepted painting's median over walls and deck, 253.3 degrees: tools/tones.py). The lamp's edge takes
// the light bars' cream for an outline full on to the light, and a deeper warm for one that only glances at it.
// A PROPOSAL for the Lead's ruling (19 November): the people's light is part of the visual system.
// Ported into room-people-0.2.0 from #403 at d38d8d72: sources.json lists every line that differs.
export const TONES = Object.freeze({
  room: 'Room A',
  /** The side away from the light goes toward this, the room's own colour (Room B: its plum, #673B65). */
  far: '#284F7C',
  /** The light's fall across the figure: the far side's shade (Room B: #7A4F7A). */
  falloffShade: '#3D6390',
  /** The forms' own shade (Room B: #5E3A6E), and the base light's (Room B: #63417F). */
  shade: '#224D7D', baseShade: '#23548B',
  /** The room's colour in the open tones (Room B: #8A5A8C). */
  ambient: '#4570A4',
  /** What a person leaves on the deck (Room B: #170A26). */
  deckShadow: '#00122A',
  /** The lamp's edge: glancing, and full on (Room B: #EC793C and #FCE3A0); the warm light on the forms (Room B: #FFD49A). */
  lamp: '#F2B866', lampBright: '#FCE3A0', warm: '#FFE2A6',
});
