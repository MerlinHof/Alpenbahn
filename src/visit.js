(function(root){
 'use strict';
 function create({THREE,canvas,camera,houses,ground,canEnter,onEnter}){
  const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2(),inverse=new THREE.Matrix4(),localRay=new THREE.Ray(),hit=new THREE.Vector3(),land=new THREE.Vector3();
  // Test in house-local space so small rotated huts remain easy to click
  // without raycasting all of the merged architecture and furnishings.
  const entries=houses.map(h=>{
   h.g.updateWorldMatrix(true,false);
   return {...h,inv:h.g.matrixWorld.clone().invert(),bounds:new THREE.Box3(
    new THREE.Vector3(-h.w*.57,-.04,-h.d*.54),new THREE.Vector3(h.w*.57,h.h+.50,h.d*.54))};
  });
  function pick(x,y){
   const b=canvas.getBoundingClientRect();
   ndc.set((x-b.left)/b.width*2-1,1-(y-b.top)/b.height*2);
   camera.updateMatrixWorld(true);raycaster.setFromCamera(ndc,camera);
   let best=null,distance=165;
   for(const h of entries){
    localRay.copy(raycaster.ray).applyMatrix4(h.inv);
    if(!localRay.intersectBox(h.bounds,hit))continue;
    h.g.localToWorld(hit);const d=hit.distanceTo(raycaster.ray.origin);
    if(d<distance){distance=d;best=h;}
   }
   if(!best)return null;
   // Houses behind hills or above the visible overlaid UI should not open.
   for(let d=3;d<distance-.8;d+=2){
    raycaster.ray.at(d,land);
    if(land.y<ground(land.x,land.z)+.05)return null;
   }
   return best;
  }
  let press=null;
  canvas.addEventListener('pointerdown',e=>{
   if(press){press=null;return;}
   if(e.isPrimary&&e.button===0&&!e.shiftKey&&canEnter())press={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  window.addEventListener('pointermove',e=>{
   if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)press=null;
  },true);
  window.addEventListener('pointercancel',()=>{press=null;},true);
  window.addEventListener('blur',()=>{press=null;});
  window.addEventListener('pointerup',e=>{
   const match=press?.id===e.pointerId&&canEnter();press=null;
   if(match){const house=pick(e.clientX,e.clientY);if(house)onEnter(house);}
  },true);
  canvas.addEventListener('pointermove',e=>{
   if(!e.buttons&&e.pointerType==='mouse')canvas.classList.toggle('house-target',canEnter()&&!!pick(e.clientX,e.clientY));
  });
  return {pick};
 }
 root.AlpenbahnVisit={create};
})(globalThis);
