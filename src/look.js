(function(root){
 'use strict';
 function create(){
  let yaw=0,pitch=0,wantYaw=0,wantPitch=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  return {
   reset(){yaw=pitch=wantYaw=wantPitch=0;},
   drag(dx,dy,span,isCab){
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    const gain=2.15/Math.max(170,span);
    wantYaw=clamp(wantYaw-dx*gain,isCab?-1.51:-2.55,isCab?1.51:2.55);
    // Match exterior grab-to-drag: pulling down lowers the line of sight.
    wantPitch=clamp(wantPitch-dy*gain,-1.03,.79);
   },
   direction(dt,x,y,z){
    const blend=1-Math.exp(-Math.max(0,dt)*20);
    yaw+=(wantYaw-yaw)*blend; pitch+=(wantPitch-pitch)*blend;
    const az=Math.atan2(x,z)+yaw,el=clamp(Math.atan2(y,Math.hypot(x,z))+pitch,-1.24,1.10);
    return [Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];
   }
  };
 }
 // Input eye and direction remain in carriage space; Three mutates vectors
 // passed to localToWorld, so transform only the camera and target outputs.
 function aimFromSeat(camera,car,eye,direction,target){
  car.localToWorld(camera.position.copy(eye));
  camera.lookAt(car.localToWorld(target.copy(eye).add(direction)));
 }
 const api={create,aimFromSeat};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnLook=api;
})(globalThis);
