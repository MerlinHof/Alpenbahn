(function(root){
  'use strict';
  const DAY_SECONDS=1500, LATITUDE=47.3, DECLINATION=14;
  const radians=Math.PI/180, latitude=LATITUDE*radians, dec=DECLINATION*radians;
  const wrap=h=>((h%24)+24)%24;
  function horizon(hour,transit,declination){
    const ha=(wrap(hour-transit+12)-12)*Math.PI/12;
    const east=-Math.cos(declination)*Math.sin(ha);
    const up=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(ha);
    const north=Math.cos(latitude)*Math.sin(declination)-Math.sin(latitude)*Math.cos(declination)*Math.cos(ha);
    return {x:east,y:up,z:-north,elevation:Math.asin(up)/radians};
  }
  const solarAt=hour=>horizon(hour,12,dec);
  // A nearly full late-summer moon. Slow orbital drift avoids resetting
  // its direction as the clock crosses midnight.
  function lunarAt(elapsed){
    const hours=9+elapsed*24/DAY_SECONDS;
    const orbit=(hours-9)/24*(2*Math.PI/29.53);
    return horizon(hours,1.35+orbit*12/Math.PI,(-9+3*Math.sin(orbit))*radians);
  }
  const clockAt=(elapsed,initialHour=9)=>wrap(initialHour+elapsed*24/DAY_SECONDS);
  const api={DAY_SECONDS,LATITUDE,DECLINATION,solarAt,lunarAt,clockAt};
  if(typeof module==='object')module.exports=api;
  else root.AlpenbahnSolar=api;
})(typeof globalThis==='undefined'?this:globalThis);
