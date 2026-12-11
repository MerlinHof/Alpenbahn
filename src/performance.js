(function(root){
 'use strict';
 const presets=Object.freeze({
  low:Object.freeze({pixelRatio:1.05,pixels:450000,sunRange:134,reflectionInterval:1/4,reflectionWidth:224,sunSize:1024,cabinSunSize:1024,sunInterval:1/24,headSize:256,headInterval:1/18,cabinSize:256,cabinInterval:1/30}),
  medium:Object.freeze({pixelRatio:1.35,pixels:850000,sunRange:182,reflectionInterval:0,reflectionWidth:288,sunSize:2048,cabinSunSize:2048,sunInterval:1/36,headSize:512,headInterval:1/30,cabinSize:512,cabinInterval:1/45}),
  high:Object.freeze({pixelRatio:1.75,pixels:2350000,sunRange:288,reflectionInterval:0,reflectionWidth:416,sunSize:4096,cabinSunSize:4096,sunInterval:1/45,headSize:1024,headInterval:1/40,cabinSize:1024,cabinInterval:0}),
  ultra:Object.freeze({pixelRatio:2.5,pixels:4200000,sunRange:420,reflectionInterval:0,reflectionWidth:536,sunSize:8192,cabinSunSize:8192,sunInterval:1/56,headSize:2048,headInterval:1/48,cabinSize:2048,cabinInterval:0})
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
 function cadence(interval){
  let last=-Infinity;
  return (time,force=false)=>{
   if(!force&&time-last+1e-8<interval)return false;
   last=time;return true;
  };
 }
 function frameMeter(windowMs=650){
  let start=null,frames=0;
  const reset=()=>{start=null;frames=0;};
  function next(now){
   if(start===null||now<start||now-start>windowMs*4){start=now;frames=0;return null;}
   frames++;
   const elapsed=now-start;
   if(elapsed<windowMs)return null;
   const fps=Math.round(frames*1000/elapsed);start=now;frames=0;return fps;
  }
  return {next,reset};
 }
 const api={frameMeter,profile,defaultPreset,isPreset,pixelRatio,sizeShadow,cadence};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnPerformance=api;
})(globalThis);
