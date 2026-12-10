const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const {waypoints,lakes}=require('../src/route.js');
const terrain=require('../src/terrain.js');
const {survey}=require('../src/alignment.js');
const trace=survey(THREE,waypoints,terrain);
trace.arcLengthDivisions=3600;
test('the surveyed circuit stays below six percent grade, including the seam',()=>{
 assert.ok(trace.getLength()>1100);
 assert.ok(trace.getPointAt(0).distanceTo(trace.getPointAt(1))<.001);
 let climb=0;
 for(let i=0;i<2400;i++){
  const t=trace.getTangentAt(i/2400);
  assert.ok(Math.abs(t.y)/Math.hypot(t.x,t.z)<.06);
  climb+=Math.max(0,t.y);
 }
 assert.ok(climb>10);
});
test('the railway crosses the reservoir above the water without sinking into any lake',()=>{
 let crossing=0;
 for(let i=0;i<2000;i++){
  const p=trace.getPointAt(i/2000),water=terrain.waterAt(p.x,p.z);
  if(water===lakes[1])crossing++;
  if(water)assert.ok(p.y>water.y+.58);
 }
 assert.ok(crossing>100);
});
test('no local kink exceeds five degrees over a one-unit length, including at the seam',()=>{
 const n=Math.ceil(trace.getLength());
 for(let i=0;i<n;i++){
  const a=trace.getTangentAt(i/n),b=trace.getTangentAt(((i+1)%n)/n);
  const angle=Math.atan2(Math.abs(a.x*b.z-a.z*b.x),a.x*b.x+a.z*b.z);
  assert.ok(angle<5*Math.PI/180);
 }
});
