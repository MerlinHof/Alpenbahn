(function(root){
 'use strict';
 const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
 const smooth=(t)=>t*t*(3-2*t);
 function ambient(elevation,{cloud=0,fog=0,rain=0,snow=0}={}){
  const sun=smooth(clamp((elevation+6)/37));
  const transmission=clamp(1-.42*cloud-.42*fog-.11*rain-.07*snow,.12,1);
  return (.045+.955*sun)*transmission;
 }
 const target=(brightness,lit=false)=>brightness<(lit?.47:.40)?1:0;
 function fade(initialBrightness){
  let to=target(initialBrightness),from=to,changed=-1;
  return (brightness,time)=>{
   const level=from+(to-from)*smooth(clamp(time-changed));
   const next=target(brightness,to);
   if(next!==to){from=level;to=next;changed=time;}
   return level;
  };
 }
 const api={ambient,target,fade};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnLamps=api;
})(globalThis);
