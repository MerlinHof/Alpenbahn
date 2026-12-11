const test=require('node:test');
const assert=require('node:assert/strict');
const {profile,pixelRatio,cadence,defaultPreset,sizeShadow}=require('../src/performance.js');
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
 assert.ok(high.sunInterval>0&&high.sunInterval<medium.sunInterval);
 assert.ok(high.headInterval>0&&high.headInterval<medium.headInterval);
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
 assert.ok(ultra.sunInterval>0&&ultra.sunInterval<high.sunInterval);
 assert.ok(ultra.headInterval>0&&ultra.headInterval<high.headInterval);
});
test('higher quality tiers extend exterior shadows and keep reflections in sync',()=>{
 const {profile}=require('../src/performance');
 const tiers=['low','medium','high','ultra'].map(profile);
 assert.ok(tiers[0].reflectionInterval>0);
 for(let i=1;i<tiers.length;i++){
  assert.equal(tiers[i].reflectionInterval,0);
  assert.ok(tiers[i].sunRange>tiers[i-1].sunRange);
  assert.ok(tiers[i].reflectionWidth>tiers[i-1].reflectionWidth);
 }
});
test('FPS is averaged from actual frame spacing and ignores a suspended tab',()=>{
 const meter=require('../src/performance').frameMeter(500);
 for(let i=0;i<30;i++)assert.equal(meter.next(i*1000/60),null);
 assert.equal(meter.next(500),60);
 assert.equal(meter.next(4000),null);
 meter.reset();assert.equal(meter.next(5000),null);
 for(let i=1;i<15;i++)assert.equal(meter.next(5000+i*1000/30),null);
 assert.equal(meter.next(5500),30);
});
