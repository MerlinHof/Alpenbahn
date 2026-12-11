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
 // The train and mountain shadows stay crisp. Steam is translucent:
 // project its soft density onto the ground instead of punching a fixed
 // pixel pattern into the sun's depth map.
 const SHADOW_PUFFS=14;
 function shadowDensity(age,life,spread){
  return .50*smooth((spread-.047)/.24)*appearance(age,life).opacity;
 }
 function shadows(THREE){
  const clouds=Array.from({length:SHADOW_PUFFS},()=>new THREE.Vector4());
  const uniforms={steamClouds:{value:clouds},steamCount:{value:0},steamDensity:{value:new Float32Array(SHADOW_PUFFS)},
   steamDirection:{value:new THREE.Vector3(0,1,0)},steamAmount:{value:0},
   steamBounds:{value:new THREE.Vector4()}};
  let minX,minZ,maxX,maxZ;
  function enable(material){
   const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
   material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 steamGround;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     vec4 steamPoint=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       steamPoint=instanceMatrix*steamPoint;
     #endif
     steamGround=(modelMatrix*steamPoint).xyz;
     #include <project_vertex>`);
    shader.fragmentShader=`varying vec3 steamGround;
      uniform vec4 steamClouds[${SHADOW_PUFFS}],steamBounds;
      uniform int steamCount;uniform float steamAmount,steamDensity[${SHADOW_PUFFS}];uniform vec3 steamDirection;
    `+shader.fragmentShader.replace('#include <envmap_fragment>',`
     vec2 st=steamGround.xz-steamGround.y*steamDirection.xz/steamDirection.y;
     if(steamAmount>.001 && all(greaterThan(st,steamBounds.xy)) && all(lessThan(st,steamBounds.zw))){
      float density=0.;
      for(int i=0;i<${SHADOW_PUFFS};i++){
       if(i>=steamCount)break;
       vec4 puff=steamClouds[i];
       vec3 v=puff.xyz-steamGround;
       float ray=dot(v,steamDirection);
       vec3 offset=v-ray*steamDirection;
       float spread=1.-smoothstep(.10,.99,dot(offset,offset)/(puff.w*puff.w));
       density+=spread*steamDensity[i]*smoothstep(.03,.44,ray);
      }
      float smokeShade=(1.-exp(-density))*clamp(steamAmount*2.5,0.,1.);
      outgoingLight-=smokeShade*(reflectedLight.directDiffuse*.92+reflectedLight.indirectDiffuse*.28);
     }
     #include <envmap_fragment>`);
   };
   material.customProgramCacheKey=()=>key+':steam-density';
   return material;
  }
  function begin(sun,energy){
   const dir=uniforms.steamDirection.value;
   if(sun)dir.copy(sun);
   if(dir.y<.14){dir.y=.14;dir.normalize();}
   uniforms.steamAmount.value=energy??0;uniforms.steamCount.value=0;
   minX=minZ=Infinity;maxX=maxZ=-Infinity;
  }
  function add(center,radius,density){
   const i=uniforms.steamCount.value,d=uniforms.steamDirection.value;
   if(i>=SHADOW_PUFFS||uniforms.steamAmount.value<.001||density<.014)return;
   const r=radius*1.36;
   uniforms.steamDensity.value[i]=density;
   clouds[i].set(center.x,center.y,center.z,r);
   uniforms.steamCount.value=i+1;
   const x=center.x-center.y*d.x/d.y,z=center.z-center.y*d.z/d.y;
   const u=r*Math.hypot(1,d.x/d.y),v=r*Math.hypot(1,d.z/d.y);
   minX=Math.min(minX,x-u);maxX=Math.max(maxX,x+u);minZ=Math.min(minZ,z-v);maxZ=Math.max(maxZ,z+v);
   uniforms.steamBounds.value.set(minX,minZ,maxX,maxZ);
  }
  return {enable,begin,add};
 }
 function create(THREE,scene,tunnel,shadow){
  const puffs=Array.from({length:PUFF_CAPACITY},()=>({at:-Infinity,pos:new THREE.Vector3()}));
  const alpha=new THREE.InstancedBufferAttribute(new Float32Array(puffs.length),1).setUsage(THREE.DynamicDrawUsage);
  const white=new THREE.InstancedBufferAttribute(new Float32Array(puffs.length),1).setUsage(THREE.DynamicDrawUsage);
  const geometry=new THREE.IcosahedronGeometry(1,0);
  geometry.setAttribute('puffAlpha',alpha);geometry.setAttribute('puffWhite',white);
  const material=new THREE.MeshLambertMaterial({color:0xffffff,
   transparent:true,depthWrite:false,flatShading:true});
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float puffAlpha,puffWhite; varying float steamAlpha,steamWhite;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsteamAlpha=puffAlpha; steamWhite=puffWhite;');
   shader.fragmentShader='varying float steamAlpha,steamWhite;\n'+shader.fragmentShader
    .replace('#include <alphatest_fragment>','diffuseColor.a*=steamAlpha; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),steamWhite);\n#include <alphatest_fragment>');
  };
  const plume=new THREE.InstancedMesh(geometry,material,puffs.length);
  plume.count=0;plume.frustumCulled=false;plume.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(plume);
  const dummy=new THREE.Object3D(),chimney=new THREE.Vector3(),eye=new THREE.Vector3(),tint=new THREE.Color(),order=[];
  let next=0,write=0,serial=0,previousAngle=null,turn=0;
  const draw=(time,engine,speed,camera,angle,sun,energy)=>{
   shadow?.begin(sun,energy);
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
    order.push(p);
   }
   const liveShadows=order.filter(p=>time-p.at>.22&&time-p.at<p.life*.85);
   liveShadows.sort((a,b)=>a.at-b.at);
   const shadowCount=Math.min(SHADOW_PUFFS,liveShadows.length);
   const sampled=new Set();
   if(shadow)for(let k=0;k<shadowCount;k++)
    sampled.add(liveShadows[Math.floor((k+.5)*liveShadows.length/shadowCount)]);
   order.sort((a,b)=>eye.dot(b.pos)-eye.dot(a.pos));
   let drawn=0;
   for(const p of order){
    const age=time-p.at;
    const spread=expansion(age,p.size);
    dummy.position.set(p.pos.x+age*.47+Math.sin(p.phase+age*1.3)*age*.12,
     p.pos.y+age*p.lift+.61*Math.sqrt(age),p.pos.z-age*.25+Math.cos(p.phase)*age*.24);
    if(sampled.has(p))
     shadow.add(dummy.position,spread,shadowDensity(age,p.life,spread));
    dummy.rotation.set(p.phase+age*.43,p.phase*.69,p.phase*.36-age*.33);
    const stretch=Math.min(1,age/.35);
    dummy.scale.set(spread*(1+(p.width-1)*stretch),spread*(1.27+(p.cloud?-.49:-.23)*stretch),spread*(1+(.90-p.width)*stretch));dummy.updateMatrix();
    plume.setMatrixAt(drawn,dummy.matrix);
    plume.setColorAt(drawn,tint.setRGB(p.shade,p.shade*.992,p.shade*.98));
    const look=appearance(age,p.life);
    alpha.setX(drawn,look.opacity);white.setX(drawn,look.white);
    drawn++;
   }
   plume.count=drawn;
   if(drawn){plume.instanceMatrix.needsUpdate=true;plume.instanceColor.needsUpdate=true;alpha.needsUpdate=true;white.needsUpdate=true;}
  };
  draw.reset=()=>{for(const puff of puffs)puff.at=-Infinity;plume.count=0;next=0;previousAngle=null;turn=0;};
  return draw;
 }
 const api={create,shadows,shadowDensity,traits,expansion,appearance,PUFF_CAPACITY,MIN_INTERVAL,MAX_LIFE};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSteam=api;
})(globalThis);
