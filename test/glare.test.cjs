const {test}=require('node:test');
const assert=require('node:assert/strict');
const {response}=require('../src/glare.js');
test('headlights glare head-on but not from behind, and only while lit',()=>{
 const head=response('head',1,12,1);
 assert.ok(head.opacity>.85&&head.size>1);
 assert.equal(response('head',-.2,12,1).opacity,0);
 assert.equal(response('head',1,12,0).opacity,0);
 assert.ok(response('head',1,86,1).opacity<head.opacity);
});
test('fog spreads the halo without increasing raw glare intensity',()=>{
 const clear=response('head',1,12,1),fog=response('head',1,12,1,{fog:1});
 assert.ok(fog.size>clear.size);
 assert.equal(fog.opacity,clear.opacity);
});
