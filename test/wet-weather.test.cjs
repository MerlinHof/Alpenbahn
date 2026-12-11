const {test}=require('node:test');
const assert=require('node:assert/strict');
const {advance}=require('../src/wet-weather');
test('rain builds persistent puddles, which dry faster in sunlight',()=>{
 assert.equal(advance(0,20,0,.2),0);
 assert.ok(advance(0,5,1,.2)>.3);
 assert.equal(advance(0,20,1,.2),1);
 const shade=advance(1,16,0,0),sun=advance(1,16,0,1);
 assert.ok(sun<shade&&sun>.6);
 assert.equal(advance(sun,60,0,1),0);
});
