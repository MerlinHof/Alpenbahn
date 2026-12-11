(function(root){
 'use strict';
 const BUILD_SECONDS=158, MELT_SECONDS=279;
 const clamp=x=>Math.max(0,Math.min(1,x));
 function advance(cover,dt,air,elevation){
  const snow=clamp(air.snow??0),rain=clamp(air.rain??0),cloud=clamp(air.cloud??0);
  const sun=clamp((elevation+2)/46)*(1-cloud*.83);
  // A full snowfall blankets the valley in minutes. Clear skies do not
  // reset the cover: sun and rain both speed up a much longer thaw.
  return clamp(cover+Math.max(0,dt)*(snow/BUILD_SECONDS-
   (1-snow)*(.33+.67*sun+.72*rain)/MELT_SECONDS));
 }
 function create(){
  const snowCover={value:0};
  const roofCover={value:0};
  const patched=new WeakSet();
  let time=null;
  function collect(material,{amount=1,slope=.3,grain=.8,layer='land'}={}){
   if(patched.has(material))return material;
   patched.add(material);
   const old=material.onBeforeCompile,key=material.customProgramCacheKey();
   material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    const roof=layer==='train';
    shader.uniforms.snowCover=roof?roofCover:snowCover;
    shader.vertexShader='varying vec3 snowWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     vec4 snowPoint=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       snowPoint=instanceMatrix*snowPoint;
     #endif
     snowWorld=${roof?'snowPoint.xyz':'(modelMatrix*snowPoint).xyz'};
     #include <project_vertex>`);
    shader.fragmentShader='varying vec3 snowWorld; uniform float snowCover;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',`
     if(snowCover>.001){
      float slopeUp=dot(normal,vec3(viewMatrix[1]));
      float settle=smoothstep(${slope.toFixed(3)},${Math.min(1,slope+.36).toFixed(3)},slopeUp);
      vec2 snowXZ=snowWorld.xz*${roof?'5.8':'1.'};
      float drift=.5+.24*sin(dot(snowXZ,vec2(.34,.18)))+.16*sin(dot(snowXZ,vec2(.73,-.51)))+.10*sin(dot(snowXZ,vec2(1.16,.93)));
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
   material.customProgramCacheKey=()=>key+`:snow:${amount}:${slope}:${grain}:${layer}`;
   material.needsUpdate=true;
   return material;
  }
  return {collect,update(elapsed,air,elevation,trainSheltered=false){
   if(time!==null){
    const dt=Math.min(1,elapsed-time);
    snowCover.value=advance(snowCover.value,dt,air,elevation);
    // Snow sticks to the vehicle, independently of the ground it passes.
    const exposure=trainSheltered?{}:air;
    roofCover.value=advance(roofCover.value,dt*(exposure.snow>0?1.18:1.55),exposure,trainSheltered?-12:elevation);
   }
   time=elapsed;
   return snowCover.value;
  }};
 }
 const api={create,advance,BUILD_SECONDS,MELT_SECONDS};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSnowCover=api;
})(globalThis);
