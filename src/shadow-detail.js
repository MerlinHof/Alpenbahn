(function(root){
 'use strict';
 function plan(quality,inside=false){
  if(inside)return {near:15,nearSize:quality.cabinSunSize,far:0,farSize:0};
  const radius=quality.sunRange;
  // Spend most of the resolution on the ride, not empty kilometres.
  // The wide map retains the existing mountain-shadow footprint.
  return {near:radius*.34,nearSize:Math.min(4096,quality.sunSize),
   far:radius,farSize:Math.max(512,quality.sunSize/2)};
 }
 function install(THREE){
  const chunks=THREE.ShaderChunk,raw=chunks.lights_fragment_begin;
  const line='directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
  // Slot 0 lights the scene and has the detail map. Slot 1 is a black
  // directional light used only to provide the wide map to Three.js.
  chunks.lights_fragment_begin=raw.replace(line,`
   #if ( UNROLLED_LOOP_INDEX == 0 ) && NUM_DIR_LIGHT_SHADOWS == 2
    if(directLight.visible && receiveShadow){
     vec3 nearUV=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
     vec3 edge=min(nearUV,1.-nearUV);
     float closeWeight=smoothstep(.018,.115,min(edge.z,min(edge.x,edge.y)));
     float shade=1.;
     if(closeWeight<.999){
      DirectionalLightShadow wide=directionalLightShadows[1];
      shade=getShadow(directionalShadowMap[1],wide.shadowMapSize,wide.shadowBias,wide.shadowRadius,vDirectionalShadowCoord[1]);
     }
     if(closeWeight>.001)
      shade=mix(shade,abDetailShadow(directionalShadowMap[0],directionalLightShadow.shadowMapSize,directionalLightShadow.shadowBias,vDirectionalShadowCoord[0]),closeWeight);
     directLight.color*=shade;
    }
   #else
    ${line}
   #endif
  `);
  chunks.shadowmap_pars_fragment+=`
   #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
   // Four registered comparisons with sub-texel interpolation: crisp,
   // but not the swimming staircase of an unfiltered depth lookup.
   float abDetailShadow(sampler2D depths,vec2 size,float bias,vec4 coord){
    vec3 xyz=coord.xyz/coord.w;
    vec2 samplePos=xyz.xy*size-.5, f=fract(samplePos), uv=(floor(samplePos)+.5)/size;
    vec2 stepUV=1./size;
    float z=xyz.z+bias;
    float a=texture2DCompare(depths,uv,z);
    float b=texture2DCompare(depths,uv+vec2(stepUV.x,0.),z);
    float c=texture2DCompare(depths,uv+vec2(0.,stepUV.y),z);
    float d=texture2DCompare(depths,uv+stepUV,z);
    return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
   }
   #endif
  `;
 }
 const api={plan,install};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnShadowDetail=api;
})(globalThis);
