const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ribbon}=require('../src/water');
test('the river ribbon never bridges a dry section or a deep drop-off',()=>{
 const river={from:0,to:50,width:2,x:()=>0,y:()=>5};
 const terrain=(x,z)=>z<10?0:z>40?6:4.34+x*x*.10;
 const vertices=ribbon(river,terrain,1);
 assert.ok(vertices.length>400);
 for(let i=0;i<vertices.length;i+=3){
  const [x,y,z]=vertices.slice(i,i+3);
  assert.ok(z>=10&&z<=40);
  assert.ok(y-terrain(x,z)<=1.35);
 }
});
test('Silberalpsee has a shaped water boundary and a connected, gently graded outlet',()=>{
 const {lakeFan}=require('../src/water');
 const {lakes,streams,lakeDistance,boundary}=require('../src/route');
 const {height,waterAt}=require('../src/terrain');
 const l=lakes.find(l=>l.name==='Silberalpsee'),s=streams.find(s=>s.lakeOutlet===l.name);
 const fan=lakeFan(l,boundary);
 for(let i=0;i<fan.length;i+=9){
  const [a,,,b,,c,d,,e]=fan.slice(i,i+9);
  assert.equal(a,0);
  assert.ok(c*d-b*e>0,'faces upward');
  assert.ok(Math.abs(lakeDistance(l,l.x+b,l.z+c)-l.shoreLimit)<1e-10);
 }
 for(let z=-420;z<-370;z+=.2){
  const x=s.x(z),r=lakeDistance(l,x,z);
  if(r>l.shoreLimit)assert.equal(waterAt(x,z,height(x,z)),s);
  assert.ok(Math.abs(s.y(z+.2)-s.y(z))<.013);
  if(Math.abs(r-l.shoreLimit)<.02)assert.ok(Math.abs(s.y(z)-l.y)<.20);
 }
});
