(function(root){
  'use strict';
  const CRUISE=60/9.3, BRAKE_SECONDS=8, WAIT_SECONDS=5, DEPART_SECONDS=10;
  // Cubic speed ramp: acceleration is zero at both transitions. Its integral
  // gives exact positions, including the stop line, regardless of frame rate.
  const ramp=t=>t*t*(3-2*t);
  const area=t=>t*t*t*(1-t/2);
  function service(length,stop,initial){
    const braking=CRUISE*BRAKE_SECONDS/2, departure=CRUISE*DEPART_SECONDS/2;
    const lap= BRAKE_SECONDS+WAIT_SECONDS+DEPART_SECONDS+(length-braking-departure)/CRUISE;
    const wrap=s=>((s%length)+length)%length;
    const offset=-wrap(stop-braking-initial)/CRUISE;
    function at(elapsed){
      let t=((elapsed+offset)%lap+lap)%lap;
      if(t<BRAKE_SECONDS){
        const f=t/BRAKE_SECONDS;
        return {distance:wrap(stop-braking+CRUISE*BRAKE_SECONDS*(f-area(f))),speed:CRUISE*(1-ramp(f)),phase:'brake'};
      }
      t-=BRAKE_SECONDS;
      if(t<WAIT_SECONDS)return {distance:wrap(stop),speed:0,phase:'stop'};
      t-=WAIT_SECONDS;
      if(t<DEPART_SECONDS){
        const f=t/DEPART_SECONDS;
        return {distance:wrap(stop+CRUISE*DEPART_SECONDS*area(f)),speed:CRUISE*ramp(f),phase:'depart'};
      }
      return {distance:wrap(stop+departure+CRUISE*(t-DEPART_SECONDS)),speed:CRUISE,phase:'cruise'};
    }
    return {at,lap,offset};
  }
  const api={service,CRUISE,BRAKE_SECONDS,WAIT_SECONDS,DEPART_SECONDS};
  if(typeof module==='object')module.exports=api;else root.AlpenbahnMotion=api;
})(globalThis);
