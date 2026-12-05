// Lighting shared by the approved export and its live public-cast treatment.
const W=864,H=1536;
function ease(x) {const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u);}
function rgba(rgb,a) { return 'rgba('+rgb+','+a+')'; }
function oval(g,x,y,rx,ry,rgb,alpha) {
  g.save();g.translate(x,y);g.scale(rx,ry);
  const c=g.createRadialGradient(0,0,0,0,0,1);
  c.addColorStop(0,rgba(rgb,alpha));c.addColorStop(.39,rgba(rgb,alpha*.45));c.addColorStop(1,rgba(rgb,0));
  g.fillStyle=c;g.fillRect(-1,-1,2,2);g.restore();
}
export function createDockLighting(createCanvas,berth,threshold) {
  const dock=createCanvas(berth.width,berth.height), dg=dock.getContext('2d');
  const ramp=createCanvas(threshold.width,threshold.height), rg=ramp.getContext('2d');
  const haze=createCanvas(threshold.width,threshold.height), hg=haze.getContext('2d');
  hg.save(); hg.scale(haze.width,haze.height);
  const shaft=hg.createLinearGradient(0,.27,0,.448);
  shaft.addColorStop(0,'rgba(255,199,112,.16)');shaft.addColorStop(.59,'rgba(248,192,121,.064)');shaft.addColorStop(1,'rgba(241,194,139,0)');
  hg.fillStyle=shaft; hg.beginPath(); hg.moveTo(.514,.277);hg.lineTo(.542,.277);hg.lineTo(.595,.449);hg.lineTo(.460,.449);hg.closePath();hg.fill();hg.restore();
  return {
    dock(t) {
      dg.drawImage(berth,0,0);dg.save();dg.scale(dock.width/941,dock.height/1672);
      // The hatch slides inside its housing; the foreground rail stays in front of it.
      dg.beginPath();dg.moveTo(385.5,661);dg.quadraticCurveTo(386.5,652.5,394,654.5);
      dg.lineTo(410,659);dg.quadraticCurveTo(417,660.5,416.5,672);dg.lineTo(416,700);
      dg.lineTo(409,704.5);dg.lineTo(399.5,715);dg.lineTo(392,716);dg.quadraticCurveTo(386,716,385.5,709);dg.closePath();dg.clip();
      dg.drawImage(threshold,threshold.width*.399,threshold.height*.245,threshold.width*.236,threshold.height*.158,383,652,36,67);
      const slide=34*ease((t+.09)/.73);
      dg.drawImage(berth,383,651,37,69,383+slide,651,37,69);dg.restore();
      return dock;
    },
    ramp(t) {
      rg.drawImage(threshold,0,0);
      rg.save();rg.globalCompositeOperation='screen';rg.globalAlpha=.72+.13*Math.cos(t*2.7);
      rg.drawImage(haze,0,0);
      for(let i=0;i<14;i++){
        const a=i*19.37, x=(.522+.054*Math.sin(a+.3*t))*ramp.width;
        const y=(.287+.119*((.137*i+.065*t)%1))*ramp.height;
        oval(rg,x,y,1.15,1.2,'255,224,181',.26+.18*Math.cos(a));
      }
      rg.restore();return ramp;
    },

  };
}

export function paintGlanceLight(g,progress){
      // A warm band passes the shoulder as the last crewmate looks back through the door.
      g.save();g.globalCompositeOperation='screen';
      oval(g,W*(.08-.10*progress),H*.38,W*.32,H*.62,'241,169,100',.13-.08*progress);
      oval(g,W*1.05,H*(.66-.08*progress),W*.42,H*.61,'70,104,181',.112);
      g.restore();
    }
