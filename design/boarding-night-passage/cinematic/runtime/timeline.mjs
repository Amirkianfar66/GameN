export const CUTS=Object.freeze([0,61,126,160,195,251,300]);
export const SOURCE_TIMES=Object.freeze([0,2.25,4.82,6.09,7.10,9.82]);
const names=['exterior','gangway','step','glance','launch','orbit'];
export const heldFrame=frame=>frame<61?28:frame<160?94:frame<195?177:277;
export function frameTiming(frame) {
  const shot=CUTS.findIndex((end,i)=>i>0&&frame<end)-1;
  const progress=(frame-CUTS[shot])/(CUTS[shot+1]-CUTS[shot]);
  const sourceTime=shot<5?SOURCE_TIMES[shot]+progress*(SOURCE_TIMES[shot+1]-SOURCE_TIMES[shot]):0;
  return {shot,name:names[shot],local:(frame-CUTS[shot])/30,progress,sourceTime};
}
