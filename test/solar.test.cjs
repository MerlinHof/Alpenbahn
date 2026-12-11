const test=require('node:test');
const assert=require('node:assert/strict');
const {solarAt,clockAt,DAY_SECONDS}=require('../src/solar.js');
test('the Alpine sun rises in the east, peaks due south, and sets in the west',()=>{
 assert(solarAt(7).x>0);assert(solarAt(19).x<0);
 const noon=solarAt(12);assert(Math.abs(noon.x)<1e-10);
 assert(noon.z>0&&Math.abs(noon.elevation-56.7)<1e-8);
 assert(solarAt(0).elevation< -25);
 for(let h=0;h<24;h+=.1){const {x,y,z}=solarAt(h);assert(Math.abs(Math.hypot(x,y,z)-1)<1e-10);}
});
test('twenty-five real minutes is one full day',()=>{
 assert.equal(DAY_SECONDS,1500);assert.equal(clockAt(750),21);assert.equal(clockAt(1500),9);
 assert.equal(clockAt(0),9);
});
test('the moon follows a continuous nighttime arc, bright enough above the horizon to light the valley',()=>{
 const {lunarAt}=require('../src/solar.js'),at=h=>lunarAt((h-9)*DAY_SECONDS/24);
 assert.ok(at(0).elevation>25);assert.ok(at(12).elevation<0);
 assert.ok(at(22).x>0);assert.ok(at(4).x<0);
 for(let h=-2;h<26;h+=.1){const {x,y,z}=at(h);assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-10);}
 const a=at(24-.0001),b=at(24+.0001);
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.001);
 assert.notEqual(at(0).x,at(24).x);
});
