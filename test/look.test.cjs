const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/look.js');
test('looking around stays normalized and can reach the cabin interior',()=>{
 const view=create();
 view.drag(340,110,540,false);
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
test('dragging moves the distant scene the same way inside and outside',()=>{
 const THREE=require('../vendor/three.min.js');
 const {aimFromSeat}=require('../src/look.js');
 const V=(...xyz)=>new THREE.Vector3(...xyz);
 const camera=new THREE.PerspectiveCamera(51,1.5,.045,1100),car=new THREE.Group();
 const v=create(),target=V(),eye=V(-.68,1.67,-1.72),focus=V();
 const orbit=(dx,dy)=>{
  const az=-dx*.006,el=.24+dy*.004;
  camera.position.set(Math.sin(az)*Math.cos(el)*75,Math.sin(el)*75,-Math.cos(az)*Math.cos(el)*75);
  camera.lookAt(focus);
 };
 const seat=(dx,dy)=>{
  v.reset();v.drag(dx,dy,450,true);
  aimFromSeat(camera,car,eye,V(...v.direction(1,0,0,1)),target);
 };
 // The orbit's forward side is mirrored above so both baseline cameras
 // face +Z. Apply the actual game sign when moving around that pivot.
 const exterior=(dx,dy)=>orbit(-dx,dy);
 const project=landmark=>{camera.updateMatrixWorld(true);return landmark.clone().project(camera);};
 const landmark=V(0,0,450);
 for(const [dx,dy,axis] of [[25,0,'x'],[-25,0,'x'],[0,25,'y'],[0,-25,'y']]){
  const movements=[exterior,seat].map(update=>{
   update(0,0);const before=project(landmark)[axis];
   update(dx,dy);return project(landmark)[axis]-before;
  });
  assert.ok(movements.every(n=>Math.abs(n)>.04));
  assert.equal(Math.sign(movements[0]),Math.sign(movements[1]));
 }
});
test('phone swipe fixes train pitch while preserving mouse and house input',()=>{
 const mouse=create(),phone=create();
 mouse.drag(60,130,393,true,'mouse');phone.drag(60,130,393,true,'touch');
 const [mx,my]=mouse.direction(1,0,0,1),[tx,ty]=phone.direction(1,0,0,1);
 assert.ok(my<-.5&&ty>.5);
 const house=create();house.drag(60,130,393,false,'touch',false);
 assert.ok(house.direction(1,0,0,1)[1]<-.5);
 assert.ok(mx<-.1&&tx>.1);
});
test('a seated camera can turn past the rear and continue around repeatedly',()=>{
 for(const cab of [true,false]){
  const v=create();
  for(let i=1;i<=40;i++){
   v.drag(200,0,430,cab,'touch');
   const [x,y,z]=v.direction(2,0,0,1);
   assert.ok(Math.abs(x-Math.sin(i))<1e-8);
   assert.ok(Math.abs(z-Math.cos(i))<1e-8);
   assert.equal(y,0);
  }
 }
});
