const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const {projects,create}=require('../src/waysides');
const loc=(u,x)=>({x,y:.22,z:u*100});
const stops=[{at:50,name:'Alpensee',side:1,width:3.3},{at:170,name:'Uferweid',side:-1,width:3.5},{at:270,name:'Gratwies',side:1,width:4.15}];
const height=(x,z)=>x*.037+z*.012;
test('waysides survey their full footprint and face away from the track on either side',()=>{
 const clear=(x,z)=>Math.abs(x)>8&&!(z>59&&z<64);
 const sites=projects(stops,loc,100,height,clear,()=>false);
 assert.equal(sites.length,3);
 for(const site of sites){
  const [x,z]=site.world(0,2);
  assert.ok(Math.abs(x)>Math.abs(site.x));
  assert.equal(z,site.z);
  for(const a of [-3,0,3])for(const b of [-3,-1,1,3])assert.ok(clear(...site.world(a,b)));
 }
 assert.deepEqual(projects(stops,loc,100,x=>x*1.1,clear,()=>false),[]);
 assert.deepEqual(projects(stops,loc,100,height,()=>false,()=>true),[]);
});
test('waysides have downhill trail entrances and only exposed furniture takes snow',()=>{
 const materials=[],batches=[];
 const {sites,paths,instances}=create({THREE,loc,length:100,stops,height,clear:x=>Math.abs(x)>6,waterAt:()=>false,
  mobile:true,boxGeo:new THREE.BoxGeometry(1,1,1),mat:()=>({}),snow:{collect(m){materials.push(m);return m;}},
  chunked(g,m,entries,shadow){batches.push({m,entries,shadow});return [];}});
 assert.equal(sites.length,3);
 assert.deepEqual(paths.map(x=>x.town),stops.map(x=>x.name));
 assert.equal(materials.length,1);
 assert.ok(instances>45&&instances<120);
 for(let i=0;i<sites.length;i++)assert.ok(Math.abs(paths[i].x)<Math.abs(sites[i].x));
 const snowy=batches.filter(x=>x.m===materials[0]);
 assert.equal(snowy.length,2);
 assert.ok(batches.every(b=>b.entries.every(e=>e.every(Number.isFinite)&&e.slice(3,6).every(n=>n>0))));
});
