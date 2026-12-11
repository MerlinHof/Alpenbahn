const {test}=require('node:test');
const assert=require('node:assert/strict');
const {nearest}=require('../src/minimap');
test('map clicks snap to the closest segment, including the loop seam',()=>{
 const route=[{x:0,z:0},{x:8,z:0},{x:8,z:6},{x:0,z:6}];
 assert.equal(nearest(route,4,-3),.125);
 assert.equal(nearest(route,-4,3),.875);
 assert.equal(nearest(route,9,3),.375);
});
test('jump resets old dwell or boost and wraps along the train loop',()=>{
 const {service,playback,CRUISE}=require('../src/motion');
 const run=playback(service(1000,[300,650],220));
 for(let i=0;i<120;i++)run.step(.15,true);
 assert.ok(run.state().speed>CRUISE);
 assert.deepEqual(run.seek(1299),{distance:299,speed:CRUISE,phase:'cruise'});
 assert.equal(run.step(.2,false).phase,'cruise');
 for(let i=0;i<500&&run.state().phase!=='stop';i++)run.step(.15,false);
 assert.equal(run.state().distance,650);
 assert.equal(run.state().phase,'stop');
 assert.equal(run.seek(-10).distance,990);
});
test('the rounded relief retains map corners and rejects taps outside its footprint',()=>{
 const {boundary,inside}=require('../src/minimap');
 assert.ok(inside(.885,.885*.865));
 assert.ok(!inside(1,1));
 for(let k=0;k<32;k++){
  const [x,z]=boundary(k*Math.PI/16);
  assert.ok(inside(x,z*.865));
  assert.ok(!inside(x*1.015,z*.865*1.015));
 }
});
