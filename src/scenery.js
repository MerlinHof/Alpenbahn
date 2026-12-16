(function(root){
 'use strict';
 // Rail heads stay at exactly the surveyed position. At distance, stop
 // submitting the underside, web and foot of each 12-sided steel section.
 function railIndex(THREE,shape){
  const vertices=shape.attributes.position.count;
  const indices=[];
  for(let i=0;i<vertices;i+=72)for(let k=0;k<6;k++)indices.push(i+k);
  return new THREE.Uint16BufferAttribute(indices,1);
 }
 // Lower bounds from the actual triangulation. For any common fraction
 // along all rays to a box, their cross section is another box. A ridge
 // above that entire slice hides every point, including the far corners.
 function relief(extent,nx,nz){
  const {left,right,front,back}=extent;
  const dx=nx/(right-left),dz=nz/(back-front);
  const floor=new Float64Array(nx*nz).fill(-Infinity);
  function buried(eye,box){
   const {min,max}=box;
   const distance=Math.max(Math.abs(min.x+max.x-2*eye.x),Math.abs(min.z+max.z-2*eye.z))*.5;
   // Reuse between camera moves of up to six metres. Round outwards and
   // allow for float32 world coordinates on top of the movement margin.
   for(let d=40;d<Math.min(distance*.88,840);d+=36){
    const t=d/distance,pad=6*(1-t)+.05;
    const top=eye.y+(max.y-eye.y)*t+pad;
    const x0=Math.floor((eye.x+(min.x-eye.x)*t-pad-left)*dx);
    const x1=Math.floor((eye.x+(max.x-eye.x)*t+pad-left)*dx);
    const z0=Math.floor((eye.z+(min.z-eye.z)*t-pad-front)*dz);
    const z1=Math.floor((eye.z+(max.z-eye.z)*t+pad-front)*dz);
    if(x0<0||x1>=nx||z0<0||z1>=nz)continue;
    let solid=true;
    for(let z=z0;solid&&z<=z1;z++)for(let x=x0;x<=x1;x++){
     if(floor[z*nx+x]<=top){solid=false;break;}
    }
    if(solid)return true;
   }
   return false;
  }
  return {floor,buried};
 }
 function create(THREE){
  const levels=[],ranges=[],tiles=[];
  const lastEye=new THREE.Vector3(Infinity,0,0),lastFocus=lastEye.clone();
  let terrain,reflective=false;
  function ground(extent,nx,nz){
   terrain=relief(extent,nx,nz);
   return terrain.floor;
  }
  function level(mesh,reach,change){
   if(mesh.isInstancedMesh)mesh.computeBoundingSphere();
   else if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
   const sphere=mesh.isInstancedMesh?mesh.boundingSphere:mesh.geometry.boundingSphere;
   levels.push({sphere,reach,change,near:null});
  }
  function rails(mesh){
   const shape=mesh.geometry,head=railIndex(THREE,shape);
   level(mesh,120,near=>shape.setIndex(near?null:head));
  }
  function local(mesh,reach){
   level(mesh,reach,near=>{mesh.visible=near;});
  }
  function architecture(mesh,retained){
   if(retained===mesh.count)return;
   const total=mesh.count;
   level(mesh,145,near=>{
    mesh.count=near?total:retained;
    mesh.visible=mesh.count>0;
   });
  }
  // Frozen world-space geometry needs no transform traversal. Keep actual
  // meshes as children so shadow passes, picking and reflection still work.
  function seal(scene){
   const cells=new Map();
   for(const mesh of scene.children.slice()){
    if(!mesh.isMesh||mesh.matrixWorldAutoUpdate||mesh.children.length||!mesh.frustumCulled)continue;
    if(mesh.isInstancedMesh){
     if(!mesh.boundingSphere)mesh.computeBoundingSphere();
    }else if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
    const sphere=(mesh.isInstancedMesh?mesh.boundingSphere:mesh.geometry.boundingSphere).clone().applyMatrix4(mesh.matrixWorld);
    if(!Number.isFinite(sphere.radius)||sphere.radius>160)continue;
    const {x,z}=sphere.center,key=Math.floor(x/96)*65536+Math.floor(z/96);
    let cell=cells.get(key);
    if(!cell){
     const group=new THREE.Group();
     group.matrixAutoUpdate=group.matrixWorldAutoUpdate=false;
     group.updateMatrixWorld=()=>{};
     scene.add(group);
     cell={group,bounds:new THREE.Sphere()};cells.set(key,cell);ranges.push(cell);
    }
    cell.bounds.union(sphere);cell.group.add(mesh);
    // Keep the full-detail bounds even if the instance count later drops.
    const box=new THREE.Box3().setFromObject(mesh);
    if(mesh.instanceMatrix?.usage===THREE.DynamicDrawUsage)box.expandByScalar(1);
    tiles.push({mesh,box,sphere});
   }
  }
  function update(camera,density,quality,focus,underground){
   const eye=camera.position;
   const bypass=!!quality.reflectWater||underground;
   if(lastEye.distanceToSquared(eye)>36||lastFocus.distanceToSquared(focus)>36||bypass!==reflective){
    reflective=bypass;lastEye.copy(eye);lastFocus.copy(focus);
    for(const {mesh,box,sphere} of tiles){
     // The longest outdoor light volume (High) fits inside this sphere.
     // Preserve offscreen casters, the mirror view and tunnel sightlines.
     const safe=285+sphere.radius;
     const hidden=!bypass&&focus.distanceToSquared(sphere.center)>safe*safe&&terrain.buried(eye,box);
     mesh.layers.set(hidden?31:0);
    }
   }
   const scale=quality.reflectWater?2:quality.pixels>1000000?1.4:1;
   for(const item of levels){
    const {sphere,reach,change}=item;
    const radius=sphere.radius+reach*scale+(item.near?18:0);
    const near=camera.position.distanceToSquared(sphere.center)<radius*radius||
     focus.distanceToSquared(sphere.center)<(sphere.radius+65)**2;
    if(near!==item.near){item.near=near;change(near);}
   }
   // Exp2 fog transmits less than 0.4% past this depth. Use view depth,
   // not radial distance, to keep the corners of wide screens intact.
   const m=camera.matrixWorldInverse.elements;
   const far=Math.min(camera.far,2.4/density);
   for(const {group,bounds} of ranges){
    const {x,y,z}=bounds.center;
    const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
    group.visible=quality.reflectWater||depth<far+bounds.radius+180;
   }
  }
  return {ground,rails,local,architecture,seal,update};
 }
 const api={create,railIndex,relief};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnScenery=api;
})(globalThis);
