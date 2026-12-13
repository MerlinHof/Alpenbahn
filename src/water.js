(function(root){
 'use strict';
 // The river never extrapolates its water level past a dry bank or a
 // waterfall above a gap. All triangles lie inside the rendered bed.
 function ribbon(stream,height,step=1.15,across=8){
  const vertices=[];
  const point=(z,lane)=>{
   const x=stream.x(z)+(lane/across*2-1)*stream.width*1.17,y=stream.y(z);
   return [x,y,z, y-height(x,z)];
  };
  function add(a,b,c){
   const depth=(a[3]+b[3]+c[3])/3;
   if([a,b,c].some(p=>p[3]<.008||p[3]>1.35)||depth>.99)return;
   for(const p of [a,b,c])vertices.push(p[0],p[1],p[2]);
  }
  for(let z=stream.from;z<stream.to;z+=step){
   const next=Math.min(z+step,stream.to);
   for(let j=0;j<across;j++){
    const a=point(z,j),b=point(z,j+1),c=point(next,j),d=point(next,j+1);
    add(a,c,b);add(c,d,b);
   }
  }
  return vertices;
 }
 function lakeFan(lake,boundary,steps=144){
  const vertices=[];
  const point=i=>{
   const a=i/steps*Math.PI*2,r=lake.shoreLimit*boundary(lake,a);
   return [Math.cos(a)*lake.rx*r,0,Math.sin(a)*lake.rz*r];
  };
  for(let i=0;i<steps;i++)vertices.push(0,0,0,...point(i+1),...point(i));
  return vertices;
 }
 // Long streams use a local reflection plane. Keep the inlet, outlet
 // and lake on the same reflection whenever the camera is near their join.
 function reflectionAt(surfaces,focus,eyeY){
  let best=null,score=Infinity;
  for(const s of surfaces){
   if(!s.lake)continue;
   const {x,y,z,rx,rz}=s.lake,d=Math.hypot((focus.x-x)/(rx+62),(focus.z-z)/(rz+62));
   if(eyeY>y+.3&&d<1.6&&d<score){score=d;best={s,y};}
  }
  for(const s of surfaces){
   if(!s.stream)continue;
   const r=s.stream;
   // Approximate the nearest point to the winding stream, not just its Z.
   const from=Math.max(r.from,focus.z-86),to=Math.min(r.to,focus.z+86);
   if(to<from)continue;
   let z=Math.max(from,Math.min(to,focus.z)),d=Math.hypot(focus.x-r.x(z),focus.z-z);
   const n=Math.max(1,Math.ceil((to-from)/5));
   for(let i=0;i<=n;i++){
    const t=from+(to-from)*i/n,dist=Math.hypot(focus.x-r.x(t),focus.z-t);
    if(dist<d){d=dist;z=t;}
   }
   const y=r.y(z),p=d/(r.width+36)+.18;
   if(eyeY<=y+.3||p>=Math.min(score,1.58))continue;
   const connected=surfaces.find(v=>v.lake?.name===r.lakeOutlet&&r.lakeOutlet);
   if(connected&&Math.abs(connected.lake.y-y)<.12){
    best={s:connected,y:connected.lake.y};score=p;
   }else{best={s,y};score=p;}
  }
  return best;
 }
 function create(THREE){
  const sky={value:new THREE.Color()}, sunDir={value:new THREE.Vector3()}, sunEnergy={value:0},elapsed={value:0},reflection={value:null},projection={value:new THREE.Matrix4()},planeY={value:0};
  const surfaces=[],mirror=new THREE.PerspectiveCamera(),clip=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  let target=null,reflective=false;
  const reflectionLights=new Set();
  const aim=new THREE.Vector3(),up=new THREE.Vector3(),view=new THREE.Vector3();
  const eyeFrustum=new THREE.Frustum(),eyeMatrix=new THREE.Matrix4();
  const bias=new THREE.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  let live=null;
  function material(color){
   const m=new THREE.MeshLambertMaterial({color});
   const reflectHere={value:0},river={value:0};Object.assign(m.userData,{reflectHere,river});
   m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{waterSky:sky,waterTime:elapsed,waterReflection:reflection,
     waterProject:projection,waterReflectHere:reflectHere,waterSun:sunDir,waterSunEnergy:sunEnergy,waterPlaneY:planeY,waterRiver:river});
    shader.vertexShader='varying vec3 waterWorld; varying vec4 waterUV; uniform mat4 waterProject;\n'+shader.vertexShader.replace('#include <project_vertex>',
     'waterWorld=(modelMatrix*vec4(transformed,1.)).xyz; waterUV=waterProject*vec4(waterWorld,1.);\n#include <project_vertex>');
    shader.fragmentShader=`varying vec3 waterWorld; varying vec4 waterUV; uniform vec3 waterSky;
     uniform vec3 waterSun; uniform float waterTime,waterReflectHere,waterSunEnergy,waterPlaneY,waterRiver; uniform sampler2D waterReflection;
     float abWaveHash(vec2 q){
      vec3 p=fract(vec3(q.xyx)*.1031);p+=dot(p,p.yzx+31.7);return fract((p.x+p.y)*p.z);
     }
     float abWave(vec2 q){
      vec2 i=floor(q),p=fract(q);p=p*p*(3.-2.*p);
      return mix(mix(abWaveHash(i),abWaveHash(i+vec2(1.,0.)),p.x),
        mix(abWaveHash(i+vec2(0.,1.)),abWaveHash(i+1.),p.x),p.y);
     }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=waterWorld.xz;
      vec2 a=p*vec2(.13,.25)+vec2(waterTime*.27,-waterTime*.11);
      vec2 b=p*vec2(.34,.18)+vec2(-waterTime*.18,waterTime*.13);
      vec2 rip=vec2(abWave(a+abWave(b)*1.3),abWave(b+abWave(a+41.)*1.1))-.5;
      vec3 v=normalize(cameraPosition-waterWorld);
      float graze=pow(1.-clamp(v.y,0.,1.),3.);
      vec2 uv=waterUV.xy/max(.001,waterUV.w)+rip*.016;
      float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
      float match=1.-waterRiver*smoothstep(.32,1.80,abs(waterWorld.y-waterPlaneY));
      float available=match*waterReflectHere*smoothstep(.005,.055,border)*step(.001,waterUV.w);
      vec3 nearby=texture2D(waterReflection,uv).rgb*.46+
       (texture2D(waterReflection,uv+vec2(.004,.003)).rgb+texture2D(waterReflection,uv-vec2(.004,.003)).rgb)*.27;
      vec3 surface=mix(outgoingLight,waterSky,.075+.10*graze);
      outgoingLight=mix(surface,nearby,available*(.12+.37*graze));
      // A restrained, view-dependent glimmer even outside the one planar
      // reflection capture. Keep it irregular and away from the shadow side.
      vec3 halfway=normalize(v+waterSun);
      vec3 tinyWave=normalize(vec3(rip.x*.15,1.,rip.y*.18));
      float sheen=pow(max(dot(halfway,tinyWave),0.),94.)*(.29+abWave(p*.82+waterTime*.27)*.71);
      outgoingLight+=vec3(.94,.74,.50)*sheen*waterSunEnergy*(.085+.08*graze)*(1.-available*.61);
      #include <opaque_fragment>`);
   };
   return m;
  }
  function register(mesh,{lake=null,stream=null}={}){
   mesh.geometry.computeBoundingSphere();
   surfaces.push({mesh,lake,stream});
   const ultra=mesh.material;
   // Same shaded, opaque water at any distance, with no view-dependent
   // sheen or reflection outside Ultra. Keep each basin's own blue tint.
   const matte=new THREE.MeshLambertMaterial({color:ultra.color});
   matte.color.lerp(new THREE.Color(0x447fa7),.58);
   surfaces[surfaces.length-1].matte=matte;surfaces[surfaces.length-1].ultra=ultra;
   mesh.material=reflective?ultra:matte;
   if(stream){
    ultra.userData.river.value=1;
    // At a connected mouth the surfaces are truly coplanar. Prefer the
    // river there without moving either surface above the other.
    for(const m of [matte,ultra]){
     m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1;
    }
   }
  }
  function configure(quality){
   const next=quality.reflectWater===true;
   if(next===reflective)return;
   reflective=next;live=null;
   for(const {mesh,matte,ultra} of surfaces){
    ultra.userData.reflectHere.value=0;
    mesh.material=reflective?ultra:matte;
   }
   if(!reflective&&target){target.dispose();target=null;reflection.value=null;}
  }
  function capture(renderer,scene,camera,focus,mobile,quality,indoors=false){
   if(!reflective)return;
   const best=!indoors&&reflectionAt(surfaces,focus,camera.position.y);
   if(best){
    camera.updateMatrixWorld();
    eyeFrustum.setFromProjectionMatrix(eyeMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   }
   if(!best||!surfaces.some(s=>(s===best.s||(best.s.lake?.name&&s.stream?.lakeOutlet===best.s.lake.name))&&eyeFrustum.intersectsObject(s.mesh))){
    if(live)for(const {mesh} of surfaces)mesh.material.userData.reflectHere.value=0;
    live=null;return;
   }
   const w=Math.round((quality?.reflectionWidth??288)*(mobile?.84:1)),h=Math.round(w*2/3);
   if(!target){
    target=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    reflection.value=target.texture;
   }else if(target.width!==w||target.height!==h)target.setSize(w,h);
   const y=best.y;
   live=best.s;planeY.value=y;
   camera.getWorldDirection(view);up.set(0,1,0).applyQuaternion(camera.quaternion);
   mirror.position.copy(camera.position);mirror.position.y=2*y-mirror.position.y;
   aim.copy(mirror.position).add(view.setY(-view.y));mirror.up.copy(up.setY(-up.y));mirror.lookAt(aim);
   mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
   mirror.updateMatrixWorld(true);
   projection.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
   clip.constant=-y+.025;
   const oldTarget=renderer.getRenderTarget(),planes=renderer.clippingPlanes,tone=renderer.toneMapping,
    shadow=renderer.shadowMap.enabled,shadowPending=renderer.shadowMap.needsUpdate;
   const visible=surfaces.map(s=>s.mesh.visible);
   const skyDome=scene.userData.skyDome;
   if(skyDome)skyDome.position.copy(mirror.position);
   try{
    for(const s of surfaces)s.mesh.visible=false;
    renderer.clippingPlanes=[clip];renderer.toneMapping=THREE.NoToneMapping;
    const updaters=[];
    // The main frame owns the light's shadow maps. Reflection capture can
    // reuse those maps instead of re-rendering every shadow from below.
    if(!reflectionLights.size)scene.traverse(o=>{if(o.isLight&&o.shadow)reflectionLights.add(o.shadow);});
    for(const settings of reflectionLights){
     updaters.push([settings,settings.needsUpdate,settings.autoUpdate]);
     settings.needsUpdate=false;settings.autoUpdate=false;
    }
    try{
     renderer.setRenderTarget(target);renderer.render(scene,mirror);
    }finally{for(const [settings,pending,auto] of updaters){settings.needsUpdate=pending;settings.autoUpdate=auto;}}
    for(const s of surfaces){
     const linked=live.lake?.name&&s.stream?.lakeOutlet===live.lake.name;
     s.mesh.material.userData.reflectHere.value=Number(s===live||linked);
    }
   }finally{
    surfaces.forEach((s,i)=>s.mesh.visible=visible[i]);
    if(skyDome)skyDome.position.copy(camera.position);
    renderer.setRenderTarget(oldTarget);renderer.clippingPlanes=planes;renderer.toneMapping=tone;
    renderer.shadowMap.enabled=shadow;renderer.shadowMap.needsUpdate=shadowPending;
   }
  }
  return {material,register,configure,capture,update(time,color,sun,energy){elapsed.value=time;sky.value.copy(color);sunDir.value.copy(sun);sunEnergy.value=energy;}};
 }
 const api={ribbon,lakeFan,reflectionAt,create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWater=api;
})(globalThis);
