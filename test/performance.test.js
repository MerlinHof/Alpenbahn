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
test('higher quality tiers extend exterior shadows; only Ultra reflects the scene',()=>{
 const {profile}=require('../src/performance');
 const tiers=['low','medium','high','ultra'].map(profile);
 assert.ok(tiers.slice(0,3).every(tier=>!tier.reflectWater));
 assert.equal(tiers[3].reflectWater,true);
 assert.equal(tiers[3].reflectionWidth,536);
 for(let i=1;i<tiers.length;i++)assert.ok(tiers[i].sunRange>tiers[i-1].sunRange);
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
test('phone resolution responds to sustained load, recovers slowly, and never changes the preset',()=>{
 const {resolutionBudget}=require('../src/performance');
 const budget=resolutionBudget(true),desktop=resolutionBudget(false);
 let t=0;
 const run=(frames,ms,controller=budget)=>{for(let i=0;i<frames;i++)controller.sample(t+=ms);};
 run(42,65);
 assert.equal(budget.ratio(1.35),1.35*.91);
 budget.forget();t+=8000;run(3,16);
 assert.equal(budget.ratio(1.35),1.35*.91);
 run(620,16);
 assert.equal(budget.ratio(1.35),1.35);
 run(422,65);
 assert.equal(budget.ratio(1.35),1.35*.66);
 assert.equal(budget.ratio(1.05),.82);
 run(300,65,desktop);
 assert.equal(desktop.ratio(1.35),1.35);
 budget.reset();
 assert.equal(budget.ratio(1.35),1.35);
});
test('spotlight setup patches the vendored shaders exactly once',()=>{
 const {installLightFastPath}=require('../src/performance');
 const {ShaderChunk}=require('../vendor/three.min.js');
 const chunks={lights_pars_begin:ShaderChunk.lights_pars_begin};
 assert.equal(installLightFastPath(chunks),true);
 assert.match(chunks.lights_pars_begin,/abSpotDistance2>=spotLight.distance\*spotLight.distance/);
 assert.equal(installLightFastPath(chunks),false);
});

test('building proximity matches the radial scan at cell edges and near corners',()=>{
 const {proximity}=require('../src/performance');
 const homes=[{x:-18,z:16,radius:4},{x:0,z:30,radius:21},{x:32,z:-22,radius:7.5}];
 const check=proximity(homes);
 for(let x=-28;x<52;x+=.5)for(let z=-35;z<60;z+=.5)
  assert.equal(check(x,z),homes.some(p=>(p.x-x)**2+(p.z-z)**2<p.radius**2));
});
