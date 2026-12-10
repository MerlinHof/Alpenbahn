(function(root){
  'use strict';
  const DAY_SECONDS=1500, LATITUDE=47.3, DECLINATION=14;
  const radians=Math.PI/180, latitude=LATITUDE*radians, dec=DECLINATION*radians;
  const wrap=h=>((h%24)+24)%24;
  function solarAt(hour){
    const ha=(wrap(hour)-12)*Math.PI/12;
    const east=-Math.cos(dec)*Math.sin(ha);
    const up=Math.sin(latitude)*Math.sin(dec)+Math.cos(latitude)*Math.cos(dec)*Math.cos(ha);
    const north=Math.cos(latitude)*Math.sin(dec)-Math.sin(latitude)*Math.cos(dec)*Math.cos(ha);
    return {x:east,y:up,z:-north,elevation:Math.asin(up)/radians};
  }
  const clockAt=(elapsed,initialHour=9)=>wrap(initialHour+elapsed*24/DAY_SECONDS);
  const api={DAY_SECONDS,LATITUDE,DECLINATION,solarAt,clockAt};
  if(typeof module==='object')module.exports=api;
  else root.AlpenbahnSolar=api;
})(typeof globalThis==='undefined'?this:globalThis);
