(function(root){
 'use strict';
 const target=hour=>hour>=16||hour<9?1:0;
 function fade(initialHour){
  let level=target(initialHour), from=level, to=level, changed=-1;
  const sample=time=>{
   const t=Math.max(0,Math.min(1,time-changed));
   return from+(to-from)*t*t*(3-2*t);
  };
  return (hour,time)=>{
   level=sample(time);
   if(target(hour)!==to){from=level;to=target(hour);changed=time;}
   return level;
  };
 }
 const api={target,fade};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnLamps=api;
})(globalThis);
