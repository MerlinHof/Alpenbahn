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
test('individual gravel chips follow the bed and stay within the shoulders',()=>{
 const {chips,point}=require('../src/ballast');
 const stones=chips(91);
 assert.equal(stones.length,36);
 assert.deepEqual(stones,chips(91));
 assert.notDeepEqual(stones,chips(92));
 assert.ok(stones.every(s=>s.t>0&&s.t<1&&Math.abs(s.x)<1.32&&s.height>.05));
 assert.deepEqual(point([[-1,0,0],[1,1,0]],[[-1,0,4],[1,1,4]],0,.5,[-1,1]),[0,.5,2]);
});
