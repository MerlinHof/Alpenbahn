(function(root){
 'use strict';
 const presets=Object.freeze({
  low:Object.freeze({pixelRatio:1.05,pixels:450000,sunSize:1024,cabinSunSize:1024,sunInterval:1/18,headSize:256,headInterval:1/18,cabinSize:256,cabinInterval:1/30}),
  medium:Object.freeze({pixelRatio:1.35,pixels:850000,sunSize:2048,cabinSunSize:2048,sunInterval:1/30,headSize:512,headInterval:1/30,cabinSize:512,cabinInterval:0}),
  high:Object.freeze({pixelRatio:1.75,pixels:2350000,sunSize:4096,cabinSunSize:4096,sunInterval:0,headSize:1024,headInterval:0,cabinSize:1024,cabinInterval:0}),
  ultra:Object.freeze({pixelRatio:2.5,pixels:4200000,sunSize:8192,cabinSunSize:8192,sunInterval:0,headSize:2048,headInterval:0,cabinSize:2048,cabinInterval:0})
 });
 const isPreset=name=>Object.hasOwn(presets,name);
 const profile=name=>presets[isPreset(name)?name:'medium'];
 const defaultPreset=mobile=>mobile?'medium':'high';
 function pixelRatio(width,height,dpr,quality){
  return Math.min(dpr||1,quality.pixelRatio,Math.sqrt(quality.pixels/Math.max(1,width*height)));
 }
 function sizeShadow(shadow,size,limit){
  const n=Math.min(size,limit);
  if(shadow.mapSize.x===n&&shadow.mapSize.y===n)return;
  // Three doesn't reallocate an existing map on a mapSize change.
  shadow.map?.dispose();shadow.map=null;
  shadow.mapSize.set(n,n);shadow.needsUpdate=true;
 }
 function nearestBank(banks,point,maxRange=44){
  let bank=null,best=maxRange**2;
  for(const entry of banks)for(const source of entry){
   const dx=source.position.x-point.x,dz=source.position.z-point.z;
   const d=dx*dx+dz*dz;
   if(d<best){bank=entry;best=d;}
  }
  return bank;
 }
 function cadence(interval){
  let last=-Infinity;
  return (time,force=false)=>{
   if(!force&&time-last+1e-8<interval)return false;
   last=time;return true;
  };
 }
 const api={profile,defaultPreset,isPreset,pixelRatio,sizeShadow,nearestBank,cadence};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnPerformance=api;
})(globalThis);
