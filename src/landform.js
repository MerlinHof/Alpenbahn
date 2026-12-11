(function(root){
 'use strict';
 const {forestField}=typeof module==='object'?require('./backcountry.js'):root.AlpenbahnBackcountry;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const palettes={
  grass:[0x8c9e61,0x899c5e,0x90a364,0x8b9f62], heath:[0x7d8f56,0x819258,0x84945a,0x7d9059],
  meadow:[0xa2ad6c,0x9dab65,0xa5ad71,0xa0ae68], scree:[0xa6a181,0xa6a084,0xa29d83,0xaaa485],
  rock:[0xa49686,0xb0a28e,0xb8a693,0xa49888], snow:[0xf6efdc,0xf5ecd9,0xeee7d7,0xe4e9e3],
  gravel:[0xb6ac89,0xc3b58f,0xaeaa8a,0xbdb18c], sand:[0xd6c295,0xe1ca99,0xd3be91,0xdfc79a],
 };
 function build(lakes,lakeDistance){
  // The blend is shared by the rendered terrain and relief map; no world-
  // spaced stripes, nor an outline stamped around the lake's ellipse.
  return (x,y,z,slope,jitter=0)=>{
   const forest=forestField(x,z);
   const broad=forestField(x*.46+632,z*.46-478);
   const hill=smooth(9,35,y+jitter),stone=Math.max(smooth(22,49,y+jitter),smooth(.19,.62,slope)*smooth(8,19,y));
   const snowline=54+17*forestField(x+912,z-313)+9*smooth(.28,.65,slope);
   const snow=smooth(snowline-4,snowline+7,y+jitter);
   let shore=0,wide=0;
   for(const lake of lakes){
    if(Math.abs(x-lake.x)>lake.rx*1.28||Math.abs(z-lake.z)>lake.rz*1.28)continue;
    const dy=y-lake.y;
    if(dy < -1.35 || dy>3.1)continue;
    const s=(1-smooth(.94,1.26,lakeDistance(lake,x,z)))*smooth(-1.35,-.15,dy)*
     (1-smooth(.16,.47,slope))*(1-smooth(.14,1.1+1.9*forest,dy));
    if(s>shore){shore=s;wide=lake.alpine?.65:.27;}
   }
   const heath=.72*smooth(.38,.72,forest),gold=.72*smooth(.43,.73,broad)*(1-heath);
   return [
    [palettes.grass,(1-heath-gold)*(1-hill)*(1-stone)*(1-snow)*(1-shore)],
    [palettes.heath,heath*(1-hill)*(1-stone)*(1-snow)*(1-shore)],
    [palettes.meadow,gold*(1-hill)*(1-stone)*(1-snow)*(1-shore)],
    [palettes.scree,hill*(1-stone)*(1-snow)*(1-shore)],
    [palettes.rock,stone*(1-snow)*(1-shore)], [palettes.snow,snow*(1-shore)],
    [palettes.gravel,shore*(1-wide)], [palettes.sand,shore*wide],
   ];
  };
 }
 const api={build};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnLandform=api;
})(globalThis);
