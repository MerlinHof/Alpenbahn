const test=require('node:test');
const assert=require('node:assert/strict');
const {profile}=require('../src/performance');
const {plan}=require('../src/shadow-detail');
test('the exterior preserves the far radius and concentrates detail around the train',()=>{
 for(const tier of ['low','medium','high','ultra']){
  const q=profile(tier),p=plan(q);
  assert.equal(p.far,q.sunRange);
  assert.ok(p.near/p.nearSize<p.far/p.farSize*.4);
  assert.ok(p.nearSize**2+p.farSize**2<=q.sunSize**2*1.25);
  assert.deepEqual(plan(q,true),{near:15,nearSize:q.cabinSunSize,far:0,farSize:0});
 }
});
