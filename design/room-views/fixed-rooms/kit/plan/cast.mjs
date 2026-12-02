// The four fixed rooms' stand-ins for the eye-level layout test: each place's own pose as the game draws it today
// (apps/game/hosted/scene-drawing/scenes.mjs, design/room-pilot/ward-four.mjs, design/board-v2/scenes/capsule.mjs), worn by
// one of the approved crew. The crew are stand-ins only: any crew member can stand at any place in a game. The numbers are
// invented seat numbers for the test (the Private Room's lower number sits at P1, as the game seats it). Generates nothing.
export const ROOMS = ['command-room', 'hospital', 'jail', 'capsule'];
export const ROOM_NAME = { 'command-room': 'Command Room', hospital: 'Hospital', jail: 'Jail', capsule: 'Private Room' };
// pose: a gesture of the scene drawing (gestures.mjs), or 'sit' (the Private Room's own seated pose, capsule.mjs sittingPose)
export const CAST = {
  'command-room': [
    { id: 'C1', name: 'Atlas', crew: 'c4', num: 4, pose: 'captainTable', mirror: false, office: 'captain', about: 'The Captain, leaning over the chart table on both hands' },
  ],
  hospital: [
    { id: 'H1', name: 'Mira', crew: 'c8', num: 2, pose: 'bedLying', mirror: false, status: 'Injured', about: 'Front row, left: lying, an arm across the forehead' },
    { id: 'H2', name: 'Juno', crew: 'c7', num: 5, pose: 'bedSitting', mirror: true, status: 'Injured', about: 'Front row, right: sitting up against the pillow' },
    { id: 'H3', name: 'Orion', crew: 'c5', num: 7, pose: 'bedSitting', mirror: false, status: 'Injured', about: 'Back row, left: sitting up against the pillow' },
    { id: 'H4', name: 'Nova', crew: 'c6', num: 9, pose: 'bedLying', mirror: true, status: 'Injured', about: 'Back row, right: lying, an arm across the forehead' },
  ],
  jail: [
    { id: 'J1', name: 'Lyra', crew: 'c3', num: 1, pose: 'benchHunched', mirror: false, about: 'Hunched on the bench, the elbows on the knees, looking down' },
    { id: 'J2', name: 'Echo', crew: 'c9', num: 3, pose: 'doorBack', mirror: false, about: 'At the door, the back to us, looking through the inspection slit' },
    { id: 'J3', name: 'Vega', crew: 'c1', num: 6, pose: 'wallLean', mirror: false, about: 'Leaning on the wall, the arms folded' },
    { id: 'J4', name: 'Rigel', crew: 'c2', num: 8, pose: 'floorSit', mirror: true, about: 'Sitting on the floor against the wall' },
  ],
  capsule: [
    { id: 'P1', name: 'Mira', crew: 'c8', num: 2, pose: 'sit', mirror: true, about: 'The left chair, facing right across the table (the lower player number)' },
    { id: 'P2', name: 'Atlas', crew: 'c4', num: 4, pose: 'sit', mirror: false, about: 'The right chair, facing left across the table' },
  ],
};
export const ALL = Object.entries(CAST).flatMap(([room, ps]) => ps.map(p => ({ room, ...p, key: `${room}-${p.id}` })));
