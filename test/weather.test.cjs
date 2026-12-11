const {test}=require('node:test');
const assert=require('node:assert/strict');
const {modes,transition,blend}=require('../src/weather.js');
test('weather has five distinct states with distinct accessible indicators',()=>{
 assert.deepEqual(modes.map(m=>m.id),['clear','cloudy','fog','rain','snow']);
 assert.equal(new Set(modes.map(m=>m.path)).size,modes.length);
 assert.equal(modes[2].fog,1);
 assert.equal(modes[3].rain,1);
 assert.equal(modes[4].snow,1);
});
test('weather transitions ease and remain continuous during quick re-selection',()=>{
 const state=blend();
 assert.deepEqual(state.sample(0),{cloud:0,fog:0,rain:0,snow:0});
 state.choose(3,1);
 assert.equal(state.sample(1).rain,0);
 assert.ok(Math.abs(state.sample(1+transition/2).rain-.5)<1e-12);
 const current={...state.sample(2)};
 state.choose(4,2);
 assert.deepEqual(state.sample(2),current);
 assert.deepEqual({...state.sample(4)},{cloud:.89,fog:.47,rain:0,snow:1});
});
test('fair weather is preferred and mornings after a storm tend to clear',()=>{
 const {cycle,nextMode}=require('../src/weather');
 assert.equal(nextMode(3,8,.64),0);
 assert.equal(nextMode(4,8,.73),0);
 assert.equal(nextMode(0,8,.75),0);
 assert.equal(nextMode(1,15,.83),3);
 assert.equal(nextMode(1,3,.83),4);
 const front=cycle(()=>.69);
 assert.equal(front.step(190,14),1);
 assert.equal(front.step(200,6),null);
 assert.equal(front.step(225,6),0);
});
test('manual snow holds long enough to build cover; then weather may clear',()=>{
 const {cycle}=require('../src/weather');
 const front=cycle(()=>.35);
 front.override(4,200);
 assert.equal(front.step(434,11),null);
 assert.equal(front.step(435,11),0);
});
test('flake size, speed, and trajectory are independently varied',()=>{
 const {particleData,randomFrom}=require('../src/weather');
 const a=particleData(900,randomFrom(771));
 assert.deepEqual(a,particleData(900,randomFrom(771)));
 assert.ok(new Set(a).size>a.length*.998);
 for(let j=0;j<8;j++){
  const band=new Uint16Array(10);
  for(let i=j;i<a.length;i+=8)band[Math.floor(a[i]*10)]++;
  assert.ok(band.every(n=>n>62&&n<115));
 }
});
