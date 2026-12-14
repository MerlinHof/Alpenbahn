(function(root){
 'use strict';
 const {forestField}=typeof module==='object'?require('./backcountry.js'):root.AlpenbahnBackcountry;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const palettes={
  grass:[0x8c9e61,0x899c5e,0x90a364,0x8b9f62], heath:[0x7d8f56,0x819258,0x84945a,0x7d9059],
  meadow:[0xa2ad6c,0x9dab65,0xa5ad71,0xa0ae68], scree:[0xa6a181,0xa6a084,0xa29d83,0xaaa485],
  rock:[0x99978c,0xaaa79a,0xb9ac9a,0x96948a], snow:[0xf6f2e7,0xf0f0e5,0xe8eae4,0xe1e5df],
  gravel:[0xb6ac89,0xc3b58f,0xaeaa8a,0xbdb18c], sand:[0xd6c295,0xe1ca99,0xd3be91,0xdfc79a],
  pasture:[0xb4b178,0xb7b57b,0xb0b478,0xc0b680],
  larchFloor:[0x73845d,0x809068,0x7d8961,0x788b59],
  lakeMeadow:[0x8d9f71,0x80986a,0x879a73,0x91a176],
 };
 function build(lakes,lakeDistance){
  // The blend is shared by the rendered terrain and relief map; no world-
  // spaced stripes, nor an outline stamped around the lake's ellipse.
  return (x,y,z,slope,jitter=0)=>{
   const forest=forestField(x,z);
   const broad=forestField(x*.46+632,z*.46-478);
   const hill=smooth(9,35,y+jitter),stone=Math.max(smooth(22,49,y+jitter),smooth(.19,.62,slope)*smooth(8,19,y));
   const snowline=54+17*forestField(x+912,z-313)+9*smooth(.28,.65,slope);
   // Wind-scoured ridges expose rock while gentler alpine bowls retain snow.
   const exposed=smooth(.38,.82,slope);
   const snow=smooth(snowline-4,snowline+7,y+jitter)*(1-.37*exposed);
   const strata=.5+.5*Math.sin(y*.19+x*.017-z*.012+3.1*broad);
   let shore=0,wide=0;
   for(const lake of lakes){
    if(Math.abs(x-lake.x)>lake.rx*1.28||Math.abs(z-lake.z)>lake.rz*1.28)continue;
    const dy=y-lake.y;
    if(dy < -1.35 || dy>3.1)continue;
    const s=(1-smooth(.94,1.26,lakeDistance(lake,x,z)))*smooth(-1.35,-.15,dy)*
     (1-smooth(.16,.47,slope))*(1-smooth(.14,1.1+1.9*forest,dy));
    if(s>shore){shore=s;wide=lake.alpine?.65:.27;}
   }
   // Broad regional accents: shaded larch moor, sun-dried alpine
   // pasture and cool, wet meadows. Porous edges follow the existing field.
   const patch=(cx,cz,rx,rz)=>1-smooth(.22,1.26,((x-cx)/rx)**2+((z-cz)/rz)**2+(forest-.5)*.24);
   const upper=z< -550?patch(550,-842,345,245):0;
   const moor=z< -60?patch(468,-370,237,256):0;
   const wet=z>430?patch(269,670,266,155):0;
   const soil=(1-hill)*(1-stone)*(1-snow)*(1-shore);
   const terrainAccent=.69*upper,forestAccent=(1-terrainAccent)*.63*moor,waterAccent=(1-terrainAccent-forestAccent)*.77*wet;
   const remaining=soil*(1-terrainAccent-forestAccent-waterAccent);
   const heath=.78*smooth(.38,.72,forest),gold=.76*smooth(.43,.73,broad)*(1-heath);
   return [
    [palettes.grass,(1-heath-gold)*remaining],
    [palettes.heath,heath*remaining],
    [palettes.meadow,gold*remaining],
    [palettes.scree,(hill*(1-stone)+stone*.21*strata)*(1-snow)*(1-shore)],
    [palettes.rock,stone*(1-.21*strata)*(1-snow)*(1-shore)], [palettes.snow,snow*(1-shore)],
    [palettes.gravel,shore*(1-wide)], [palettes.sand,shore*wide],
    [palettes.pasture,terrainAccent*soil],[palettes.larchFloor,forestAccent*soil],[palettes.lakeMeadow,waterAccent*soil],
   ];
  };
 }
 const api={build};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnLandform=api;
})(globalThis);
