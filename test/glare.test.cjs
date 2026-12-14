const {test}=require('node:test');
const assert=require('node:assert/strict');
const {response}=require('../src/glare.js');
test('headlight halo is softer and remains visible at oblique angles',()=>{
 const head=response('head',1,12,1);
 assert.ok(head.opacity>.35&&head.opacity<.49&&head.size>1);
 assert.ok(response('head',-.2,12,1).opacity>.18);
 assert.equal(response('head',1,12,0).opacity,0);
 assert.ok(response('head',1,86,1).opacity<head.opacity);
});
test('fog spreads the halo without increasing raw glare intensity',()=>{
 const clear=response('head',1,12,1),fog=response('head',1,12,1,{fog:1});
 assert.ok(fog.size>clear.size);
 assert.equal(fog.opacity,clear.opacity);
});
test('all major fixtures have a visible halo at an ordinary viewing angle',()=>{
 for(const kind of ['strip','house','lantern','platform','downlight']){
  const live=response(kind,.18,12,1),off=response(kind,.18,12,0);
  assert.ok(live.opacity>.17&&live.size>(kind==='strip'?.25:.60),kind);
  assert.equal(off.opacity,0,kind);
 }
});
test('global halo gain is thirty percent lower',()=>{
 const {HALO_GAIN}=require('../src/glare');
 assert.equal(HALO_GAIN,2.5*.70);
});
test('a moving carriage blocks hidden exterior lamps, but keeps real window apertures',()=>{
 const THREE=require('../vendor/three.min.js'),{createOcclusion}=require('../src/glare');
 const {shell,stock}=require('../src/interior');
 const {w,d,windows}=stock[3];
 const wall=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(shell(w,d,windows),3)));
 const car=new THREE.Group(),occ=createOcclusion(THREE);
 car.add(wall);occ.add(car,[wall],true);car.remove(wall);
 car.position.set(6,1,7);car.rotation.y=.73;occ.refresh();
 const ray=(y,z)=>{
  const from=car.localToWorld(new THREE.Vector3(0,y,z)),to=car.localToWorld(new THREE.Vector3(4,y,z));
  return occ.blocked(from,to);
 };
 assert.equal(ray(1.40,windows[1]),false);
 assert.equal(ray(.64,windows[1]),true);
 assert.equal(ray(1.40,0),true);
 assert.equal(ray(1.96,windows[1]),true);
});
test('a scaled house wall blocks both sides, but leaves an open window',()=>{
 const THREE=require('../vendor/three.min.js'),{createOcclusion}=require('../src/glare');
 const room=new THREE.Group(),geo=new THREE.BoxGeometry(),occ=createOcclusion(THREE);
 const wall=(y,h)=>{
  const m=new THREE.Mesh(geo);m.position.set(1,y,0);m.scale.set(.12,h,5);room.add(m);return m;
 };
 const floor=wall(.5,1),lintel=wall(1.8,.6);
 room.position.set(-4,3,7);room.rotation.y=.57;room.scale.setScalar(1.47);
 occ.add(room,[floor,lintel]);room.clear();
 const local=(x,y)=>room.localToWorld(new THREE.Vector3(x,y,0));
 for(const y of [.7,1.7]) {
  assert.equal(occ.blocked(local(0,y),local(3,y)),true);
  assert.equal(occ.blocked(local(3,y),local(0,y)),true);
 }
 assert.equal(occ.blocked(local(0,1.25),local(3,1.25)),false);
 assert.equal(occ.blocked(local(0,.7),local(.5,.7)),false);
});
test('the wall index includes the full footprint across positive and negative cell boundaries',()=>{
 const THREE=require('../vendor/three.min.js'),{createOcclusion}=require('../src/glare');
 const staticBuilding=new THREE.Group(),occ=createOcclusion(THREE);
 const wall=new THREE.Mesh(new THREE.BoxGeometry(9,4,.2));staticBuilding.add(wall);
 staticBuilding.position.set(-15,0,16);occ.add(staticBuilding,[wall]);
 const point=(x,y,z)=>new THREE.Vector3(x,y,z);
 assert.equal(occ.blocked(point(-19,0,8),point(-19,0,27)),true);
 assert.equal(occ.blocked(point(-11,0,8),point(-11,0,27)),true);
 assert.equal(occ.blocked(point(-21,0,8),point(-21,0,27)),false);
 assert.equal(occ.blocked(point(-19,0,27),point(-19,0,18)),false);
});
test('the per-view lamp index keeps visible moving and static lamps, hides blocked sources, and clears at dawn',()=>{
 const THREE=require('../vendor/three.min.js'),{create}=require('../src/glare');
 const canvas={getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})};
 const previous=global.document;
 try{
  global.document={createElement:()=>canvas};
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(49,1.8,.1,1200);
  camera.lookAt(0,0,-1);camera.updateMatrixWorld();
  const g=create(THREE,scene,camera);
  const lamp=(x,z,kind)=>{
   const p=new THREE.Group();p.position.set(x,0,z);scene.add(p);g.add(p,[0,0,0],null,0xffd68c,kind);return p;
  };
  lamp(3,-18,'platform');lamp(-3,-18,'house');lamp(0,-500,'platform');const head=lamp(0,-29,'head');
  const visible=()=>scene.children.filter(m=>m.isSprite&&m.visible);
  const blockers=[];
  const blocked=(_eye,p)=>{blockers.push(p.x);return p.x>2;};
  g.update(1,1,1,{},true,null,blocked);
  assert.equal(visible().length,4);
  assert.deepEqual(blockers.sort((a,b)=>a-b),[-3,0,3]);
  head.position.x=-6;g.update(1,1,1,{},true,null,blocked);
  assert.ok(visible().some(m=>m.position.x< -5));
  g.update(0,0,0,{},true,null,()=>assert.fail('unlit scene must not do occlusion work'));
  assert.equal(visible().length,0);
 }finally{if(previous===undefined)delete global.document;else global.document=previous;}
});
