(function(root){
 'use strict';
 function create({THREE,canvas,camera,houses,benches=[],ground,canEnter,onEnter,events=window}){
  const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2(),localRay=new THREE.Ray(),hit=new THREE.Vector3(),land=new THREE.Vector3(),center=new THREE.Vector3(),screen=new THREE.Vector3();
  // Test in local space so rotated models remain clickable after batching.
  const entries=[...houses,...benches].map(h=>{
   h.g.updateWorldMatrix(true,false);
   return {...h,inv:h.g.matrixWorld.clone().invert(),bounds:new THREE.Box3(
    new THREE.Vector3(-h.w*.57,-.04,-h.d*.54),new THREE.Vector3(h.w*.57,h.h+(h.kind==='bench'?.03:.50),h.d*.54)),
    point:h.g.localToWorld(new THREE.Vector3(0,h.kind==='bench'?.46:0,0))};
  });
  function pick(x,y,pointerType='mouse'){
   const b=canvas.getBoundingClientRect();
   ndc.set((x-b.left)/b.width*2-1,1-(y-b.top)/b.height*2);
   camera.updateMatrixWorld(true);raycaster.setFromCamera(ndc,camera);
   let best=null,distance=Infinity,near=null,nearPx=pointerType==='touch'?15:9;
   for(const h of entries){
    const bench=h.kind==='bench',limit=bench?460:165;
    if(h.point.distanceToSquared(raycaster.ray.origin)>(limit+8)**2)continue;
    localRay.copy(raycaster.ray).applyMatrix4(h.inv);
    if(localRay.intersectBox(h.bounds,hit)){
     hit.applyMatrix4(h.g.matrixWorld);const d=hit.distanceTo(raycaster.ray.origin);
     if(d<distance&&d<limit){distance=d;best=h;}
    }else if(bench){
     center.copy(h.point).applyMatrix4(camera.matrixWorldInverse);
     if(center.z>=0)continue;
     screen.copy(h.point).project(camera);
     if(screen.z< -1||screen.z>1)continue;
     const px=Math.hypot((screen.x-ndc.x)*b.width*.5,(screen.y-ndc.y)*b.height*.5);
     if(px<nearPx){nearPx=px;near=h;}
    }
   }
   function visible(end,d){
    const origin=raycaster.ray.origin;
    const steps=Math.max(1,Math.ceil(d/1.6));
    for(let i=1;i<steps;i++){
     land.copy(origin).lerp(end,i/steps);
     if(land.distanceToSquared(end)<.64)break;
     if(land.y<ground(land.x,land.z)+.05)return false;
    }
    return true;
   }
   if(best&&visible(raycaster.ray.at(distance,hit),distance))return best;
   if(near&&visible(near.point,near.point.distanceTo(raycaster.ray.origin)))return near;
   return null;
  }
  let press=null;
  canvas.addEventListener('pointerdown',e=>{
   if(press){press=null;return;}
   if(e.isPrimary&&e.button===0&&!e.shiftKey&&canEnter())press={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  events.addEventListener('pointermove',e=>{
   if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)press=null;
  },true);
  events.addEventListener('pointercancel',()=>{press=null;},true);
  events.addEventListener('blur',()=>{press=null;});
  events.addEventListener('pointerup',e=>{
   const match=press?.id===e.pointerId&&canEnter();press=null;
   if(match){const place=pick(e.clientX,e.clientY,e.pointerType);if(place)onEnter(place);}
  },true);
  canvas.addEventListener('pointermove',e=>{
   if(!e.buttons&&e.pointerType==='mouse')canvas.classList.toggle('house-target',canEnter()&&!!pick(e.clientX,e.clientY));
  });
  return {pick};
 }
 const api={create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnVisit=api;
})(globalThis);
