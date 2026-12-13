(function(root){
 'use strict';
 const TAU=2*Math.PI, CHUFFS=4, LIFE_SCALE=2, MIN_INTERVAL=.063;
 const MAX_LIFE=(3.5+.52)*LIFE_SCALE;
 const PUFF_CAPACITY=Math.ceil(MAX_LIFE/MIN_INTERVAL)+2;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const wrap=a=>((a%TAU)+TAU)%TAU;
 function traits(sequence,motion){
  let bits=Math.imul(sequence+12345,0x9e3779b9);
  const pick=()=>{bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;return (bits>>>0)/4294967296;};
  const r=pick(), cloud=sequence%11===5||r>.90;
  return {size:cloud?.92+.37*pick():r<.28?.21+.10*pick():.43+.32*pick(),
   life:((cloud?3.5:2.5)+.52*pick())*LIFE_SCALE, phase:pick()*TAU,
   lift:.51+.54*pick()+motion*.24, width:.77+.43*pick(), shade:.87+.13*pick(), cloud};
 }
 function expansion(age,size){
  // Neck stays narrow at the lip; the shape expands only after climbing.
  const bloom=Math.max(0,age/LIFE_SCALE-.095);
  return .047+(size-.047)*(1-Math.exp(-bloom*1.52));
 }
 function appearance(age,duration){
  const progress=age/duration;
  // Newly condensed steam is solid white. As it disperses, let the
  // lighting pick out the facets before the cloud fades away.
  return {opacity:1-smooth((progress-.06)/.94), white:1-smooth((progress-.06)/.28)};
 }
 // Use ordinary depth casters, with opacity deciding coverage of shadow
 // texels, not replacing their depth. Discarded fragments leave solid
 // casters intact. Stable per-puff seeds also let overlapping fades combine.
 function steamShadowMaterial(THREE,point=false){
  const m=point?new THREE.MeshDistanceMaterial():
   new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  m.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float puffAlpha,puffSeed; varying vec2 abSteamCoverage;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nabSteamCoverage=vec2(puffAlpha,puffSeed);');
   shader.fragmentShader='varying vec2 abSteamCoverage;\n'+
    shader.fragmentShader.replace('#include <alphatest_fragment>',`
     #include <alphatest_fragment>
     if(abSteamCoverage.x<=0.)discard;
     if(abSteamCoverage.x<1.){
      // A stable, high-frequency pattern averaged by regular PCF. No
      // temporal noise, visible screen-space stipple, or ordered grid.
      vec2 texel=floor(gl_FragCoord.xy)+vec2(abSteamCoverage.y,abSteamCoverage.y*.619);
      float threshold=fract(52.9829189*fract(dot(texel,vec2(.06711056,.00583715))));
      if(threshold>=abSteamCoverage.x)discard;
     }
    `);
  };
  m.customProgramCacheKey=()=> 'alpenbahn-steam-depth-coverage';
  return m;
 }
 function create(THREE,scene,tunnel){
  const puffs=Array.from({length:PUFF_CAPACITY},()=>({at:-Infinity,pos:new THREE.Vector3()}));
  const alpha=new THREE.InstancedBufferAttribute(new Float32Array(puffs.length),1).setUsage(THREE.DynamicDrawUsage);
  const seed=new THREE.InstancedBufferAttribute(new Float32Array(puffs.length),1).setUsage(THREE.DynamicDrawUsage);
  const white=new THREE.InstancedBufferAttribute(new Float32Array(puffs.length),1).setUsage(THREE.DynamicDrawUsage);
  const geometry=new THREE.IcosahedronGeometry(1,0);
  geometry.setAttribute('puffAlpha',alpha);geometry.setAttribute('puffSeed',seed);geometry.setAttribute('puffWhite',white);
  const material=new THREE.MeshLambertMaterial({color:0xffffff,
   transparent:true,depthWrite:false,flatShading:true});
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float puffAlpha,puffWhite; varying float steamAlpha,steamWhite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsteamAlpha=puffAlpha; steamWhite=puffWhite;');
   shader.fragmentShader='varying float steamAlpha,steamWhite;\n'+shader.fragmentShader
    .replace('#include <alphatest_fragment>','diffuseColor.a*=steamAlpha; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),steamWhite);\n#include <alphatest_fragment>');
  };
  const plume=new THREE.InstancedMesh(geometry,material,puffs.length);
  plume.count=0;plume.frustumCulled=false;plume.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  plume.castShadow=true;
  material.shadowSide=THREE.FrontSide;
  plume.customDepthMaterial=steamShadowMaterial(THREE);
  plume.customDistanceMaterial=steamShadowMaterial(THREE,true);
  scene.add(plume);
  const dummy=new THREE.Object3D(),chimney=new THREE.Vector3(),eye=new THREE.Vector3(),tint=new THREE.Color(),order=[];
  let next=0,write=0,serial=0,previousAngle=null,turn=0;
  const draw=(time,engine,speed,camera,angle)=>{
   // The exhaust answers the cylinders, not a metronome. At a stop, the
   // fire still makes the occasional smaller plume through the blower.
   const before=Math.floor(turn*CHUFFS/TAU);
   if(previousAngle!==null)turn=(turn+wrap(angle-previousAngle))%TAU;
   previousAngle=angle;
   const chuff=before!==Math.floor(turn*CHUFFS/TAU);
   if(time>=next&&(chuff||speed<.64)){
    const motion=Math.min(1,speed/9);
    chimney.set(0,2.685,1.79);engine.localToWorld(chimney);
    if(!tunnel.inside(chimney)){
     const p=puffs[write];Object.assign(p,traits(serial++,motion),{at:time});p.pos.copy(chimney);
     write=(write+1)%puffs.length;
    }
    next=time+(speed<.64?.43:MIN_INTERVAL);
   }
   camera.getWorldDirection(eye);
   order.length=0;
   for(const p of puffs){
    if(!Number.isFinite(p.at)||time-p.at>=p.life)continue;
    p.depth=eye.dot(p.pos);order.push(p);
   }
   order.sort((a,b)=>b.depth-a.depth);
   let drawn=0;
   for(const p of order){
    const age=time-p.at;
    const spread=expansion(age,p.size);
    dummy.position.set(p.pos.x+age*.47+Math.sin(p.phase+age*1.3)*age*.12,
     p.pos.y+age*p.lift+.61*Math.sqrt(age),p.pos.z-age*.25+Math.cos(p.phase)*age*.24);
    dummy.rotation.set(p.phase+age*.43,p.phase*.69,p.phase*.36-age*.33);
    const look=appearance(age,p.life), stretch=Math.min(1,age/.35);
    const dissolve=1-smooth((age/p.life-.63)/.37)*.48;
    dummy.scale.set(spread*dissolve*(1+(p.width-1)*stretch),spread*dissolve*(1.27+(p.cloud?-.49:-.23)*stretch),spread*dissolve*(1+(.90-p.width)*stretch));dummy.updateMatrix();
    plume.setMatrixAt(drawn,dummy.matrix);
    plume.setColorAt(drawn,tint.setRGB(p.shade,p.shade*.992,p.shade*.98));
    alpha.setX(drawn,look.opacity);seed.setX(drawn,p.phase*313.37);white.setX(drawn,look.white);
    drawn++;
   }
   plume.count=drawn;
   if(drawn){plume.instanceMatrix.needsUpdate=true;plume.instanceColor.needsUpdate=true;alpha.needsUpdate=true;seed.needsUpdate=true;white.needsUpdate=true;}
  };
  draw.reset=()=>{for(const puff of puffs)puff.at=-Infinity;plume.count=0;next=0;previousAngle=null;turn=0;};
  return draw;
 }
 const api={create,steamShadowMaterial,traits,expansion,appearance,PUFF_CAPACITY,MIN_INTERVAL,MAX_LIFE};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSteam=api;
})(globalThis);
