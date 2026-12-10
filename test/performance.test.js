const test=require('node:test');
const assert=require('node:assert/strict');
const {profile,pixelRatio,nearestBank,cadence,defaultPreset,sizeShadow}=require('../src/performance.js');
test('the mobile canvas and shadow maps stay within budget in both orientations',()=>{
 const mobile=profile(defaultPreset(true));
 for(const [w,h] of [[402,874],[874,402],[1024,1366]]){
  const r=pixelRatio(w,h,3,mobile);
  assert.ok(w*h*r*r<=mobile.pixels+1);
  assert.ok(r<=1.35);
 }
 assert.equal(pixelRatio(1000,700,1,mobile),1);
 assert.equal(mobile.sunSize**2,profile(defaultPreset(false)).sunSize**2/4);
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

test('graphics presets step up resolution and update dynamically with a GPU cap',()=>{
 const low=profile('low'),medium=profile('medium'),high=profile('high');
 assert.ok(low.sunSize<medium.sunSize&&medium.sunSize<high.sunSize);
 assert.ok(low.cabinSize<medium.cabinSize&&medium.cabinSize<high.cabinSize);
 assert.equal(high.sunInterval,0);assert.equal(high.headInterval,0);
 assert.equal(profile('nonsense'),medium);
 let disposals=0;
 const shadow={map:{dispose(){disposals++;}},mapSize:{x:1024,y:1024,set(x,y){this.x=x;this.y=y;}}};
 sizeShadow(shadow,4096,2048);
 assert.equal(disposals,1);assert.equal(shadow.mapSize.x,2048);assert.equal(shadow.map,null);
 assert.equal(shadow.needsUpdate,true);
});
test('Ultra stays opt-in and raises all moving shadow resolutions',()=>{
 const ultra=profile('ultra'),high=profile('high');
 assert.equal(defaultPreset(true),'medium');assert.equal(defaultPreset(false),'high');
 assert.ok(ultra.sunSize>high.sunSize&&ultra.headSize>high.headSize&&ultra.cabinSize>high.cabinSize);
 assert.equal(ultra.sunInterval,0);assert.equal(ultra.headInterval,0);
});
