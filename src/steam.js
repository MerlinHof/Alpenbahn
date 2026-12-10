(function(root){
 'use strict';
 const TAU=2*Math.PI, CHUFFS=4;
 const wrap=a=>((a%TAU)+TAU)%TAU;
 function traits(sequence,motion){
  let bits=Math.imul(sequence+12345,0x9e3779b9);
  const pick=()=>{bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;return (bits>>>0)/4294967296;};
  const r=pick(), cloud=sequence%11===5||r>.90;
  return {size:cloud?.92+.37*pick():r<.28?.21+.10*pick():.43+.32*pick(),
   life:(cloud?3.5:2.5)+.52*pick(), phase:pick()*TAU,
   lift:.51+.54*pick()+motion*.24, width:.77+.43*pick(), shade:.87+.13*pick(), cloud};
 }
 function expansion(age,size){
  // Neck stays narrow at the lip; the shape expands only after climbing.
  const bloom=Math.max(0,age-.095);
  return .047+(size-.047)*(1-Math.exp(-bloom*1.52));
 }
 function create(THREE,scene,tunnel){
  const puffs=Array.from({length:44},()=>({at:-Infinity,pos:new THREE.Vector3()}));
  const alpha=new THREE.InstancedBufferAttribute(new Float32Array(puffs.length),1).setUsage(THREE.DynamicDrawUsage);
  const geometry=new THREE.IcosahedronGeometry(1,0);geometry.setAttribute('puffAlpha',alpha);
  const material=new THREE.MeshLambertMaterial({color:0xf4eee2,emissive:0xa09282,emissiveIntensity:.31,
   transparent:true,depthWrite:false,flatShading:true});
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float puffAlpha; varying float steamAlpha;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsteamAlpha=puffAlpha;');
   shader.fragmentShader='varying float steamAlpha;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>','diffuseColor.a*=steamAlpha;\n#include <alphatest_fragment>');
  };
  const plume=new THREE.InstancedMesh(geometry,material,puffs.length);
  plume.count=0;plume.frustumCulled=false;plume.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(plume);
  const dummy=new THREE.Object3D(),chimney=new THREE.Vector3(),eye=new THREE.Vector3(),tint=new THREE.Color(),order=[];
  let next=0,write=0,serial=0,previousAngle=null,turn=0;
  return (time,engine,speed,camera,angle)=>{
   // The exhaust answers the cylinders, not a metronome. At a stop, the
   // fire still makes the occasional smaller plume through the blower.
   const before=Math.floor(turn*CHUFFS/TAU);
   if(previousAngle!==null)turn=(turn+wrap(previousAngle-angle))%TAU;
   previousAngle=angle;
   const chuff=before!==Math.floor(turn*CHUFFS/TAU);
   if(time>=next&&(chuff||speed<.64)){
    const motion=Math.min(1,speed/9);
    chimney.set(0,2.685,1.79);engine.localToWorld(chimney);
    if(!tunnel.inside(chimney)){
     const p=puffs[write];Object.assign(p,traits(serial++,motion),{at:time});p.pos.copy(chimney);
     write=(write+1)%puffs.length;
    }
    next=time+(speed<.64?.43:.063);
   }
   camera.getWorldDirection(eye);
   order.length=0;
   for(const p of puffs){
    if(!Number.isFinite(p.at)||time-p.at>=p.life)continue;
    order.push(p);
   }
   order.sort((a,b)=>eye.dot(b.pos)-eye.dot(a.pos));
   let drawn=0;
   for(const p of order){
    const age=time-p.at,life=age/p.life;
    const spread=expansion(age,p.size);
    dummy.position.set(p.pos.x+age*.47+Math.sin(p.phase+age*1.3)*age*.12,
     p.pos.y+age*p.lift+.61*Math.sqrt(age),p.pos.z-age*.25+Math.cos(p.phase)*age*.24);
    dummy.rotation.set(p.phase+age*.43,p.phase*.69,p.phase*.36-age*.33);
    const stretch=Math.min(1,age/.35);
    dummy.scale.set(spread*(1+(p.width-1)*stretch),spread*(1.27+(p.cloud?-.49:-.23)*stretch),spread*(1+(.90-p.width)*stretch));dummy.updateMatrix();
    plume.setMatrixAt(drawn,dummy.matrix);
    plume.setColorAt(drawn,tint.setRGB(p.shade,p.shade*.992,p.shade*.98));
    alpha.setX(drawn,Math.min(1,age*18)*Math.pow(1-life,1.37)*(p.cloud?.60:.74));
    drawn++;
   }
   plume.count=drawn;
   if(drawn){plume.instanceMatrix.needsUpdate=true;plume.instanceColor.needsUpdate=true;alpha.needsUpdate=true;}
  };
 }
 const api={create,traits,expansion};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSteam=api;
})(globalThis);
