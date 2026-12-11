const {test}=require('node:test');
const assert=require('node:assert/strict');
const {forestField,groveChance,grovePoint}=require('../src/backcountry');
test('forest density is stable, continuous across placement cells, and varies inside the same radius',()=>{
 const x=-318,z=366;
 assert.equal(forestField(x,z),forestField(x,z));
 for(let tx=-960;tx<960;tx+=48)assert.ok(Math.abs(forestField(tx-.01,z)-forestField(tx+.01,z))<.002);
 const edge=Array.from({length:64},(_,i)=>{
  const a=i/64*Math.PI*2;
  return groveChance(x+125*Math.cos(a),z+94*Math.sin(a),x,z,125,94);
 });
 assert.ok(Math.max(...edge)-Math.min(...edge)>.15);
});
test('groves feather beyond their nominal patch instead of cutting off at a hard ellipse',()=>{
 let seed=771;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const points=Array.from({length:10_000},()=>grovePoint(rand,-318,366,125,94)).filter(Boolean);
 assert.ok(points.length>1_000);
 assert.ok(points.filter(([x,z])=>Math.hypot((x+318)/125,(z-366)/94)>1).length>points.length*.12);
});
