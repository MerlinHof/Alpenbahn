const test=require('node:test');
const assert=require('node:assert/strict');
const {fade,target,ambient}=require('../src/lamps.js');
test('ambient brightness reacts to the sun and the weather rather than the clock',()=>{
 assert.equal(target(ambient(57)),0);
 assert.equal(target(ambient(-8)),1);
 assert.equal(target(ambient(57,{cloud:.96,fog:1})),1);
 assert.equal(target(ambient(29,{cloud:1,fog:.37,rain:1})),1);
 assert.equal(target(ambient(57,{cloud:.82,fog:.10})),0);
});
test('both transitions last a real second without a step even after clock skips',()=>{
 const power=fade(1);
 assert.equal(power(.2,3),0);
 assert.equal(power(.2,3.5),.5);
 assert.equal(power(.2,4),1);
 assert.equal(power(.9,8),1);
 assert.equal(power(.9,8.5),.5);
 assert.equal(power(.9,9),0);
});
test('hysteresis prevents flicker; reversing a fade starts from the current intensity',()=>{
 assert.equal(target(.43,false),0);
 assert.equal(target(.43,true),1);
 const power=fade(1);
 power(.2,1);
 assert.equal(power(.9,1.5),.5);
 assert.equal(power(.9,2),.25);
 assert.equal(power(.9,2.5),0);
});
