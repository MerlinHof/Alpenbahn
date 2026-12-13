const {test}=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const terrain=require('../src/terrain.js');
const route=require('../src/route.js');
const landform=require('../src/landform.js');
require('../src/paper.js');

test('spatial peak lookup preserves surveyed terrain and water at cell boundaries',()=>{
 const samples=[
  [0,0,-3.628194974635124,true],[-100,-100,54.176057057746036,false],
  [1200,300,-3.4763347483902156,true],[-1300,900,6.087581754363734,false],
  [512,-512,47.549885863755186,false],[-128,128,30.92904367045177,false],
  [128,-128,-2.861990875524797,true],[0,1024,28.182435607538842,false],
  [-4,-7,-6.379792344888573,true],[116,-121,-3.2424935090376272,true],
  [-53,-222,2.380652575896438,true],[270,618,-1.3861427335312846,true],
  [1070,507,-3.9573995067511802,true],[-755,323,-2.8549780826634388,true],
  [-1020,-180,-1.7550061940485757,true],[-368,-480,-0.22816672424650106,true],
  [480,-298,-0.5368137028429132,true],[-911,40,-1.3786846206001937,true]
 ];
 for(const [x,z,height,wet] of samples){
  assert.ok(Math.abs(terrain.height(x,z)-height)<1e-10);
  assert.equal(Boolean(terrain.waterAt(x,z)),wet);
  assert.equal(Boolean(terrain.waterAt(x,z,height)),wet);
 }
});

test('scenic terrain palette is a normalized, nonnegative blend',()=>{
 const palette=landform.build(route.lakes,route.lakeDistance);
 for(let x=-1100;x<=1100;x+=77)for(let z=-1000;z<=1000;z+=73){
  const y=terrain.height(x,z);
  for(const slope of [0,.28,.5,.9,1]){
   const weights=palette(x,y,z,slope);
   assert.ok(weights.every(([,w])=>Number.isFinite(w)&&w>=0));
   assert.ok(Math.abs(weights.reduce((a,[,w])=>a+w,0)-1)<1e-12);
  }
 }
});

test('wind phase caching preserves the original tree transforms',()=>{
 const items=Array.from({length:64},(_,i)=>[i*13-400,20+i*.1,180-i*5,1.3,4+i*.06,1.4,i*.13]);
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),items.length);
 const reference=new THREE.Object3D(),actual=new THREE.Matrix4();
 const wind=globalThis.AlpenbahnPaper.wind(THREE,mesh,items);
 for(const t of [0,.1,2.7,30,120,999]){
  wind(t);
  items.forEach(([x,y,z,sx,sy,sz,a],i)=>{
   const tip=.027+.031*Math.sin(t*.93+x*.047+z*.025)+.014*Math.sin(t*.46+z*.031-x*.016);
   const cross=.017*Math.cos(t*.75+x*.028+z*.067);
   reference.position.set(x+tip*sy*.5,y,z+cross*sy*.5);
   reference.rotation.set(cross,a,-tip,'ZXY');
   reference.scale.set(sx,sy,sz);reference.updateMatrix();
   mesh.getMatrixAt(i,actual);
   for(let j=0;j<16;j++)assert.ok(Math.abs(actual.elements[j]-Math.fround(reference.matrix.elements[j]))<1e-7);
  });
 }
});
