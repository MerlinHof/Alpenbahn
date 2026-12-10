(function(root){
 'use strict';
 function create(THREE,scene,tunnel){
  const puffs=Array.from({length:28},()=>null);
  const material=new THREE.MeshLambertMaterial({color:0xe9e3d6,emissive:0x756f63,emissiveIntensity:.24,transparent:true,opacity:.58,depthWrite:false,flatShading:true});
  const plume=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),material,puffs.length);
  plume.count=0;plume.frustumCulled=false;plume.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(plume);
  const dummy=new THREE.Object3D(),chimney=new THREE.Vector3(),eye=new THREE.Vector3(),order=[];
  let next=0,write=0,serial=0;
  return (time,engine,speed,camera)=>{
   if(time>=next){
    chimney.set(0,2.77,1.79);engine.localToWorld(chimney);
    const interval=.18-.095*Math.min(1,speed/10);
    if(!tunnel.inside(chimney)){
     puffs[write]={at:time,pos:chimney.clone(),size:.13+.09*Math.min(1,speed/10),phase:serial++*2.399963};
     write=(write+1)%puffs.length;
    }
    next=time+interval;
   }
   camera.getWorldDirection(eye);
   order.length=0;
   for(const p of puffs){
    if(!p||time-p.at>=2.2)continue;
    order.push(p);
   }
   order.sort((a,b)=>eye.dot(b.pos)-eye.dot(a.pos));
   let drawn=0;
   for(const {at,pos,size,phase} of order){
    const age=time-at,life=age/2.2;
    const spread=(size+age*.24)*Math.min(1,age*18)*Math.sqrt(1-life);
    dummy.position.set(pos.x+age*.32+Math.sin(phase+age)*age*.12,
     pos.y+age*.77+.40*Math.sqrt(age),pos.z-age*.20+Math.cos(phase)*age*.18);
    dummy.rotation.set(phase+age*.43,phase*.69,phase*.36-age*.33);
    dummy.scale.set(spread,spread*.94,spread*.84);dummy.updateMatrix();
    plume.setMatrixAt(drawn++,dummy.matrix);
   }
   plume.count=drawn;
   if(drawn)plume.instanceMatrix.needsUpdate=true;
  };
 }
 root.AlpenbahnSteam={create};
})(globalThis);
