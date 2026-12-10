(function(root){
 'use strict';
 function create(THREE){
  const frames=Array.from({length:6},()=>new THREE.Matrix4()),power={value:0};
  const frameUniform={value:frames};
  function enable(material){
   const old=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material)();
   material.onBeforeCompile=shader=>{
    old.call(material,shader);
    shader.uniforms.cabinFrames=frameUniform;shader.uniforms.cabinPower=power;
    shader.vertexShader='varying vec3 railWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     vec4 railPoint=vec4(transformed,1.0);
     #ifdef USE_INSTANCING
       railPoint=instanceMatrix*railPoint;
     #endif
     railWorld=(modelMatrix*railPoint).xyz;
     #include <project_vertex>
    `);
    shader.fragmentShader=`
     varying vec3 railWorld;
     uniform mat4 cabinFrames[6];
     uniform float cabinPower;
     float portal(vec3 p,float w,float y,float a,float b,float c,float d){
      // Ray from a single warm ceiling lamp through the real window plane.
      if(abs(p.x)<w) return abs(p.z)<2.33&&p.y>.46&&p.y<2.10?.23:0.0;
      float f=w/max(abs(p.x),.001), z=p.z*f;
      float h=mix(y,p.y,f);
      float dz=min(min(abs(z-a),abs(z-b)),min(abs(z-c),abs(z-d)));
      return (1.0-smoothstep(.35,.391,dz))*smoothstep(1.015,1.065,h)*(1.0-smoothstep(1.71,1.773,h));
     }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     if(cabinPower>.001){
      for(int cabin=0;cabin<6;cabin++){
       vec3 q=(cabinFrames[cabin]*vec4(railWorld,1.0)).xyz;
       if(abs(q.x)>6.5||abs(q.z)>6.2||q.y < -2.7||q.y>2.9) continue;
       vec3 from=vec3(0.,1.93,0.);
       float mask=cabin==0?portal(q,.99,from.y,-1.42,-.49,.62,1.50):portal(q,.96,from.y,-1.51,-.51,.51,1.51);
       if(mask<.001) continue;
       vec3 local=from-q;
       float r2=max(.21,dot(local,local));
       // Transpose the inverse rotation explicitly, to stay WebGL 1 compatible.
       mat4 f=cabinFrames[cabin];
       vec3 worldDir=vec3(dot(f[0].xyz,local),dot(f[1].xyz,local),dot(f[2].xyz,local));
       vec3 lightDir=normalize(mat3(viewMatrix)*worldDir);
       float facing=max(0.0,dot(normal,lightDir));
       float rangeFade=1.0-smoothstep(13.0,39.0,r2);
       reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.61,.29)*cabinPower*mask*facing*rangeFade*4.4/r2;
      }
     }
    `);
   };
   material.customProgramCacheKey=()=>key+':cabin-aperture';
   return material;
  }
  return {enable,update(cars,level){
   power.value=level;
   if(level>0)cars.forEach((car,i)=>{car.updateMatrixWorld(true);frames[i].copy(car.matrixWorld).invert();});
  }};
 }
 root.AlpenbahnAperture={create};
})(globalThis);
