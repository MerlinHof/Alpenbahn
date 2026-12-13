(function(root){
 'use strict';
 function create(){
  let yaw=0,pitch=0,wantYaw=0,wantPitch=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  return {
   reset(){yaw=pitch=wantYaw=wantPitch=0;},
   drag(dx,dy,span,isCab,pointerType,train=true){
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    const gain=2.15/Math.max(170,span);
    const touch=pointerType==='touch';
    wantYaw+=(touch?dx:-dx)*gain;
    const vertical=touch&&train?dy:-dy;
    wantPitch=clamp(wantPitch+vertical*gain,-1.12,1.10);
   },
   direction(dt,x,y,z){
    const blend=1-Math.exp(-Math.max(0,dt)*20);
    yaw+=(wantYaw-yaw)*blend; pitch+=(wantPitch-pitch)*blend;
    // Keep angles bounded without losing the continuous direction of motion.
    if(Math.abs(yaw)>Math.PI*2){
     const turns=Math.trunc(yaw/(Math.PI*2))*Math.PI*2;
     yaw-=turns;wantYaw-=turns;
    }
    const az=Math.atan2(x,z)+yaw,el=clamp(Math.atan2(y,Math.hypot(x,z))+pitch,-1.24,1.10);
    return [Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];
   }
  };
 }
 // The outside camera orbits in the same direction for mouse and touch.
 function orbitDelta(dx,dy){
  return [-dx*.006,dy*.004];
 }
 function exteriorPan(dx,dy,pointerType,sensitivity){
  const direction=pointerType==='touch'?-1:1;
  return [-dx*sensitivity*direction,dy*sensitivity*direction];
 }
 // The overhead limit keeps a tiny horizontal component to stabilize camera roll.
 const orbitPitch=(pitch)=>Math.max(-.22,Math.min(Math.PI*.5-.004,pitch));
 function orbitOffset(az,pitch,r){
  const b=orbitPitch(pitch),horizontal=Math.cos(b)*r;
  return [Math.sin(az)*horizontal,Math.sin(b)*r,Math.cos(az)*horizontal];
 }
 // Input eye and direction remain in carriage space; Three mutates vectors
 // passed to localToWorld, so transform only the camera and target outputs.
 function aimFromSeat(camera,car,eye,direction,target){
  car.localToWorld(camera.position.copy(eye));
  camera.lookAt(car.localToWorld(target.copy(eye).add(direction)));
 }
 const api={create,aimFromSeat,orbitDelta,exteriorPan,orbitPitch,orbitOffset};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnLook=api;
})(globalThis);
