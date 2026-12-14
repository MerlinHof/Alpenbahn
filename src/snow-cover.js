(function(root){
 'use strict';
 const BUILD_SECONDS=158, MELT_SECONDS=405;
 const DAY_SECONDS=(typeof module==='object'?require('./solar'):root.AlpenbahnSolar).DAY_SECONDS;
 const HOLD_SECONDS=DAY_SECONDS/2;
 const clamp=x=>Math.max(0,Math.min(1,x));
 function advance(cover,dt,air,elevation,hold=false){
  const snow=clamp(air.snow??0),rain=clamp(air.rain??0),cloud=clamp(air.cloud??0);
  const sun=clamp((elevation+2)/46)*(1-cloud*.83);
  // A full snowfall blankets the valley in minutes. Clear skies do not
  // reset the cover: sun and rain both speed up a much longer thaw.
  return clamp(cover+Math.max(0,dt)*(snow/BUILD_SECONDS-
   (hold?0:(1-snow)*(.33+.67*sun+.72*rain)/MELT_SECONDS)));
 }
 function create(){
  const snowCover={value:0};
  const roofs=new Map();
  const patched=new WeakSet();
  let time=null,groundHold=0;
  function collect(material,{amount=1,slope=.3,grain=.8,layer='land',vehicle=0,geometric=false}={}){
   if(patched.has(material))return material;
   patched.add(material);
   const roof=layer==='train';
   if(roof&&!roofs.has(vehicle))roofs.set(vehicle,{value:0});
   const old=material.onBeforeCompile,key=material.customProgramCacheKey();
   material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    shader.uniforms.snowCover=roof?roofs.get(vehicle):snowCover;
    shader.uniforms.snowSeed={value:roof?vehicle*23.731:0};
    shader.vertexShader='varying vec3 snowWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     vec4 snowPoint=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       snowPoint=instanceMatrix*snowPoint;
     #endif
     snowWorld=${roof?'snowPoint.xyz':'(modelMatrix*snowPoint).xyz'};
     #include <project_vertex>`);
    shader.fragmentShader=`varying vec3 snowWorld; uniform float snowCover,snowSeed;
     float abSnowHash(vec2 p){
      vec3 k=fract(vec3(p.xyx)*.1031);
      k+=dot(k,k.yzx+33.33);
      return fract((k.x+k.y)*k.z);
     }
     float abSnowNoise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(abSnowHash(i),abSnowHash(i+vec2(1.,0.)),f.x),
       mix(abSnowHash(i+vec2(0.,1.)),abSnowHash(i+1.),f.x),f.y);
     }
    `+shader.fragmentShader.replace('#include <lights_fragment_begin>',`
     if(snowCover>.001){
      float slopeUp=dot(${geometric?'nonPerturbedNormal':'normal'},vec3(viewMatrix[1]));
      float settle=smoothstep(${slope.toFixed(3)},${Math.min(1,slope+.36).toFixed(3)},slopeUp);
      vec2 snowXZ=snowWorld.xz*${roof?'5.8':'1.'}+vec2(snowSeed,-snowSeed*.63);
      vec2 warp=vec2(abSnowNoise(snowXZ*.085+19.),abSnowNoise(snowXZ*.079-7.))-.5;
      vec2 driftPoint=snowXZ+warp*8.;
      float drift=.57*abSnowNoise(driftPoint*.14)+.30*abSnowNoise(driftPoint*.43+4.)+.13*abSnowNoise(snowXZ*1.1-9.);
      drift=mix(.5,drift,${grain.toFixed(3)});
      float depth=snowCover*1.34${roof?'':'+.09*clamp(snowWorld.y/100.,0.,1.)'};
      float frost=settle*smoothstep(drift*.71+.02,drift*.71+.24,depth)*${amount.toFixed(3)};
      // Change the underlying paper surface before lighting. The snow
      // still receives the game's sunlight, shadows, fog and warm lamps.
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.895,.921,.938)*( .96+drift*.04),frost);
      material.diffuseColor=diffuseColor.rgb;
     }
     #include <lights_fragment_begin>`);
   };
   material.customProgramCacheKey=()=>key+`:snow:${amount}:${slope}:${grain}:${layer}:${geometric}`;
   material.needsUpdate=true;
   return material;
  }
  return {collect,update(elapsed,air,elevation,sheltered=false){
   if(time!==null){
    const dt=Math.max(0,Math.min(1,elapsed-time));
    if((air.snow??0)>.015){
     groundHold=HOLD_SECONDS;
     snowCover.value=advance(snowCover.value,dt,air,elevation,true);
    }else{
     const thaw=Math.max(0,dt-groundHold);
     groundHold=Math.max(0,groundHold-dt);
     if(thaw>0)snowCover.value=advance(snowCover.value,thaw,{...air,snow:0},elevation);
    }
    // Snow sticks to the vehicle, independently of the ground it passes.
    for(const [vehicle,cover] of roofs){
     const underCover=typeof sheltered==='function'?sheltered(vehicle):sheltered;
     const exposure=underCover?{}:air;
     const rate=exposure.snow>0?(vehicle===0?1.02:1.09+(vehicle%3)*.10):(vehicle===0?1.43:1.05+(vehicle%4)*.085);
     cover.value=advance(cover.value,dt*rate,exposure,underCover?-12:elevation);
    }
   }
   time=elapsed;
   return snowCover.value;
  }};
 }
 const api={create,advance,BUILD_SECONDS,MELT_SECONDS,HOLD_SECONDS};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSnowCover=api;
})(globalThis);
