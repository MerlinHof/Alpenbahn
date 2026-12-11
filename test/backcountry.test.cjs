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
test('a landmark footprint avoids wet ground and its protected corridor',()=>{
 const {findSite}=require('../src/backcountry.js');
 const options={height:(x,z)=>.045*x+.07*z,clear:(x,z)=>x>6,waterAt:(x,z)=>z<3};
 const site=findSite(0,0,options,4);
 assert.ok(site && site.x>=11 && site.z>=7);
 assert.equal(findSite(0,0,{...options,clear:()=>false}),null);
 assert.equal(findSite(0,0,{...options,height:x=>x*2}),null);
});
test('the surveyed terrain builds landmark scenes without putting any decorated centers in water',()=>{
 const THREE=require('../vendor/three.min.js'),map=require('../src/route.js'),terrain=require('../src/terrain.js');
 const {create}=require('../src/backcountry.js');
 const {survey}=require('../src/alignment.js');
 const path=survey(THREE,map.waypoints,terrain,map),route=Array.from({length:500},(_,i)=>path.getPointAt(i/500));
 const clear=(x,z)=>route.every(p=>Math.hypot(p.x-x,p.z-z)>7);
 let details=0;
 const chunked=(geo,mat,items)=>{
  for(const [x,y,z,,,d,a,c] of items){
   if(![0x88816e,0x928879,0xa49982,0xada58a,0x797861].includes(c))continue;
   assert.ok(clear(x,z));assert.ok(!terrain.waterAt(x,z,terrain.height(x,z)));
   assert.ok(y>=terrain.height(x,z));
   details++;
  }
  return [];
 };
 create({THREE,extent:map.world,height:terrain.height,waterAt:terrain.waterAt,clear,chunked,
  mat:()=>({}),geometry:()=>({}),mobile:true,lakes:map.lakes,streams:map.streams,route,snow:{collect:m=>m}});
 assert.ok(details>600,'at least 600 stone pieces; got '+details);
});
