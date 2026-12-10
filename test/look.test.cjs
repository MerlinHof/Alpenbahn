const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/look.js');
test('looking around stays normalized and can reach the cabin interior',()=>{
 const view=create();
 view.drag(340,-110,540,false);
 const [x,y,z]=view.direction(1,1,0,0);
 assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-10);
 assert.ok(z>.7&&y<-.2);
 view.reset();
 assert.ok(view.direction(0,1,0,0)[0]>.999);
});
test('the camera uses carriage-local coordinates regardless of where the train travels',()=>{
 const THREE=require('../vendor/three.min.js');
 const {aimFromSeat}=require('../src/look.js');
 const camera=new THREE.PerspectiveCamera(),car=new THREE.Group(),eye=new THREE.Vector3(-.68,1.67,-1.72);
 const start=eye.clone(),target=new THREE.Vector3(),v=create();
 for(const x of [-159,3,200]){
  car.position.set(x,8,-91);car.rotation.set(.08,1.6,-.05);
  for(const [dx,dy] of [[0,0],[112,61],[-90,-130]]){
   v.reset();v.drag(dx,dy,450,true);
   const direction=new THREE.Vector3(...v.direction(1,0,0,1));
   aimFromSeat(camera,car,eye,direction,target);
   const worldRay=camera.getWorldDirection(new THREE.Vector3()).add(camera.position);
   const actual=car.worldToLocal(worldRay).sub(start);
   assert.ok(actual.distanceTo(direction)<1e-8);
   assert.ok(car.worldToLocal(camera.position.clone()).distanceTo(start)<1e-8);
   assert.ok(eye.equals(start));
  }
 }
});
