const test=require('node:test');
const assert=require('node:assert/strict');
const {profile,grade}=require('../src/ballast');
test('the shoulders are wider than the sleepers and taper down to the ground',()=>{
 for(let s=0;s<100;s+=.2){
  const p=profile(s,()=>-.43);
  assert.ok(p[0][0]<-1.25&&p.at(-1)[0]>1.25);
  assert.equal(p[0][1],-.455);
  assert.ok(p.every((v,i)=>!i||v[0]>p[i-1][0]));
 }
});
test('dry cuts get gravel; raised bridges, wet spans and tunnels retain their decks',()=>{
 const seq=[{x:0,y:.3,z:0},{x:1,y:.3,z:0},{x:2,y:.3,z:0},{x:3,y:.3,z:0},{x:4,y:.3,z:0}];
 assert.deepEqual(grade(seq,x=>x===1.5?-5:0,p=>p.x===4,x=>x===2.5,1.2),[true,false,false,false,false]);
});
test('the gravel relief contains a range of heights and non-flat normals',()=>{
 const {relief}=require('../src/ballast');
 const {albedo,normals,heights}=relief(64,8);
 assert.equal(heights.length,4096);assert.equal(albedo.length,16384);
 assert.ok(Math.max(...heights)-Math.min(...heights)>.6);
 assert.ok(new Set(normals.filter((_,i)=>i%4===0)).size>40);
 assert.deepEqual(relief(64,8).normals,normals);
});
