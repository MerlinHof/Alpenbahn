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
 function create(THREE){
  const sky={value:new THREE.Color()},sun={value:new THREE.Vector3()},light={value:0},elapsed={value:0};
  function material(color){
   const m=new THREE.MeshLambertMaterial({color});
   m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{waterSky:sky,waterSun:sun,waterLight:light,waterTime:elapsed});
    shader.vertexShader='varying vec3 waterWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
     'waterWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader='varying vec3 waterWorld; uniform vec3 waterSky,waterSun; uniform float waterLight,waterTime;\n'+shader.fragmentShader
     .replace('#include <opaque_fragment>',`
      vec2 p=waterWorld.xz;
      float w1=sin(dot(p,vec2(.71,.34))+waterTime*1.35);
      float w2=sin(dot(p,vec2(-.37,.96))-waterTime*.84);
      float w3=sin(dot(p,vec2(1.70,-.47))+waterTime*1.86);
      vec3 n=normalize(vec3(.027*w1-.022*w2,1.,.026*w2+.016*w3));
      vec3 v=normalize(cameraPosition-waterWorld);
      vec3 reflected=reflect(-v,n);
      float graze=pow(1.-clamp(dot(n,v),0.,1.),3.);
      vec3 reflection=waterSky*mix(.68,1.10,smoothstep(0.,.75,reflected.y));
      float sheen=pow(max(0.,dot(reflected,waterSun)),58.)*.37+pow(max(0.,dot(reflected,waterSun)),270.)*.44;
      outgoingLight=mix(outgoingLight*.87,reflection,.19+.42*graze)+waterLight*sheen*vec3(1.,.84,.63);
      #include <opaque_fragment>`);
   };
   return m;
  }
  return {material,update(time,color,dir,power){elapsed.value=time;sky.value.copy(color);sun.value.copy(dir);light.value=power;}};
 }
 const api={ribbon,create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWater=api;
})(globalThis);
