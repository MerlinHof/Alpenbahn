const test=require('node:test');
const assert=require('node:assert/strict');
const {profile,pixelRatio,nearestBank,cadence}=require('../src/performance.js');
test('the mobile canvas and shadow maps stay within budget in both orientations',()=>{
 const mobile=profile(true);
 for(const [w,h] of [[402,874],[874,402],[1024,1366]]){
  const r=pixelRatio(w,h,3,mobile);
  assert.ok(w*h*r*r<=mobile.pixels+1);
  assert.ok(r<=1.35);
 }
 assert.equal(pixelRatio(1000,700,1,mobile),1);
 assert.equal(mobile.sunSize**2,profile(false).sunSize**2/4);
});
test('only the nearest reachable bank of platform lights is active',()=>{
 const a=[{position:{x:0,z:30}},{position:{x:0,z:5}}];
 const b=[{position:{x:0,z:130}},{position:{x:0,z:105}}];
 assert.equal(nearestBank([a,b],{x:0,z:0}),a);
 assert.equal(nearestBank([a,b],{x:0,z:140}),b);
 assert.equal(nearestBank([a,b],{x:0,z:300}),null);
});
test('shadow refresh is bounded but jumps in scene lighting can force an update',()=>{
 const update=cadence(1/24);
 assert.ok(update(0));
 assert.ok(!update(1/60));
 assert.ok(!update(2/60));
 assert.ok(update(3/60));
 assert.ok(update(.051,true));
 const desktop=cadence(0);
 assert.ok(desktop(0));
 assert.ok(desktop(0));
});
