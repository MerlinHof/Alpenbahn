(function(root){
 'use strict';
 function create(THREE){
  const {stock,lightBand,sill,lintel}=root.AlpenbahnInterior;
  const gl=n=>n.toFixed(5);
  const frames=Array.from({length:5},()=>new THREE.Matrix4()),power={value:0};
  const frameUniform={value:frames};
  const boundsMin=new THREE.Vector3(),boundsMax=new THREE.Vector3();
  const low={value:boundsMin},high={value:boundsMax};
  function enable(material){
   const old=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material)();
   material.onBeforeCompile=shader=>{
    old.call(material,shader);
    shader.uniforms.cabinFrames=frameUniform;shader.uniforms.cabinPower=power;
    shader.uniforms.cabinMin=low;shader.uniforms.cabinMax=high;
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
     uniform mat4 cabinFrames[5];
     uniform float cabinPower;
     uniform vec3 cabinMin,cabinMax;
     float stripTransport(vec3 p,float w,float halfBand,vec4 windows,out vec3 local){
      float y=${gl(lightBand.y)};
      float extent=abs(p.x);
      if(extent<w){
       local=vec3(0.,y,clamp(p.z,-halfBand,halfBand))-p;
       return abs(p.z)<halfBand+.23&&p.y>.46&&p.y<2.10?.15:0.0;
      }
      float f=w/extent;
      float h=mix(y,p.y,f);
      float opening=smoothstep(${gl(sill-.005)},${gl(sill+.04)},h)*
                    (1.0-smoothstep(${gl(lintel-.06)},${gl(lintel+.003)},h));
      if(opening<.001)return 0.0;
      // Back-project the rectangular window onto the luminous strip. The
      // intersection length is the portion of the strip seen by this point.
      // Unlike sampled point lights this is continuous at the aperture edges.
      float g=max(.00001,1.0-f), visible=0.0, weightedZ=0.0;
      for(int k=0;k<4;k++){
       float center=windows[k]-p.z*f;
       float a=max(-halfBand,(center-.385)/g);
       float b=min(halfBand,(center+.385)/g);
       float width=max(0.0,b-a);
       visible+=width;weightedZ+=width*(a+b)*.5;
      }
      if(visible<.00001)return 0.0;
      local=vec3(0.,y,weightedZ/visible)-p;
      return opening*visible/(2.0*halfBand);
     }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     if(cabinPower>.001&&all(greaterThan(railWorld,cabinMin))&&all(lessThan(railWorld,cabinMax))){
      for(int cabin=0;cabin<5;cabin++){
       vec3 q=(cabinFrames[cabin]*vec4(railWorld,1.0)).xyz;
       if(abs(q.x)>6.5||abs(q.z)>6.2||q.y < -2.7||q.y>2.9) continue;
       vec3 local;
       float mask=stripTransport(q,${gl(stock[1].w/2)},${gl(stock[1].d/2-lightBand.inset)},vec4(${stock[1].windows.map(gl).join(',')}),local);
       if(mask<.001) continue;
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
   material.customProgramCacheKey=()=>key+':cabin-strip';
   return material;
  }
  return {enable,update(cars,level){
   power.value=level;
   if(level<=0)return;
   boundsMin.set(Infinity,Infinity,Infinity);boundsMax.set(-Infinity,-Infinity,-Infinity);
   cars.forEach((car,i)=>{
    if(i===0)return;
    car.updateWorldMatrix(true,false);frames[i-1].copy(car.matrixWorld).invert();
    boundsMin.min(car.position);boundsMax.max(car.position);
   });
   // The cabin shader already rejects fragments outside its local volume.
   // Reject the whole train first; most of the landscape never sees this light.
   boundsMin.addScalar(-10);boundsMax.addScalar(10);
  }};
 }
 root.AlpenbahnAperture={create};
})(globalThis);
