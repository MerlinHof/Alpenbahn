const test=require('node:test');
const assert=require('node:assert/strict');
const {fade,target}=require('../src/lamps.js');
test('lights are off from 09:00 inclusive until 16:00 across midnight',()=>{
 assert.deepEqual([0,8.99,9,12,15.99,16,23.99].map(target),[1,1,0,0,0,1,1]);
});
test('both transitions last a real second without a step even after clock skips',()=>{
 const power=fade(12);
 assert.equal(power(16,3),0);
 assert.equal(power(16,3.5),.5);
 assert.equal(power(23,4),1);
 assert.equal(power(9,8),1);
 assert.equal(power(9,8.5),.5);
 assert.equal(power(9,9),0);
});
test('changing direction during a fade starts from the current intensity',()=>{
 const power=fade(12);
 power(16,1);
 assert.equal(power(12,1.5),.5);
 assert.equal(power(12,2),.25);
 assert.equal(power(12,2.5),0);
});
