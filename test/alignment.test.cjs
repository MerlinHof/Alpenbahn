const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const map=require('../src/route.js');
const {waypoints,lakes,stations}=map;
const terrain=require('../src/terrain.js');
const {survey}=require('../src/alignment.js');
const trace=survey(THREE,waypoints,terrain,map);
trace.arcLengthDivisions=12000;trace.updateArcLengths();
test('the surveyed circuit stays below ten degrees, including the seam',()=>{
 assert.ok(trace.getLength()>4200);
 assert.ok(trace.getPointAt(0).distanceTo(trace.getPointAt(1))<.001);
 let climb=0;
 for(let i=0;i<2400;i++){
  const t=trace.getTangentAt(i/2400);
  assert.ok(Math.abs(t.y)/Math.hypot(t.x,t.z)<Math.tan(10*Math.PI/180));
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
 assert.ok(crossing*trace.getLength()/2000>55);
});
test('no local kink exceeds five degrees over a one-unit length, including at the seam',()=>{
 const n=Math.ceil(trace.getLength());
 for(let i=0;i<n;i++){
  const a=trace.getTangentAt(i/n),b=trace.getTangentAt(((i+1)%n)/n);
  const angle=Math.atan2(Math.abs(a.x*b.z-a.z*b.x),a.x*b.x+a.z*b.z);
  assert.ok(angle<5*Math.PI/180);
 }
});
test('platforms sit on natural terraces and never require a tall retaining wall',()=>{
 const length=trace.getLength(),n=Math.ceil(length/.55);
 const points=Array.from({length:n},(_,i)=>trace.getPointAt(i/n));
 for(const st of stations){
  const [x,z]=st.point;
  const nearest=points.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(points[best].x-x)**2+(points[best].z-z)**2?i:best,0)*length/n;
  let gap=0;
  for(let offset=-30;offset<=4;offset+=.4)for(let side=1.2;side<=st.width;side+=.2){
   const u=((nearest+offset+length)%length)/length,p=trace.getPointAt(u),t=trace.getTangentAt(u),n=Math.hypot(t.x,t.z);
   const py=terrain.height(p.x-st.side*side*t.z/n,p.z+st.side*side*t.x/n);
   gap=Math.max(gap,p.y+.31-py);
  }
  assert.ok(gap<.95,st.name+': '+gap.toFixed(2));
 }
});
test('the same planner accepts a separate map without named stations or structures',()=>{
 const path=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6)*72,Math.sin(i*Math.PI/6)*72]);
 const surveyLand={height:x=>x*.085,waterAt:()=>null};
 const next=survey(THREE,path,surveyLand,{stations:[{point:[0,72],side:1,width:3.2}]});
 for(let i=0;i<80;i++){
  const p=next.getPointAt(i/80),d=next.getTangentAt(i/80);
  assert.ok(Math.abs(p.y-surveyLand.height(p.x,p.z))<1.6);
  assert.ok(Math.asin(Math.abs(d.y))<Math.PI/18);
 }
});
test('the expanded map has ten times the old footprint and a dry-to-wet coastline',()=>{
 const {world,coast,coastline}=map;
 assert.ok((world.right-world.left)*(world.back-world.front)>=10*864*747);
 for(const z of [190,420,545,680,850]){
  const shore=coastline(z);
  assert.notEqual(terrain.waterAt(shore-25,z),coast);
  assert.equal(terrain.waterAt(shore+28,z),coast);
 }
});
