const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildings}=require('../src/village');
test('the village has six distinct typologies with realistic dimensions and materials',()=>{
 assert.equal(new Set(buildings.map(b=>b.name)).size,6);
 assert.deepEqual(new Set(buildings.map(b=>b.skin)),new Set(['clapboard','planks','logs','timber']));
 assert.ok(buildings.some(b=>b.h<2&&b.d<3.2));
 assert.ok(buildings.some(b=>b.h>2.4&&b.d>4.2));
 assert.ok(buildings.every(b=>b.h>1.61&&b.w>2&&b.pitch>.26&&b.pitch<.75));
});
test('the six house types generate lit, open-sided rooms on flat terrain',()=>{
 const THREE=require('../vendor/three.min.js');global.AlpenbahnEnclosure=require('../src/enclosure');
 const {create}=require('../src/village');
 const scene=new THREE.Scene(),basic=new THREE.BoxGeometry(1,1,1);
 const geometry=(positions)=>{
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  return geo;
 };
 const register=[];
 const lakes=[];
 const village=create({THREE,scene,height:()=>4,terrain:{waterAt:()=>null},lakes,
  dtrack:()=>100,platformSite:()=>false,stops:[],length:10,loc:()=>{},
  mat:color=>new THREE.MeshLambertMaterial({color}),geometry,
  box(parent,material,x,y,z,w,h,d){
   const mesh=new THREE.Mesh(basic,material);
   mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
  },
  batch(){},snow:{collect(material){return material;}},registerHouse:(g,p)=>register.push({g,...p})
 });
 assert.equal(new Set(village.houses.map(h=>h.kind)).size,6);
 assert.equal(register.length,village.houses.length);
 const direction=new THREE.Vector3(-1,0,0);
 const ray=new THREE.Raycaster();
 for(const house of village.houses.slice(0,6)){
  const {g,w}=house,{centers,half,bottom,top}=register.find(r=>r.g===g);
  assert.ok(house.yardPaths.every(point=>point.length===2&&point.every(Number.isFinite)));
  const from=g.localToWorld(new THREE.Vector3(w/2+.24,(bottom+top)/2,centers[0]-half*.64));
  ray.set(from,direction.clone().applyQuaternion(g.quaternion));ray.far=.36*g.scale.x;
  assert.equal(ray.intersectObject(g,true).length,0,'the side opening remains clear');
 }
 delete global.AlpenbahnEnclosure;
});
