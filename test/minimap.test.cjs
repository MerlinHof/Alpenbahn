const {test}=require('node:test');
const assert=require('node:assert/strict');
const {nearest}=require('../src/minimap');
test('map clicks snap to the closest segment, including the loop seam',()=>{
 const route=[{x:0,z:0},{x:8,z:0},{x:8,z:6},{x:0,z:6}];
 assert.equal(nearest(route,4,-3),.125);
 assert.equal(nearest(route,-4,3),.875);
 assert.equal(nearest(route,9,3),.375);
});
test('jump resets old dwell or boost and wraps along the train loop',()=>{
 const {service,playback,CRUISE}=require('../src/motion');
 const run=playback(service(1000,[300,650],220));
 for(let i=0;i<120;i++)run.step(.15,true);
 assert.ok(run.state().speed>CRUISE);
 assert.deepEqual(run.seek(1299),{distance:299,speed:CRUISE,phase:'cruise'});
 assert.equal(run.step(.2,false).phase,'cruise');
 for(let i=0;i<500&&run.state().phase!=='stop';i++)run.step(.15,false);
 assert.equal(run.state().distance,650);
 assert.equal(run.state().phase,'stop');
 assert.equal(run.seek(-10).distance,990);
});
test('the rounded relief retains map corners and rejects taps outside its footprint',()=>{
 const {boundary,inside}=require('../src/minimap');
 assert.ok(inside(.885,.885*.865));
 assert.ok(!inside(1,1));
 for(let k=0;k<32;k++){
  const [x,z]=boundary(k*Math.PI/16);
  assert.ok(inside(x,z*.865));
  assert.ok(!inside(x*1.015,z*.865*1.015));
 }
});
test('expanded relief preserves the whole map across aspect ratios and azimuths',()=>{
 const {boundary,fitRelief}=require('../src/minimap');
 for(const aspect of [.66,1.12,1.23,1.64])for(const az of [-1.4,-.645,0,.78,2.4])for(const pitch of [.53,1.05,1.51]){
  const frame=fitRelief(aspect);
  assert.ok(Math.abs(frame.x/frame.y-aspect)<1e-12);
  for(let i=0;i<96;i++){
   const [x,t]=boundary(i*Math.PI/48),z=t*.865;
   assert.ok(Math.abs(Math.cos(az)*x-Math.sin(az)*z)<=frame.x);
   const y=-(Math.sin(az)*x+Math.cos(az)*z)*Math.sin(pitch);
   assert.ok(Math.abs(y-frame.center)<=frame.y);
  }
 }
});
test('dragging the map never changes its projection scale, and opening uses uniform scale',()=>{
 const {fitRelief,entryTransform}=require('../src/minimap');
 assert.deepEqual(fitRelief(1.23),fitRelief(1.23,1));
 assert.equal(entryTransform({left:8,top:60,width:120,height:100},
  {left:20,top:100,width:400,height:300}),'translate(-152px,-140px) scale(0.3)');
});
test('relief exaggeration is halved without moving the datum',()=>{
 const {reliefHeight}=require('../src/minimap');
 assert.equal(reliefHeight(0),.037);
 assert.ok(Math.abs((reliefHeight(200)-reliefHeight(0))-.205)<1e-10);
});
test('expanded-camera magnification scales both projection axes equally',()=>{
 const {fitRelief}=require('../src/minimap');
 for(const a of [.45,1,1.65,2.4]){
  const standard=fitRelief(a),larger=fitRelief(a,1.48);
  assert.ok(Math.abs(standard.x/larger.x-1.48)<1e-10);
  assert.ok(Math.abs(standard.y/larger.y-1.48)<1e-10);
 }
});

test('the miniature train uses the route fraction and wraps at the loop seam',()=>{
 const {trackSegment}=require('../src/minimap');
 assert.deepEqual(trackSegment(.375,4),{from:1,to:2,t:.5});
 assert.deepEqual(trackSegment(.875,4),{from:3,to:0,t:.5});
 assert.deepEqual(trackSegment(-.125,4),trackSegment(.875,4));
 assert.deepEqual(trackSegment(1,4),trackSegment(0,4));
});

test('the compact map has no WebGL context and never redraws as the train moves',()=>{
 const {create}=require('../src/minimap');
 let paints=0,renders=0;
 const brush=new Proxy({fill(){paints++;}},{get(target,key){return target[key]??(()=>{});}});
 const preview={querySelector(){return {width:160,height:142,getContext(kind){assert.equal(kind,'2d');return brush;}}},addEventListener(){}};
 const noop=()=>{};
 const canvas={parentElement:{},addEventListener:noop};
 const THREE={Scene:class{},OrthographicCamera:class{},Raycaster:class{},Plane:class{},Vector2:class{},Vector3:class{},
  WebGLRenderer:class{constructor(){renders++;}}};
 const prior=[global.document,global.window];
 global.document={getElementById:id=>id==='map-preview'?preview:{addEventListener:noop},addEventListener:noop};
 global.window={matchMedia:()=>({matches:true}),addEventListener:noop};
 try{
  const map=create(canvas,{left:-20,right:20,front:-20,back:20},()=>1,()=>null,
   [{x:-2,y:1,z:0},{x:2,y:1,z:0}],[],noop,THREE);
  assert.ok(paints>0&&paints<2200);
  const once=paints;
  for(let i=0;i<100;i++)map.update(i,i/100,4+i,{cloud:.3},.65);
  assert.equal(paints,once);assert.equal(renders,0);
 }finally{[global.document,global.window]=prior;}
});
