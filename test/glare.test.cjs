const {test}=require('node:test');
const assert=require('node:assert/strict');
const {response}=require('../src/glare.js');
test('headlight halo is softer and remains visible at oblique angles',()=>{
 const head=response('head',1,12,1);
 assert.ok(head.opacity>.35&&head.opacity<.49&&head.size>1);
 assert.ok(response('head',-.2,12,1).opacity>.18);
 assert.equal(response('head',1,12,0).opacity,0);
 assert.ok(response('head',1,86,1).opacity<head.opacity);
});
test('fog spreads the halo without increasing raw glare intensity',()=>{
 const clear=response('head',1,12,1),fog=response('head',1,12,1,{fog:1});
 assert.ok(fog.size>clear.size);
 assert.equal(fog.opacity,clear.opacity);
});
test('all major fixtures have a visible halo at an ordinary viewing angle',()=>{
 for(const kind of ['strip','house','lantern','platform','downlight']){
  const live=response(kind,.18,12,1),off=response(kind,.18,12,0);
  assert.ok(live.opacity>.17&&live.size>.60,kind);
  assert.equal(off.opacity,0,kind);
 }
});
test('the same optical gain applies across all fixture types',()=>{
 const {HALO_GAIN}=require('../src/glare');
 assert.ok(HALO_GAIN>=2&&HALO_GAIN<=3);
});
