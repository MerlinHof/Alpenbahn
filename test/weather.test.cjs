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
