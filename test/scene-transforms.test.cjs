const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Scene,Group,Object3D}=require('../vendor/three.min.js');
test('an invariant scene root skips frozen props without starving moving stock or new objects',()=>{
 const scene=new Scene(),house=new Group(),door=new Object3D(),train=new Group(),wheel=new Object3D();
 scene.add(house,train);house.add(door);train.add(wheel);
 house.position.x=12;door.position.x=2;wheel.position.x=1;
 scene.updateMatrixWorld(true);
 let visits=0;
 house.traverse(o=>{
  o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;
  const orig=o.updateMatrixWorld;
  o.updateMatrixWorld=function(force){visits++;orig.call(this,force);};
 });
 scene.matrixAutoUpdate=false;scene.updateMatrixWorld(true);visits=0;
 const newLight=new Object3D();newLight.position.y=4;scene.add(newLight);
 for(let i=0;i<5;i++){
  train.position.x=i;scene.updateMatrixWorld();
  assert.equal(door.matrixWorld.elements[12],14);
  assert.equal(wheel.matrixWorld.elements[12],i+1);
  assert.equal(newLight.matrixWorld.elements[13],4);
 }
 assert.equal(visits,0);
});
