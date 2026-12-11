(function(root){
 'use strict';
 function advance(wet,dt,rain,sun){
  const rate=rain*.067-(1-rain)*(.008+.011*sun);
  return Math.max(0,Math.min(1,wet+dt*rate));
 }
 const wind=kmh=>.92*Math.tanh(Math.max(0,kmh)/114);
 function create(THREE,scene,height,clear,route,stock,vehicles,sill,lintel){
  const rainLevel={value:0},wetness={value:0},clock={value:0};
  const vertex=`
   varying vec2 p;
   #include <common>
   #include <fog_pars_vertex>
   void main(){
    p=uv;vec4 local=vec4(position,1.);
    #ifdef USE_INSTANCING
     local=instanceMatrix*local;
    #endif
    vec4 mvPosition=modelViewMatrix*local;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
   }`;
  const shader=(code,uniforms)=>new THREE.ShaderMaterial({
   uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,uniforms]),
   vertexShader:vertex,fragmentShader:code,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true
  });
  const puddle=shader(`
   varying vec2 p;
   uniform float wet,light,time,rain;
   #include <common>
   #include <fog_pars_fragment>
   void main(){
    vec2 v=p*2.-1.;
    float a=atan(v.y,v.x),r=length(v);
    float rim=(.58+.08*sin(4.*a)+.06*cos(3.*a-.7)+.048*sin(7.*a+1.9))*(.60+.49*wet);
    float mask=(1.-smoothstep(rim-.04,rim+.018,r))*smoothstep(.10,.51,wet);
    if(mask<.004)discard;
    vec2 ripple=v+vec2(.11,-.18);
    float d=length(ripple),pulse=fract(time*.75+r*.09);
    float wave=(1.-smoothstep(.018,.056,abs(d-pulse*.80)))*(1.-pulse)*rain;
    vec3 col=mix(vec3(.12,.19,.23),vec3(.50,.60,.63),light*.83);
    col+=.13*wave+.15*smoothstep(rim-.05,rim,r);
    gl_FragColor=vec4(col,mask*(.49+.32*light));
    #include <fog_fragment>
    #include <colorspace_fragment>
   }`,{wet:wetness,light:{value:.4},time:clock,rain:rainLevel});
  let seed=43721;
  const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296;};
  const places=[];
  for(let i=0;i<route.length;i+=9){
   const a=route[i],b=route[(i+2)%route.length],angle=Math.atan2(b.x-a.x,b.z-a.z);
   for(const side of [-1,1]){
    const offset=side*(2.5+rand()*19);
    const x=a.x+Math.cos(angle)*offset,z=a.z-Math.sin(angle)*offset,y=height(x,z);
    if(!clear(x,z,y))continue;
    const sx=.65+rand()*2.2,sz=.48+rand()*1.55;
    const heights=[height(x-sx*.46,z),height(x+sx*.46,z),height(x,z-sz*.46),height(x,z+sz*.46),y];
    // Water pools horizontally. Skip slopes and keep the waterline just
    // above the sampled depression instead of painting a wet decal uphill.
    if(Math.max(...heights)-Math.min(...heights)>.17)continue;
    places.push([x,Math.max(...heights)+.014,z,sx,sz,rand()*6.28]);
   }
  }
  const geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
  const pools=new THREE.InstancedMesh(geo,puddle,places.length),dummy=new THREE.Object3D();
  for(const [i,[x,y,z,sx,sz,a]] of places.entries()){
   dummy.position.set(x,y,z);dummy.scale.set(sx,1,sz);dummy.rotation.y=a;dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);
  }
  pools.visible=false;scene.add(pools);
  const glass=shader(`
   varying vec2 p;
   uniform float wet,time,light,drag;
   #include <common>
   #include <fog_pars_fragment>
   float hashWet(vec2 x){return fract(sin(dot(x,vec2(57.7,103.1)))*43758.5453);}
   float drops(vec2 uv,vec2 grid,float key,float speed){
    vec2 gp=uv*grid, id=floor(gp);
    float sum=0.;
    for(int lane=-1;lane<=1;lane++){
     vec2 cell=id+vec2(float(lane),0.);
     float r=hashWet(cell+key),s=hashWet(cell-key);
     float age=fract(time*(speed+s*.10)+r),run=pow(age,1.9);
     vec2 c=cell+vec2(.17+.66*r,1.12-run*1.35);
     vec2 q=gp-c;
     float w=.040+.058*s*s;
     float bead=1.-smoothstep(.72,1.28,length(vec2(q.x,q.y*(.83-.47*run)))/w);
     float rim=1.-smoothstep(.40,.64,abs(length(vec2(q.x+.011,q.y*.68))-w*.79)/w);
     float tail=(1.-smoothstep(.012,.036,abs(q.x+.020*sin(q.y*13.+r*5.))))*
      smoothstep(.015,.10,q.y)*(1.-smoothstep(.09,.49+.28*s,q.y))*run;
     sum+=(bead*.23+rim*.27+tail*.25)*smoothstep(.03,.16,age)*(1.-smoothstep(.90,1.,age))*step(.25,r);
    }
    return sum;
   }
   void main(){
    float rim=smoothstep(0.,.027,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
    // Shear the streak path toward the rear; stationary glass drains straight down.
    vec2 flow=vec2(p.x+drag*(p.y-.50),p.y);
    float d=drops(flow,vec2(8.,3.8),10.,.15)+drops(flow,vec2(15.,7.),26.,.18)*.58;
    float a=wet*rim*d;
    if(a<.009)discard;
    gl_FragColor=vec4(vec3(.63,.75,.80)*( .46+.54*light),a*.69);
    #include <fog_fragment>
    #include <colorspace_fragment>
   }`,{wet:{value:0},light:{value:1},drag:{value:0},time:clock});
  const pane=new THREE.PlaneGeometry(1,1);
  const banks=vehicles.map(car=>{const bank=new THREE.Group();bank.visible=false;car.add(bank);return bank;});
  function add(i,x,y,z,w,h,angle){
   const mesh=new THREE.Mesh(pane,glass);mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.rotation.y=angle;mesh.userData.wind=angle===0?0:1;
   mesh.onBeforeRender=()=>{glass.uniforms.drag.value=tilt*mesh.userData.wind;glass.uniformsNeedUpdate=true;};
   mesh.renderOrder=3;banks[i].add(mesh);
  }
  for(const [i,{w,windows}] of stock.entries()){
   if(i===0){
    for(const side of [-1,1]){
     add(0,side*(w/2-.080),1.586,-1.51,1.30,.58,Math.PI/2);
     add(0,side*.33,1.529,-.815,.49,.50,0);
    }
   }else for(const side of [-1,1])for(const z of windows)
    add(i,side*(w/2-.041),(sill+lintel)*.5,z,.728,lintel-sill-.085,Math.PI/2);
  }
  let previous=null,surfaceWet=0,windowWet=0,tilt=0;
  return {update(time,rain,sun,cabin,tunnel,kmh){
   const dt=previous===null?0:Math.min(1,time-previous);previous=time;
   tilt=wind(kmh);
   surfaceWet=advance(surfaceWet,dt,rain,sun);
   windowWet=advance(windowWet,dt*(tunnel?.80:1.55),tunnel?0:rain,sun);
   puddle.uniforms.time.value=time;puddle.uniforms.wet.value=surfaceWet;puddle.uniforms.light.value=sun;puddle.uniforms.rain.value=rain;
   pools.visible=surfaceWet>.11;
   glass.uniforms.time.value=time;glass.uniforms.wet.value=windowWet;glass.uniforms.light.value=.35+.65*sun;
   for(const [i,bank] of banks.entries())bank.visible=cabin?.car===i&&windowWet>.018;
  }};
 }
 const api={create,advance,wind};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWet=api;
})(globalThis);
