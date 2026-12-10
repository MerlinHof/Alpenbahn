(function(root){
 'use strict';
 function profile(mobile){
  return mobile?{pixelRatio:1.35,pixels:710000,sunSize:2048,sunInterval:1/24,headSize:512,headInterval:1/24}
   :{pixelRatio:1.75,pixels:2350000,sunSize:4096,sunInterval:0,headSize:1024,headInterval:0};
 }
 function pixelRatio(width,height,dpr,quality){
  return Math.min(dpr||1,quality.pixelRatio,Math.sqrt(quality.pixels/Math.max(1,width*height)));
 }
 // Only switch between fixed-size lamp banks, keeping shader variants stable.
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
 const api={profile,pixelRatio,nearestBank,cadence};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnPerformance=api;
})(globalThis);
