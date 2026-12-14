const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const {farms,TILT,panelHeight,findPlot}=require('../src/hamlet-details');
const {solarAt}=require('../src/solar');
test('the three solar arrays lean into the sun due south',()=>{
 assert.equal(new Set(farms.map(x=>x.town)).size,3);
 const normal=new THREE.Vector3(0,1,0).applyAxisAngle(new THREE.Vector3(1,0,0),TILT);
 assert.ok(normal.z>.50&&normal.y>.80);
 assert.ok(normal.dot(new THREE.Vector3(...['x','y','z'].map(k=>solarAt(12)[k])))>.98);
 assert.ok(panelHeight(-.7)>panelHeight(.7));
});
test('a solar plot checks its whole footprint and never grades the terrain',()=>{
 const site={x:0,z:0},height=(x,z)=>Math.abs(x)>19?10:.05*z;
 const plot=findPlot(site,12,10,{height,clear:(x,z)=>x>3&&z>-12});
 assert.ok(plot);
 assert.ok(plot.x-6>3&&plot.z-5>-12);
 assert.equal(plot.y,height(plot.x,plot.z));
 assert.equal(findPlot(site,12,10,{height,clear:()=>false}),null);
 assert.equal(findPlot(site,12,10,{height:x=>x*.75,clear:()=>true}),null);
});
test('the three valley characters have different dominant ground accents',()=>{
 const route=require('../src/route');
 const pigment=require('../src/landform').build(route.lakes,route.lakeDistance);
 const accents=([x,z])=>pigment(x,7,z,.14).slice(-3).map(([,w])=>w);
 for(const [i,p] of [[0,[550,-842]],[1,[468,-370]],[2,[269,710]]]){
  const weights=accents(p);
  assert.ok(weights[i]>.36,p.join(', '));
  assert.equal(weights[i],Math.max(...weights));
 }
});
