const test=require('node:test');
const assert=require('node:assert/strict');
const {build}=require('../src/landform.js');
const {lakes,lakeDistance}=require('../src/route.js');
const terrain=build(lakes,lakeDistance);
const weights=(...p)=>terrain(...p).map(([,w])=>w);
test('pigments are normalized, continuous, and vary across low meadows',()=>{
 for(let z=-1000;z<1000;z+=84) for(let x=-1300;x<1300;x+=65){
  const a=weights(x,8,z,.105),b=weights(x+.01,8,z,.105);
  assert.ok(a.every(w=>w>=0&&w<=1));
  assert.ok(Math.abs(a.reduce((a,b)=>a+b,0)-1)<1e-10);
  assert.ok(a.every((w,i)=>Math.abs(w-b[i])<.001));
 }
 assert.notDeepEqual(weights(130,3,200,.1),weights(-411,3,217,.1));
});
test('shore pigment hugs gentle banks and high ridges take snow',()=>{
 const l=lakes[0], w=(y,slope)=>weights(l.x+l.rx*.94,y,l.z,slope);
 assert.ok(w(l.y+.2,.04)[6]>.35);
 assert.equal(w(l.y+5,.04)[6],0);
 assert.equal(w(l.y+.2,.7)[6],0);
 // Wind strips snow off steep ridges, while sheltered high bowls keep it.
 assert.equal(weights(40,100,150,.15)[5],1);
 assert.ok(weights(40,100,150,.7)[5]>.60&&weights(40,100,150,.7)[5]<.85);
});
