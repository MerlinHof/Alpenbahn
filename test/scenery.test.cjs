const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const {create,relief,railIndex}=require('../src/scenery');
const {installShadowEdge,profile}=require('../src/performance');

test('a continuous ridge hides a box but a notch, tunnel or visible summit keeps it',()=>{
 const terrain=relief({left:0,right:600,front:0,back:60},100,10);
 const eye=new T.Vector3(10,4,30);
 const box=new T.Box3(new T.Vector3(510,0,20),new T.Vector3(530,10,40));
 for(let z=0;z<10;z++)terrain.floor.fill(21,z*100+10,z*100+40);
 assert.ok(terrain.buried(eye,box));
 box.max.y=200;
 assert.ok(!terrain.buried(eye,box));
 box.max.y=10;
 terrain.floor.fill(-Infinity,500,600);
 assert.ok(!terrain.buried(eye,box));
});
test('both rail heads retain their six vertices per section, including the last partial batch',()=>{
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(2*3*72*3),3));
 const head=railIndex(T,geo);
 assert.equal(head.count,36);
 for(let i=0;i<36;i++)assert.equal(head.getX(i),Math.floor(i/6)*72+i%6);
});
test('zooming back restores trim and the entire rail profile without rebuilding buffers',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),s=create(T);
 s.ground({left:-600,right:600,front:-600,back:600},200,200);
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4);
 const rail=new T.Mesh(new T.BufferGeometry(),mesh.material);
 rail.geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(72*3),3));
 scene.add(mesh,rail);
 for(const m of [mesh,rail])m.matrixWorldAutoUpdate=m.matrixAutoUpdate=false;
 s.architecture(mesh,1);s.rails(rail);s.seal(scene);
 const update=z=>{
  camera.position.z=z;camera.updateMatrixWorld();
  s.update(camera,.002,profile('medium'),camera.position,false);
 };
 update(300);const index=rail.geometry.index;
 assert.equal(mesh.count,1);assert.equal(index.count,6);
 update(20);assert.equal(mesh.count,4);assert.equal(rail.geometry.index,null);
 update(300);assert.equal(rail.geometry.index,index);
});
test('sun fade patches only directional shadow samples once',()=>{
 const chunks={lights_fragment_begin:T.ShaderChunk.lights_fragment_begin};
 const spots=s=>s.split('\n').filter(l=>l.includes('spotShadowMap'));
 const original=spots(chunks.lights_fragment_begin);
 assert.ok(installShadowEdge(chunks));
 assert.match(chunks.lights_fragment_begin,/mix\(getShadow\( directionalShadowMap/);
 assert.deepEqual(spots(chunks.lights_fragment_begin),original);
 assert.equal(installShadowEdge(chunks),false);
 assert.equal(installShadowEdge({lights_fragment_begin:'unrecognized'}),false);
});
test('postcard requests coalesce and a failed canvas readback can be retried',()=>{
 require('../src/graphics');
 let click,attempts=0;
 const button={addEventListener(_,f){click=f;}};
 const canvas={toBlob(f){attempts++;f(null);}};
 global.document={addEventListener(){}};
 try{
  const save=AlpenbahnGraphics.postcard(button,canvas,{textContent:'09:10'});
  save();assert.equal(attempts,0);
  click();click();save();save();assert.equal(attempts,1);
  click();save();assert.equal(attempts,2);
 }finally{delete global.document;}
});
