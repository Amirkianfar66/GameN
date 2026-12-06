// What each view's painting gives the checks, measured from the plate (painting pixels, 1024 x 1536), and which
// fits each view has. Room A, views B to E: development files.
export const VIEW_FITS = Object.freeze({
  D: Object.freeze({
    picture: 'RA-D-4c',
    people: Object.freeze({lyra: 'c3', echo: 'c9', vega: 'c1'}),
    // The desk top's near edge under Vega's hands: where the lit top meets the darker front, read as the strongest
    // fall in lightness down each column from x 120 to x 210, every 10 px. The ten points lie on one straight line.
    deskNearEdge: Object.freeze([[120, 1043.5], [210, 1015.5]]),
  }),
});
